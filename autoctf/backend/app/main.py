"""FastAPI Control Plane application matching frozen openapi.yaml."""

from __future__ import annotations

import asyncio
import atexit
import base64
import io
import json
import logging
import mimetypes
import os
import secrets
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
import zipfile
from contextlib import asynccontextmanager, suppress
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from fastapi import BackgroundTasks, Depends, FastAPI, Header, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

# Ensure factory package is importable
FACTORY_ROOT = Path(__file__).resolve().parents[2] / "factory"
if str(FACTORY_ROOT) not in sys.path:
    sys.path.insert(0, str(FACTORY_ROOT))

from autoctf_factory.compiler import compile_template
from autoctf_factory.flags import check_flag, digest_flag, make_flag
from autoctf_factory.selector import discover_templates

from . import database as _database
from .config import settings
from .database import get_db, init_db
from .demo import seed_public_demo, simulate_demo_target
from .models import (
    AuditLog,
    Challenge,
    ChallengeHint,
    ChallengeInstance,
    DesignRecord,
    DifficultyPrediction,
    DockerImage,
    Event,
    EventRegistration,
    GenerationJob,
    HintUnlock,
    InstanceFlag,
    OTPCode,
    QualityCheck,
    Score,
    Submission,
    Team,
    TeamMember,
    User,
)
from .security import (
    create_access_token,
    decode_access_token,
    generate_otp,
    hash_password,
    rate_limiter,
    sign_runner_payload,
    verify_otp,
    verify_password,
)
from .workers.jobs import execute_generation_job, execute_generation_job_by_id

logger = logging.getLogger(__name__)
SCOREBOARD_CACHE: dict[str, tuple[float, list[dict[str, Any]]]] = {}
DEV_SUBPROCESSES: dict[str, tuple[subprocess.Popen[bytes], int]] = {}


def _ensure_utc(dt: datetime) -> datetime:
    """Normalize a DB datetime to aware UTC (SQLite returns naive values)."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _stop_dev_process(instance_id: str) -> None:
    entry = DEV_SUBPROCESSES.pop(instance_id, None)
    if not entry:
        return
    proc, _port = entry
    try:
        if proc.poll() is None:
            proc.terminate()
            proc.wait(timeout=3)
    except Exception:
        try:
            proc.kill()
        except Exception:
            pass


def _cleanup_all_dev_processes() -> None:
    for iid in list(DEV_SUBPROCESSES.keys()):
        _stop_dev_process(iid)


atexit.register(_cleanup_all_dev_processes)


class RunnerUnreachable(Exception):
    """The restricted challenge runner could not be contacted."""


class RunnerHTTPError(Exception):
    """The runner rejected a signed request (4xx/5xx)."""

    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


def _runner_request(path: str, payload: dict[str, Any] | None, timeout: float = 15.0) -> dict[str, Any]:
    """Signed call to the restricted challenge runner.

    The runner verifies the HMAC over the pydantic re-serialization of the
    request body, so payloads must be compact JSON (no spaces) with keys in
    runner-model field order. Raises RunnerUnreachable when the runner cannot
    be contacted, RunnerHTTPError when it rejects the request.
    """
    body = b"{}" if payload is None else json.dumps(payload, separators=(",", ":")).encode("utf-8")
    req = urllib.request.Request(
        f"{settings.normalized_runner_url}/{path.lstrip('/')}",
        data=body,
        headers={
            "Content-Type": "application/json",
            "x-runner-signature": sign_runner_payload(body),
        },
        method="POST",
    )
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as exc:
        detail: str = str(exc.reason)
        try:
            parsed = json.loads(exc.read().decode("utf-8"))
            detail = str(parsed.get("detail", detail))
        except Exception:
            pass
        raise RunnerHTTPError(exc.code, detail) from exc
    except Exception as exc:
        raise RunnerUnreachable(str(exc)) from exc


def _runner_stop_quiet(instance_ref: str, timeout: float = 5.0) -> None:
    """Best-effort runner stop; ignores unknown instances and an offline runner."""
    if not instance_ref or settings.demo_mode or instance_ref.startswith("demo-"):
        return
    try:
        _runner_request("/internal/stop", {"instance_id": instance_ref}, timeout=timeout)
    except Exception:
        pass


def _find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def _start_dev_web_subprocess(
    instance_id: str,
    ch: Challenge,
    design_rec: DesignRecord,
    team_id: str,
    team_flag: str,
) -> tuple[str, int] | None:
    """Launch compiled Flask challenge locally on 127.0.0.1 when Docker runner is offline."""
    catalog = {t.id: t for t in discover_templates(Path(settings.templates_dir))}
    tpl = catalog.get(ch.template_id)
    if not tpl or not (tpl.path / "app.py.j2").exists():
        return None
    inst_dir = Path(settings.artifacts_dir) / "instances" / instance_id / team_id.replace(":", "_")
    compile_template(tpl.path, design_rec.design_json, team_flag, inst_dir, design_rec.seed)
    app_file = inst_dir / "app.py"
    if not app_file.exists():
        return None

    port = _find_free_port()
    env = dict(os.environ)
    env["FLAG"] = team_flag
    env["PORT"] = str(port)
    env["DB_PATH"] = str(inst_dir / "runtime.db")
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    proc = subprocess.Popen(
        [sys.executable, str(app_file)],
        cwd=str(inst_dir),
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    DEV_SUBPROCESSES[instance_id] = (proc, port)

    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    deadline = time.monotonic() + 4.0
    while time.monotonic() < deadline:
        if proc.poll() is not None:
            _stop_dev_process(instance_id)
            return None
        try:
            with opener.open(f"http://127.0.0.1:{port}/healthz", timeout=0.4) as resp:
                if resp.status == 200:
                    return f"http://127.0.0.1:{port}", port
        except Exception:
            time.sleep(0.1)
    return f"http://127.0.0.1:{port}", port


def _inspect_artifact_files(dir_path: Path, exclude_dbs: bool = True) -> list[dict[str, Any]]:
    """Build safe inspectable previews of compiled challenge files."""
    if not dir_path.exists() or not dir_path.is_dir():
        return []
    out: list[dict[str, Any]] = []
    for fpath in sorted(dir_path.iterdir()):
        if not fpath.is_file():
            continue
        if exclude_dbs and fpath.suffix.lower() in {".db", ".sqlite", ".pyc"}:
            continue
        raw = fpath.read_bytes()
        mime, _ = mimetypes.guess_type(fpath.name)
        mime_type = mime or ("text/markdown" if fpath.suffix == ".md" else "application/octet-stream")
        item: dict[str, Any] = {
            "name": fpath.name,
            "size_bytes": len(raw),
            "mime_type": mime_type,
            "content_preview": "",
        }
        if fpath.suffix.lower() == ".png":
            b64 = base64.b64encode(raw).decode("ascii")
            item["data_url"] = f"data:image/png;base64,{b64}"
            item["content_preview"] = f"[PNG image: {len(raw)} bytes — rendered inline]"
        elif fpath.suffix.lower() == ".zip":
            try:
                with zipfile.ZipFile(io.BytesIO(raw)) as zf:
                    entries = []
                    for name in zf.namelist():
                        info = zf.getinfo(name)
                        if name.endswith(".txt"):
                            txt = zf.read(name).decode("utf-8", errors="replace")
                            entries.append(f"--- {name} ({info.file_size} bytes) ---\n{txt[:2000]}")
                        elif name.endswith(".json"):
                            txt = zf.read(name).decode("utf-8", errors="replace")
                            entries.append(f"--- {name} ---\n{txt[:1000]}")
                        else:
                            entries.append(f"--- {name} ({info.file_size} bytes) ---")
                    item["content_preview"] = "\n".join(entries)
            except Exception:
                item["content_preview"] = f"[ZIP archive: {len(raw)} bytes]"
        else:
            text = raw.decode("utf-8", errors="replace")
            if len(text) > 16000:
                text = text[:16000] + "\n... [truncated]"
            item["content_preview"] = text
        out.append(item)
    return out


def _seed_bootstrap_admin() -> None:
    """Create the first admin account from explicitly configured bootstrap credentials.

    Public registration never creates admins; the initial admin must come from
    BOOTSTRAP_ADMIN_EMAIL / BOOTSTRAP_ADMIN_PASSWORD environment configuration.
    """
    email = settings.bootstrap_admin_email.strip().lower()
    password = settings.bootstrap_admin_password
    if not email or not password:
        return
    db = _database.SessionLocal()
    try:
        existing = db.scalar(select(User).where(User.email == email))
        if existing:
            return
        db.add(
            User(
                full_name="Platform Administrator",
                email=email,
                password_hash=hash_password(password),
                role="admin",
            )
        )
        db.commit()
    finally:
        db.close()


def _seed_public_demo() -> None:
    if not (settings.demo_mode and settings.demo_seed_on_start):
        return
    db = _database.SessionLocal()
    try:
        seed_public_demo(db)
    except Exception:
        db.rollback()
        logger.exception("Unable to seed the public demo event")
    finally:
        db.close()


def _reap_expired_instances() -> None:
    """Expire overdue instances: stop their runner containers and dev processes."""
    # Ask the runner to stop its own expired containers first (signed, b"{}").
    if not settings.demo_mode:
        try:
            _runner_request("/internal/reap", None, timeout=10.0)
        except Exception:
            pass

    now = datetime.now(timezone.utc)
    db = _database.SessionLocal()
    try:
        overdue = db.scalars(
            select(ChallengeInstance).where(
                ChallengeInstance.status == "running",
                ChallengeInstance.expires_at <= now,
            )
        ).all()
        for inst in overdue:
            _stop_dev_process(inst.id)
            _runner_stop_quiet(inst.container_id)
            inst.status = "expired"
        if overdue:
            db.commit()
    finally:
        db.close()


async def _instance_reaper_loop(interval_seconds: int = 60) -> None:
    """Periodically sweep expired challenge instances so none linger running."""
    while True:
        try:
            await asyncio.to_thread(_reap_expired_instances)
        except Exception:
            pass
        await asyncio.sleep(interval_seconds)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    _seed_bootstrap_admin()
    _seed_public_demo()
    reaper_task = asyncio.create_task(_instance_reaper_loop())
    yield
    reaper_task.cancel()
    with suppress(asyncio.CancelledError):
        await reaper_task
    _cleanup_all_dev_processes()


app = FastAPI(title="AutoCTF Platform API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --- Auth & Dependency Helpers ---
def get_current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing Bearer token")
    token = authorization.split(" ", 1)[1].strip()
    try:
        claims = decode_access_token(token)
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
    user = db.get(User, claims.get("sub"))
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin role required")
    return user


def _audit(db: Session, actor_id: str, action: str, entity_id: str, details: str) -> None:
    db.add(AuditLog(actor_user_id=actor_id, action=action, entity_id=entity_id, details=details))


def _require_event_registration(db: Session, event_id: str, user: User) -> None:
    """Players must hold a verified event registration; admins are always allowed."""
    if user.role == "admin":
        return
    reg = db.scalar(
        select(EventRegistration).where(
            EventRegistration.event_id == event_id,
            EventRegistration.user_id == user.id,
        )
    )
    if not reg:
        raise HTTPException(
            status_code=403,
            detail="You must register for this event before accessing its challenges",
        )


def _resolve_team_for_user(db: Session, event_id: str, user_id: str) -> tuple[str, str]:
    reg = db.scalar(
        select(EventRegistration).where(
            EventRegistration.event_id == event_id,
            EventRegistration.user_id == user_id,
        )
    )
    if reg and reg.team_id:
        team = db.get(Team, reg.team_id)
        if team:
            return team.id, team.name
    user = db.get(User, user_id)
    return f"solo:{user_id}", user.full_name if user else user_id


# --- Schemas ---
class RegisterReq(BaseModel):
    full_name: str
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str
    role: str = "player"


class LoginReq(BaseModel):
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str


class CreateEventReq(BaseModel):
    name: str
    slug: str
    description: str = ""
    max_team_size: int = 4


class UpdateEventReq(BaseModel):
    name: str | None = None
    description: str | None = None
    status: str | None = None


class GenerateReq(BaseModel):
    event_id: str
    category: str
    challenge_type: str | None = None
    difficulty: str
    theme: str = "hospital"
    count: int = Field(default=1, ge=1, le=20)
    seed: int = 1
    points: int | None = None
    llm_provider: str | None = None


class UpdateChallengeReq(BaseModel):
    title: str | None = None
    description: str | None = None
    difficulty: str | None = None
    points: int | None = None


class TeamCreateReq(BaseModel):
    event_id: str
    name: str


class TeamJoinReq(BaseModel):
    invite_code: str


class SubmitFlagReq(BaseModel):
    flag: str


class ExtendReq(BaseModel):
    minutes: int = Field(default=15, ge=1, le=120)


class DemoTargetReq(BaseModel):
    payload: dict[str, Any] = Field(default_factory=dict)


# --- Endpoints ---
@app.get("/healthz")
def healthz():
    return {"status": "ok", "demo_mode": settings.demo_mode}


@app.post("/auth/register", status_code=201)
def register(body: RegisterReq, db: Session = Depends(get_db)):
    if body.role != "player":
        raise HTTPException(
            status_code=403,
            detail="Public registration is only available for player accounts. "
            "Admin accounts must be created by an existing administrator.",
        )
    if len(body.password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    if db.scalar(select(User).where(User.email == body.email)):
        raise HTTPException(status_code=409, detail="Email already registered")
    user = User(
        full_name=body.full_name,
        email=body.email,
        password_hash=hash_password(body.password),
        role="player",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, user.role)
    return {"id": user.id, "email": user.email, "role": user.role, "access_token": token}


class AdminCreateUserReq(BaseModel):
    full_name: str
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=8)
    role: str = "player"


@app.post("/admin/users", status_code=201)
def admin_create_user(
    body: AdminCreateUserReq,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if body.role not in ("admin", "player"):
        raise HTTPException(status_code=400, detail="Role must be admin or player")
    if db.scalar(select(User).where(User.email == body.email)):
        raise HTTPException(status_code=409, detail="Email already registered")
    user = User(
        full_name=body.full_name,
        email=body.email,
        password_hash=hash_password(body.password),
        role=body.role,
    )
    db.add(user)
    _audit(db, admin.id, "USER_CREATED", user.email, f"Admin created user with role {user.role}")
    db.commit()
    db.refresh(user)
    return {"id": user.id, "email": user.email, "role": user.role}


@app.post("/auth/login")
def login(body: LoginReq, request: Request, db: Session = Depends(get_db)):
    client_ip = request.client.host if request.client else "unknown"
    if not rate_limiter.check_and_record(f"login:{client_ip}", max_calls=20, window_seconds=60):
        raise HTTPException(status_code=429, detail="Too many login attempts")
    user = db.scalar(select(User).where(User.email == body.email))
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return {"access_token": create_access_token(user.id, user.role), "role": user.role}


@app.post("/auth/otp/send")
def otp_send(body: dict, db: Session = Depends(get_db)):
    """Send OTP code to email for verification."""
    email = str(body.get("email") or "").strip().lower()
    if not email or "@" not in email:
        raise HTTPException(status_code=400, detail="Valid email required")
    # Check if user exists
    user = db.scalar(select(User).where(func.lower(User.email) == email))
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    code = generate_otp(6)
    # Remove any existing OTP for this email
    db.execute(delete(OTPCode).where(OTPCode.email == email))
    otp = OTPCode(
        id=secrets.token_hex(16),
        email=email,
        code=code,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=10),
    )
    db.add(otp)
    db.commit()
    payload: dict[str, Any] = {
        "status": "otp_sent",
        "message": "OTP code sent to your email",
    }
    # Local development has no email provider configured, so expose the code
    # for testing. Never include it when APP_ENV=production.
    if settings.app_env.lower() != "production":
        payload["dev_code"] = code
    return payload


@app.post("/auth/otp/verify")
def otp_verify(body: dict, db: Session = Depends(get_db)):
    """Verify OTP code."""
    email = str(body.get("email") or "").strip().lower()
    code = str(body.get("code") or "").strip()
    if not email or not code:
        raise HTTPException(status_code=400, detail="Email and code required")
    otp = db.scalar(select(OTPCode).where(OTPCode.email == email))
    if not otp:
        raise HTTPException(status_code=400, detail="No OTP code sent to this email")
    if _ensure_utc(otp.expires_at) < datetime.now(timezone.utc):
        db.delete(otp)
        db.commit()
        raise HTTPException(status_code=400, detail="OTP code expired")
    if not verify_otp(code, otp.code):
        raise HTTPException(status_code=400, detail="Invalid OTP code")
    # OTP verified successfully, remove it
    db.delete(otp)
    db.commit()
    return {"status": "otp_verified"}


@app.get("/me")
def me(user: User = Depends(get_current_user)):
    return {"id": user.id, "full_name": user.full_name, "email": user.email, "role": user.role}


@app.post("/events", status_code=201)
def create_event(body: CreateEventReq, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    if db.scalar(select(Event).where(Event.slug == body.slug)):
        raise HTTPException(status_code=409, detail="Event slug already exists")
    ev = Event(
        organizer_id=admin.id,
        name=body.name,
        slug=body.slug,
        description=body.description,
        max_team_size=body.max_team_size,
    )
    db.add(ev)
    _audit(db, admin.id, "EVENT_CREATED", ev.slug, f"Created {ev.name}")
    db.commit()
    db.refresh(ev)
    return {"id": ev.id, "name": ev.name, "slug": ev.slug, "status": ev.status}


@app.get("/events")
def list_events(db: Session = Depends(get_db)):
    events = db.scalars(select(Event)).all()
    out = []
    for e in events:
        ch_count = db.scalar(select(func.count()).select_from(Challenge).where(Challenge.event_id == e.id)) or 0
        out.append(
            {
                "id": e.id,
                "name": e.name,
                "slug": e.slug,
                "description": e.description,
                "max_team_size": e.max_team_size,
                "status": e.status,
                "challenge_count": ch_count,
                "created_at": e.created_at.isoformat(),
            }
        )
    return out


@app.get("/events/{event_id}")
def get_event(event_id: str, db: Session = Depends(get_db)):
    ev = db.get(Event, event_id)
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")
    return {
        "id": ev.id,
        "name": ev.name,
        "slug": ev.slug,
        "description": ev.description,
        "max_team_size": ev.max_team_size,
        "status": ev.status,
    }


@app.patch("/events/{event_id}")
def update_event(
    event_id: str,
    body: UpdateEventReq,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ev = db.get(Event, event_id)
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")
    if body.name is not None:
        ev.name = body.name
    if body.description is not None:
        ev.description = body.description
    if body.status is not None:
        ev.status = body.status
    _audit(db, admin.id, "EVENT_UPDATED", ev.id, f"Status={ev.status}")
    db.commit()
    return {"id": ev.id, "name": ev.name, "slug": ev.slug, "status": ev.status}


@app.post("/events/{event_id}/register")
def register_event(event_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ev = db.get(Event, event_id)
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")
    existing = db.scalar(
        select(EventRegistration).where(EventRegistration.event_id == event_id, EventRegistration.user_id == user.id)
    )
    if existing:
        return {"status": "already_registered", "registration_id": existing.id}
    reg = EventRegistration(event_id=event_id, user_id=user.id)
    db.add(reg)
    db.commit()
    db.refresh(reg)
    return {"status": "registered", "registration_id": reg.id}


def _run_generation_job_background(job_id: str) -> None:
    """Execute a generation job on its own DB session after the HTTP response is sent."""
    # Resolve SessionLocal through the module so runtime reconfiguration
    # (e.g. tests swapping the engine) is always honored.
    db = _database.SessionLocal()
    try:
        execute_generation_job(db, job_id)
    except Exception as exc:
        # execute_generation_job already records failures; this guards against
        # crashes before the job row is touched so it never stays "queued" forever.
        try:
            db.rollback()
            job = db.get(GenerationJob, job_id)
            if job and job.status not in ("completed", "failed"):
                job.status = "failed"
                job.error_message = str(exc)
                db.commit()
        except Exception:
            db.rollback()
    finally:
        db.close()


def _enqueue_generation_job_rq(job_id: str) -> None:
    from redis import Redis
    from rq import Queue

    connection = Redis.from_url(settings.redis_url)
    try:
        Queue(connection=connection).enqueue(
            execute_generation_job_by_id,
            job_id,
            job_timeout=900,
            result_ttl=3600,
        )
    finally:
        connection.close()


@app.post("/admin/generate", status_code=202)
def admin_generate(
    body: GenerateReq,
    background_tasks: BackgroundTasks,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if not db.get(Event, body.event_id):
        raise HTTPException(status_code=404, detail="Event not found")
    job = GenerationJob(
        event_id=body.event_id,
        created_by=admin.id,
        request_payload=body.model_dump(),
        status="queued",
    )
    db.add(job)
    db.flush()
    _audit(db, admin.id, "GENERATION_QUEUED", job.id, f"Category={body.category} Count={body.count}")
    db.commit()
    db.refresh(job)
    # Generation runs LLM/CPU-heavy work; never block the request on it.
    # Clients poll GET /admin/jobs/{job_id} for completion.
    if settings.generation_queue_backend == "rq":
        try:
            _enqueue_generation_job_rq(job.id)
        except Exception:
            logger.exception("Failed to enqueue generation job %s", job.id)
            job.status = "failed"
            job.error_message = "Generation queue unavailable"
            db.commit()
            raise HTTPException(
                status_code=503,
                detail="Generation queue is unavailable. Check REDIS_URL and the RQ worker.",
            )
    else:
        background_tasks.add_task(_run_generation_job_background, job.id)
    return {"job_id": job.id, "status": job.status, "challenge_ids": job.generated_challenge_ids}


@app.get("/admin/jobs/{job_id}")
def get_job(job_id: str, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    job = db.get(GenerationJob, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return {
        "job_id": job.id,
        "status": job.status,
        "challenge_ids": job.generated_challenge_ids,
        "error": job.error_message,
    }


@app.get("/admin/checks/{challenge_id}")
def get_checks(challenge_id: str, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    qc = db.scalar(select(QualityCheck).where(QualityCheck.challenge_id == challenge_id))
    if not qc:
        raise HTTPException(status_code=404, detail="Quality report not found")
    return qc.report_json


@app.post("/admin/publish/{challenge_id}")
def publish_challenge(challenge_id: str, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    ch = db.get(Challenge, challenge_id)
    if not ch:
        raise HTTPException(status_code=404, detail="Challenge not found")
    qc = db.scalar(select(QualityCheck).where(QualityCheck.challenge_id == challenge_id))
    if not qc or not qc.report_json.get("correctness", {}).get("passed") or not qc.report_json.get("solvability", {}).get("passed"):
        raise HTTPException(status_code=400, detail="Cannot publish challenge with failed hard gates")
    ch.status = "approved"
    img = db.scalar(select(DockerImage).where(DockerImage.challenge_id == challenge_id))
    if img:
        img.approved = True
    _audit(db, admin.id, "CHALLENGE_PUBLISHED", challenge_id, f"Published {ch.title}")
    db.commit()
    return {"challenge_id": ch.id, "status": ch.status}


@app.post("/admin/reject/{challenge_id}")
def reject_challenge(challenge_id: str, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    ch = db.get(Challenge, challenge_id)
    if not ch:
        raise HTTPException(status_code=404, detail="Challenge not found")
    ch.status = "rejected"
    _audit(db, admin.id, "CHALLENGE_REJECTED", challenge_id, f"Rejected {ch.title}")
    db.commit()
    return {"challenge_id": ch.id, "status": ch.status}


@app.get("/admin/templates")
def list_admin_templates(admin: User = Depends(require_admin)):
    _ = admin
    catalog = discover_templates(Path(settings.templates_dir))
    return [
        {
            "id": t.id,
            "category": t.category,
            "delivery": t.delivery,
            "version": t.version,
            "status": t.status,
            "difficulties": t.difficulties,
            "themes": t.themes,
            "description": t.spec.get("description", ""),
        }
        for t in catalog
    ]


@app.get("/admin/events/{event_id}/challenges")
def list_admin_event_challenges(
    event_id: str,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    _ = admin
    if not db.get(Event, event_id):
        raise HTTPException(status_code=404, detail="Event not found")
    rows = db.scalars(select(Challenge).where(Challenge.event_id == event_id)).all()
    out: list[dict[str, Any]] = []
    for ch in rows:
        qc = db.scalar(select(QualityCheck).where(QualityCheck.challenge_id == ch.id))
        dp = db.scalar(select(DifficultyPrediction).where(DifficultyPrediction.challenge_id == ch.id))
        dr = db.get(DesignRecord, ch.design_id)
        hints = db.scalars(
            select(ChallengeHint).where(ChallengeHint.challenge_id == ch.id).order_by(ChallengeHint.level)
        ).all()
        art_dir = Path(ch.file_path) if ch.file_path else Path(settings.artifacts_dir) / "challenges" / ch.id
        out.append(
            {
                "id": ch.id,
                "event_id": ch.event_id,
                "template_id": ch.template_id,
                "title": ch.title,
                "description": ch.description,
                "category": ch.category,
                "delivery": ch.delivery,
                "difficulty": ch.difficulty,
                "points": ch.points,
                "status": ch.status,
                "image_digest": ch.image_digest,
                "created_at": ch.created_at.isoformat(),
                "design": {
                    "seed": dr.seed if dr else None,
                    "source": dr.source if dr else None,
                    "design_hash": dr.design_hash if dr else None,
                    "design_json": dr.design_json if dr else {},
                },
                "quality_report": qc.report_json if qc else None,
                "difficulty_prediction": {
                    "predicted_level": dp.predicted_level,
                    "rule_version": dp.rule_version,
                    "features": dp.features_json,
                }
                if dp
                else None,
                "hints": [
                    {"level": h.level, "content": h.content, "penalty_points": h.penalty_points} for h in hints
                ],
                "artifacts": _inspect_artifact_files(art_dir, exclude_dbs=True),
            }
        )
    return out


@app.patch("/admin/challenges/{challenge_id}")
def update_admin_challenge(
    challenge_id: str,
    body: UpdateChallengeReq,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ch = db.get(Challenge, challenge_id)
    if not ch:
        raise HTTPException(status_code=404, detail="Challenge not found")
    if body.title is not None:
        ch.title = body.title
    if body.description is not None:
        ch.description = body.description
    if body.difficulty is not None:
        ch.difficulty = body.difficulty
    if body.points is not None:
        ch.points = body.points
    _audit(db, admin.id, "CHALLENGE_UPDATED", ch.id, f"Updated {ch.title}")
    db.commit()
    return {"id": ch.id, "title": ch.title, "difficulty": ch.difficulty, "points": ch.points}


@app.get("/admin/events/{event_id}/instances")
def list_admin_event_instances(
    event_id: str,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    _ = admin
    rows = db.scalars(select(ChallengeInstance).where(ChallengeInstance.event_id == event_id)).all()
    return [
        {
            "id": i.id,
            "event_id": i.event_id,
            "challenge_id": i.challenge_id,
            "team_id": i.team_id,
            "container_id": i.container_id,
            "access_url": i.access_url,
            "status": i.status,
            "expires_at": i.expires_at.isoformat(),
        }
        for i in rows
    ]


@app.get("/admin/events/{event_id}/submissions")
def list_admin_event_submissions(
    event_id: str,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    _ = admin
    rows = db.scalars(
        select(Submission).where(Submission.event_id == event_id).order_by(Submission.submitted_at.desc())
    ).all()
    return [
        {
            "id": s.id,
            "challenge_id": s.challenge_id,
            "user_id": s.user_id,
            "team_id": s.team_id,
            "is_correct": s.is_correct,
            "points_awarded": s.points_awarded,
            "submitted_at": s.submitted_at.isoformat(),
        }
        for s in rows
    ]


@app.post("/admin/challenges/{challenge_id}/disable")
def disable_challenge(challenge_id: str, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    ch = db.get(Challenge, challenge_id)
    if not ch:
        raise HTTPException(status_code=404, detail="Challenge not found")
    ch.status = "disabled"
    _audit(db, admin.id, "CHALLENGE_DISABLED", challenge_id, f"Disabled {ch.title}")
    db.commit()
    return {"challenge_id": ch.id, "status": ch.status}


@app.post("/teams", status_code=201)
def create_team(body: TeamCreateReq, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    invite = secrets.token_hex(4).upper()
    team = Team(event_id=body.event_id, name=body.name, invite_code=invite, captain_id=user.id)
    db.add(team)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Team name already taken in this event")
    db.add(TeamMember(team_id=team.id, user_id=user.id, role="captain"))
    reg = db.scalar(select(EventRegistration).where(EventRegistration.event_id == body.event_id, EventRegistration.user_id == user.id))
    if reg:
        reg.team_id = team.id
    else:
        db.add(EventRegistration(event_id=body.event_id, user_id=user.id, team_id=team.id))
    db.commit()
    return {"id": team.id, "name": team.name, "invite_code": team.invite_code}


@app.post("/teams/{team_id}/join")
def join_team(team_id: str, body: TeamJoinReq, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    team = db.get(Team, team_id)
    if not team or team.invite_code != body.invite_code.strip().upper():
        raise HTTPException(status_code=400, detail="Invalid team or invite code")
    ev = db.get(Event, team.event_id)
    count = db.scalar(select(func.count()).select_from(TeamMember).where(TeamMember.team_id == team.id)) or 0
    if ev and count >= ev.max_team_size:
        raise HTTPException(status_code=400, detail="Team is full")
    if not db.scalar(select(TeamMember).where(TeamMember.team_id == team.id, TeamMember.user_id == user.id)):
        db.add(TeamMember(team_id=team.id, user_id=user.id, role="member"))
    reg = db.scalar(select(EventRegistration).where(EventRegistration.event_id == team.event_id, EventRegistration.user_id == user.id))
    if reg:
        reg.team_id = team.id
    else:
        db.add(EventRegistration(event_id=team.event_id, user_id=user.id, team_id=team.id))
    db.commit()
    return {"status": "joined", "team_id": team.id}


@app.get("/events/{event_id}/challenges")
def list_event_challenges(event_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_event_registration(db, event_id, user)
    team_id, _ = _resolve_team_for_user(db, event_id, user.id)
    solved_ids = {
        sc.challenge_id
        for sc in db.scalars(select(Score).where(Score.event_id == event_id, Score.team_id == team_id)).all()
    }
    rows = db.scalars(select(Challenge).where(Challenge.event_id == event_id, Challenge.status == "approved")).all()
    return [
        {
            "id": c.id,
            "event_id": c.event_id,
            "template_id": c.template_id,
            "title": c.title,
            "description": c.description,
            "category": c.category,
            "delivery": c.delivery,
            "difficulty": c.difficulty,
            "points": c.points,
            "solved": c.id in solved_ids,
        }
        for c in rows
    ]


@app.get("/challenges/{challenge_id}")
def get_challenge(challenge_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ch = db.get(Challenge, challenge_id)
    if not ch or ch.status != "approved":
        raise HTTPException(status_code=404, detail="Challenge not available")
    _require_event_registration(db, ch.event_id, user)
    team_id, _ = _resolve_team_for_user(db, ch.event_id, user.id)
    hints = db.scalars(
        select(ChallengeHint).where(ChallengeHint.challenge_id == ch.id).order_by(ChallengeHint.level)
    ).all()
    unlocked_levels = {
        hu.level
        for hu in db.scalars(
            select(HintUnlock).where(HintUnlock.team_id == team_id, HintUnlock.challenge_id == ch.id)
        ).all()
    }
    active_inst = db.scalar(
        select(ChallengeInstance).where(
            ChallengeInstance.challenge_id == ch.id,
            ChallengeInstance.team_id == team_id,
            ChallengeInstance.status == "running",
        )
    )
    solved = bool(
        db.scalar(select(Score).where(Score.team_id == team_id, Score.challenge_id == ch.id))
    )
    return {
        "id": ch.id,
        "event_id": ch.event_id,
        "template_id": ch.template_id,
        "title": ch.title,
        "description": ch.description,
        "category": ch.category,
        "delivery": ch.delivery,
        "difficulty": ch.difficulty,
        "points": ch.points,
        "solved": solved,
        "hints": [
            {"level": h.level, "penalty_points": h.penalty_points, "unlocked": h.level in unlocked_levels}
            for h in hints
        ],
        "active_instance": {
            "instance_id": active_inst.id,
            "access_url": active_inst.access_url,
            "expires_at": active_inst.expires_at.isoformat(),
        }
        if active_inst
        else None,
    }


@app.get("/challenges/{challenge_id}/artifacts")
def list_player_artifacts(challenge_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Compile and return safe previews of per-team downloadable files (never returns Docker source or raw flag)."""
    ch = db.get(Challenge, challenge_id)
    if not ch or ch.status != "approved":
        raise HTTPException(status_code=404, detail="Challenge not available")
    _require_event_registration(db, ch.event_id, user)
    if ch.delivery != "files":
        return {"files": []}
    design_rec = db.get(DesignRecord, ch.design_id)
    if not design_rec:
        raise HTTPException(status_code=404, detail="Design missing")

    team_id, _ = _resolve_team_for_user(db, ch.event_id, user.id)
    team_flag = _ensure_team_flag(db, team_id, ch.id)
    db.commit()

    catalog = {t.id: t for t in discover_templates(Path(settings.templates_dir))}
    tpl = catalog[ch.template_id]
    out_dir = Path(settings.artifacts_dir) / "team_files" / ch.id / team_id.replace(":", "_")
    compiled = compile_template(tpl.path, design_rec.design_json, team_flag, out_dir, design_rec.seed)
    allowed = set(compiled.get("files", []))
    items = [item for item in _inspect_artifact_files(out_dir, exclude_dbs=True) if item["name"] in allowed]
    return {"files": items}


@app.post("/challenges/{challenge_id}/hints/{level}")
def unlock_hint(challenge_id: str, level: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ch = db.get(Challenge, challenge_id)
    # Never expose hints of unpublished/pending challenges.
    if not ch or ch.status != "approved":
        raise HTTPException(status_code=404, detail="Hint not found")
    _require_event_registration(db, ch.event_id, user)
    hint = db.scalar(
        select(ChallengeHint).where(ChallengeHint.challenge_id == challenge_id, ChallengeHint.level == level)
    )
    if not hint:
        raise HTTPException(status_code=404, detail="Hint not found")

    team_id, _ = _resolve_team_for_user(db, ch.event_id, user.id)
    existing = db.scalar(
        select(HintUnlock).where(
            HintUnlock.team_id == team_id,
            HintUnlock.challenge_id == ch.id,
            HintUnlock.level == level,
        )
    )
    if existing:
        # Already unlocked: no second penalty is charged.
        return {
            "level": hint.level,
            "content": hint.content,
            "penalty_points": hint.penalty_points,
            "already_unlocked": True,
        }

    db.add(
        HintUnlock(
            event_id=ch.event_id,
            challenge_id=ch.id,
            team_id=team_id,
            user_id=user.id,
            level=level,
            penalty_points=hint.penalty_points,
        )
    )
    db.commit()
    SCOREBOARD_CACHE.pop(ch.event_id, None)
    return {
        "level": hint.level,
        "content": hint.content,
        "penalty_points": hint.penalty_points,
        "already_unlocked": False,
    }


def _ensure_team_flag(db: Session, team_id: str, challenge_id: str, instance_id: str | None = None) -> str:
    """Create or retrieve dynamic flag token for (team_id, challenge_id); store SHA-256 digest only."""
    rec = db.scalar(
        select(InstanceFlag).where(InstanceFlag.team_id == team_id, InstanceFlag.challenge_id == challenge_id)
    )
    if rec:
        return make_flag(settings.flag_hmac_secret.encode("utf-8"), team_id, challenge_id, rec.instance_nonce)
    nonce = secrets.token_hex(8)
    flag_val = make_flag(settings.flag_hmac_secret.encode("utf-8"), team_id, challenge_id, nonce)
    db.add(
        InstanceFlag(
            instance_id=instance_id,
            team_id=team_id,
            challenge_id=challenge_id,
            flag_digest=digest_flag(flag_val),
            instance_nonce=nonce,
        )
    )
    db.flush()
    return flag_val


@app.post("/challenges/{challenge_id}/start")
def start_instance(challenge_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ch = db.get(Challenge, challenge_id)
    if not ch or ch.status != "approved":
        raise HTTPException(status_code=404, detail="Challenge not approved")
    _require_event_registration(db, ch.event_id, user)
    team_id, _ = _resolve_team_for_user(db, ch.event_id, user.id)
    now = datetime.now(timezone.utc)
    existing = db.scalar(
        select(ChallengeInstance).where(
            ChallengeInstance.challenge_id == challenge_id,
            ChallengeInstance.team_id == team_id,
            ChallengeInstance.status == "running",
        )
    )
    if existing:
        if existing.expires_at and _ensure_utc(existing.expires_at) <= now:
            # Expired instances are never reused: clean them up and start fresh.
            _stop_dev_process(existing.id)
            _runner_stop_quiet(existing.container_id)
            existing.status = "expired"
            db.commit()
        else:
            # Ensure local dev process is still alive if this is a local URL
            if existing.id in DEV_SUBPROCESSES:
                proc, _port = DEV_SUBPROCESSES[existing.id]
                if proc.poll() is None:
                    return {
                        "instance_id": existing.id,
                        "access_url": existing.access_url,
                        "expires_at": existing.expires_at,
                    }
                DEV_SUBPROCESSES.pop(existing.id, None)
            else:
                return {
                    "instance_id": existing.id,
                    "access_url": existing.access_url,
                    "expires_at": existing.expires_at,
                }
        existing = None

    nonce = secrets.token_hex(8)
    flag_val = _ensure_team_flag(db, team_id, challenge_id)
    exp = now + timedelta(minutes=settings.default_instance_ttl_minutes)
    if settings.demo_mode:
        container_id = f"demo-{nonce[:10]}"
        access_url = f"demo://challenge/{nonce[:10]}"
    else:
        container_id = f"ctr-{nonce[:10]}"
        access_url = f"http://localhost:9000/inst/{nonce[:10]}"
    inst = ChallengeInstance(
        event_id=ch.event_id,
        challenge_id=ch.id,
        team_id=team_id,
        container_id=container_id,
        access_url=access_url,
        instance_nonce=nonce,
        status="running",
        expires_at=exp,
    )

    db.add(inst)
    db.flush()

    design_rec = db.get(DesignRecord, ch.design_id)
    if ch.delivery == "docker" and not settings.demo_mode:
        # Prefer the real restricted runner; only fall back to the local dev
        # subprocess in development. Production never hands out placeholder URLs.
        try:
            _runner_approve_and_start(ch, team_id, flag_val, inst)
        except RunnerUnreachable:
            if settings.app_env != "development":
                raise HTTPException(
                    status_code=503,
                    detail="Docker challenge runner is unreachable. Start the runner service and try again.",
                )
            if design_rec:
                started = _start_dev_web_subprocess(inst.id, ch, design_rec, team_id, flag_val)
                if started:
                    access_url, port = started
                    inst.access_url = access_url
                    inst.container_id = f"dev-flask-{port}"
        except RunnerHTTPError as exc:
            raise HTTPException(
                status_code=502,
                detail=f"Challenge runner refused to start the instance: {exc.detail}",
            )

    db.commit()
    db.refresh(inst)
    return {"instance_id": inst.id, "access_url": inst.access_url, "expires_at": inst.expires_at}


def _runner_approve_and_start(ch: Challenge, team_id: str, flag_val: str, inst: ChallengeInstance) -> None:
    """Approve the challenge digest and start a real container on the runner.

    On success the instance row is updated in place with the runner-assigned
    identifiers (the runner instance id is kept in container_id so later
    stop/extend calls can address it). Raises RunnerUnreachable /
    RunnerHTTPError on failure.
    """
    digest = ch.image_digest
    if not digest:
        raise RunnerHTTPError(400, "challenge has no image digest; build and push its image first")
    _runner_request("/internal/approve-digest", {"image_digest": digest}, timeout=10.0)
    res = _runner_request(
        "/internal/start",
        {
            "image_digest": digest,
            "team_id": team_id,
            "challenge_id": ch.id,
            "flag": flag_val,
            "ttl_minutes": settings.default_instance_ttl_minutes,
        },
        timeout=60.0,
    )
    runner_instance_id = res.get("instance_id")
    if runner_instance_id:
        inst.container_id = str(runner_instance_id)
    if res.get("access_url"):
        inst.access_url = str(res["access_url"])
    if res.get("container_id") and not runner_instance_id:
        inst.container_id = str(res["container_id"])
    expires_epoch = res.get("expires_at")
    if isinstance(expires_epoch, (int, float)):
        inst.expires_at = datetime.fromtimestamp(float(expires_epoch), tz=timezone.utc)


@app.post("/challenges/{challenge_id}/demo-target")
def demo_target(
    challenge_id: str,
    body: DemoTargetReq,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Safe simulated target endpoint; only available when DEMO_MODE=true."""
    if not settings.demo_mode:
        raise HTTPException(status_code=404, detail="Demo mode is not enabled")
    ch = db.get(Challenge, challenge_id)
    if not ch or ch.status != "approved":
        raise HTTPException(status_code=404, detail="Challenge not available")
    _require_event_registration(db, ch.event_id, user)
    team_id, _ = _resolve_team_for_user(db, ch.event_id, user.id)
    if not rate_limiter.check_and_record(
        f"demo-target:{team_id}:{challenge_id}", max_calls=30, window_seconds=60
    ):
        raise HTTPException(status_code=429, detail="Demo target rate limit exceeded")
    inst = db.scalar(
        select(ChallengeInstance)
        .where(
            ChallengeInstance.challenge_id == ch.id,
            ChallengeInstance.team_id == team_id,
            ChallengeInstance.status == "running",
        )
        .order_by(ChallengeInstance.expires_at.desc())
    )
    if not inst or not inst.access_url.startswith("demo://"):
        raise HTTPException(status_code=409, detail="Start the demo challenge instance first")
    if _ensure_utc(inst.expires_at) <= datetime.now(timezone.utc):
        inst.status = "expired"
        db.commit()
        raise HTTPException(status_code=409, detail="Demo instance expired; start it again")

    flag_val = _ensure_team_flag(db, team_id, ch.id, inst.id)
    db.commit()
    success, output = simulate_demo_target(ch.template_id, body.payload)
    return {"success": success, "output": output, "dynamic_flag": flag_val if success else None}


def _assert_instance_access(db: Session, inst: ChallengeInstance, user: User) -> None:
    """Allow only admins and the owning team/solo participant of an instance."""
    if user.role == "admin":
        return
    team_id, _ = _resolve_team_for_user(db, inst.event_id, user.id)
    if inst.team_id == team_id or inst.team_id == f"solo:{user.id}":
        return
    raise HTTPException(status_code=403, detail="Not authorized for this instance")


def _runner_extend_quiet(instance_ref: str, minutes: int, timeout: float = 5.0) -> None:
    """Best-effort runner extend; ignores unknown instances and an offline runner."""
    if not instance_ref or settings.demo_mode or instance_ref.startswith("demo-"):
        return
    try:
        _runner_request("/internal/extend", {"instance_id": instance_ref, "minutes": minutes}, timeout=timeout)
    except Exception:
        pass


@app.post("/instances/{instance_id}/stop")
def stop_instance(instance_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    inst = db.get(ChallengeInstance, instance_id)
    if not inst:
        raise HTTPException(status_code=404, detail="Instance not found")
    _assert_instance_access(db, inst, user)
    _stop_dev_process(inst.id)
    _runner_stop_quiet(inst.container_id)
    inst.status = "stopped"
    db.commit()
    return {"instance_id": inst.id, "status": inst.status}


@app.post("/instances/{instance_id}/extend")
def extend_instance(instance_id: str, body: ExtendReq, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    inst = db.get(ChallengeInstance, instance_id)
    if not inst:
        raise HTTPException(status_code=404, detail="Instance not found")
    _assert_instance_access(db, inst, user)
    inst.expires_at = datetime.now(timezone.utc) + timedelta(minutes=body.minutes)
    _runner_extend_quiet(inst.container_id, body.minutes)
    db.commit()
    return {"instance_id": inst.id, "expires_at": inst.expires_at}


@app.post("/instances/{instance_id}/reset")
def reset_instance(instance_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    inst = db.get(ChallengeInstance, instance_id)
    if not inst:
        raise HTTPException(status_code=404, detail="Instance not found")
    _assert_instance_access(db, inst, user)
    inst.status = "running"
    inst.expires_at = datetime.now(timezone.utc) + timedelta(minutes=settings.default_instance_ttl_minutes)
    # If the runner still knows this instance, refresh its TTL as well; dev-local
    # and placeholder refs are ignored by the runner (404) and skipped here.
    _runner_extend_quiet(inst.container_id, settings.default_instance_ttl_minutes)
    db.commit()
    return {"instance_id": inst.id, "status": inst.status, "expires_at": inst.expires_at}


@app.get("/challenges/{challenge_id}/file")
def download_challenge_file(challenge_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ch = db.get(Challenge, challenge_id)
    if not ch or ch.status != "approved":
        raise HTTPException(status_code=404, detail="Challenge not available")
    _require_event_registration(db, ch.event_id, user)
    design_rec = db.get(DesignRecord, ch.design_id)
    if not design_rec:
        raise HTTPException(status_code=404, detail="Design missing")

    team_id, _ = _resolve_team_for_user(db, ch.event_id, user.id)
    team_flag = _ensure_team_flag(db, team_id, ch.id)
    db.commit()

    catalog = {t.id: t for t in discover_templates(Path(settings.templates_dir))}
    tpl = catalog[ch.template_id]
    out_dir = Path(settings.artifacts_dir) / "team_files" / ch.id / team_id.replace(":", "_")
    compiled = compile_template(tpl.path, design_rec.design_json, team_flag, out_dir, design_rec.seed)

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for fname in compiled.get("files", []):
            fpath = out_dir / fname
            if fpath.exists():
                zf.write(fpath, arcname=fname)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{ch.id}.zip"'},
    )


@app.post("/challenges/{challenge_id}/submit")
def submit_flag(
    challenge_id: str,
    body: SubmitFlagReq,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ch = db.get(Challenge, challenge_id)
    if not ch or ch.status != "approved":
        raise HTTPException(status_code=404, detail="Challenge not available")
    _require_event_registration(db, ch.event_id, user)

    team_id, team_name = _resolve_team_for_user(db, ch.event_id, user.id)
    if not rate_limiter.check_and_record(f"submit:{team_id}:{challenge_id}", max_calls=10, window_seconds=60):
        raise HTTPException(status_code=429, detail="Submission rate limit exceeded")

    flag_rec = db.scalar(
        select(InstanceFlag).where(InstanceFlag.team_id == team_id, InstanceFlag.challenge_id == ch.id)
    )
    is_correct = bool(flag_rec and check_flag(body.flag, flag_rec.flag_digest))

    already_scored = db.scalar(
        select(Score).where(Score.team_id == team_id, Score.challenge_id == ch.id)
    )
    awarded = 0
    if is_correct and not already_scored:
        awarded = ch.points
        db.add(
            Score(
                event_id=ch.event_id,
                team_id=team_id,
                team_name=team_name,
                challenge_id=ch.id,
                points=awarded,
            )
        )
        SCOREBOARD_CACHE.pop(ch.event_id, None)

    db.add(
        Submission(
            event_id=ch.event_id,
            challenge_id=ch.id,
            user_id=user.id,
            team_id=team_id,
            flag_digest=digest_flag(body.flag.strip()),
            is_correct=is_correct,
            points_awarded=awarded,
        )
    )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        return {"correct": True, "already_solved": True, "points_awarded": 0}

    return {"correct": is_correct, "already_solved": bool(already_scored), "points_awarded": awarded}


@app.get("/scoreboard/{event_id}")
def scoreboard(event_id: str, db: Session = Depends(get_db)):
    cached = SCOREBOARD_CACHE.get(event_id)
    now = time.monotonic()
    if cached and now - cached[0] < 5.0:
        return cached[1]

    rows = db.scalars(select(Score).where(Score.event_id == event_id)).all()
    hint_rows = db.scalars(select(HintUnlock).where(HintUnlock.event_id == event_id)).all()
    agg: dict[str, dict[str, Any]] = {}
    for sc in rows:
        entry = agg.setdefault(
            sc.team_id,
            {
                "team_id": sc.team_id,
                "team_name": sc.team_name,
                "solved": 0,
                "points": 0,
                "hint_penalty": 0,
                "last_solve": sc.awarded_at.isoformat(),
            },
        )
        entry["solved"] += 1
        entry["points"] += sc.points
        entry["last_solve"] = max(entry["last_solve"], sc.awarded_at.isoformat())

    # Deduct recorded hint penalties from each team's net score.
    for hu in hint_rows:
        entry = agg.get(hu.team_id)
        if entry is None:
            continue
        entry["hint_penalty"] += hu.penalty_points
    for entry in agg.values():
        entry["points"] -= entry["hint_penalty"]

    board = sorted(agg.values(), key=lambda x: (-x["points"], x["last_solve"]))
    SCOREBOARD_CACHE[event_id] = (now, board)
    return board

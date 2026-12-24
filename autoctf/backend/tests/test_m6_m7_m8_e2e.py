"""Backend API, Security, Runner, and End-to-End tests (M6, M7, M8)."""

from __future__ import annotations

import hashlib
import hmac
import io
import json
import zipfile
from pathlib import Path

from app.config import settings
from app.main import app
from app.security import rate_limiter
from fastapi.testclient import TestClient

from runner.app import APPROVED_DIGESTS, RUNNER_SERVICE_KEY
from runner.app import app as runner_app


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _wait_for_job(client, job_id: str, token: str, timeout_s: float = 120.0) -> dict:
    """Poll GET /admin/jobs/{job_id} until the async generation job finishes."""
    import time

    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        r = client.get(f"/admin/jobs/{job_id}", headers=_auth(token))
        assert r.status_code == 200
        data = r.json()
        if data["status"] in ("completed", "failed"):
            return data
        time.sleep(0.2)
    raise AssertionError(f"Job {job_id} did not finish within {timeout_s}s")


def test_m6_m8_full_http_e2e_flow(tmp_path: Path, monkeypatch):
    # Isolate SQLite DB and artifacts per test run
    db_file = tmp_path / "e2e.db"
    monkeypatch.setattr(settings, "database_url", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setattr(settings, "artifacts_dir", str(tmp_path / "artifacts"))
    import app.database as db_mod
    import app.main as main_mod
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    eng = create_engine(settings.database_url, connect_args={"check_same_thread": False}, future=True)
    db_mod.engine = eng
    db_mod.SessionLocal = sessionmaker(bind=eng, autoflush=False, autocommit=False, expire_on_commit=False)
    db_mod.Base.metadata.create_all(bind=eng)
    main_mod.SCOREBOARD_CACHE.clear()
    rate_limiter.reset()

    with TestClient(app) as client:
        # 1. Public registration must NOT allow admin accounts
        r_admin_denied = client.post("/auth/register", json={
            "full_name": "Rogue Admin",
            "email": "admin_e2e@autoctf.io",
            "password": "StrongPassword123!",
            "role": "admin",
        })
        assert r_admin_denied.status_code == 403

        # Admin account is seeded directly in the database (bootstrap path)
        from app.models.db import User as UserModel
        from app.security import hash_password as hp
        seed_session = db_mod.SessionLocal()
        seed_session.add(UserModel(
            full_name="Admin User",
            email="admin_e2e@autoctf.io",
            password_hash=hp("StrongPassword123!"),
            role="admin",
        ))
        seed_session.commit()
        seed_session.close()

        r_admin = client.post("/auth/login", json={
            "email": "admin_e2e@autoctf.io",
            "password": "StrongPassword123!",
        })
        assert r_admin.status_code == 200
        assert r_admin.json()["role"] == "admin"
        admin_tok = r_admin.json()["access_token"]

        r_p1 = client.post("/auth/register", json={
            "full_name": "Player One",
            "email": "p1_e2e@autoctf.io",
            "password": "StrongPassword123!",
            "role": "player",
        })
        assert r_p1.status_code == 201
        p1_tok = r_p1.json()["access_token"]

        r_p2 = client.post("/auth/register", json={
            "full_name": "Player Two",
            "email": "p2_e2e@autoctf.io",
            "password": "StrongPassword123!",
            "role": "player",
        })
        assert r_p2.status_code == 201
        p2_tok = r_p2.json()["access_token"]

        # Role enforcement: player cannot create event
        r_forbid = client.post(
            "/events",
            json={"name": "Nope", "slug": "nope"},
            headers=_auth(p1_tok),
        )
        assert r_forbid.status_code == 403

        # 2. Admin creates event
        r_ev = client.post(
            "/events",
            json={"name": "E2E Arena", "slug": "e2e-arena", "description": "Full E2E test", "max_team_size": 4},
            headers=_auth(admin_tok),
        )
        assert r_ev.status_code == 201
        event_id = r_ev.json()["id"]

        # 3. Admin generates Crypto & Web challenges (async job + polling contract)
        r_gen_crypto = client.post(
            "/admin/generate",
            json={"event_id": event_id, "category": "crypto", "challenge_type": "layered", "difficulty": "easy", "theme": "hospital", "count": 1, "seed": 7},
            headers=_auth(admin_tok),
        )
        assert r_gen_crypto.status_code == 202
        crypto_job = _wait_for_job(client, r_gen_crypto.json()["job_id"], admin_tok)
        assert crypto_job["status"] == "completed", crypto_job.get("error")
        crypto_id = crypto_job["challenge_ids"][0]

        r_gen_web = client.post(
            "/admin/generate",
            json={"event_id": event_id, "category": "web", "challenge_type": "sqli", "difficulty": "easy", "theme": "hospital", "count": 1, "seed": 11},
            headers=_auth(admin_tok),
        )
        assert r_gen_web.status_code == 202
        web_job = _wait_for_job(client, r_gen_web.json()["job_id"], admin_tok)
        assert web_job["status"] == "completed", web_job.get("error")
        web_id = web_job["challenge_ids"][0]

        # Generation count bounds are enforced
        r_bad_count = client.post(
            "/admin/generate",
            json={"event_id": event_id, "category": "web", "difficulty": "easy", "count": 0},
            headers=_auth(admin_tok),
        )
        assert r_bad_count.status_code == 422
        r_big_count = client.post(
            "/admin/generate",
            json={"event_id": event_id, "category": "web", "difficulty": "easy", "count": 500},
            headers=_auth(admin_tok),
        )
        assert r_big_count.status_code == 422

        # 4. Inspect QualityReports & Publish
        qr_c = client.get(f"/admin/checks/{crypto_id}", headers=_auth(admin_tok))
        assert qr_c.status_code == 200
        assert qr_c.json()["validation_status"] == "pending_review"
        assert qr_c.json()["solvability"]["passed"] is True

        assert client.post(f"/admin/publish/{crypto_id}", headers=_auth(admin_tok)).status_code == 200
        assert client.post(f"/admin/publish/{web_id}", headers=_auth(admin_tok)).status_code == 200

        # 4b. Unregistered players cannot access challenges, hints, or instances
        r_unreg_list = client.get(f"/events/{event_id}/challenges", headers=_auth(p1_tok))
        assert r_unreg_list.status_code == 403
        r_unreg_detail = client.get(f"/challenges/{crypto_id}", headers=_auth(p1_tok))
        assert r_unreg_detail.status_code == 403
        r_unreg_hint = client.post(f"/challenges/{crypto_id}/hints/1", headers=_auth(p1_tok))
        assert r_unreg_hint.status_code == 403
        r_unreg_start = client.post(f"/challenges/{web_id}/start", headers=_auth(p1_tok))
        assert r_unreg_start.status_code == 403

        # 5. Players register & create separate teams
        assert client.post(f"/events/{event_id}/register", headers=_auth(p1_tok)).status_code == 200
        assert client.post(f"/events/{event_id}/register", headers=_auth(p2_tok)).status_code == 200

        t1 = client.post("/teams", json={"event_id": event_id, "name": "Alpha"}, headers=_auth(p1_tok))
        t2 = client.post("/teams", json={"event_id": event_id, "name": "Beta"}, headers=_auth(p2_tok))
        assert t1.status_code == 201 and t2.status_code == 201

        # 6. List challenges & unlock hint
        ch_list = client.get(f"/events/{event_id}/challenges", headers=_auth(p1_tok)).json()
        assert len(ch_list) == 2
        hint_res = client.post(f"/challenges/{crypto_id}/hints/1", headers=_auth(p1_tok))
        assert hint_res.status_code == 200

        # 7. Per-team artifact download & local solve for Crypto
        f1_zip = client.get(f"/challenges/{crypto_id}/file", headers=_auth(p1_tok))
        f2_zip = client.get(f"/challenges/{crypto_id}/file", headers=_auth(p2_tok))
        assert f1_zip.status_code == 200 and f2_zip.status_code == 200

        with zipfile.ZipFile(io.BytesIO(f1_zip.content)) as z1:
            ct1 = z1.read("challenge.txt").decode("utf-8")
        with zipfile.ZipFile(io.BytesIO(f2_zip.content)) as z2:
            ct2 = z2.read("challenge.txt").decode("utf-8")
        # Different teams must receive different ciphertexts!
        assert ct1 != ct2

        # Solve Team Alpha's artifact using the stored design
        from autoctf_factory.compiler import solve_template
        design_file = next((tmp_path / "artifacts" / "designs").glob(f"{crypto_id}.json"))
        design_json = json.loads(design_file.read_text(encoding="utf-8"))
        solve_dir = tmp_path / "solve_extract"
        solve_dir.mkdir()
        (solve_dir / "challenge.txt").write_text(ct1, encoding="utf-8")
        recovered_flag_p1, _ = solve_template(Path(settings.templates_dir) / "crypto" / "layered_cipher", solve_dir, design_json)

        # Cross-team flag rejection: Team Beta submitting Team Alpha's flag must fail!
        cross_sub = client.post(
            f"/challenges/{crypto_id}/submit",
            json={"flag": recovered_flag_p1},
            headers=_auth(p2_tok),
        )
        assert cross_sub.status_code == 200
        assert cross_sub.json()["correct"] is False
        assert cross_sub.json()["points_awarded"] == 0

        # Team Alpha submits correct flag -> points awarded
        good_sub = client.post(
            f"/challenges/{crypto_id}/submit",
            json={"flag": recovered_flag_p1},
            headers=_auth(p1_tok),
        )
        assert good_sub.status_code == 200
        assert good_sub.json()["correct"] is True
        assert good_sub.json()["points_awarded"] == 100

        # Duplicate solve prevention -> second award is 0
        dup_sub = client.post(
            f"/challenges/{crypto_id}/submit",
            json={"flag": recovered_flag_p1},
            headers=_auth(p1_tok),
        )
        assert dup_sub.json()["already_solved"] is True
        assert dup_sub.json()["points_awarded"] == 0

        # Scoreboard shows Alpha with 100 pts
        board = client.get(f"/scoreboard/{event_id}").json()
        assert board[0]["team_name"] == "Alpha"
        assert board[0]["points"] == 100

        # Hint unlocks are recorded once and their penalties hit the scoreboard
        det = client.get(f"/challenges/{crypto_id}", headers=_auth(p1_tok)).json()
        penalized = [h for h in det["hints"] if h["penalty_points"] > 0]
        assert penalized, "generated challenge should expose at least one penalized hint"
        lvl = penalized[0]["level"]
        pen = penalized[0]["penalty_points"]
        h1 = client.post(f"/challenges/{crypto_id}/hints/{lvl}", headers=_auth(p1_tok))
        assert h1.status_code == 200
        assert h1.json()["penalty_points"] == pen
        assert h1.json()["already_unlocked"] is False
        h2 = client.post(f"/challenges/{crypto_id}/hints/{lvl}", headers=_auth(p1_tok))
        assert h2.status_code == 200
        assert h2.json()["already_unlocked"] is True
        board2 = client.get(f"/scoreboard/{event_id}").json()
        assert board2[0]["points"] == 100 - pen
        assert board2[0]["hint_penalty"] == pen

        # Instance lifecycle endpoints
        inst = client.post(f"/challenges/{web_id}/start", headers=_auth(p1_tok)).json()
        assert "instance_id" in inst
        assert client.post(f"/instances/{inst['instance_id']}/extend", json={"minutes": 20}, headers=_auth(p1_tok)).status_code == 200

        # Cross-team instance access must be denied (Team Beta cannot touch Team Alpha's instance)
        assert client.post(f"/instances/{inst['instance_id']}/extend", json={"minutes": 20}, headers=_auth(p2_tok)).status_code == 403
        assert client.post(f"/instances/{inst['instance_id']}/stop", headers=_auth(p2_tok)).status_code == 403
        assert client.post(f"/instances/{inst['instance_id']}/reset", headers=_auth(p2_tok)).status_code == 403
        # Unauthenticated access must be denied
        assert client.post(f"/instances/{inst['instance_id']}/stop").status_code == 401

        # Extension bounds are enforced (max 120 minutes)
        assert client.post(f"/instances/{inst['instance_id']}/extend", json={"minutes": 100000}, headers=_auth(p1_tok)).status_code == 422
        assert client.post(f"/instances/{inst['instance_id']}/extend", json={"minutes": 0}, headers=_auth(p1_tok)).status_code == 422

        # Owner can still stop their own instance
        assert client.post(f"/instances/{inst['instance_id']}/stop", headers=_auth(p1_tok)).status_code == 200

        # Expired running instances must never be reused: a fresh instance is issued
        # and the stale row is marked expired.
        from datetime import datetime, timedelta, timezone

        from app.models.db import ChallengeInstance as CI

        s = db_mod.SessionLocal()
        stale = s.get(CI, inst["instance_id"])
        stale.status = "running"
        stale.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        s.commit()
        s.close()

        inst2 = client.post(f"/challenges/{web_id}/start", headers=_auth(p1_tok)).json()
        assert inst2["instance_id"] != inst["instance_id"]
        s = db_mod.SessionLocal()
        assert s.get(CI, inst["instance_id"]).status == "expired"
        s.close()

        # The periodic reaper sweep marks overdue running instances as expired
        from app.main import _reap_expired_instances

        s = db_mod.SessionLocal()
        row2 = s.get(CI, inst2["instance_id"])
        row2.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        s.commit()
        s.close()

        _reap_expired_instances()
        s = db_mod.SessionLocal()
        assert s.get(CI, inst2["instance_id"]).status == "expired"
        s.close()

        # Rate limit check on Team Beta submissions (max 10/min)
        for _ in range(9):
            client.post(f"/challenges/{crypto_id}/submit", json={"flag": "CTF{bad}"}, headers=_auth(p2_tok))
        rl_resp = client.post(f"/challenges/{crypto_id}/submit", json={"flag": "CTF{bad}"}, headers=_auth(p2_tok))
        assert rl_resp.status_code == 429


def test_auth_registration_restriction_and_admin_user_creation(tmp_path: Path, monkeypatch):
    db_file = tmp_path / "authz.db"
    monkeypatch.setattr(settings, "database_url", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setattr(settings, "artifacts_dir", str(tmp_path / "artifacts"))
    import app.database as db_mod
    from app.security import hash_password
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    eng = create_engine(settings.database_url, connect_args={"check_same_thread": False}, future=True)
    db_mod.engine = eng
    db_mod.SessionLocal = sessionmaker(bind=eng, autoflush=False, autocommit=False, expire_on_commit=False)
    db_mod.Base.metadata.create_all(bind=eng)
    rate_limiter.reset()

    with TestClient(app) as client:
        # Public registration rejects admin role
        r = client.post("/auth/register", json={
            "full_name": "Rogue", "email": "rogue@y.io", "password": "password123", "role": "admin",
        })
        assert r.status_code == 403

        # Short passwords are rejected
        r = client.post("/auth/register", json={
            "full_name": "Short", "email": "short@y.io", "password": "short", "role": "player",
        })
        assert r.status_code == 400

        # Player registration works
        r = client.post("/auth/register", json={
            "full_name": "P", "email": "p@y.io", "password": "password123", "role": "player",
        })
        assert r.status_code == 201
        assert r.json()["role"] == "player"
        p_tok = r.json()["access_token"]

        # Unauthenticated user creation is rejected
        r = client.post("/admin/users", json={
            "full_name": "A", "email": "a@y.io", "password": "password123", "role": "admin",
        })
        assert r.status_code == 401

        # Players cannot create users
        r = client.post("/admin/users", json={
            "full_name": "A", "email": "a@y.io", "password": "password123", "role": "admin",
        }, headers=_auth(p_tok))
        assert r.status_code == 403

        # Seed an admin directly (bootstrap path), then admins can create users
        from app.models.db import User as UserModel
        s = db_mod.SessionLocal()
        s.add(UserModel(full_name="A", email="a@y.io", password_hash=hash_password("password123"), role="admin"))
        s.commit()
        s.close()

        r = client.post("/auth/login", json={"email": "a@y.io", "password": "password123"})
        assert r.status_code == 200
        assert r.json()["role"] == "admin"
        a_tok = r.json()["access_token"]

        r = client.post("/admin/users", json={
            "full_name": "A2", "email": "a2@y.io", "password": "password123", "role": "admin",
        }, headers=_auth(a_tok))
        assert r.status_code == 201
        assert r.json()["role"] == "admin"


def test_docker_start_requires_runner_in_production(tmp_path: Path, monkeypatch):
    """Production must never hand out placeholder instance URLs when the runner is down."""
    db_file = tmp_path / "prod.db"
    monkeypatch.setattr(settings, "database_url", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setattr(settings, "artifacts_dir", str(tmp_path / "artifacts"))
    monkeypatch.setattr(settings, "app_env", "production")
    import app.database as db_mod
    from app.models.db import Challenge as ChallengeModel
    from app.models.db import DesignRecord as DesignModel
    from app.models.db import Event as EventModel
    from app.models.db import EventRegistration as EventRegistrationModel
    from app.models.db import User as UserModel
    from app.security import hash_password
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    eng = create_engine(settings.database_url, connect_args={"check_same_thread": False}, future=True)
    db_mod.engine = eng
    db_mod.SessionLocal = sessionmaker(bind=eng, autoflush=False, autocommit=False, expire_on_commit=False)
    db_mod.Base.metadata.create_all(bind=eng)
    rate_limiter.reset()

    with TestClient(app) as client:
        s = db_mod.SessionLocal()
        s.add(UserModel(id="usr-p1", full_name="P", email="p@prod.io", password_hash=hash_password("password123"), role="player"))
        s.add(EventModel(id="ev-prod", organizer_id="usr-p1", name="E", slug="e-prod", description="", max_team_size=4))
        s.add(EventRegistrationModel(event_id="ev-prod", user_id="usr-p1"))
        s.add(DesignModel(id="des-prod", template_id="web_sqli", template_version="1", seed=1, source="mock_llm", design_hash="0" * 64, design_json={}))
        s.add(ChallengeModel(
            id="chl-prod", event_id="ev-prod", design_id="des-prod", template_id="web_sqli",
            title="T", description="D", category="web", delivery="docker", difficulty="easy",
            points=100, status="approved", image_digest="sha256:" + "a" * 64,
        ))
        s.commit()
        s.close()

        r = client.post("/auth/login", json={"email": "p@prod.io", "password": "password123"})
        assert r.status_code == 200
        tok = r.json()["access_token"]

        # The runner is not running: production must refuse instead of returning
        # an inaccessible placeholder URL.
        r = client.post("/challenges/chl-prod/start", headers=_auth(tok))
        assert r.status_code == 503
        assert "runner" in r.json()["detail"].lower()


def test_m7_runner_signature_and_digest_allowlist():
    APPROVED_DIGESTS.clear()
    with TestClient(runner_app) as rc:
        assert rc.get("/healthz").status_code == 200

        payload = {"image_digest": "sha256:unapproved123", "team_id": "t1", "challenge_id": "c1", "flag": "CTF{test}", "ttl_minutes": 30}
        raw = json.dumps(payload).encode("utf-8")
        # Missing signature -> 401
        assert rc.post("/internal/start", content=raw, headers={"Content-Type": "application/json"}).status_code == 401

        # Signed request with unapproved digest -> 403
        sig = hmac.new(RUNNER_SERVICE_KEY.encode("utf-8"), raw, hashlib.sha256).hexdigest()
        r_unapproved = rc.post(
            "/internal/start",
            content=raw,
            headers={"Content-Type": "application/json", "x-runner-signature": sig},
        )
        assert r_unapproved.status_code == 403

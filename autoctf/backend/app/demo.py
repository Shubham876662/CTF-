"""Safe public demo helpers: simulated web targets and starter content."""

from __future__ import annotations

import logging
import re
import secrets
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import settings
from .models import Challenge, DockerImage, Event, GenerationJob, User
from .security import hash_password
from .workers.jobs import execute_generation_job

logger = logging.getLogger(__name__)

DEMO_EVENT_SLUG = "public-demo"
DEMO_SPECS = [
    {"category": "web", "challenge_type": "sqli", "difficulty": "easy", "theme": "hospital", "count": 1, "seed": 21},
    {"category": "web", "challenge_type": "idor", "difficulty": "medium", "theme": "school", "count": 1, "seed": 22},
    {"category": "crypto", "challenge_type": "layered", "difficulty": "easy", "theme": "hospital", "count": 1, "seed": 23},
    {"category": "crypto", "challenge_type": "rsa", "difficulty": "medium", "theme": "bank", "count": 1, "seed": 24},
    {"category": "misc", "challenge_type": "encoding", "difficulty": "easy", "theme": "library", "count": 1, "seed": 25},
    {"category": "forensics", "challenge_type": "logs", "difficulty": "medium", "theme": "ecommerce", "count": 1, "seed": 26},
]


def _looks_like_sqli_bypass(value: str) -> bool:
    lowered = value.lower()
    has_boolean = bool(re.search(r"['\"]\s*(or|and)\s+", lowered)) or " or 1=1" in lowered
    has_truthy = any(token in lowered for token in ("1=1", "true", "'a'='a'", '"a"="a"', "--", "#"))
    return has_boolean and has_truthy


def simulate_demo_target(template_id: str, payload: dict[str, Any]) -> tuple[bool, str]:
    """Evaluate a simulated target probe without Docker or subprocess execution."""
    tid = (template_id or "").lower()

    if "sqli_login" in tid:
        username = str(payload.get("username") or payload.get("email") or "")
        if _looks_like_sqli_bypass(username):
            return (
                True,
                (
                    f"SQL query executed: SELECT * FROM users WHERE username = '{username}'\n"
                    "Authenticated as administrator. Dynamic flag retrieved:"
                ),
            )
        return False, f"401 Unauthorized — query returned no rows for username={username!r}."

    if "sqli_union_search" in tid:
        query = str(payload.get("query") or payload.get("q") or "")
        lowered = query.lower()
        if "union" in lowered and "select" in lowered:
            return (
                True,
                (
                    f"Search query accepted: {query}\n"
                    "UNION SELECT leaked the protected record. Dynamic flag retrieved:"
                ),
            )
        return False, f"200 OK — 0 results for search={query!r}."

    if "idor" in tid:
        record_id = str(
            payload.get("note_id") or payload.get("invoice_id") or payload.get("id") or ""
        ).strip()
        if record_id in {"1", "1001", "1000", "admin"}:
            return (
                True,
                (
                    f"200 OK — confidential admin record #{record_id} returned.\n"
                    "Dynamic flag retrieved:"
                ),
            )
        return False, f"404 Not Found — record #{record_id or '1042'} is not available."

    if "jwt" in tid:
        token = str(payload.get("token") or payload.get("jwt") or "")
        normalized = re.sub(r"\s+", "", token).lower()
        if token and "admin" in normalized and ("role" in normalized or "sub" in normalized):
            return (
                True,
                (
                    "200 OK — forged token accepted with administrator claims.\n"
                    "Dynamic flag retrieved:"
                ),
            )
        return False, "401 Unauthorized — token does not grant administrator access."

    if payload.get("probe") or payload.get("action"):
        return True, "Simulated challenge endpoint responded successfully. Dynamic flag retrieved:"
    return False, "No exploitable input detected. Adjust your probe and try again."


def seed_public_demo(db: Session) -> None:
    """Create starter approved challenges on an empty demo deployment."""
    if not (settings.demo_mode and settings.demo_seed_on_start):
        return

    event = db.scalar(select(Event).where(Event.slug == DEMO_EVENT_SLUG))
    if event:
        count = db.scalar(
            select(func.count()).select_from(Challenge).where(Challenge.event_id == event.id)
        ) or 0
        if count > 0:
            return

    organizer = db.scalar(select(User).where(User.role == "admin").order_by(User.created_at))
    if not organizer:
        organizer = User(
            full_name="AutoCTF Demo Organizer",
            email="demo-organizer@autoctf.local",
            password_hash=hash_password(secrets.token_urlsafe(32)),
            role="admin",
        )
        db.add(organizer)
        db.flush()

    if not event:
        event = Event(
            organizer_id=organizer.id,
            name="AutoCTF Public Demo",
            slug=DEMO_EVENT_SLUG,
            description="Self-guided public demo challenges generated with MockLLM.",
            status="live",
            max_team_size=4,
        )
        db.add(event)
        db.commit()
        db.refresh(event)

    for spec in DEMO_SPECS:
        job = GenerationJob(
            event_id=event.id,
            created_by=organizer.id,
            request_payload={"event_id": event.id, **spec, "llm_provider": "mock"},
            status="queued",
        )
        db.add(job)
        db.commit()
        db.refresh(job)
        try:
            execute_generation_job(db, job.id)
        except Exception:
            db.rollback()
            logger.exception("Public demo generation failed for %s", spec["challenge_type"])

    challenges = db.scalars(select(Challenge).where(Challenge.event_id == event.id)).all()
    for ch in challenges:
        if ch.status == "pending_review":
            ch.status = "approved"
        if ch.delivery == "docker":
            docker_image = db.scalar(select(DockerImage).where(DockerImage.challenge_id == ch.id))
            if docker_image:
                docker_image.approved = True
    db.commit()
    logger.info("Public demo event ready with %d challenges", len(challenges))

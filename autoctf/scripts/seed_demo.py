"""Seed a complete demo CTF event into the SQLite/PostgreSQL backend DB (M9)."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "factory"))
sys.path.insert(0, str(ROOT / "backend"))

from app.database import SessionLocal, init_db
from app.models import Challenge, Event, GenerationJob, User
from app.security import hash_password
from app.workers.jobs import execute_generation_job
from sqlalchemy import select


def main() -> None:
    init_db()
    with SessionLocal() as db:
        admin = db.scalar(select(User).where(User.email == "admin@autoctf.io"))
        if not admin:
            admin = User(
                full_name="AutoCTF Organizer",
                email="admin@autoctf.io",
                password_hash=hash_password("AutoCTFAdmin2026!"),
                role="admin",
            )
            db.add(admin)
            db.flush()

        ev = db.scalar(select(Event).where(Event.slug == "cyber-arena-2026"))
        if not ev:
            ev = Event(
                organizer_id=admin.id,
                name="Cyber Arena 2026 (Demo)",
                slug="cyber-arena-2026",
                description="Minimum demo set: Web 2, Crypto 2, Misc 1, Forensics 1",
                max_team_size=4,
            )
            db.add(ev)
            db.flush()

        demo_specs = [
            {"category": "web", "challenge_type": "sqli", "difficulty": "easy", "theme": "hospital", "count": 1, "seed": 1},
            {"category": "web", "challenge_type": "idor", "difficulty": "medium", "theme": "school", "count": 1, "seed": 2},
            {"category": "crypto", "challenge_type": "layered", "difficulty": "easy", "theme": "hospital", "count": 1, "seed": 3},
            {"category": "crypto", "challenge_type": "rsa", "difficulty": "medium", "theme": "bank", "count": 1, "seed": 4},
            {"category": "misc", "challenge_type": "encoding", "difficulty": "easy", "theme": "library", "count": 1, "seed": 5},
            {"category": "forensics", "challenge_type": "logs", "difficulty": "medium", "theme": "ecommerce", "count": 1, "seed": 6},
        ]

        existing_count = len(db.scalars(select(Challenge).where(Challenge.event_id == ev.id)).all())
        if existing_count == 0:
            for spec in demo_specs:
                job = GenerationJob(
                    event_id=ev.id,
                    created_by=admin.id,
                    request_payload={"event_id": ev.id, **spec},
                    status="queued",
                )
                db.add(job)
                db.commit()
                db.refresh(job)
                execute_generation_job(db, job.id)

            for ch in db.scalars(select(Challenge).where(Challenge.event_id == ev.id)).all():
                ch.status = "approved"
            db.commit()

        print(f"Demo event ready: {ev.name} ({ev.id}) with challenges:")
        for ch in db.scalars(select(Challenge).where(Challenge.event_id == ev.id)).all():
            print(f"  - [{ch.category}] {ch.title} ({ch.difficulty}, {ch.points} pts, status={ch.status})")


if __name__ == "__main__":
    main()

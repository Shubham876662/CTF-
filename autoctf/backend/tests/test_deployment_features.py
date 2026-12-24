"""Tests for portable configuration, public demo mode, and deployment paths."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from app.config import Settings, _validate_settings, normalize_database_url, settings
from app.demo import DEMO_EVENT_SLUG, DEMO_SPECS, seed_public_demo, simulate_demo_target
from app.main import app
from app.security import rate_limiter
from fastapi.testclient import TestClient
from sqlalchemy import select


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _setup_database(tmp_path: Path, monkeypatch) -> object:
    import app.database as db_mod
    from sqlalchemy.orm import sessionmaker

    db_file = tmp_path / "deployment_features.db"
    monkeypatch.setattr(settings, "database_url", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setattr(settings, "artifacts_dir", str(tmp_path / "artifacts"))
    engine = db_mod.create_db_engine(settings.sqlalchemy_database_url)
    db_mod.engine = engine
    db_mod.SessionLocal = sessionmaker(
        bind=engine, autoflush=False, autocommit=False, expire_on_commit=False
    )
    db_mod.Base.metadata.create_all(bind=engine)
    rate_limiter.reset()
    return db_mod


def _production_settings(**overrides) -> Settings:
    values = {
        "app_env": "production",
        "secret_key": "p" * 40,
        "flag_hmac_secret": "f" * 40,
        "runner_service_key": "r" * 40,
        "database_url": "postgresql://user:pass@localhost:5432/autoctf",
        "cors_origins": "https://autoctf.vercel.app",
        "redis_url": "",
        "generation_queue": "background",
        "bootstrap_admin_email": "admin@example.com",
        "bootstrap_admin_password": "StrongPassword123!",
    }
    values.update(overrides)
    return Settings(_env_file=None, **values)


def test_database_url_normalization_and_cors_parsing():
    assert normalize_database_url("postgres://u:p@host/db") == "postgresql+psycopg://u:p@host/db"
    assert (
        normalize_database_url("postgresql://u:p@host/db") == "postgresql+psycopg://u:p@host/db"
    )
    assert normalize_database_url("sqlite:///local.db") == "sqlite:///local.db"

    comma = Settings(
        _env_file=None,
        runner_url="http://runner:9000/",
        cors_origins="https://a.vercel.app/, https://b.vercel.app, https://a.vercel.app",
    )
    assert comma.normalized_runner_url == "http://runner:9000"
    assert comma.cors_origin_list == ["https://a.vercel.app", "https://b.vercel.app"]

    json_list = Settings(
        _env_file=None,
        cors_origins='["https://one.example/", "https://two.example"]',
    )
    assert json_list.cors_origin_list == ["https://one.example", "https://two.example"]


def test_production_validation_rejects_insecure_configuration():
    with pytest.raises(RuntimeError) as exc_info:
        _validate_settings(
            Settings(
                _env_file=None,
                app_env="production",
                secret_key=" change-this-secret-0123456789abcdefghijklmnopqrstuvwxyz ",
                flag_hmac_secret="f" * 40,
                runner_service_key="r" * 40,
                database_url="sqlite:///local.db",
                cors_origins="*",
                redis_url="",
                generation_queue="rq",
                bootstrap_admin_email="admin@example.com",
                bootstrap_admin_password="",
            )
        )
    message = str(exc_info.value)
    assert "SECRET_KEY" in message
    assert "DATABASE_URL must use PostgreSQL" in message
    assert "REDIS_URL is required" in message
    assert "CORS_ORIGINS must list explicit origins" in message
    assert "must be set together" in message

    with pytest.raises(RuntimeError, match="GENERATION_QUEUE"):
        _validate_settings(Settings(_env_file=None, generation_queue="celery"))


def test_production_validation_accepts_complete_configuration():
    valid = _production_settings()
    _validate_settings(valid)
    assert valid.sqlalchemy_database_url.startswith("postgresql+psycopg://")
    assert valid.is_production is True

    short_password = _production_settings(bootstrap_admin_password="too-short")
    with pytest.raises(RuntimeError, match="at least 12 characters"):
        _validate_settings(short_password)

    insecure_secret = _production_settings(
        secret_key=" " + "p" * 39
    )
    _validate_settings(insecure_secret)


@pytest.mark.parametrize(
    ("template_id", "payload", "expected"),
    [
        ("web_sqli_login", {"username": "admin' OR '1'='1' --", "password": "x"}, True),
        ("web_sqli_login", {"username": "alice", "password": "wrong"}, False),
        ("web_sqli_union_search", {"query": "' UNION SELECT flag FROM secrets --"}, True),
        ("web_idor_notes", {"note_id": "1001"}, True),
        ("web_jwt_weak_secret", {"token": '{"sub":"admin","role":"admin"}'}, True),
        ("reverse_keycheck", {"probe": "anything"}, True),
        ("reverse_keycheck", {}, False),
    ],
)
def test_simulate_demo_target(template_id, payload, expected):
    success, output = simulate_demo_target(template_id, payload)
    assert success is expected
    assert isinstance(output, str) and output


def test_rq_generation_dispatch_success_and_failure(tmp_path: Path, monkeypatch):
    db_mod = _setup_database(tmp_path, monkeypatch)
    import app.main as main_mod
    from app.models import Event, GenerationJob, User
    from app.security import hash_password

    with db_mod.SessionLocal() as session:
        session.add(
            User(
                id="usr-queue-admin",
                full_name="Queue Admin",
                email="queue-admin@example.com",
                password_hash=hash_password("StrongPassword123!"),
                role="admin",
            )
        )
        session.flush()
        session.add(
            Event(
                id="ev-queue",
                organizer_id="usr-queue-admin",
                name="Queue Event",
                slug="queue-event",
                description="",
                max_team_size=4,
            )
        )
        session.commit()

    monkeypatch.setattr(settings, "generation_queue", "rq")
    queued: list[str] = []

    def fail_enqueue(job_id: str) -> None:
        raise RuntimeError("redis unavailable")

    monkeypatch.setattr(main_mod, "_enqueue_generation_job_rq", fail_enqueue)
    with TestClient(app) as client:
        login = client.post(
            "/auth/login",
            json={"email": "queue-admin@example.com", "password": "StrongPassword123!"},
        )
        assert login.status_code == 200
        token = login.json()["access_token"]
        payload = {"event_id": "ev-queue", "category": "web", "difficulty": "easy", "count": 1}

        disabled_demo = client.post(
            "/challenges/missing/demo-target", json={"payload": {}}, headers=_auth(token)
        )
        assert disabled_demo.status_code == 404
        assert "Demo mode is not enabled" in disabled_demo.json()["detail"]

        failed = client.post("/admin/generate", json=payload, headers=_auth(token))
        assert failed.status_code == 503
        assert "queue" in failed.json()["detail"].lower()
        with db_mod.SessionLocal() as session:
            failed_job = session.scalar(select(GenerationJob))
            assert failed_job is not None
            assert failed_job.status == "failed"
            assert failed_job.error_message == "Generation queue unavailable"

        def record_enqueue(job_id: str) -> None:
            queued.append(job_id)

        monkeypatch.setattr(main_mod, "_enqueue_generation_job_rq", record_enqueue)
        ok = client.post("/admin/generate", json=payload, headers=_auth(token))
        assert ok.status_code == 202
        assert ok.json()["status"] == "queued"
        assert queued == [ok.json()["job_id"]]
        with db_mod.SessionLocal() as session:
            queued_job = session.get(GenerationJob, ok.json()["job_id"])
            assert queued_job is not None
            assert queued_job.status == "queued"


def test_demo_mode_start_probe_submit_and_reap_without_runner(tmp_path: Path, monkeypatch):
    db_mod = _setup_database(tmp_path, monkeypatch)
    import app.main as main_mod
    from app.models import (
        Challenge,
        ChallengeInstance,
        DesignRecord,
        Event,
        EventRegistration,
        User,
    )
    from app.security import hash_password

    monkeypatch.setattr(settings, "demo_mode", True)
    monkeypatch.setattr(settings, "demo_seed_on_start", False)

    def fail_runner(*args, **kwargs):
        raise AssertionError("runner must not be called while demo_mode is enabled")

    def fail_subprocess(*args, **kwargs):
        raise AssertionError("local challenge subprocess must not start in demo mode")

    monkeypatch.setattr(main_mod, "_runner_request", fail_runner)
    monkeypatch.setattr(main_mod, "_start_dev_web_subprocess", fail_subprocess)

    with db_mod.SessionLocal() as session:
        session.add(
            User(
                id="usr-demo-player",
                full_name="Demo Player",
                email="demo-player@example.com",
                password_hash=hash_password("StrongPassword123!"),
                role="player",
            )
        )
        session.flush()
        session.add(
            Event(
                id="ev-demo",
                organizer_id="usr-demo-player",
                name="Demo Event",
                slug="demo-event",
                description="",
                status="live",
                max_team_size=4,
            )
        )
        session.flush()
        session.add(EventRegistration(event_id="ev-demo", user_id="usr-demo-player"))
        session.add(
            DesignRecord(
                id="des-demo",
                template_id="web_sqli_login",
                template_version="1",
                seed=1,
                source="mock_llm",
                design_hash="0" * 64,
                design_json={},
            )
        )
        session.flush()
        session.add(
            Challenge(
                id="chl-demo",
                event_id="ev-demo",
                design_id="des-demo",
                template_id="web_sqli_login",
                title="Demo Login",
                description="Demo challenge",
                category="web",
                delivery="docker",
                difficulty="easy",
                points=100,
                status="approved",
                image_digest="sha256:" + "a" * 64,
            )
        )
        session.commit()

    with TestClient(app) as client:
        health = client.get("/healthz")
        assert health.status_code == 200
        assert health.json() == {"status": "ok", "demo_mode": True}

        login = client.post(
            "/auth/login",
            json={"email": "demo-player@example.com", "password": "StrongPassword123!"},
        )
        assert login.status_code == 200
        token = login.json()["access_token"]

        started = client.post("/challenges/chl-demo/start", headers=_auth(token))
        assert started.status_code == 200
        assert started.json()["access_url"].startswith("demo://challenge/")
        instance_id = started.json()["instance_id"]
        with db_mod.SessionLocal() as session:
            inst = session.get(ChallengeInstance, instance_id)
            assert inst is not None
            assert inst.container_id.startswith("demo-")
            assert inst.status == "running"

        denied = client.post(
            "/challenges/chl-demo/demo-target",
            json={"payload": {"username": "alice", "password": "wrong"}},
            headers=_auth(token),
        )
        assert denied.status_code == 200
        assert denied.json()["success"] is False
        assert denied.json()["dynamic_flag"] is None

        solved = client.post(
            "/challenges/chl-demo/demo-target",
            json={"payload": {"username": "admin' OR '1'='1' --", "password": "x"}},
            headers=_auth(token),
        )
        assert solved.status_code == 200
        assert solved.json()["success"] is True
        flag = solved.json()["dynamic_flag"]
        assert flag

        submitted = client.post(
            "/challenges/chl-demo/submit", json={"flag": flag}, headers=_auth(token)
        )
        assert submitted.status_code == 200
        assert submitted.json()["correct"] is True
        assert submitted.json()["points_awarded"] == 100

        stopped = client.post(f"/instances/{instance_id}/stop", headers=_auth(token))
        assert stopped.status_code == 200
        assert stopped.json()["status"] == "stopped"

        restarted = client.post("/challenges/chl-demo/start", headers=_auth(token))
        assert restarted.status_code == 200
        with db_mod.SessionLocal() as session:
            inst = session.get(ChallengeInstance, restarted.json()["instance_id"])
            inst.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
            session.commit()

        main_mod._reap_expired_instances()
        with db_mod.SessionLocal() as session:
            inst = session.get(ChallengeInstance, restarted.json()["instance_id"])
            assert inst is not None
            assert inst.status == "expired"


def test_seed_public_demo_is_idempotent(tmp_path: Path, monkeypatch):
    db_mod = _setup_database(tmp_path, monkeypatch)
    from app.models import Challenge, DockerImage, Event

    monkeypatch.setattr(settings, "demo_mode", True)
    monkeypatch.setattr(settings, "demo_seed_on_start", True)

    with db_mod.SessionLocal() as session:
        seed_public_demo(session)
        event = session.scalar(select(Event).where(Event.slug == DEMO_EVENT_SLUG))
        assert event is not None
        assert event.status == "live"
        challenges = session.scalars(
            select(Challenge).where(Challenge.event_id == event.id)
        ).all()
        assert len(challenges) == len(DEMO_SPECS)
        assert all(ch.status == "approved" for ch in challenges)
        images = session.scalars(select(DockerImage)).all()
        assert all(image.approved for image in images)

        seed_public_demo(session)
        again = session.scalars(
            select(Challenge).where(Challenge.event_id == event.id)
        ).all()
        assert len(again) == len(DEMO_SPECS)

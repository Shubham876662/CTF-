"""SQLAlchemy ORM models for the AutoCTF Control Plane."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from ..database import Base


def _uid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    full_name: Mapped[str] = mapped_column(String(150))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(30), default="player")  # admin | player
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Event(Base):
    __tablename__ = "events"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    organizer_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    name: Mapped[str] = mapped_column(String(200))
    slug: Mapped[str] = mapped_column(String(220), unique=True, index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(30), default="live")
    max_team_size: Mapped[int] = mapped_column(Integer, default=4)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Team(Base):
    __tablename__ = "teams"
    __table_args__ = (UniqueConstraint("event_id", "name", name="uq_team_event_name"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    event_id: Mapped[str] = mapped_column(ForeignKey("events.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    invite_code: Mapped[str] = mapped_column(String(32), unique=True)
    captain_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class TeamMember(Base):
    __tablename__ = "team_members"
    __table_args__ = (UniqueConstraint("team_id", "user_id", name="uq_team_member"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    role: Mapped[str] = mapped_column(String(20), default="member")


class EventRegistration(Base):
    __tablename__ = "event_registrations"
    __table_args__ = (UniqueConstraint("event_id", "user_id", name="uq_reg_event_user"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    event_id: Mapped[str] = mapped_column(ForeignKey("events.id"), index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    team_id: Mapped[str | None] = mapped_column(ForeignKey("teams.id"), nullable=True)
    registered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Category(Base):
    __tablename__ = "categories"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    slug: Mapped[str] = mapped_column(String(40), unique=True)
    name: Mapped[str] = mapped_column(String(80))


class ChallengeTemplate(Base):
    __tablename__ = "challenge_templates"
    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    version: Mapped[str] = mapped_column(String(30))
    category: Mapped[str] = mapped_column(String(40))
    status: Mapped[str] = mapped_column(String(20), default="active")
    spec: Mapped[dict] = mapped_column(JSON, default=dict)


class GenerationJob(Base):
    __tablename__ = "generation_jobs"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    event_id: Mapped[str] = mapped_column(ForeignKey("events.id"), index=True)
    created_by: Mapped[str] = mapped_column(ForeignKey("users.id"))
    request_payload: Mapped[dict] = mapped_column(JSON, default=dict)
    status: Mapped[str] = mapped_column(String(30), default="queued")
    generated_challenge_ids: Mapped[list] = mapped_column(JSON, default=list)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class DesignRecord(Base):
    __tablename__ = "designs"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    template_id: Mapped[str] = mapped_column(String(80))
    template_version: Mapped[str] = mapped_column(String(30))
    seed: Mapped[int] = mapped_column(Integer)
    source: Mapped[str] = mapped_column(String(30))
    design_hash: Mapped[str] = mapped_column(String(64))
    design_json: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Challenge(Base):
    __tablename__ = "challenges"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    event_id: Mapped[str] = mapped_column(ForeignKey("events.id"), index=True)
    design_id: Mapped[str] = mapped_column(ForeignKey("designs.id"))
    template_id: Mapped[str] = mapped_column(String(80))
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(40))
    delivery: Mapped[str] = mapped_column(String(20))
    difficulty: Mapped[str] = mapped_column(String(20))
    points: Mapped[int] = mapped_column(Integer, default=150)
    status: Mapped[str] = mapped_column(String(30), default="pending_review")
    image_digest: Mapped[str | None] = mapped_column(String(128), nullable=True)
    file_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class ChallengeHint(Base):
    __tablename__ = "challenge_hints"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    challenge_id: Mapped[str] = mapped_column(ForeignKey("challenges.id"), index=True)
    level: Mapped[int] = mapped_column(Integer)
    content: Mapped[str] = mapped_column(Text)
    penalty_points: Mapped[int] = mapped_column(Integer, default=10)


class QualityCheck(Base):
    __tablename__ = "quality_checks"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    challenge_id: Mapped[str] = mapped_column(ForeignKey("challenges.id"), unique=True)
    report_json: Mapped[dict] = mapped_column(JSON)
    total_score: Mapped[float] = mapped_column(Float, default=0.0)
    validation_status: Mapped[str] = mapped_column(String(30))


class DifficultyPrediction(Base):
    __tablename__ = "difficulty_predictions"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    challenge_id: Mapped[str] = mapped_column(ForeignKey("challenges.id"), unique=True)
    features_json: Mapped[dict] = mapped_column(JSON)
    rule_version: Mapped[str] = mapped_column(String(40))
    predicted_level: Mapped[str] = mapped_column(String(20))


class DockerImage(Base):
    __tablename__ = "docker_images"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    challenge_id: Mapped[str] = mapped_column(ForeignKey("challenges.id"), index=True)
    image_tag: Mapped[str] = mapped_column(String(180))
    image_digest: Mapped[str] = mapped_column(String(128))
    approved: Mapped[bool] = mapped_column(Boolean, default=False)


class ChallengeInstance(Base):
    __tablename__ = "challenge_instances"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    event_id: Mapped[str] = mapped_column(ForeignKey("events.id"), index=True)
    challenge_id: Mapped[str] = mapped_column(ForeignKey("challenges.id"), index=True)
    team_id: Mapped[str] = mapped_column(String(64), index=True)
    container_id: Mapped[str] = mapped_column(String(120))
    access_url: Mapped[str] = mapped_column(Text)
    instance_nonce: Mapped[str] = mapped_column(String(64))
    status: Mapped[str] = mapped_column(String(30), default="running")
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class InstanceFlag(Base):
    __tablename__ = "instance_flags"
    __table_args__ = (UniqueConstraint("team_id", "challenge_id", name="uq_flag_team_challenge"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    instance_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    team_id: Mapped[str] = mapped_column(String(64), index=True)
    challenge_id: Mapped[str] = mapped_column(ForeignKey("challenges.id"), index=True)
    flag_digest: Mapped[str] = mapped_column(String(128))
    instance_nonce: Mapped[str] = mapped_column(String(64))


class Submission(Base):
    __tablename__ = "submissions"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    event_id: Mapped[str] = mapped_column(ForeignKey("events.id"), index=True)
    challenge_id: Mapped[str] = mapped_column(ForeignKey("challenges.id"), index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    team_id: Mapped[str] = mapped_column(String(64), index=True)
    flag_digest: Mapped[str] = mapped_column(String(128))
    is_correct: Mapped[bool] = mapped_column(Boolean)
    points_awarded: Mapped[int] = mapped_column(Integer, default=0)
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class HintUnlock(Base):
    __tablename__ = "hint_unlocks"
    __table_args__ = (
        UniqueConstraint("team_id", "challenge_id", "level", name="uq_hint_team_challenge_level"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    event_id: Mapped[str] = mapped_column(ForeignKey("events.id"), index=True)
    challenge_id: Mapped[str] = mapped_column(ForeignKey("challenges.id"), index=True)
    team_id: Mapped[str] = mapped_column(String(64), index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    level: Mapped[int] = mapped_column(Integer)
    penalty_points: Mapped[int] = mapped_column(Integer, default=0)
    unlocked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Score(Base):
    __tablename__ = "scores"
    __table_args__ = (UniqueConstraint("team_id", "challenge_id", name="uq_score_team_challenge"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    event_id: Mapped[str] = mapped_column(ForeignKey("events.id"), index=True)
    team_id: Mapped[str] = mapped_column(String(64), index=True)
    team_name: Mapped[str] = mapped_column(String(150))
    challenge_id: Mapped[str] = mapped_column(ForeignKey("challenges.id"), index=True)
    points: Mapped[int] = mapped_column(Integer)
    awarded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class LLMCall(Base):
    __tablename__ = "llm_calls"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    prompt_hash: Mapped[str] = mapped_column(String(64))
    provider: Mapped[str] = mapped_column(String(40))
    model: Mapped[str] = mapped_column(String(80))
    latency_ms: Mapped[int] = mapped_column(Integer, default=0)
    prompt_tokens: Mapped[int] = mapped_column(Integer, default=0)
    completion_tokens: Mapped[int] = mapped_column(Integer, default=0)
    schema_valid: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    actor_user_id: Mapped[str] = mapped_column(String(36))
    action: Mapped[str] = mapped_column(String(100))
    entity_id: Mapped[str] = mapped_column(String(64))
    details: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class OTPCode(Base):
    __tablename__ = "otp_codes"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    code: Mapped[str] = mapped_column(String(10), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

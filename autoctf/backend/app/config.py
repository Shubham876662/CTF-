"""Backend application settings loaded from environment variables."""

from __future__ import annotations

import json
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = ROOT_DIR.parent
DEFAULT_SQLITE_PATH = PROJECT_ROOT / "autoctf_dev.db"


def normalize_database_url(url: str) -> str:
    """Normalize PostgreSQL URL schemes to the installed psycopg 3 driver."""
    value = url.strip()
    if value.startswith("postgres://"):
        return "postgresql+psycopg://" + value[len("postgres://") :]
    if value.startswith("postgresql://"):
        return "postgresql+psycopg://" + value[len("postgresql://") :]
    return value


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_env: str = "development"
    secret_key: str = "dev-jwt-secret-change-in-prod"
    flag_hmac_secret: str = "dev-flag-hmac-secret-change-in-prod"
    database_url: str = f"sqlite:///{DEFAULT_SQLITE_PATH.as_posix()}"
    redis_url: str = "redis://localhost:6379/0"
    llm_provider: str = "mock"
    ollama_url: str = "http://localhost:11434"
    ollama_model: str = "llama3.1:8b"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    runner_url: str = "http://localhost:9000"
    runner_service_key: str = "dev-runner-service-key"
    default_instance_ttl_minutes: int = 45
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    artifacts_dir: str = str(ROOT_DIR / "artifacts")
    templates_dir: str = str(ROOT_DIR / "factory" / "templates")
    bootstrap_admin_email: str = ""
    bootstrap_admin_password: str = ""
    generation_queue: str = "background"
    demo_mode: bool = False
    demo_seed_on_start: bool = True

    @property
    def is_production(self) -> bool:
        return self.app_env.strip().lower() == "production"

    @property
    def sqlalchemy_database_url(self) -> str:
        return normalize_database_url(self.database_url)

    @property
    def normalized_runner_url(self) -> str:
        return self.runner_url.strip().rstrip("/")

    @property
    def cors_origin_list(self) -> list[str]:
        raw = self.cors_origins.strip()
        if not raw:
            return []
        values: list[str] = []
        if raw.startswith("["):
            try:
                parsed = json.loads(raw)
                if isinstance(parsed, list):
                    values = [str(value) for value in parsed]
            except json.JSONDecodeError:
                values = []
        if not values:
            values = raw.split(",")
        return list(dict.fromkeys(v.strip().rstrip("/") for v in values if v.strip()))

    @property
    def generation_queue_backend(self) -> str:
        return self.generation_queue.strip().lower()


_INSECURE_DEFAULTS = {
    "dev-jwt-secret-change-in-prod",
    "dev-flag-hmac-secret-change-in-prod",
    "dev-runner-service-key",
}
_PLACEHOLDER_PREFIXES = ("change-this", "change-me", "replace-me", "your-secret", "your-key")


def _is_insecure_secret(value: str) -> bool:
    stripped = value.strip()
    lowered = stripped.lower()
    return stripped in _INSECURE_DEFAULTS or lowered.startswith(_PLACEHOLDER_PREFIXES)


def _validate_settings(s: Settings) -> None:
    """Reject invalid or insecure configuration before the application starts."""
    problems: list[str] = []
    if s.generation_queue_backend not in {"background", "rq"}:
        problems.append("GENERATION_QUEUE must be either 'background' or 'rq'")

    if s.is_production:
        if _is_insecure_secret(s.secret_key) or len(s.secret_key) < 32:
            problems.append("SECRET_KEY must be set to a unique value of at least 32 characters")
        if _is_insecure_secret(s.flag_hmac_secret) or len(s.flag_hmac_secret) < 32:
            problems.append("FLAG_HMAC_SECRET must be set to a unique value of at least 32 characters")
        if _is_insecure_secret(s.runner_service_key) or len(s.runner_service_key) < 32:
            problems.append("RUNNER_SERVICE_KEY must be set to a unique value of at least 32 characters")
        if not s.sqlalchemy_database_url.startswith(("postgresql://", "postgresql+psycopg://")):
            problems.append("DATABASE_URL must use PostgreSQL (postgresql://...) in production")
        if s.generation_queue_backend == "rq" and not s.redis_url.strip():
            problems.append("REDIS_URL is required when GENERATION_QUEUE=rq")
        origins = s.cors_origin_list
        if not origins:
            problems.append("CORS_ORIGINS must list at least one frontend origin in production")
        elif "*" in origins:
            problems.append("CORS_ORIGINS must list explicit origins; '*' is not allowed with credentials enabled")
        has_admin_email = bool(s.bootstrap_admin_email.strip())
        has_admin_password = bool(s.bootstrap_admin_password)
        if has_admin_email != has_admin_password:
            problems.append("BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD must be set together")
        if has_admin_password and len(s.bootstrap_admin_password) < 12:
            problems.append("BOOTSTRAP_ADMIN_PASSWORD must be at least 12 characters")

    if problems:
        context = " (APP_ENV=production)" if s.is_production else ""
        raise RuntimeError(
            f"Refusing to start with invalid configuration{context}:\n- " + "\n- ".join(problems)
        )


settings = Settings()
_validate_settings(settings)

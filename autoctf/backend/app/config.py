"""Backend application settings loaded from environment variables."""

from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[2]

BASE_DIR = Path("C:/Users/HP/Downloads/Project Auto ctf/CTF/CTF")

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=str(ROOT_DIR / ".env"), extra="ignore")

    app_env: str = "development"
    secret_key: str = "dev-jwt-secret-change-in-prod"
    flag_hmac_secret: str = "dev-flag-hmac-secret-change-in-prod"
    database_url: str = f"sqlite:///{BASE_DIR}/autoctf_dev.db"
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


_INSECURE_DEFAULTS = {
    "dev-jwt-secret-change-in-prod",
    "dev-flag-hmac-secret-change-in-prod",
    "dev-runner-service-key",
}


def _validate_settings(s: Settings) -> None:
    """Reject known default secrets and short keys when running in production."""
    if s.app_env.lower() != "production":
        return
    problems: list[str] = []
    if s.secret_key in _INSECURE_DEFAULTS or len(s.secret_key) < 32:
        problems.append("SECRET_KEY must be set to a unique value of at least 32 characters")
    if s.flag_hmac_secret in _INSECURE_DEFAULTS or len(s.flag_hmac_secret) < 32:
        problems.append("FLAG_HMAC_SECRET must be set to a unique value of at least 32 characters")
    if s.runner_service_key in _INSECURE_DEFAULTS or len(s.runner_service_key) < 32:
        problems.append("RUNNER_SERVICE_KEY must be set to a unique value of at least 32 characters")
    if problems:
        raise RuntimeError(
            "Refusing to start with insecure configuration (APP_ENV=production):\n- "
            + "\n- ".join(problems)
        )


settings = Settings()
_validate_settings(settings)

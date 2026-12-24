"""Password hashing, JWT tokens, OTP verification, sliding-window rate limiter, and runner request signing."""

from __future__ import annotations

import hashlib
import hmac
import time
import secrets
import string
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
import jwt

from .config import settings


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: str, role: str, expires_minutes: int = 60 * 24) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "role": role,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=expires_minutes)).timestamp()),
    }
    return jwt.encode(payload, settings.secret_key, algorithm="HS256")


def decode_access_token(token: str) -> dict[str, Any]:
    return jwt.decode(token, settings.secret_key, algorithms=["HS256"])


class SlidingWindowRateLimiter:
    """In-memory per-key rate limiter for login and flag submission endpoints."""

    def __init__(self) -> None:
        self._hits: dict[str, list[float]] = defaultdict(list)

    def check_and_record(self, key: str, max_calls: int, window_seconds: int = 60) -> bool:
        now = time.monotonic()
        recent = [ts for ts in self._hits[key] if now - ts < window_seconds]
        if len(recent) >= max_calls:
            self._hits[key] = recent
            return False
        recent.append(now)
        self._hits[key] = recent
        return True

    def reset(self) -> None:
        self._hits.clear()


rate_limiter = SlidingWindowRateLimiter()


def generate_otp(length: int = 6) -> str:
    """Generate a random OTP code of specified length."""
    return ''.join(secrets.choice(string.digits) for _ in range(length))


def verify_otp(otp: str, code: str) -> bool:
    """Verify an OTP code against the expected value."""
    return otp == code


def sign_runner_payload(body_bytes: bytes) -> str:
    return hmac.new(
        settings.runner_service_key.encode("utf-8"),
        body_bytes,
        hashlib.sha256,
    ).hexdigest()

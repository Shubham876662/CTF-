"""Dynamic per-team flag generation, digesting, and constant-time verification."""

from __future__ import annotations

import hashlib
import hmac
import re

FLAG_PATTERN = re.compile(r"^CTF\{[0-9a-f]{24}\}$")


def make_flag(
    server_secret: bytes,
    team_id: str,
    challenge_id: str,
    instance_nonce: str,
) -> str:
    """Derive a deterministic per-team/instance flag in CTF{<24 hex chars>} format."""
    if not server_secret:
        raise ValueError("server_secret must not be empty")
    msg = f"{team_id}|{challenge_id}|{instance_nonce}".encode()
    token = hmac.new(server_secret, msg, hashlib.sha256).hexdigest()[:24]
    return f"CTF{{{token}}}"


def digest_flag(flag: str) -> str:
    """Compute SHA-256 hex digest for storage (plaintext flags are never stored)."""
    return hashlib.sha256(flag.encode("utf-8")).hexdigest()


def check_flag(submitted: str, stored_digest: str) -> bool:
    """Verify a submitted flag against a stored SHA-256 digest in constant time."""
    if not submitted or not stored_digest:
        return False
    return hmac.compare_digest(digest_flag(submitted.strip()), stored_digest)

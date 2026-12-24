"""Deterministic seed utilities and strict identifier validation."""

from __future__ import annotations

import keyword
import random
import re

IDENTIFIER_RE = re.compile(r"^[a-z][a-z0-9_]{2,30}$")

SQL_RESERVED = {
    "select", "from", "where", "insert", "update", "delete", "drop", "table",
    "union", "join", "order", "group", "having", "limit", "offset", "create",
    "alter", "index", "values", "into", "and", "or", "not", "null", "true",
    "false", "as", "on", "in", "is", "like", "sqlite_master", "users", "admin",
}

PYTHON_RESERVED = set(keyword.kwlist) | {"flag", "app", "request", "session", "os", "sys"}


def seeded_rng(seed: int | str) -> random.Random:
    """Return a deterministic Random instance for a given integer or string seed."""
    return random.Random(seed)


def is_safe_identifier(name: str, *, allow_common: bool = True) -> bool:
    """Validate identifier format and ensure it is not a SQL/Python reserved word."""
    if not isinstance(name, str) or not IDENTIFIER_RE.match(name):
        return False
    if name in PYTHON_RESERVED:
        return False
    reserved = SQL_RESERVED if not allow_common else SQL_RESERVED - {"users"}
    return name not in reserved

"""Leak & spoiler scanner for LLM-generated prose and compiled artifacts."""

from __future__ import annotations

import base64
from collections.abc import Iterable


def scan_text_for_leaks(text: str, flag: str, extra_secrets: Iterable[str] = ()) -> list[str]:
    """Return reasons if text leaks the flag, inner token, hex/base64/reversed encodings, or secrets."""
    if not text:
        return []

    reasons: list[str] = []
    lowered = text.lower()
    inner = flag[4:-1] if flag.startswith("CTF{") and flag.endswith("}") else flag

    candidates = [
        ("plaintext flag", flag),
        ("inner flag token", inner),
        ("hex-encoded flag", flag.encode("utf-8").hex()),
        ("base64-encoded flag", base64.b64encode(flag.encode("utf-8")).decode("ascii")),
        ("reversed flag", flag[::-1]),
    ]
    for label, needle in candidates:
        if needle and needle.lower() in lowered:
            reasons.append(f"text leaks {label}")

    for sec in extra_secrets:
        if sec and len(sec) >= 4 and sec.lower() in lowered:
            reasons.append("text leaks protected intermediate or secret")

    return reasons

from __future__ import annotations

import hashlib
import json
import zipfile
from pathlib import Path
from typing import Any


def _derive_keystream(password: str, length: int) -> bytes:
    buf = b""
    counter = 0
    while len(buf) < length:
        buf += hashlib.sha256(f"{password}:{counter}".encode()).digest()
        counter += 1
    return buf[:length]


def solve(target: Path, design: dict[str, Any]) -> tuple[str, list[str]]:
    _ = design
    with zipfile.ZipFile(Path(target) / "vault_bundle.zip", "r") as zf:
        bundle = json.loads(zf.read("encrypted_bundle.json").decode("utf-8"))
        words = [w.strip() for w in zf.read("wordlist.txt").decode("utf-8").splitlines() if w.strip()]

    raw_ct = bytes.fromhex(bundle["cipher_hex"])
    expected_sha = bundle["sha256"]

    for word in words:
        ks = _derive_keystream(word, len(raw_ct))
        cand = bytes(a ^ b for a, b in zip(raw_ct, ks))
        if hashlib.sha256(cand).hexdigest() == expected_sha:
            return cand.decode("utf-8"), [
                "load wordlist.txt",
                "dictionary attack encrypted_bundle.json",
                "decrypt flag",
            ]
    raise AssertionError("No wordlist password decrypted bundle")

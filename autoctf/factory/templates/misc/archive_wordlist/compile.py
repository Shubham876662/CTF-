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


def compile_challenge(design: dict[str, Any], flag: str, output_dir: Path, seed: int) -> dict[str, Any]:
    _ = seed
    wordlist = design["archive"]["wordlist"]
    password = design["archive"]["password"]
    raw = flag.encode("utf-8")
    ks = _derive_keystream(password, len(raw))
    ciphertext = bytes(a ^ b for a, b in zip(raw, ks)).hex()
    checksum = hashlib.sha256(raw).hexdigest()

    bundle_json = json.dumps({"cipher_hex": ciphertext, "sha256": checksum}, indent=2)
    zip_path = output_dir / "vault_bundle.zip"
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("encrypted_bundle.json", bundle_json)
        zf.writestr("wordlist.txt", "\n".join(wordlist) + "\n")

    sc = design["scenario"]
    (output_dir / "README_player.md").write_text(
        f"# {sc['title']}\n\n{sc['story']}\n\nTask: Crack encrypted_bundle.json inside vault_bundle.zip using wordlist.txt.\n",
        encoding="utf-8",
    )
    return {"files": ["vault_bundle.zip", "README_player.md"], "solve_target": output_dir}

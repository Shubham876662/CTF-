from __future__ import annotations

from pathlib import Path
from typing import Any

from blocks.crypto import substitution_dec, xor_repeating_dec, xor_single_dec


def solve(target: Path, design: dict[str, Any]) -> tuple[str, list[str]]:
    ct = (Path(target) / "ciphertext.txt").read_text(encoding="utf-8").strip()
    opt = design["structural_option"]
    cfg = design["cipher"]

    if opt == "substitution_hint":
        pt = substitution_dec(ct, {"alphabet": cfg["alphabet"]})
        steps = ["identify substitution cipher", "apply inverse alphabet", "recover flag"]
    elif opt == "xor_repeating":
        pt = xor_repeating_dec(ct, {"key": cfg["xor_key"]})
        steps = ["identify repeating XOR", "extract clue key", "decrypt hex stream"]
    else:
        raw = bytes.fromhex(ct)
        key_byte = raw[0] ^ ord("C")
        pt = xor_single_dec(ct, {"byte": key_byte})
        steps = ["identify single-byte XOR", "recover byte from CTF{ prefix", "decrypt hex stream"]
    return pt, steps

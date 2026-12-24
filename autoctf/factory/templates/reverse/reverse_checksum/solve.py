from __future__ import annotations

import ast
import re
from pathlib import Path
from typing import Any


def solve(target: Path, design: dict[str, Any]) -> tuple[str, list[str]]:
    src = (Path(target) / "checksum_gate.py").read_text(encoding="utf-8")
    opt = design["structural_option"]
    salt = int(re.search(r"SALT = (\d+)", src).group(1))
    trace = ast.literal_eval(re.search(r"TRACE = (\[[^\]]+\])", src).group(1))

    chars: list[str] = []
    prev = salt
    for i, cur in enumerate(trace):
        if opt == "polynomial_checksum":
            val = (cur - (prev * 3) - i) % 65521
        else:
            val = (cur - prev - (i * 2)) % 65521
        chars.append(chr(val))
        prev = cur

    return "".join(chars), ["inspect SALT and TRACE", f"invert {opt} step function", "output recovered flag"]

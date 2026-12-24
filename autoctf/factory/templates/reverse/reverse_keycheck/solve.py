from __future__ import annotations

import ast
import re
from pathlib import Path
from typing import Any


def solve(target: Path, design: dict[str, Any]) -> tuple[str, list[str]]:
    src = (Path(target) / "keycheck.py").read_text(encoding="utf-8")
    opt = design["structural_option"]
    m_tgt = re.search(r"TARGET = (\[[^\]]+\])", src)
    assert m_tgt
    arr = ast.literal_eval(m_tgt.group(1))

    if opt == "xor_table":
        mask = int(re.search(r"MASK = (\d+)", src).group(1))
        flag = "".join(chr(val ^ (mask + (i % 7))) for i, val in enumerate(arr))
    else:
        add_off = int(re.search(r"ADD_OFFSET = (\d+)", src).group(1))
        xor_mask = int(re.search(r"XOR_MASK = (\d+)", src).group(1))
        flag = "".join(chr((val ^ xor_mask) - add_off) for val in arr)

    return flag, ["inspect TARGET array", f"invert {opt} transform", "reconstruct flag"]

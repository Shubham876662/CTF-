from __future__ import annotations

from pathlib import Path
from typing import Any


def compile_challenge(design: dict[str, Any], flag: str, output_dir: Path, seed: int) -> dict[str, Any]:
    _ = seed
    opt = design["structural_option"]
    salt = int(design["reverse"]["salt"])

    trace: list[int] = []
    acc = salt
    for i, c in enumerate(flag):
        if opt == "polynomial_checksum":
            acc = (acc * 3 + ord(c) + i) % 65521
        else:
            acc = (acc + ord(c) + (i * 2)) % 65521
        trace.append(acc)

    src = (
        f"# AutoCTF Reverse Checksum ({opt})\n"
        f"SALT = {salt}\n"
        f"TRACE = {trace}\n\n"
        "def verify(candidate: str) -> bool:\n"
        "    if len(candidate) != len(TRACE):\n"
        "        return False\n"
        "    acc = SALT\n"
        "    for i, c in enumerate(candidate):\n"
        + (
            "        acc = (acc * 3 + ord(c) + i) % 65521\n"
            if opt == "polynomial_checksum"
            else "        acc = (acc + ord(c) + (i * 2)) % 65521\n"
        )
        + "        if acc != TRACE[i]:\n"
        "            return False\n"
        "    return True\n"
    )
    (output_dir / "checksum_gate.py").write_text(src, encoding="utf-8")
    sc = design["scenario"]
    (output_dir / "README_player.md").write_text(
        f"# {sc['title']}\n\n{sc['story']}\n\nTask: Invert verify() in checksum_gate.py to recover the accepted input.\n",
        encoding="utf-8",
    )
    return {"files": ["checksum_gate.py", "README_player.md"], "solve_target": output_dir}

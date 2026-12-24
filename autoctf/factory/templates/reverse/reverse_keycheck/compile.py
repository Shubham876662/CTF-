from __future__ import annotations

from pathlib import Path
from typing import Any


def compile_challenge(design: dict[str, Any], flag: str, output_dir: Path, seed: int) -> dict[str, Any]:
    _ = seed
    opt = design["structural_option"]
    xor_mask = int(design["reverse"]["xor_mask"])
    add_offset = int(design["reverse"]["add_offset"])

    if opt == "xor_table":
        target = [ord(c) ^ (xor_mask + (i % 7)) for i, c in enumerate(flag)]
        checker = (
            f"# AutoCTF Reverse KeyCheck ({opt})\n"
            f"TARGET = {target}\n"
            f"MASK = {xor_mask}\n\n"
            "def verify(candidate: str) -> bool:\n"
            "    if len(candidate) != len(TARGET):\n"
            "        return False\n"
            "    return all((ord(c) ^ (MASK + (i % 7))) == TARGET[i] for i, c in enumerate(candidate))\n"
        )
    else:
        target = [(ord(c) + add_offset) ^ xor_mask for c in flag]
        checker = (
            f"# AutoCTF Reverse KeyCheck ({opt})\n"
            f"TARGET = {target}\n"
            f"ADD_OFFSET = {add_offset}\n"
            f"XOR_MASK = {xor_mask}\n\n"
            "def verify(candidate: str) -> bool:\n"
            "    if len(candidate) != len(TARGET):\n"
            "        return False\n"
            "    return all(((ord(c) + ADD_OFFSET) ^ XOR_MASK) == t for c, t in zip(candidate, TARGET))\n"
        )

    (output_dir / "keycheck.py").write_text(checker, encoding="utf-8")
    sc = design["scenario"]
    (output_dir / "README_player.md").write_text(
        f"# {sc['title']}\n\n{sc['story']}\n\nTask: Reverse verify() inside keycheck.py to recover the valid flag.\n",
        encoding="utf-8",
    )
    return {"files": ["keycheck.py", "README_player.md"], "solve_target": output_dir}

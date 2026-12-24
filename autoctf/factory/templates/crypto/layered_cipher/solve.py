from __future__ import annotations

from pathlib import Path
from typing import Any

from blocks.crypto import BLOCKS


def solve(target: Path, design: dict[str, Any]) -> tuple[str, list[str]]:
    text = (Path(target) / "challenge.txt").read_text(encoding="utf-8")
    steps: list[str] = []
    for layer in reversed(design["layers"]):
        text = BLOCKS[layer["type"]]["dec"](text, layer.get("params", {}))
        steps.append(layer["type"])
    return text, steps

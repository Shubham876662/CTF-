from __future__ import annotations

from pathlib import Path
from typing import Any

from blocks.crypto import BLOCKS


def compile_challenge(design: dict[str, Any], flag: str, output_dir: Path, seed: int) -> dict[str, Any]:
    _ = seed
    text = flag
    for layer in design["layers"]:
        text = BLOCKS[layer["type"]]["enc"](text, layer.get("params", {}))
    sc = design["scenario"]
    (output_dir / "payload.txt").write_text(text, encoding="utf-8")
    (output_dir / "README_player.md").write_text(
        f"# {sc['title']}\n\n{sc['story']}\n\nTask: Decode payload.txt to recover the flag.\n",
        encoding="utf-8",
    )
    return {"files": ["payload.txt", "README_player.md"], "solve_target": output_dir}

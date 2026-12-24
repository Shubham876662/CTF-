from __future__ import annotations

from pathlib import Path
from typing import Any

from blocks.crypto import BLOCKS


def compile_challenge(
    design: dict[str, Any],
    flag: str,
    output_dir: Path,
    seed: int,
) -> dict[str, Any]:
    text = flag
    for layer in design["layers"]:
        text = BLOCKS[layer["type"]]["enc"](text, layer.get("params", {}))

    sc = design["scenario"]
    clues_md = "\n".join(f"- {c['text']}" for c in design.get("clues", []))
    readme = f"# {sc['title']}\n\n{sc['story']}\n\n{clues_md}\n\nTask: Recover the flag from challenge.txt.\n"

    (output_dir / "challenge.txt").write_text(text, encoding="utf-8")
    (output_dir / "README_player.md").write_text(readme, encoding="utf-8")
    return {
        "files": ["challenge.txt", "README_player.md"],
        "solve_target": output_dir,
    }

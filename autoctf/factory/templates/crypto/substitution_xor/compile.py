from __future__ import annotations

from pathlib import Path
from typing import Any

from blocks.crypto import substitution_enc, xor_repeating_enc, xor_single_enc


def compile_challenge(
    design: dict[str, Any],
    flag: str,
    output_dir: Path,
    seed: int,
) -> dict[str, Any]:
    opt = design["structural_option"]
    cfg = design["cipher"]
    if opt == "substitution_hint":
        ciphertext = substitution_enc(flag, {"alphabet": cfg["alphabet"]})
    elif opt == "xor_repeating":
        ciphertext = xor_repeating_enc(flag, {"key": cfg["xor_key"]})
    else:
        ciphertext = xor_single_enc(flag, {"byte": cfg["xor_byte"]})

    sc = design["scenario"]
    clues_md = "\n".join(f"- {c['text']}" for c in design.get("clues", []))
    (output_dir / "ciphertext.txt").write_text(ciphertext, encoding="utf-8")
    (output_dir / "README_player.md").write_text(
        f"# {sc['title']}\n\n{sc['story']}\n\n{clues_md}\n\nTask: Recover flag from ciphertext.txt.\n",
        encoding="utf-8",
    )
    return {"files": ["ciphertext.txt", "README_player.md"], "solve_target": output_dir}

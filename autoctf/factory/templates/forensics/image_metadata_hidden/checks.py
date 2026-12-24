from __future__ import annotations

from pathlib import Path
from typing import Any

from autoctf_factory.scanner import scan_text_for_leaks


def run_checks(target: Path, design: dict[str, Any], test_flag: str) -> dict[str, bool]:
    out = Path(target)
    png_p = out / "badge.png"
    rd_p = out / "README_player.md"
    ok = png_p.exists() and rd_p.exists()
    no_leak = True
    if ok:
        no_leak = (test_flag.encode("utf-8") not in png_p.read_bytes()) and len(
            scan_text_for_leaks(rd_p.read_text(encoding="utf-8"), test_flag)
        ) == 0
    return {"files_present": ok, "no_flag_in_source": no_leak}

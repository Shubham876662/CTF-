from __future__ import annotations

from pathlib import Path
from typing import Any

from autoctf_factory.scanner import scan_text_for_leaks


def run_checks(target: Path, design: dict[str, Any], test_flag: str) -> dict[str, bool]:
    out = Path(target)
    ch_path = out / "challenge.txt"
    rd_path = out / "README_player.md"
    files_ok = ch_path.exists() and rd_path.exists()
    no_leak = True
    if files_ok:
        combined = ch_path.read_text(encoding="utf-8") + "\n" + rd_path.read_text(encoding="utf-8")
        no_leak = len(scan_text_for_leaks(combined, test_flag)) == 0
    return {"files_present": files_ok, "no_flag_in_source": no_leak}

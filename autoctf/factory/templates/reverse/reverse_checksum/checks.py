from __future__ import annotations

from pathlib import Path
from typing import Any

from autoctf_factory.scanner import scan_text_for_leaks


def run_checks(target: Path, design: dict[str, Any], test_flag: str) -> dict[str, bool]:
    out = Path(target)
    cg = out / "checksum_gate.py"
    rd = out / "README_player.md"
    ok = cg.exists() and rd.exists()
    no_leak = True
    if ok:
        no_leak = len(scan_text_for_leaks(cg.read_text(encoding="utf-8") + rd.read_text(encoding="utf-8"), test_flag)) == 0
    return {"files_present": ok, "no_flag_in_source": no_leak}

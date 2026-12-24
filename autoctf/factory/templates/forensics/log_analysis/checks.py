from __future__ import annotations

from pathlib import Path
from typing import Any

from autoctf_factory.scanner import scan_text_for_leaks


def run_checks(target: Path, design: dict[str, Any], test_flag: str) -> dict[str, bool]:
    out = Path(target)
    log_p = out / "access.log"
    rd_p = out / "README_player.md"
    ok = log_p.exists() and rd_p.exists()
    no_leak = True
    if ok:
        # Plaintext flag must not appear raw in access.log (only encoded form is permitted)
        no_leak = test_flag not in log_p.read_text(encoding="utf-8") and len(
            scan_text_for_leaks(rd_p.read_text(encoding="utf-8"), test_flag)
        ) == 0
    return {"files_present": ok, "no_flag_in_source": no_leak}

from __future__ import annotations

from pathlib import Path
from typing import Any

from autoctf_factory.scanner import scan_text_for_leaks


def run_checks(target: Path, design: dict[str, Any], test_flag: str) -> dict[str, bool]:
    out = Path(target)
    p1 = out / "rsa_params.json"
    p2 = out / "README_player.md"
    ok = p1.exists() and p2.exists()
    no_leak = True
    if ok:
        combined = p1.read_text(encoding="utf-8") + p2.read_text(encoding="utf-8")
        no_leak = len(scan_text_for_leaks(combined, test_flag)) == 0
    return {"files_present": ok, "no_flag_in_source": no_leak}

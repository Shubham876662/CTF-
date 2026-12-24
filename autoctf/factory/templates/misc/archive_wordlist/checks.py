from __future__ import annotations

import zipfile
from pathlib import Path
from typing import Any

from autoctf_factory.scanner import scan_text_for_leaks


def run_checks(target: Path, design: dict[str, Any], test_flag: str) -> dict[str, bool]:
    out = Path(target)
    zp = out / "vault_bundle.zip"
    rd = out / "README_player.md"
    ok = zp.exists() and rd.exists()
    no_leak = True
    if ok:
        with zipfile.ZipFile(zp, "r") as zf:
            content = zf.read("encrypted_bundle.json").decode("utf-8") + zf.read("wordlist.txt").decode("utf-8")
        no_leak = len(scan_text_for_leaks(content + rd.read_text(encoding="utf-8"), test_flag)) == 0
    return {"files_present": ok, "no_flag_in_source": no_leak}

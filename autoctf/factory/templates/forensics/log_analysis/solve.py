from __future__ import annotations

import base64
import re
from pathlib import Path
from typing import Any


def solve(target: Path, design: dict[str, Any]) -> tuple[str, list[str]]:
    log_text = (Path(target) / "access.log").read_text(encoding="utf-8")
    opt = design["structural_option"]

    if opt == "encoded_exfil":
        m = re.search(r"blob=([0-9a-f]+)", log_text)
        if not m:
            raise AssertionError("Exfil blob not found in access.log")
        flag = bytes.fromhex(m.group(1)).decode("utf-8")[::-1]
    else:
        m = re.search(r"token=([A-Za-z0-9+/=]+)", log_text)
        if not m:
            raise AssertionError("Exfil token not found in access.log")
        flag = base64.b64decode(m.group(1)).decode("utf-8")

    return flag, ["parse access.log", f"locate {opt} event", "decode payload"]

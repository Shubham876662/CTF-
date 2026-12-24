from __future__ import annotations

import base64
from pathlib import Path
from typing import Any

from PIL import Image


def solve(target: Path, design: dict[str, Any]) -> tuple[str, list[str]]:
    png_path = Path(target) / "badge.png"
    opt = design["structural_option"]

    if opt == "exif_field":
        with Image.open(png_path) as im:
            b64 = im.info.get("AuthorComment", "")
        flag = base64.b64decode(b64).decode("utf-8")
    elif opt == "trailing_bytes":
        raw = png_path.read_bytes()
        marker = b"AUTOCTF_TRAILER:"
        idx = raw.rfind(marker)
        if idx < 0:
            raise AssertionError("Trailing marker not found")
        b64 = raw[idx + len(marker) :].decode("ascii")
        flag = base64.b64decode(b64).decode("utf-8")
    else:
        with Image.open(png_path) as im:
            pixels = list(im.get_flattened_data() if hasattr(im, "get_flattened_data") else im.getdata())
        flat = [c for px in pixels for c in px]
        length = int("".join(str(flat[i] & 1) for i in range(16)), 2)
        bits = "".join(str(flat[16 + i] & 1) for i in range(length * 8))
        raw = bytes(int(bits[i : i + 8], 2) for i in range(0, len(bits), 8))
        flag = raw.decode("utf-8")

    return flag, ["inspect badge.png", f"extract via {opt}", "decode flag"]

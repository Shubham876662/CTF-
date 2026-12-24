from __future__ import annotations

import base64
from pathlib import Path
from typing import Any

from autoctf_factory.seeds import seeded_rng
from PIL import Image, PngImagePlugin


def compile_challenge(design: dict[str, Any], flag: str, output_dir: Path, seed: int) -> dict[str, Any]:
    rng = seeded_rng(seed)
    opt = design["structural_option"]
    w = int(design["image"].get("width", 64))
    h = int(design["image"].get("height", 64))

    img = Image.new("RGB", (w, h))
    pixels = [
        (rng.randint(20, 220), rng.randint(20, 220), rng.randint(20, 220))
        for _ in range(w * h)
    ]
    img.putdata(pixels)

    b64_payload = base64.b64encode(flag.encode("utf-8")).decode("ascii")
    out_png = output_dir / "badge.png"

    if opt == "exif_field":
        meta = PngImagePlugin.PngInfo()
        meta.add_text("AuthorComment", b64_payload)
        img.save(out_png, format="PNG", pnginfo=meta)
    elif opt == "trailing_bytes":
        img.save(out_png, format="PNG")
        with out_png.open("ab") as fh:
            fh.write(b"\nAUTOCTF_TRAILER:" + b64_payload.encode("ascii"))
    else:
        # Embed 16-bit big-endian length + UTF-8 flag bytes into RGB LSBs
        raw = flag.encode("utf-8")
        bits = f"{len(raw):016b}" + "".join(f"{b:08b}" for b in raw)
        flat = [c for px in pixels for c in px]
        assert len(bits) <= len(flat), "Image too small for LSB payload"
        for idx, bit in enumerate(bits):
            flat[idx] = (flat[idx] & ~1) | int(bit)
        new_pixels = [(flat[i], flat[i + 1], flat[i + 2]) for i in range(0, len(flat), 3)]
        img.putdata(new_pixels)
        img.save(out_png, format="PNG")

    sc = design["scenario"]
    (output_dir / "README_player.md").write_text(
        f"# {sc['title']}\n\n{sc['story']}\n\nTask: Inspect badge.png to uncover the hidden flag.\n",
        encoding="utf-8",
    )
    return {"files": ["badge.png", "README_player.md"], "solve_target": output_dir}

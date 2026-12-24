from __future__ import annotations

from pathlib import Path
from typing import Any

from jinja2 import Environment, FileSystemLoader, select_autoescape

TPL_DIR = Path(__file__).resolve().parent


def compile_challenge(design: dict[str, Any], flag: str, output_dir: Path, seed: int) -> dict[str, Any]:
    _ = flag, seed
    env = Environment(loader=FileSystemLoader(str(TPL_DIR)), autoescape=select_autoescape(["html", "xml"]))
    idor = design["idor"]
    sc = design["scenario"]
    ctx = {
        "structural_option": design["structural_option"],
        "target_id": int(idor["target_id"]),
        "start_id": int(idor["start_id"]),
        "header_name": idor.get("header_name", "X-Account-Ref"),
        "site_name": sc.get("site_name", "Portal"),
        "story": sc["story"],
    }
    (output_dir / "app.py").write_text(env.get_template("app.py.j2").render(**ctx), encoding="utf-8")
    (output_dir / "Dockerfile").write_text(
        "FROM python:3.12-slim\nRUN useradd -m -u 10001 ctfuser\nWORKDIR /app\nCOPY requirements.txt .\n"
        "RUN pip install --no-cache-dir -r requirements.txt\nCOPY app.py .\nUSER 10001\nENV PORT=5000\nEXPOSE 5000\nCMD [\"python\", \"app.py\"]\n",
        encoding="utf-8",
    )
    (output_dir / "requirements.txt").write_text("Flask==3.1.3\nMarkupSafe==3.0.4\n", encoding="utf-8")
    return {"files": ["app.py", "Dockerfile", "requirements.txt"], "solve_target": output_dir}

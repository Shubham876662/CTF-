from __future__ import annotations

import json
import string
from pathlib import Path
from typing import Any

from autoctf_factory.seeds import seeded_rng
from jinja2 import Environment, FileSystemLoader, select_autoescape

TPL_DIR = Path(__file__).resolve().parent


def compile_challenge(design: dict[str, Any], flag: str, output_dir: Path, seed: int) -> dict[str, Any]:
    _ = flag
    rng = seeded_rng(seed)
    env = Environment(loader=FileSystemLoader(str(TPL_DIR)), autoescape=select_autoescape(["html", "xml"]))
    ent = design["entities"]
    sc = design["scenario"]
    notes = [
        ["Quarterly Memo", "All teams must rotate lab credentials."],
        ["Campus Notice", "Scheduled network audit next Monday."],
    ]
    ctx = {
        "session_key": "".join(rng.choices(string.hexdigits, k=24)),
        "content_table": ent["content_table"],
        "secret_table": ent["secret_table"],
        "secret_col": ent["secret_column"],
        "users_table": ent["users_table"],
        "decoy_tables_json": json.dumps(ent.get("decoy_tables", [])),
        "site_name": sc.get("site_name", "Portal"),
        "story": sc["story"],
        "notes_json": json.dumps(notes),
    }
    (output_dir / "app.py").write_text(env.get_template("app.py.j2").render(**ctx), encoding="utf-8")
    (output_dir / "Dockerfile").write_text(
        "FROM python:3.12-slim\nRUN useradd -m -u 10001 ctfuser\nWORKDIR /app\nCOPY requirements.txt .\n"
        "RUN pip install --no-cache-dir -r requirements.txt\nCOPY app.py .\nUSER 10001\nENV PORT=5000\nEXPOSE 5000\nCMD [\"python\", \"app.py\"]\n",
        encoding="utf-8",
    )
    (output_dir / "requirements.txt").write_text("Flask==3.1.3\nMarkupSafe==3.0.4\n", encoding="utf-8")
    return {"files": ["app.py", "Dockerfile", "requirements.txt"], "solve_target": output_dir}

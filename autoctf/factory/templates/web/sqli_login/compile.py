from __future__ import annotations

import json
import string
from pathlib import Path
from typing import Any

from autoctf_factory.seeds import seeded_rng
from jinja2 import Environment, FileSystemLoader, select_autoescape

TPL_DIR = Path(__file__).resolve().parent


def compile_challenge(
    design: dict[str, Any],
    flag: str,
    output_dir: Path,
    seed: int,
) -> dict[str, Any]:
    # Note: flag is intentionally NOT written to app.py or Dockerfile; passed at runtime via FLAG env
    _ = flag
    rng = seeded_rng(seed)
    env = Environment(loader=FileSystemLoader(str(TPL_DIR)), autoescape=select_autoescape(["html", "xml"]))
    ent = design["entities"]
    sc = design["scenario"]
    admin_user = ent["admin_user"]
    users = [[admin_user, "".join(rng.choices(string.ascii_letters + string.digits, k=12))]]
    for i in range(3):
        users.append([f"staff_{i}_{seed % 50}", "".join(rng.choices(string.ascii_letters + string.digits, k=10))])
    notes = [
        ["System Maintenance", "Scheduled maintenance window this Friday."],
        ["Policy Reminder", "Update your portal credentials quarterly."],
    ]
    ctx = {
        "session_key": "".join(rng.choices(string.hexdigits, k=24)),
        "structural_option": design["structural_option"],
        "admin_user": admin_user,
        "users_table": ent["users_table"],
        "notes_table": ent["notes_table"],
        "secret_table": ent["secret_table"],
        "site_name": sc.get("site_name", "Portal"),
        "story": sc["story"],
        "users_json": json.dumps(users),
        "notes_json": json.dumps(notes),
    }
    (output_dir / "app.py").write_text(env.get_template("app.py.j2").render(**ctx), encoding="utf-8")
    (output_dir / "Dockerfile").write_text(env.get_template("Dockerfile.j2").render(), encoding="utf-8")
    (output_dir / "requirements.txt").write_text("Flask==3.1.3\nMarkupSafe==3.0.4\n", encoding="utf-8")
    return {
        "files": ["app.py", "Dockerfile", "requirements.txt"],
        "app_path": output_dir / "app.py",
        "solve_target": output_dir,
    }

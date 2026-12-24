"""Seeded generator for the sqli_login template. Same (seed, difficulty, theme) -> same challenge."""
import random, yaml, pathlib, string
from jinja2 import Environment, FileSystemLoader

ROOT = pathlib.Path(__file__).parent / "templates/web/sqli_login"
THEMES = {  # in the full system the LLM proposes these values as checked JSON; this is the fallback pool
    "hospital": {"site": ["CityCare Portal", "MediLink", "HealthDesk"], "names": ["nurse_riya","dr_mehta","tech_arjun","clerk_neha","dr_iyer"], "welcome": "Staff and patients, welcome."},
    "school":   {"site": ["EduPortal", "ClassConnect", "SchoolHub"],   "names": ["teacher_sam","clerk_ana","coach_ravi","lib_meena","head_rao"], "welcome": "Welcome to the school portal."},
    "bank":     {"site": ["QuickBank", "SafeVault", "MoneyDesk"],      "names": ["teller_dev","audit_isha","mgr_kiran","clerk_om","loan_zara"], "welcome": "Secure online banking."},
}

def make_params(seed: int, difficulty: str, theme: str = "hospital") -> dict:
    spec = yaml.safe_load((ROOT / "spec.yaml").read_text())
    lvl = spec["difficulty_levels"][difficulty]
    rng = random.Random(seed)
    t = THEMES[theme]
    names = rng.sample(t["names"], 4)
    admin = "admin"
    users = [[admin, "".join(rng.choices(string.ascii_letters + string.digits, k=12))]]
    users += [[n, "".join(rng.choices(string.ascii_letters + string.digits, k=10))] for n in names]
    notes = [[f"Notice {i+1}", rng.choice(["Maintenance on Friday.", "New timings announced.", "Please update your records.", "Holiday schedule posted."])] for i in range(rng.randint(3, 6))]
    return {"seed": seed, "difficulty": difficulty, "theme": theme, "style": lvl["style"], "filter": lvl["filter"],
            "site_name": rng.choice(t["site"]), "welcome": t["welcome"], "admin_user": admin, "users": users, "notes": notes,
            "secret_table": "secret_" + "".join(rng.choices(string.ascii_lowercase, k=6)),
            "session_key": "".join(rng.choices(string.hexdigits, k=24))}

def render(params: dict, outdir) -> pathlib.Path:
    env = Environment(loader=FileSystemLoader(str(ROOT / "app")))
    out = pathlib.Path(outdir); out.mkdir(parents=True, exist_ok=True)
    (out / "app.py").write_text(env.get_template("app.py.j2").render(**params))
    return out / "app.py"

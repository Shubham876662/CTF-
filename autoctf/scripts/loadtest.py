"""Load & startup latency measurement script (subprocesses or Docker runner via --docker)."""

from __future__ import annotations

import json
import os
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "factory"))

from autoctf_factory.compiler import compile_template
from autoctf_factory.designs import fallback_design_for_template
from autoctf_factory.flags import make_flag
from autoctf_factory.selector import discover_templates


def _free_port() -> int:
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


def run_load_test(teams: int = 3, instances_per_team: int = 1) -> dict:
    catalog = {t.id: t for t in discover_templates(ROOT / "factory" / "templates")}
    tpl = catalog["sqli_login"]
    timings_ms: list[float] = []
    cleanup_ok = 0
    total = teams * instances_per_team

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        procs: list[subprocess.Popen] = []
        http = requests.Session()
        http.trust_env = False
        for t in range(teams):
            for m in range(instances_per_team):
                design = fallback_design_for_template("sqli_login", seed=10 + t + m, difficulty="easy", theme="hospital")
                app_dir = tmp_dir / f"t{t}_m{m}"
                flag = make_flag(b"load-secret", f"team-{t}", "sqli_login", str(m))
                compile_template(tpl.path, design, flag, app_dir, 10 + t + m)
                port = _free_port()
                t0 = time.monotonic()
                p = subprocess.Popen(
                    [sys.executable, str(app_dir / "app.py")],
                    env=dict(os.environ, FLAG=flag, PORT=str(port), DB_PATH=str(app_dir / "db.sqlite")),
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
                procs.append(p)
                for _ in range(50):
                    try:
                        if http.get(f"http://127.0.0.1:{port}/healthz", timeout=0.5).status_code == 200:
                            timings_ms.append(round((time.monotonic() - t0) * 1000, 1))
                            break
                    except Exception:
                        time.sleep(0.05)

        for p in procs:
            p.terminate()
            p.wait(timeout=5)
            cleanup_ok += 1

    report = {
        "mode": "local_process_simulation",
        "teams": teams,
        "instances_per_team": instances_per_team,
        "total_instances": total,
        "started_count": len(timings_ms),
        "mean_start_ms": round(sum(timings_ms) / len(timings_ms), 1) if timings_ms else None,
        "cleanup_success": f"{cleanup_ok}/{total}",
    }
    out = ROOT / "reports" / "load.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


if __name__ == "__main__":
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 3
    m = int(sys.argv[2]) if len(sys.argv) > 2 else 1
    print(json.dumps(run_load_test(n, m), indent=2))

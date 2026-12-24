from __future__ import annotations

import os
import socket
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

import requests
from autoctf_factory.scanner import scan_text_for_leaks


def _free_port() -> int:
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


def run_checks(target: Path, design: dict[str, Any], test_flag: str) -> dict[str, bool]:
    app_dir = Path(target)
    app_file = app_dir / "app.py"
    df_file = app_dir / "Dockerfile"
    files_ok = app_file.exists() and df_file.exists()
    no_leak = len(scan_text_for_leaks(app_file.read_text(encoding="utf-8") + df_file.read_text(encoding="utf-8"), test_flag)) == 0

    port = _free_port()
    env = dict(os.environ, FLAG=test_flag, PORT=str(port), DB_PATH=str(app_dir / "checks.db"))
    proc = subprocess.Popen(
        [sys.executable, str(app_file)],
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    base = f"http://127.0.0.1:{port}"
    http = requests.Session()
    http.trust_env = False
    healthz_ok = False
    routes_ok = False
    shortcut_blocked = False
    try:
        for _ in range(40):
            try:
                if http.get(f"{base}/healthz", timeout=0.5).status_code == 200:
                    healthz_ok = True
                    break
            except Exception:
                time.sleep(0.1)
        if healthz_ok:
            r_home = http.get(f"{base}/", timeout=2)
            r_login = http.get(f"{base}/login", timeout=2)
            routes_ok = (r_home.status_code == 200) and (r_login.status_code == 200)
            r_admin = http.get(f"{base}/admin", allow_redirects=False, timeout=2)
            shortcut_blocked = (r_admin.status_code == 403) and (test_flag not in r_admin.text) and (test_flag not in r_home.text)
    finally:
        proc.terminate()
        proc.wait(timeout=5)

    return {
        "files_present": files_ok,
        "no_flag_in_source": no_leak,
        "healthz_ok": healthz_ok,
        "routes_respond": routes_ok,
        "shortcut_blocked": shortcut_blocked,
    }

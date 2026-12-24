from __future__ import annotations

import base64
from pathlib import Path
from typing import Any

from autoctf_factory.seeds import seeded_rng


def compile_challenge(design: dict[str, Any], flag: str, output_dir: Path, seed: int) -> dict[str, Any]:
    rng = seeded_rng(seed)
    opt = design["structural_option"]
    attacker_ip = design["log"]["attacker_ip"]
    line_count = int(design["log"].get("line_count", 60))

    b64_flag = base64.b64encode(flag.encode("utf-8")).decode("ascii")
    hex_rev = flag[::-1].encode("utf-8").hex()

    lines: list[str] = []
    insert_at = rng.randint(10, max(12, line_count - 5))
    for i in range(line_count):
        ts = f"03/Dec/2026:10:{i // 60:02d}:{i % 60:02d} +0000"
        ip = f"10.10.{(i % 5) + 1}.{(i % 30) + 10}"
        if i == insert_at:
            if opt == "encoded_exfil":
                lines.append(f'{attacker_ip} - - [{ts}] "POST /telemetry?blob={hex_rev} HTTP/1.1" 200 512')
            elif opt == "failed_login_burst":
                for k in range(4):
                    lines.append(f'{attacker_ip} - - [{ts}] "POST /login?user=admin&try={k} HTTP/1.1" 401 128')
                lines.append(f'{attacker_ip} - - [{ts}] "GET /export?token={b64_flag} HTTP/1.1" 200 512')
            else:
                lines.append(f'{attacker_ip} - - [{ts}] "GET /export?token={b64_flag} HTTP/1.1" 200 512')
        else:
            path = rng.choice(["/health", "/notices", "/index.html", "/static/app.css"])
            lines.append(f'{ip} - - [{ts}] "GET {path} HTTP/1.1" 200 {rng.randint(64, 420)}')

    (output_dir / "access.log").write_text("\n".join(lines) + "\n", encoding="utf-8")
    sc = design["scenario"]
    (output_dir / "README_player.md").write_text(
        f"# {sc['title']}\n\n{sc['story']}\n\nTask: Analyze access.log and recover the exfiltrated flag.\n",
        encoding="utf-8",
    )
    return {"files": ["access.log", "README_player.md"], "solve_target": output_dir}

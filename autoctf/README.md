# AutoCTF — Hybrid Challenge Generation & Isolated Hosting Platform

> Final-Year Computer Engineering Project (Pune)  
> Separated Backend, Hybrid Challenge Factory, Template Catalogue, and Restricted Docker Runner (`e:\CTF\autoctf\`).

## What Is Built
- **Hybrid Challenge Factory (`factory/`)**: `TemplateSelector`, deterministic seeded parameter & `DESIGN` builders (`FallbackDesigner` + `MockLLM` + `OllamaProvider` + `GeminiProvider`), strict JSON Schema & semantic validator with up to 3 LLM repair iterations, leak scanner, deterministic Jinja2 compilers, reference solvers, 5-dimension quality evaluator (hard gates + scored dimensions), and transparent rule-based + optional scikit-learn difficulty estimator.
- **13 Active CTF Templates (`factory/templates/`)**:
  - **Web (4, Docker/Flask)**: `sqli_login`, `sqli_union_search`, `idor_notes`, `jwt_weak_secret`
  - **Crypto (3, Files)**: `layered_cipher` (12 blocks), `weak_rsa`, `substitution_xor`
  - **Misc (2, Files)**: `encoding_chain`, `archive_wordlist`
  - **Forensics (2, Files)**: `log_analysis`, `image_metadata_hidden`
  - **Reverse (2, Files)**: `reverse_keycheck`, `reverse_checksum`
- **FastAPI Control Plane (`backend/`)**: Auth (bcrypt + JWT), Events, Teams, Generation Jobs, 5D Quality Checks, Admin Approve/Reject/Disable, Per-Team Artifact Zip Downloads, Instance Lifecycle, Rate-Limited Dynamic Flag Verification (`HMAC-SHA256` + SHA-256 digests + `hmac.compare_digest`), and Cached Scoreboard matching `openapi.yaml`.
- **Restricted Runner & Infra (`runner/`, `infra/`)**: Service-key signed runner API, approved-digest enforcement, non-root container profile (`--cap-drop ALL`, `no-new-privileges`, CPU/RAM/PID limits, per-team internal network), TTL reaper, and two-host compose files (`docker-compose.control.yml`, `docker-compose.challenge.yml`).

## Quick Start (Local)
```powershell
cd e:\CTF\autoctf
.\.venv\Scripts\python.exe -m pytest -v
.\.venv\Scripts\python.exe scripts/catalogue_status.py
.\.venv\Scripts\python.exe scripts/inspect_templates.py
.\.venv\Scripts\python.exe scripts/seed_demo.py
```

## Security Notes & Honest Limits
- **Never expose intentionally vulnerable challenge apps to the public internet.** Run challenge instances only on localhost or a controlled college LAN.
- **Never commit `.env`, API keys, or real flags.** Defaults use `LLM_PROVIDER=mock` so tests run offline without credentials.
- **Reference solver limit**: Passing `solve.py` proves the intended solution path works; it does not formally prove no easier unintended shortcut exists.
- **Container boundary**: Containers enforce non-root execution, dropped capabilities, resource limits, and per-team internal networks, but container runtimes are not a perfect security boundary against kernel exploits.
- **Difficulty estimation**: Uses transparent rules (`rules-v1.0`) until real solve records are collected and trained via `scripts/train_difficulty.py`.
- **Docker test status**: Web template verification in this environment was executed as local Flask subprocesses because Docker Desktop Linux Engine was not running during the build session; full Docker compose & runner instructions are documented in `BACKEND_AND_CHALLENGE_TESTING_GUIDE.md`.

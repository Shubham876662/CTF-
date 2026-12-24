# AutoCTF — Separated Backend, Challenge Factory & Docker Testing Guide

> **Repository scope:** `e:\CTF\autoctf\` (completely separated from `e:\CTF\frontend\`).  
> **Runtime environment:** Python 3.12 (`e:\CTF\autoctf\.venv\`), FastAPI + SQLAlchemy + Hybrid LLM/Template Factory + Restricted Docker Runner.

---

## 1. What Was Built

AutoCTF implements three separated subsystems under `e:\CTF\autoctf\`:

1. **Hybrid Challenge Factory (`factory/`)**:
   - **Rule-based selection (`factory/autoctf_factory/selector.py`)**: Matches admin requirements (`category`, `challenge_type`, `difficulty`, `theme`) to active templates without exposing internal template IDs.
   - **Seeded deterministic parameters & designs (`seeds.py`, `designs.py`)**: Builds reproducible per-seed parameters and provides `FallbackDesigner` whenever an LLM is offline or fails validation.
   - **Pluggable LLM Layer (`factory/autoctf_factory/llm/`)**:
     - `MockLLM` (`mock_provider.py`): Deterministic offline provider used in CI and local testing (`LLM_PROVIDER=mock`).
     - `OllamaProvider` (`ollama_provider.py`): Local open-weight model support (`OLLAMA_URL`, `OLLAMA_MODEL`).
     - `GeminiProvider` (`gemini_provider.py`): Optional Gemini integration via environment variables (`LLM_PROVIDER=gemini`, `GEMINI_API_KEY`, `GEMINI_MODEL`).
   - **Schema & Semantic Validator + Repair Loop (`validator.py`)**: Validates `DESIGN` JSON against `design.schema.json` and identifier/domain safety rules (`^[a-z][a-z0-9_]{2,30}$`, reserved-word checks), retrying up to 3 repair turns before falling back cleanly.
   - **Leak & Safety Scanner (`scanner.py`)**: Scans generated artifacts to ensure test/real flags, secrets, and raw unsafe leaks do not end up baked into templates or static images.
   - **Deterministic Compiler (`compiler.py`)**: Renders Jinja2 templates and vetted building blocks (`factory/blocks/crypto/`) into downloadable challenge archives or runnable Flask + Docker applications.
   - **5-Dimension Quality Evaluator (`factory/autoctf_factory/quality/evaluator.py`)**: Evaluates `correctness` and `solvability` as **non-overridable hard gates** first, followed by scored `clarity`, `creativity`, and `writeup` dimensions (total out of `100.0`).
   - **Difficulty Estimator (`difficulty.py`)**: Uses transparent rule-based scoring (`rules-v1.0`) plus optional `scikit-learn` retraining once real solve telemetry exists (`scripts/train_difficulty.py`).

2. **13 Active CTF Templates (`factory/templates/`)**:
   All 13 Target templates across 5 categories (`web`, `crypto`, `misc`, `forensics`, `reverse`) are `status: active` (`version: 1.0.0`).

3. **FastAPI Control Plane (`backend/`)**:
   - Auth (`bcrypt` + `PyJWT` access tokens), role-based access (`admin` / `player`), rate-limited login & flag submission.
   - Events, registrations, teams, async/queued generation jobs (`backend/app/workers/jobs.py`), quality report inspection (`/admin/checks/{challenge_id}`), admin approve/reject/publish workflow, audit logging (`AuditLog`), and cached event scoreboards (`/scoreboard/{event_id}`).
   - Dynamic per-team flags via `HMAC-SHA256` (`factory/autoctf_factory/flags.py`), storing only SHA-256 digests and comparing with `hmac.compare_digest`. Never sends real flags to any LLM or API response.
   - Frozen contract in `openapi.yaml` and integration notes in `docs/FRONTEND_INTEGRATION.md`.

4. **Restricted Runner & Two-Host Infrastructure (`runner/`, `infra/`, `docker-compose.yml`)**:
   - `runner/app.py` accepts HMAC-signed lifecycle calls (`/internal/start`, `/internal/stop`, `/internal/extend`, `/internal/reap`) using `RUNNER_SERVICE_KEY`.
   - Enforces the non-root hardened container profile (`user=10001:10001`, `cap_drop=["ALL"]`, `no-new-privileges:true`, `mem_limit="256m"`, `nano_cpus=500_000_000`, `pids_limit=64`, `read_only=True`, `/tmp` tmpfs, per-team `internal=True` Docker bridge networks).
   - `infra/docker-compose.control.yml` (Control Plane: Postgres, Redis, FastAPI API, RQ worker — **no Docker socket mount**) and `infra/docker-compose.challenge.yml` (Challenge Host: private `registry:2`, `runner`, `traefik:v3.1`).

---

## 2. Tools, Packages & Project Layout

Declared in `pyproject.toml`:

| Layer | Packages / Tools |
|---|---|
| Backend API & Auth | `fastapi`, `uvicorn`, `sqlalchemy`, `alembic`, `pydantic`, `pydantic-settings`, `python-multipart`, `PyJWT`, `bcrypt`, `redis`, `rq` |
| Hybrid Factory & Solvers | `Jinja2`, `PyYAML`, `jsonschema`, `Flask`, `MarkupSafe`, `sympy`, `pillow`, `scikit-learn`, `numpy` |
| LLM & HTTP Clients | `google-generativeai`, `requests`, `httpx` |
| Container Hosting & QA | `docker` (Python SDK), `pytest`, `ruff` |

Top-level files & directories in `e:\CTF\autoctf\`:
- `backend/` (`app/main.py`, `app/config.py`, `app/database.py`, `app/security.py`, `app/models/db.py`, `app/workers/jobs.py`, `alembic/`, `tests/test_m6_m7_m8_e2e.py`)
- `factory/` (`autoctf_factory/`, `blocks/`, `schemas/`, `templates/`, `tests/test_m0_m1_m2_m3.py`, `tests/test_m4_m5_m8_templates.py`)
- `runner/` (`app.py`)
- `infra/` (`docker-compose.control.yml`, `docker-compose.challenge.yml`, `Dockerfile.backend`, `Dockerfile.runner`)
- `scripts/` (`inspect_templates.py`, `catalogue_status.py`, `release_test.py`, `ablation.py`, `loadtest.py`, `seed_demo.py`, `export_solves.py`, `train_difficulty.py`)
- `docs/` (`ARCHITECTURE.md`, `TEMPLATE_GUIDE.md`, `DEMO_SCRIPT.md`, `EVALUATION.md`, `FRONTEND_INTEGRATION.md`)
- `reports/` (`ablation.json`, `ablation.md`, `load.json`, `solves_export.csv`)
- `openapi.yaml`, `DECISIONS.md`, `docker-compose.yml`, `.env.example`, `Makefile`, `pyproject.toml`, `README.md`

---

## 3. All 13 Active Templates & Observed Preview Output

Running `.\.venv\Scripts\python.exe scripts/inspect_templates.py` compiles every template with seed `1007`, runs its verification checks + reference solver using a test flag, scores it through the 5-dimension evaluator, and saves inspectable artifacts under `e:\CTF\autoctf\artifacts\preview_samples\challenges\preview_<template_id>\`.

Observed output from running `scripts/inspect_templates.py`:

| Template ID | Category | Delivery | Preview Difficulty | Quality Score | Solver Steps (Observed) | Generated Output Directory & Key Files |
|---|---|---|---|---:|---|---|
| `layered_cipher` | `crypto` | `files` | `easy` | `100.0/100` | `['rot13']` | `preview_layered_cipher/` (`challenge.txt`, `README_player.md`) |
| `substitution_xor` | `crypto` | `files` | `easy` | `100.0/100` | `['identify substitution cipher', 'apply inverse alphabet', 'recover flag']` | `preview_substitution_xor/` (`ciphertext.txt`, `README_player.md`) |
| `weak_rsa` | `crypto` | `files` | `medium` | `100.0/100` | `['inspect n', 'factor small prime via Pollard rho', 'compute d and decrypt']` | `preview_weak_rsa/` (`rsa_params.json`, `README_player.md`) |
| `image_metadata_hidden` | `forensics` | `files` | `medium` | `100.0/100` | `['inspect badge.png', 'extract via exif_field', 'decode flag']` | `preview_image_metadata_hidden/` (`badge.png` — 12486 bytes, `README_player.md`) |
| `log_analysis` | `forensics` | `files` | `easy` | `100.0/100` | `['parse access.log', 'locate access_anomaly event', 'decode payload']` | `preview_log_analysis/` (`access.log` — 4803 bytes, `README_player.md`) |
| `archive_wordlist` | `misc` | `files` | `medium` | `100.0/100` | `['load wordlist.txt', 'dictionary attack encrypted_bundle.json', 'decrypt flag']` | `preview_archive_wordlist/` (`vault_bundle.zip` — 410 bytes, `README_player.md`) |
| `encoding_chain` | `misc` | `files` | `easy` | `100.0/100` | `['base64', 'reverse_text']` | `preview_encoding_chain/` (`payload.txt`, `README_player.md`) |
| `reverse_checksum` | `reverse` | `files` | `medium` | `100.0/100` | `['inspect SALT and TRACE', 'invert additive_checksum step function', 'output recovered flag']` | `preview_reverse_checksum/` (`checksum_gate.py` — 506 bytes, `README_player.md`) |
| `reverse_keycheck` | `reverse` | `files` | `easy` | `100.0/100` | `['inspect TARGET array', 'invert transformed_key transform', 'reconstruct flag']` | `preview_reverse_keycheck/` (`keycheck.py` — 407 bytes, `README_player.md`) |
| `idor_notes` | `web` | `docker` | `easy` | `100.0/100` | `['inspect /notes', 'target 1007 via sequential_id', 'extract admin note flag']` | `preview_idor_notes/` (`app.py`, `Dockerfile`, `requirements.txt`) |
| `jwt_weak_secret` | `web` | `docker` | `medium` | `100.0/100` | `['fetch guest JWT from /token', 'forge admin JWT (wordlist_secret)', 'request /admin']` | `preview_jwt_weak_secret/` (`app.py`, `Dockerfile`, `requirements.txt`) |
| `sqli_login` | `web` | `docker` | `easy` | `100.0/100` | `['open /login', 'submit SQL comment bypass payload', 'read /admin']` | `preview_sqli_login/` (`app.py`, `Dockerfile`, `requirements.txt`, `checks.db`, `runtime.db`) |
| `sqli_union_search` | `web` | `docker` | `hard` | `100.0/100` | `['visit /search', 'enumerate sqlite_master via UNION SELECT', 'read sec_triage_2007.flag_token']` | `preview_sqli_union_search/` (`app.py`, `Dockerfile`, `requirements.txt`, `checks.db`, `runtime.db`) |

All 13 templates returned `status=pending_review` (hard gates passed and ready for admin approval).

---

## 4. Generating & Testing Challenges Without Docker (Local Verification)

Run all commands from `e:\CTF\autoctf\`:

### A. Inspect Every Template & View Generated Files
```powershell
cd e:\CTF\autoctf
.\.venv\Scripts\python.exe scripts/inspect_templates.py
.\.venv\Scripts\python.exe scripts/catalogue_status.py
```
Then inspect any folder under `e:\CTF\autoctf\artifacts\preview_samples\challenges\preview_<template_id>\` to see the exact generated files (`challenge.txt`, `rsa_params.json`, `badge.png`, `vault_bundle.zip`, `checksum_gate.py`, `app.py`, `Dockerfile`, etc.).

### B. Run the Full Automated Test Suite & Benchmarks
```powershell
cd e:\CTF\autoctf
.\.venv\Scripts\python.exe -m pytest -v
.\.venv\Scripts\python.exe scripts/ablation.py
.\.venv\Scripts\python.exe scripts/loadtest.py 3 1
.\.venv\Scripts\python.exe scripts/seed_demo.py
.\.venv\Scripts\python.exe scripts/export_solves.py
.\.venv\Scripts\python.exe scripts/train_difficulty.py
```
To run a multi-seed release sweep for a specific template (writes `reports/release_<template_id>.json`):
```powershell
.\.venv\Scripts\python.exe scripts/release_test.py layered_cipher
```

### C. Run the FastAPI Control Plane Locally (With MockLLM or Gemini)
> **Security rule:** Never hardcode `GEMINI_API_KEY` or `FLAG_HMAC_SECRET` in tracked files. Set them in your shell session or untracked `.env`.

```powershell
cd e:\CTF\autoctf
$env:LLM_PROVIDER="mock"
# Optional: to use Gemini instead of MockLLM, uncomment and supply your own runtime env var:
# $env:LLM_PROVIDER="gemini"
# $env:GEMINI_API_KEY="<your-gemini-api-key>"
# $env:GEMINI_MODEL="gemini-2.5-flash"

.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```
Interactive Swagger UI will be served at `http://127.0.0.1:8000/docs`, matching `openapi.yaml`.

---

## 5. Observed Verification & Measurement Summary

The following results were directly measured from script and test runs in `e:\CTF\autoctf\`:

- **Full `pytest -v` Suite**: `38 passed, 11 warnings in 96.63s`
  - `factory/tests/test_m0_m1_m2_m3.py`: M0 schemas, M1 flags/reproducibility, M2 all 12 crypto block roundtrips (200 cases) & crypto 50-seed releases, M3 LLM mock/repair/fallback + RSA helpers.
  - `factory/tests/test_m4_m5_m8_templates.py`: All 4 Web templates spawned as live local Flask subprocesses and solved end-to-end across supported difficulties (`easy`, `medium`, `hard`), Jinja2 XSS autoescaping check, non-overridable 5D hard gates, and all 6 Misc/Forensics/Reverse templates.
  - `backend/tests/test_m6_m7_m8_e2e.py`: Full HTTP end-to-end flow (register admin/player -> create event -> register -> create team -> generate challenge -> quality checks -> approve/publish -> download artifact zip -> submit wrong & dynamic flags -> verify scoreboard) + runner HMAC signature verification and unapproved image-digest rejection.
- **Template Catalogue (`scripts/catalogue_status.py`)**: `Active templates: 13 / 13 (Target: 13)`.
- **Ablation Study (`reports/ablation.md` / `reports/ablation.json`)**:
  - `A_template_only`: 10 runs, `first_pass_valid=1.0`, `repair_rate=0.0`, `fallback_rate=0.0`, `solver_pass=1.0`, `diversity=10`, `mean_score=100.0`, `time=0.187s`
  - `B_llm_prose_mock`: 10 runs, `first_pass_valid=1.0`, `repair_rate=0.0`, `fallback_rate=0.0`, `solver_pass=1.0`, `diversity=10`, `mean_score=100.0`, `time=0.235s`
  - `C_llm_designer_repair`: 10 runs, `first_pass_valid=0.5`, `repair_rate=0.5`, `fallback_rate=0.0`, `solver_pass=1.0`, `diversity=10`, `mean_score=100.0`, `time=0.219s`
- **Load Smoke Test (`reports/load.json`)**: `mode=local_process_simulation`, `teams=3`, `instances_per_team=1`, `started_count=3`, `mean_start_ms=1145.7`, `cleanup_success="3/3"`.
- **Solve Export & ML Trainer (`scripts/export_solves.py`, `scripts/train_difficulty.py`)**: Exported 6 rows to `reports/solves_export.csv`; trainer exited cleanly with `"insufficient real solve rows (6 < 15); continuing with rule-based scorer"`.
- **Lint (`ruff`)**: Zero undefined-name (`F821`) or duplicate-definition (`F811`) errors; full default check reports style/import-ordering/broad-except notices (`112` notices across `backend`, `factory`, `runner`, `scripts`).
- **Docker Daemon Status During Build**: `docker` CLI (`28.5.2`) and `docker-compose` are installed, while `dockerDesktopLinuxEngine` was stopped on the host during this session. Therefore, Web apps were tested live via local Flask subprocesses and the Runner API was tested via `TestClient`; Section 6 gives the exact steps to run and verify real Docker containers once Docker Desktop Linux Engine is started.

---

## 6. Proper Docker Instance & Two-Host Testing Workflow

Once **Docker Desktop (Linux containers / WSL2 engine)** is running (`docker info` succeeds):

### Step 1 — Build & Test a Single Generated Web Challenge Container (Hardened Profile)
1. Generate fresh sample artifacts if not already present:
   ```powershell
   cd e:\CTF\autoctf
   .\.venv\Scripts\python.exe scripts/inspect_templates.py
   ```
2. Build one of the Web challenge images (e.g., `sqli_login` — note `app.py` initializes its SQLite DB inside `/tmp` at runtime so the root filesystem stays read-only):
   ```powershell
   cd e:\CTF\autoctf\artifacts\preview_samples\challenges\preview_sqli_login
   docker build -t autoctf-sqli-login:test .
   ```
3. Verify **no flag is baked into image layers or metadata** (`no_flag_in_image` gate):
   ```powershell
   docker history --no-trunc autoctf-sqli-login:test
   docker inspect autoctf-sqli-login:test
   ```
4. Launch the container with the exact hardened runtime constraints enforced by `runner/app.py` and inject a runtime dynamic `FLAG`:
   ```powershell
   docker run -d `
     --name autoctf_test_sqli `
     --user 10001:10001 `
     --cap-drop ALL `
     --security-opt no-new-privileges:true `
     --memory 256m `
     --cpus 0.5 `
     --pids-limit 64 `
     --read-only `
     --tmpfs /tmp:rw,noexec,nosuid,size=32m `
     -e PORT=5000 `
     -e FLAG=CTF{0123456789abcdef01234567} `
     -p 127.0.0.1:5050:5000 `
     autoctf-sqli-login:test
   ```
5. Verify health endpoint and non-root execution inside the running container:
   ```powershell
   curl.exe http://127.0.0.1:5050/healthz
   docker exec autoctf_test_sqli id
   ```
6. Run the reference solver or test the exploit manually against `http://127.0.0.1:5050`, confirm `CTF{0123456789abcdef01234567}` is recovered dynamically, then clean up:
   ```powershell
   docker stop autoctf_test_sqli
   docker rm autoctf_test_sqli
   ```
Repeat the same workflow for `preview_sqli_union_search`, `preview_idor_notes`, and `preview_jwt_weak_secret`.

### Step 2 — Run the Local Control Stack (`docker-compose.yml`)
For local Postgres + Redis + Backend API:
```powershell
cd e:\CTF\autoctf
docker compose up --build -d
docker compose ps
```

### Step 3 — Run the Two-Host Split Architecture (`infra/`)
1. Copy `.env.example` to `.env` (untracked) and set strong random `SECRET_KEY`, `FLAG_HMAC_SECRET`, and a shared `RUNNER_SERVICE_KEY`. Optionally set `LLM_PROVIDER` (`mock`, `ollama`, or `gemini`) and `GEMINI_API_KEY` inside `.env`.
2. Start the **Challenge Host** (`registry:2` on `:5000`, `runner` on `:9000` with Docker socket, `traefik:v3.1` on `:8080`):
   ```powershell
   cd e:\CTF\autoctf
   docker compose -f infra/docker-compose.challenge.yml up --build -d
   ```
3. Start the **Control Plane** (`postgres`, `redis`, FastAPI `api` on `:8000`, `worker` — isolated on `control_net` with no `/var/run/docker.sock`):
   ```powershell
   docker compose -f infra/docker-compose.control.yml up --build -d
   ```
4. **Isolation & Security Verification Checks on Running Instances**:
   - Confirm `api` and `worker` containers cannot access `/var/run/docker.sock`.
   - Confirm runner rejects unsigned `/internal/start` calls (`401`) and rejects non-allowlisted / unapproved image digests (`403`).
   - Confirm each started challenge instance gets its own Docker bridge network with `internal: true` (no outbound internet egress and no route to `control_net` Postgres/Redis).
   - Confirm `/internal/reap` stops and removes expired instances after TTL expiry.

### Step 4 — Security Reminder
Run intentionally vulnerable challenge containers strictly on `127.0.0.1` or an isolated lab/LAN network — **never expose challenge containers directly to the public internet.**

# AutoCTF Live Demo Script & Fallback Plan

## Step 1: Verify Catalogue & Tests
```powershell
cd e:\CTF\autoctf
.\.venv\Scripts\python.exe scripts/catalogue_status.py
.\.venv\Scripts\python.exe -m pytest -v
```

## Step 2: Inspect Generated Samples Across All 13 Templates
```powershell
.\.venv\Scripts\python.exe scripts/inspect_templates.py
```

## Step 3: Seed Demo Event & Start Backend API
```powershell
.\.venv\Scripts\python.exe scripts/seed_demo.py
.\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --port 8000
```

## Fallback Plan (Offline / No LLM / No Docker Daemon)
- Set `LLM_PROVIDER=mock` in `.env` so `MockLLM` + `FallbackDesigner` run deterministically with zero external network calls.
- Web template verification runs each generated Flask app in an isolated local subprocess on `127.0.0.1` via `checks.py` and `solve.py`.

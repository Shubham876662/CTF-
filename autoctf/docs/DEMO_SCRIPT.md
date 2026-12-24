# AutoCTF Live Demo Script & Fallback Plan

## Step 1: Verify Catalogue & Tests
```powershell
cd autoctf
python scripts/catalogue_status.py
python -m pytest -v
```

## Step 2: Inspect Generated Samples Across All 13 Templates
```powershell
python scripts/inspect_templates.py
```

## Step 3: Seed Demo Event & Start Backend API
```powershell
python scripts/seed_demo.py
python -m uvicorn app.main:app --app-dir backend --port 8000
```

## Fallback Plan (Offline / No LLM / No Docker Daemon)
- Set `LLM_PROVIDER=mock` in `.env` so `MockLLM` + `FallbackDesigner` run deterministically with zero external network calls.
- Web template verification runs each generated Flask app in an isolated local subprocess on `127.0.0.1` via `checks.py` and `solve.py`.

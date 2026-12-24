# AutoCTF Production Deployment Guide

This guide covers deploying the backend to Render and the frontend to Vercel. Both platforms support the configuration below, but no cloud resources are created by repository scripts.

## Architecture

- **Frontend (Vercel):** static Vite bundle from `frontend/`. It calls the backend directly using `VITE_API_BASE_URL`.
- **Backend API (Render Web Service):** FastAPI from `autoctf/`, listening on `$PORT`, backed by Render PostgreSQL.
- **Generation worker (optional Render Background Worker):** RQ worker consuming generation jobs from Render Key Value/Redis when `GENERATION_QUEUE=rq`.
- **Database migrations:** Alembic upgrade command run before the API starts (Render pre-deploy command or release step).

## 1. Backend on Render (Web Service)

Create a Render Web Service from the repository with:

| Setting | Value |
| --- | --- |
| Root Directory | `autoctf` |
| Runtime | Python 3.12 |
| Build Command | `pip install -e .` |
| Pre-Deploy Command | `python -m alembic -c backend/alembic.ini upgrade head` |
| Start Command | `python -m uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port $PORT` |
| Health Check Path | `/healthz` |

Required environment variables:

| Variable | Value |
| --- | --- |
| `APP_ENV` | `production` |
| `SECRET_KEY` | unique random value, at least 32 characters |
| `FLAG_HMAC_SECRET` | unique random value, at least 32 characters |
| `RUNNER_SERVICE_KEY` | unique random value, at least 32 characters (required by settings validation even when Docker runner is unused) |
| `DATABASE_URL` | Render PostgreSQL connection string (`postgresql://...`; normalized to `postgresql+psycopg://` internally) |
| `CORS_ORIGINS` | exact Vercel production origin, e.g. `https://your-app.vercel.app` (comma-separated for multiple; no trailing slash, no `*`) |
| `LLM_PROVIDER` | `mock` (no external LLM calls) or `gemini` |
| `GEMINI_API_KEY` | required only when `LLM_PROVIDER=gemini` |
| `BOOTSTRAP_ADMIN_EMAIL` | optional first admin email |
| `BOOTSTRAP_ADMIN_PASSWORD` | optional first admin password, at least 12 characters; set together with the email |
| `GENERATION_QUEUE` | `background` (default) or `rq` |
| `REDIS_URL` | required when `GENERATION_QUEUE=rq`; otherwise optional |
| `DEMO_MODE` | `false` for a normal production deployment; `true` only for the public no-Docker demo |
| `DEMO_SEED_ON_START` | `true` with `DEMO_MODE=true` to seed the public demo challenge |

Notes:
- Settings validation intentionally fails fast on placeholder/short production secrets, non-PostgreSQL production databases, `rq` without `REDIS_URL`, empty production CORS, invalid queue values, or incomplete bootstrap admin credentials.
- Do not enable Docker runner on Render unless a separate runner host is reachable at `RUNNER_URL` and configured with the same `RUNNER_SERVICE_KEY`. For a hosted demo without Docker, set `DEMO_MODE=true`; demo instances use `demo://` URLs and never start containers.
- Production OTP emails are not implemented yet: `/auth/otp/send` hides `dev_code` in production but does not deliver an email. Keep registration disabled or use another verification path for production users until an email provider is added.

## 2. Frontend on Vercel

Import the repository in Vercel with:

| Setting | Value |
| --- | --- |
| Root Directory | `frontend` |
| Framework Preset | Vite |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Environment Variable | `VITE_API_BASE_URL=https://your-backend.onrender.com` |

Rules:
- `VITE_API_BASE_URL` is the backend origin/root, with no trailing slash and no `/api/v1` suffix.
- Set the same value as `CORS_ORIGINS` on the Render API (the exact Vercel origin, including `https://`).
- Never put backend secrets or `GEMINI_API_KEY` in `VITE_*` variables; those are embedded in the browser bundle.
- `frontend/vercel.json` provides SPA rewrites for `/login`, `/admin`, `/player`, and other client-side routes.
- Set `VITE_PROTOTYPE_MODE=false` (or omit it) for production. Production builds default to backend authentication.

## 3. Optional RQ Worker on Render

Only needed when `GENERATION_QUEUE=rq`. Create a Render Background Worker from the same repository:

| Setting | Value |
| --- | --- |
| Root Directory | `autoctf` |
| Runtime | Python 3.12 |
| Build Command | `pip install -e .` |
| Start Command | `PYTHONPATH=backend:factory rq worker --url $REDIS_URL` |

Use the same `DATABASE_URL`, `REDIS_URL`, `RUNNER_SERVICE_KEY`, and `GENERATION_QUEUE=rq` values as the web service so the worker can import `app.workers.jobs.execute_generation_job_by_id`. If `REDIS_URL` uses TLS, use the `rediss://` form supplied by your Redis provider. Without a worker, leave `GENERATION_QUEUE=background`.

## 4. Public Demo Mode

Use `DEMO_MODE=true` for a public hosted demo that needs no Docker runner:

- Startup seeds a `public-demo` event with six MockLLM-generated challenges when `DEMO_SEED_ON_START=true`.
- Challenge start creates a simulated `demo://` instance and a dynamic team flag, without launching containers or invoking the runner service.
- Player probes use `POST /challenges/{challenge_id}/demo-target`, implemented safely in-process for SQLi login, UNION search, IDOR, JWT, and generic fallback templates.
- Runner background reaping and runner stop/extend calls are skipped for demo instances.
- `GET /healthz` reports `{"status": "ok", "demo_mode": true}` when demo mode is active.

## 5. Database Migrations

The Alembic baseline is `13367002e92f`; head adds the `otp_codes` table and unique email index (`8cb1fb842b98`). Run migrations from `autoctf/`:

```powershell
python -m alembic -c backend/alembic.ini current
python -m alembic -c backend/alembic.ini upgrade head
python -m alembic -c backend/alembic.ini check
```

For a fresh database this creates the full schema from the initial revision through head. `database/schema.sql` is generated for reference and is not executed by the application.

## 6. Environment Template

Copy `autoctf/.env.example` to `autoctf/.env` for local development (SQLite + MockLLM by default). Production values should be entered in the Render/Vercel dashboards, never committed. Local Windows PowerShell can set `$env:APP_ENV="production"` etc. for smoke tests, but do not reuse production secrets locally.

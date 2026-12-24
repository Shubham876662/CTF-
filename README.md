# AutoCTF – Intelligent Multi-Category CTF Generation and Hosting Platform

## Repository Layout
- **`frontend/`** – React + Vite + TypeScript + Tailwind CSS application for public, admin, player, and developer workspaces.
- **`autoctf/`** – FastAPI control plane, hybrid challenge factory (13 templates), restricted Docker runner, Alembic migrations, tests, and infrastructure compose files.
- **`database/schema.sql`** – SQLite-dialect schema generated from the Alembic migration chain. The SQLAlchemy ORM models remain the source of truth.
- **`.env.example` / `frontend/.env.example`** – Frontend environment template (`VITE_API_BASE_URL` must be the backend root, without `/api/v1`).
- **`autoctf/.env.example`** – Backend/factory/runner template for SQLite development, PostgreSQL production, Redis/RQ, CORS, and public demo mode.

## Local Development
Backend (SQLite + MockLLM by default):
```powershell
cd autoctf
python -m pytest -v
python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

Frontend:
```powershell
cd frontend
npm install
Copy-Item ..\.env.example .env
npm run dev
```

Generated challenge artifacts require `python -m pip install -e ".[dev]"` in `autoctf/` (or an activated virtual environment with the project installed).

## Production Deployment
- **Backend**: FastAPI on Render with PostgreSQL. From `autoctf/`, use build `pip install -e .`, migrate `python -m alembic -c backend/alembic.ini upgrade head`, start `python -m uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port $PORT`.
- **Frontend**: Vercel project with root directory `frontend`, build `npm run build`, output `dist`, and `VITE_API_BASE_URL` set to the backend root URL.
- Full environment variable list, public demo mode, optional RQ queue, and verification steps are in [`autoctf/docs/DEPLOYMENT.md`](autoctf/docs/DEPLOYMENT.md).

## Demo Accounts (Prototype Mode Only)
When `VITE_PROTOTYPE_MODE=true` (default in `npm run dev`), `/login` offers quick access:
- **Admin / Organizer**: `admin@autoctf.io`
- **Player**: `player@autoctf.io`

Production builds default to backend authentication; create the first admin with `BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD`.

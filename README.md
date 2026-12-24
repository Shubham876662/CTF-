# AutoCTF – Intelligent Multi-Category CTF Generation and Hosting Platform

## Current Scope (Frontend + PostgreSQL Schema)
This repository contains:
- **`frontend/`**: Complete React + Vite + TypeScript + Tailwind CSS web application implementing all three role experiences:
  - **Public Website**: Home, Events Discovery, Event Details + Registration, Pricing (Free / Pro / College), About, Contact Enquiry Form, Login, Registration, and Custom 404.
  - **Admin / Organizer Workspace**: All 14 views (Dashboard, My Events, Create Event, Challenge Generator with 6-step pipeline, Challenge Library with ML predictions & quality checks, Docker Instances, Participants, Teams, Submissions, Leaderboard, Certificates with PDF export, Pricing & Plans editor, Contact Enquiries, Settings & Audit Logs).
  - **Player Workspace**: All 9 views (Dashboard, Explore Events, My Events, My Team with invite codes, Challenges board & Interactive Solver + simulated isolated Docker Web target, My Submissions, Leaderboard, PDF Certificates download, Profile).
- **`database/schema.sql`**: Authoritative backend schema, generated from the SQLAlchemy ORM models via the initial Alembic migration (`autoctf/backend/alembic/versions/`). The ORM models are the single source of truth: change them, then run `alembic revision --autogenerate` + `alembic upgrade head`. The file shows the SQLite dialect (default dev database); for PostgreSQL set `DATABASE_URL` and run `alembic upgrade head`.
- **`.env.example`**: Frontend environment template (`VITE_API_BASE_URL`, `VITE_LAN_HOST_MODE`).

*(Backend FastAPI / Redis + RQ / Docker Runner services are intentionally deferred to the next stage as requested.)*

## Local Development
```powershell
cd frontend
npm install
npm run dev
```

## Production Build Verification
```powershell
cd frontend
npm run build
```

## Demo Accounts (Prototype Mode)
Use the quick sign-in buttons on `/login`:
- **Admin / Organizer**: `admin@autoctf.io`
- **Player**: `player@autoctf.io`

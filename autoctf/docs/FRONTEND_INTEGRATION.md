# Frontend Integration Contract (`openapi.yaml`)

The React frontend lives separately in `frontend/`. When integrating it:

1. Point `VITE_API_BASE_URL` in `frontend/.env` to the backend root, e.g. `http://localhost:8000` (no trailing slash and no `/api/v1`).
2. Ensure `CORS_ORIGINS` in `autoctf/.env` includes `http://localhost:5173`.
3. Key workflows:
   - **Auth**: `POST /auth/register`, `POST /auth/login` -> store Bearer JWT -> `GET /me`.
   - **Event Creation**: `POST /events` (admin), `GET /events`, `POST /events/{id}/register` (player).
   - **Hybrid Generation & Polling**: `POST /admin/generate` returns `{job_id, status, challenge_ids}` -> poll `GET /admin/jobs/{job_id}` -> inspect `GET /admin/checks/{challenge_id}` -> `POST /admin/publish/{challenge_id}` or `POST /admin/reject/{challenge_id}`.
   - **Gameplay**: `GET /events/{id}/challenges` -> `GET /challenges/{id}/file` (per-team zip) or `POST /challenges/{id}/start` -> `POST /challenges/{id}/submit` -> `GET /scoreboard/{event_id}`.

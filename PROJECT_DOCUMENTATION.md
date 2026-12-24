# AutoCTF — Complete Project & Engineering Documentation

> **Project**: AutoCTF – Intelligent Multi-Category CTF Generation and Hosting Platform  
> **Current Phase**: Frontend + FastAPI Backend + Hybrid Challenge Factory + Restricted Docker Runner
> **Last Updated**: 2026-12-24

---

## 1. Executive Summary & Current Status

### What Has Been Built
1. **Complete Multi-Role React + Vite + TypeScript + Tailwind CSS Frontend (`frontend/`)**:
   - **Public Website**: Home, Events Discovery, Event Details + Registration, Pricing, About, Contact Enquiry Form, Login, Registration, and Custom 404.
   - **Admin / Organizer Workspace**: Dashboard, My Events (lifecycle controls), unified **Create Event & Generate** workflow (combining Event Creation + 6-step Challenge Generation Pipeline in one option), Challenge Library (QA + ML difficulty + approval/publish lifecycle), Docker Instances monitor, Participants, Teams, Submissions, Leaderboard, Certificates (templates, issuance, revocation, PDF export), Read-Only Pricing & Plans view, Contact Enquiries, and Settings + Audit Logs.
   - **Internal Developer Workspace** *(private, excluded from public navigation & `robots.txt`)*: Dedicated `/developer-login` and `/developer/*` console for editing Pricing Plans (`FREE`, `PRO`, `COLLEGE`), system configuration, contact enquiries, and audit logs.
   - **Player Workspace**: Dashboard, Explore Events, My Events, My Team (create/join via invite code), Challenges Board + Interactive Challenge Solver (with simulated isolated Docker Web targets, hints, downloadable artifacts, and rate-limited flag submission), My Submissions, Leaderboard, PDF Certificate downloads (`jsPDF`), and Profile.
2. **Relational Schema — single authoritative source (`database/schema.sql` + Alembic)**:
   - The backend SQLAlchemy ORM models (`autoctf/backend/app/models/db.py`) define the schema; the Alembic migration chain (`backend/alembic/versions/`, head `8cb1fb842b98`) creates it for SQLite (default dev DB) and PostgreSQL (via `DATABASE_URL` + `alembic upgrade head`).
   - `database/schema.sql` is generated from the migration chain and documents the resulting tables. Schema changes go through `alembic revision --autogenerate`, never by hand-editing SQL.
3. **Production-Readiness Groundwork**:
   - SPA fallback rewrites (`frontend/public/_redirects`, `frontend/vercel.json`)
   - SEO & crawler rules (`frontend/index.html`, `frontend/public/robots.txt`)
   - React Error Boundary (`ErrorBoundary.tsx`), custom 404 (`NotFoundPage.tsx`), toast feedback (`ToastContainer.tsx`), client-side validation, and `.env.example`.

### Implemented Backend & Deployment Features
- **FastAPI Backend (`autoctf/backend/app/...`)**: Auth (JWT + bcrypt), Events, Teams, Generation Jobs, Quality Checks, Admin Approval, Artifact Downloads, Instance Lifecycle, Rate-Limited Dynamic Flag Verification, and Cached Scoreboard.
- **Configurable Generation Queue**: In-process background tasks by default, or Redis + RQ via `GENERATION_QUEUE=rq` and `REDIS_URL` with `app.workers.jobs.execute_generation_job_by_id`.
- **Isolated Docker Runner (`autoctf/runner/`)**: Separate service holding Docker Engine socket access, signed API requests, approved digest allowlist, non-root containers with resource limits, per-team networks, and TTL cleanup. Deployment steps are in `autoctf/docs/DEPLOYMENT.md`.
- **Public Demo Mode**: `DEMO_MODE=true` seeds six MockLLM challenges, starts simulated `demo://` instances, and serves `POST /challenges/{challenge_id}/demo-target` without Docker or runner access.
- **Portable Database Setup**: SQLite for local development and PostgreSQL for production, both driven by the Alembic chain through `python -m alembic -c backend/alembic.ini upgrade head`.

### Remaining Operational Work
- **OTP Email Delivery**: `dev_code` is hidden in production, but no SMTP/email provider is configured yet; use admin bootstrap credentials until an email provider is added.
- **Cloud Provisioning**: Render, Vercel, PostgreSQL, and optional Redis resources must be created in the platform dashboards using `autoctf/docs/DEPLOYMENT.md`.
- **Production Docker Runner Host**: A normal non-demo production deployment requires a reachable runner host; `DEMO_MODE=true` is the supported no-Docker public mode.
- **Persistent Object Storage**: Generated challenge artifacts currently use local disk (`ARTIFACTS_DIR`); move to object storage for multi-instance deployments.

---

## 2. Complete Directory & File Inventory

```text
CTF/
├── .env.example                                  # Frontend environment variables template
├── PROJECT_DOCUMENTATION.md                      # This complete reference document
├── README.md                                     # Quick-start & demo credentials guide
├── database\
│   └── schema.sql                                # Authoritative schema generated from the ORM/Alembic migration
└── frontend\
    ├── index.html                                # Document metadata, Inter font, root mount
    ├── package.json                              # Dependencies: react, react-router-dom, lucide-react, jspdf, tailwindcss
    ├── postcss.config.js                         # PostCSS plugins (tailwindcss, autoprefixer)
    ├── tailwind.config.js                        # Theme colors, font family, card/elevated shadows
    ├── tsconfig.json / tsconfig.app.json         # Strict TypeScript compiler configuration
    ├── vercel.json                               # SPA rewrite rules for Vercel hosting
    ├── vite.config.ts                            # Vite config (host: true, port: 5173 for local/LAN)
    ├── public\
    │   ├── _redirects                            # SPA fallback for Netlify/static hosts
    │   └── robots.txt                            # Disallows /admin/, /player/, /developer/, /developer-login
    └── src\
        ├── App.tsx                               # Router + RequireRole route guards
        ├── index.css                             # Tailwind base + .card-surface, .btn-primary, .btn-secondary, .input-field
        ├── main.tsx                              # React entry point
        ├── types\
        │   └── database.ts                       # TypeScript interfaces mirroring all 24 PostgreSQL tables
        ├── data\
        │   └── seed.ts                           # Initial prototype seed (users, events, templates, challenges, plans, etc.)
        ├── store\
        │   └── AutoCTFContext.tsx                # State store, auth, role checks, generation pipeline, flag validation
        ├── utils\
        │   └── pdfCertificate.ts                 # Landscape A4 PDF certificate generator using jsPDF
        ├── components\
        │   ├── ErrorBoundary.tsx                 # Global crash fallback UI
        │   ├── EventBanner.tsx                   # SVG architectural banner graphics (cyber/web/forensics/crypto)
        │   ├── Logo.tsx                          # AutoCTF Shield + wordmark component
        │   ├── ToastContainer.tsx                # Bottom-right toast notification stack
        │   └── ui.tsx                            # StatusBadge, CategoryPill, DifficultyPill, StatCard, date formatters
        ├── layouts\
        │   ├── PublicLayout.tsx                  # Sticky public navbar, mobile drawer, footer
        │   └── WorkspaceLayout.tsx               # Dark navy sidebar (#1E1D46) + top bar for admin / player / developer
        └── pages\
            ├── NotFoundPage.tsx                  # Custom 404 page
            ├── public\
            │   ├── HomePage.tsx                  # Hero, 5 categories, featured events, features, workflow, pricing preview
            │   ├── EventsPage.tsx                # Event search, status pills, category dropdown, horizontal event cards
            │   ├── EventDetailsPage.tsx          # Banner, 4 info cards, Overview/Rules/Categories/Prizes tabs, registration modal
            │   ├── PricingPage.tsx               # Dynamic Free / Pro / College plan cards
            │   ├── AboutPage.tsx                 # Mission, 5 categories, architecture highlights
            │   ├── ContactPage.tsx               # Validated enquiry form saving to contact_messages
            │   └── AuthPages.tsx                 # LoginPage & RegisterPage (with Demo Admin / Demo Player buttons)
            ├── admin\
            │   ├── AdminDashboardPage.tsx        # 6 summary cards + recent events, submissions, generation jobs, Docker summary
            │   ├── AdminEventsPages.tsx          # AdminEventsPage (Edit/Publish/Pause/Resume/End/Cancel) + legacy AdminCreateEventPage
            │   ├── AdminEventAndGeneratorPage.tsx# Unified "Create Event & Generate" page (Tab 1: Create Event, Tab 2: Generator)
            │   ├── AdminChallengeLibraryPage.tsx # Library table + View (ML/QA checks), Edit, Regenerate, Approve, Publish, Archive
            │   ├── AdminDockerInstancesPage.tsx  # Container table + Start, Stop, Restart, Inspect modal
            │   ├── AdminOperationsPages.tsx      # AdminParticipantsPage, AdminTeamsPage, AdminSubmissionsPage, LeaderboardView
            │   └── AdminManagementPages.tsx      # AdminCertificatesPage, AdminPricingPage (read-only), AdminEnquiriesPage, AdminSettingsPage
            ├── developer\
            │   └── DeveloperPages.tsx            # DeveloperLoginPage, DeveloperDashboardPage, DeveloperPricingPage (editable), DeveloperSettingsPage
            └── player\
                ├── PlayerDashboardPage.tsx       # 4 stat cards, My Events, Upcoming Events, Recent Submissions
                ├── PlayerEventsAndTeamPages.tsx  # PlayerExploreEventsPage, PlayerMyEventsPage, PlayerMyTeamPage
                ├── PlayerChallengesPage.tsx      # PlayerChallengesPage + PlayerChallengeSolvePage (hints, files, Web lab, flag submit)
                └── PlayerAccountPages.tsx        # PlayerSubmissionsPage, PlayerCertificatesPage (PDF download), PlayerProfilePage
```

---

## 3. Design System Tokens

| Token | Value | Usage |
| :--- | :--- | :--- |
| Canvas Background | `#F4F6FA` | Main page & workspace background |
| Card Surface | `#FFFFFF` | Cards, modals, tables (`border: #E5E9F2`) |
| Primary Text (Navy) | `#25334A` | Headings, table headers, primary labels |
| Secondary Text | `#5D6B82` / `#8A94A6` | Descriptions, metadata, timestamps |
| Primary Accent (Purple) | `#6554C0` (hover `#5343AD`) | Primary buttons, active tabs/pills, highlights |
| Light Accent | `#F0EEFC` | Icon badges, active role chips |
| Sidebar Background | `#1E1D46` / `#1B1A43` | Admin, Developer, and Player navigation sidebar |
| Font Family | `Inter, system-ui, sans-serif` | Clean sans-serif typography |
| Icons | `lucide-react` | All UI icons |

---

## 4. Roles, Authentication & Route Map

### Demo / Seed Accounts (`src/data/seed.ts`)
| Role | User ID | Email | Full Name | Access |
| :--- | :--- | :--- | :--- | :--- |
| `developer` | `usr-dev-1` | `dev@autoctf.io` | Platform Developer | Internal Developer Portal (`/developer-login` -> `/developer/*`) |
| `admin` | `usr-admin-1` | `admin@autoctf.io` | Aarav Sharma | Admin / Organizer Workspace (`/admin/*`) |
| `player` | `usr-player-1` | `player@autoctf.io` | Riya Patel | Player Workspace (`/player/*`) |
| `player` | `usr-player-2` | `kabir@campussec.edu` | Kabir Verma | Player (`Team Byte`) |
| `player` | `usr-player-3` | `ananya@vitsec.edu` | Ananya Rao | Player (`Team Nexus`) |
| `player` | `usr-player-4` | `devansh@coep.ac.in` | Devansh Mehta | Player (`Team Alpha` member) |

### Route Table (`src/App.tsx`)

#### A. Public Website (`PublicLayout`)
| Path | Component | Notes |
| :--- | :--- | :--- |
| `/` | `HomePage` | Hero, 5 categories, featured events, features, workflow, pricing preview |
| `/events` | `EventsPage` | Search, `All / Live / Upcoming / Past` filter, category filter |
| `/events/:slug` | `EventDetailsPage` | Overview, rules, categories, prizes, registration modal |
| `/pricing` | `PricingPage` | Reads `state.pricing_plans` (`is_available = true`) |
| `/about` | `AboutPage` | Mission, categories, architecture summary |
| `/contact` | `ContactPage` | Saves enquiries to `state.contact_messages` |
| `/login` | `LoginPage` | Public login + Demo Admin & Demo Player quick sign-in |
| `/register` | `RegisterPage` | Account signup (`player` or `organizer` role) |
| `*` | `NotFoundPage` | Custom 404 |

#### B. Admin / Organizer Workspace (`RequireRole allowed={['admin', 'organizer']}`)
| Sidebar Label | Path | Component | Key Capabilities |
| :--- | :--- | :--- | :--- |
| Dashboard | `/admin` | `AdminDashboardPage` | 6 KPIs + Recent Events, Submissions, Generation Jobs, Docker Summary |
| My Events | `/admin/events` | `AdminEventsPage` | Edit modal, Publish Live, Pause, Resume, End, Cancel |
| Create Event & Generate | `/admin/create-event` | `AdminEventAndGeneratorPage` | **Unified option**: Tab 1 Create Event (`Save Event Only` or `Save & Generate Challenges`); Tab 2 Challenge Generator (`6-step` pipeline) |
| *(Alias Redirect)* | `/admin/generator` | Redirect | Redirects to `/admin/create-event?tab=generate` |
| Challenge Library | `/admin/library` | `AdminChallengeLibraryPage` | Filter by category; View ML prediction & QA checks, Edit, Regenerate, Approve, Publish, Archive |
| Docker Instances | `/admin/instances` | `AdminDockerInstancesPage` | Start new instance, Stop, Restart, Inspect container limits & network isolation |
| Participants | `/admin/participants` | `AdminParticipantsPage` | View registrations, organization, team/individual mode, status |
| Teams | `/admin/teams` | `AdminTeamsPage` | View teams, invite codes, leaders, roster counts |
| Submissions | `/admin/submissions` | `AdminSubmissionsPage` | View all flag attempts, previews, points awarded, results |
| Leaderboard | `/admin/leaderboard` | `LeaderboardView` | Event selector + live ranked table |
| Certificates | `/admin/certificates` | `AdminCertificatesPage` | Create template, issue certificate, download PDF, revoke |
| Pricing and Plans | `/admin/pricing` | `AdminPricingPage` | **Read-only** view of plans & limits (editing restricted to Developer) |
| Contact Enquiries | `/admin/enquiries` | `AdminEnquiriesPage` | Update enquiry status (`New`, `In Progress`, `Resolved`) |
| Settings | `/admin/settings` | `AdminSettingsPage` | Platform settings, College LAN mode, reset prototype state, audit logs |

#### C. Internal Developer Portal (`RequireRole allowed={['developer']}`, Hidden from Public)
| Sidebar Label | Path | Component | Key Capabilities |
| :--- | :--- | :--- | :--- |
| *(Login Gate)* | `/developer-login` | `DeveloperLoginPage` | Isolated dark-indigo login screen; no links on public site |
| Overview | `/developer` | `DeveloperDashboardPage` | System KPIs + full platform audit log |
| Pricing & Plan Editor | `/developer/pricing` | `DeveloperPricingPage` | Edit plan name, price, billing type, challenge/participant/event limits, features, availability |
| Contact Enquiries | `/developer/enquiries` | `AdminEnquiriesPage` | Platform enquiry triage |
| System Settings | `/developer/settings` | `DeveloperSettingsPage` | LAN subnet, container TTL, rate limit, Ollama endpoint, database reset |

#### D. Player Workspace (`RequireRole allowed={['player', 'admin', 'organizer']}`)
| Sidebar Label | Path | Component | Key Capabilities |
| :--- | :--- | :--- | :--- |
| Dashboard | `/player` | `PlayerDashboardPage` | Joined Events, Solved, Total Points, Current Rank, My Events, Recent Submissions |
| Explore Events | `/player/explore` | `PlayerExploreEventsPage` | Search & quick individual registration |
| My Events | `/player/events` | `PlayerMyEventsPage` | Joined events + team management / challenge shortcuts |
| My Team | `/player/team` | `PlayerMyTeamPage` | Create team, copy invite code, join team by invite code (enforces `max_team_size`) |
| Challenges | `/player/challenges` | `PlayerChallengesPage` | Event & category filters, solved status, points |
| *(Solve View)* | `/player/challenges/:eventId/:challengeId` | `PlayerChallengeSolvePage` | Description/Hints/Files tabs, artifact download, isolated Web target modal, dynamic flag submit |
| My Submissions | `/player/submissions` | `PlayerSubmissionsPage` | Personal/team submission history |
| Leaderboard | `/player/leaderboard` | `LeaderboardView` | Event rankings |
| Certificates | `/player/certificates` | `PlayerCertificatesPage` | View & download issued PDF certificates |
| Profile | `/player/profile` | `PlayerProfilePage` | Edit full name, organization, phone, avatar URL |

---

## 5. Form Fields & Interactive Workflows Reference

### Public Contact Form (`ContactPage.tsx` -> `contact_messages`)
- `full_name` (required text)
- `email` (required email)
- `organization` (required text — College / Organization)
- `phone` (optional tel)
- `enquiry_type` (`General Enquiry` | `Host a CTF` | `Pricing` | `Technical Support`)
- `subject` (required text)
- `message` (required textarea)

### Create Event Form (`AdminEventAndGeneratorPage.tsx` -> `events`)
- `name`, `slug` (auto-slugified), `short_description`, `full_description`
- `banner_theme` (`cyber` | `web` | `forensics` | `crypto`)
- `start_at`, `end_at`, `registration_deadline`
- `categories` (`web`, `crypto`, `forensics`, `reverse`, `misc`)
- `participation_type` (`both` | `team` | `individual`), `min_team_size`, `max_team_size`, `max_participants`
- `points_config` (`easy`, `medium`, `hard`)
- `visibility` (`public` | `private` | `unlisted`), `status` (`draft` | `upcoming` | `live`)
- `rules`, `prizes`

### Challenge Generator Form (`AdminEventAndGeneratorPage.tsx` -> `generation_jobs`)
- `eventId`, `totalCount` (1–50)
- `selectedCategories` (5 categories), `selectedModules` (15 predefined templates across all 5 categories)
- `easyCount`, `mediumCount`, `hardCount` (enforces `easy + medium + hard === totalCount`)
- `pointsDistribution` (`easy`, `medium`, `hard`)
- `enableHints` (boolean), `useSeedRandomization` (boolean), `randomSeed` (string)
- **6-Step Pipeline**:
  1. Select Templates
  2. Randomize Parameters
  3. Generate Content & Artifacts
  4. Predict Difficulty (ML)
  5. Automated Quality Checks *(marks `passed_basic` or `needs_review`; never auto-publishes)*
  6. Ready for Admin Review

### Developer Pricing Plan Editor (`DeveloperPricingPage.tsx` -> `pricing_plans`)
- `name`, `price_display`, `billing_type`
- `challenge_limit`, `participant_limit`, `event_limit`
- `features` (newline-separated list converted to `string[]`)
- `is_available` (boolean toggle controlling public visibility)

### Certificate Template & Issuance (`AdminCertificatesPage.tsx`)
- Template fields: `event_id`, `name`, `branding_org`, `signature_name`, `accent_color` (`#6554C0`), `subtitle`
- Issue fields: `eventId`, `userId`, `achievement`, `rankLabel`
- Generated PDF (`pdfCertificate.ts`): Landscape A4 PDF containing recipient name, organization, event name, achievement, rank label, issue date, unique `certificate_code`, and organizer signature line.

---

## 6. Backend Database Schema (ORM + Alembic — authoritative)

The authoritative schema is defined by the SQLAlchemy ORM models in `autoctf/backend/app/models/db.py` and applied through Alembic migrations (`autoctf/backend/alembic/versions/`). `database/schema.sql` is **generated from the initial migration** and documents the resulting tables (SQLite dialect shown; run `alembic upgrade head` against a PostgreSQL `DATABASE_URL` for that dialect).

Change workflow: edit the ORM models → `alembic revision --autogenerate -m "..."` → `alembic upgrade head`. Never hand-edit `schema.sql`.

| # | Table | Purpose |
| :-: | :--- | :--- |
| 1 | `users` | Accounts with `role` (`admin` \| `player`), bcrypt `password_hash`, unique `email` |
| 2 | `events` | CTF events (`organizer_id`, `name`, unique `slug`, `description`, `status`, `max_team_size`) |
| 3 | `teams` | Per-event teams with unique `invite_code` (`event_id`+`name` unique) |
| 4 | `team_members` | Team membership (`team_id`+`user_id` unique) |
| 5 | `event_registrations` | Verified event participation (`event_id`+`user_id` unique, optional `team_id`) — required before challenge access |
| 6 | `categories` | Challenge category lookup (`slug` unique) |
| 7 | `challenge_templates` | Template catalog metadata (`spec` JSON) |
| 8 | `generation_jobs` | Async challenge generation jobs (`request_payload`, `status`, `generated_challenge_ids`, `error_message`) |
| 9 | `designs` | Immutable per-challenge design records (`design_hash` full SHA-256, `design_json`) |
| 10 | `challenges` | Generated challenges (`event_id`, `design_id`, `template_id`, `delivery`, `difficulty`, `points`, `status`, `image_digest`, `file_path`) |
| 11 | `challenge_hints` | Hint levels with `penalty_points` |
| 12 | `quality_checks` | 5-dimension quality reports (`report_json`, `total_score`, `validation_status`) |
| 13 | `difficulty_predictions` | Rule/model difficulty estimates (`features_json`, `rule_version`, `predicted_level`) |
| 14 | `docker_images` | Per-challenge image tags/digests with approval flag |
| 15 | `challenge_instances` | Per-team running instances (`container_id`, `access_url`, `status`, `expires_at`) |
| 16 | `instance_flags` | Per-team dynamic flag digests (**never exposed via player APIs**) |
| 17 | `hint_unlocks` | Recorded hint unlocks (`team_id`+`challenge_id`+`level` unique) with penalties deducted from the scoreboard |
| 18 | `submissions` | Flag submission log (`is_correct`, `points_awarded`) |
| 19 | `scores` | Awarded points per (`team_id`, `challenge_id`) — unique, preventing duplicate awards |
| 20 | `llm_calls` | LLM call telemetry (provider, model, latency, token counts) |
| 21 | `audit_logs` | Administrative action audit trail |

> Note: the previous hand-written 24-table PostgreSQL `schema.sql` (normalized `user_roles`, `certificates`, `pricing_plans`, `contact_messages`, etc.) was incompatible with the backend and has been removed. Those prototype-only entities live in frontend localStorage state, not the backend database.

---

## 7. Backend Integration Map (Next Work Roadmap)

When building the **FastAPI** backend next, replace the local mutations in `frontend/src/store/AutoCTFContext.tsx` with REST/JSON calls to `${import.meta.env.VITE_API_BASE_URL}`:

| Frontend Action (`AutoCTFContext`) | Recommended FastAPI Endpoint | Required Backend Enforcement |
| :--- | :--- | :--- |
| `login`, `registerAccount` | `POST /api/v1/auth/login`, `/register` | Argon2/bcrypt password hash, HTTP-only JWT cookie/token, role lookup |
| `submitContactEnquiry` | `POST /api/v1/contact` | Input validation + rate limiting |
| `createEvent`, `updateEvent`, `transitionEventStatus` | `POST/PATCH /api/v1/admin/events` | Require `admin`/`organizer` + ownership check |
| `startGenerationJob` | `POST /api/v1/admin/generator/jobs` | Enqueue Redis/RQ job; run Jinja2 templates, ML model, LLM, QA checks, Docker build |
| `approveChallenge`, `setChallengePublication` | `PATCH /api/v1/admin/challenges/{id}` | Admin approval required before `published` |
| `startChallengeInstance`, `stopChallengeInstance` | `POST /api/v1/instances/start`, `/stop` | Forward to isolated Docker runner worker; inject dynamic flag via runtime env |
| `registerForEvent`, `createTeamForEvent`, `joinTeamByCode` | `POST /api/v1/events/{id}/register`, `/teams` | DB transaction checking `max_participants`, `max_team_size`, no duplicates |
| `submitFlag` | `POST /api/v1/events/{id}/challenges/{cid}/submit` | Redis rate limit, HMAC-SHA256 comparison against `instance_flags`, atomic `scores` update |
| `issueCertificate`, `revokeCertificate` | `POST /api/v1/admin/certificates` | Generate server PDF (`ReportLab`/`WeasyPrint`) and save path in `certificates` |
| `updatePricingPlan`, `updateSettings` | `PATCH /api/v1/developer/pricing/{id}`, `/settings` | **Strict `developer` role check only** |

---

## 8. Commands & Verification

### Local Development
```powershell
cd frontend

npm run dev
```

### Type-Check & Production Build
```powershell
cd frontend
npm run build
```
*(Verified passing with `tsc -b && vite build`, exit code `0`.)*

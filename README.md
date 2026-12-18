# MindBalance

**MindBalance** is a mobile-first responsive web companion for university students to monitor daily stress, practice evidence-informed coping techniques, track weekly wellbeing trends, and receive transparent, bounded AI insights — built for **Techcomfest 2027 Web Application Competition** (*Sub-Theme 3: Smart Lifestyle & Digital Wellbeing — SDG 3: Good Health and Well-being*).

> **Important Boundary:** MindBalance is a daily self-monitoring and wellbeing support tool. It is **not** a medical or clinical diagnostic instrument and **not** a replacement for a psychologist, counselor, or medical professional.

---

## Team — AkuMenyerahTidakAkan

| Name | Role |
| :--- | :--- |
| **Akbar Vabiansyah** | Fullstack Developer |
| **Farrel Ady Rangga** | UI/UX Designer |

---

## Core Features

- **Account, Privacy Consent & Full Data Control (`F1`):** Email/password registration (`18+` confirmation), explicit privacy policy acceptance with opt-in AI reflection sharing, full JSON data export, and one-step cascade account deletion.
- **WHO-5 Baseline & Follow-up Assessment (`F12`):** Validated Indonesian WHO-5 Well-Being Index (5 items, `0–100` percentage scale) taken at onboarding with periodic reassessment prompts (day 7+) and before-after comparison charts.
- **Daily Check-in & Stress Triggers (`F2`, `F3`):** Fast `< 30s` strict 1×/day check-in capturing mood (`1–5`), energy (`1–5`), stress (`1–10`), and `1–3` stress triggers across 9 categories — plus an optional short custom context field (`≤ 100` chars) when selecting `"Lainnya"`.
- **Curated Coping & Post-Coping Mood Tracking (`F6`):** Deterministic, non-AI coping recommendations adapted to current stress, energy, triggers, and past helpfulness; persistent completion tracking and post-coping mood rating (`1–5` + optional encrypted note) with helpfulness statistics (`CopingStatsCard`).
- **Daily Reflection & Day Summary (`F7`):** Optional encrypted one-line reflection (*one difficult thing, one good thing*) and an automated daily summary showing check-in metrics, triggers, completed coping activities, mood changes, and 7-day average comparison.
- **Weekly Stress Comparison & Personal Trends (`F8`):** Week-over-week stress comparison (*this week vs. previous week*), daily trend line charts (mood, energy, stress), coping mood-delta analytics, and check-in history (`CheckinHistoryCard`).
- **Dual-Role Bounded AI Insights (`F9`):**
  1. **Pattern Explainer:** Summarizes deterministic system-computed weekly patterns in cautious Indonesian phrasing, paired with a **"Kenapa muncul ini?"** breakdown backed by raw numbers.
  2. **Actionable Small Steps:** Suggests 2–3 practical, realistic next steps tailored to dominant triggers and trends (`SmallStepsSection`), with automatic deterministic template fallbacks when the AI provider is unavailable or quota-limited.
- **Two-Tier Non-AI Safety Escalation & Calming Guide (`F11`):** Synchronous rule-based safety detection (stress `9–10`, 2-day stress `10` streak, low WHO-5 `< 50` / `≤ 28`, and normalized Indonesian crisis keyword matching) that surfaces non-blocking empathetic guidance, 4–6 breathing & 5-4-3-2-1 grounding exercises, and voluntary encouragement to seek professional or trusted human support. The calming guide (`/bantuan/sekarang`) is publicly accessible without login via the persistent `HelpFab`.
- **Optional Daily Email Check-in Reminder:** User-configurable daily reminder hour via SMTP (`nodemailer`) with delivery deduplication and idempotency logging.
- **Scientific Basis & Transparency (`F13`):** Dedicated *Dasar & Bukti* page citing the research foundation, WHO-5 license/translation notice, and explicit product limitations.

---

## Architecture & Repository Structure

This repository is a **single monorepo** containing two strictly separated, self-contained applications (`backend/` and `frontend/`) with **no shared source directory or workspace**. The sole technical contract between both apps is [`backend/openapi.yaml`](backend/openapi.yaml), from which frontend TypeScript types are generated into `frontend/src/api-types/schema.d.ts` via `openapi-typescript`.

```text
.
├── .env.example                 # Root production environment template for Docker Compose
├── .gitignore                   # Excludes local secrets (.env), build artifacts, & internal docs
├── README.md                    # Project overview & quick start (this file)
├── docker-compose.yml           # Production stack: PostgreSQL, Prisma migrate, Backend, & Frontend Nginx
├── nginx.conf.template          # Production Nginx config (same-origin /api proxy, CSP, & rate limiting)
├── backend/                     # Node.js + Express 5 + Prisma 7 + PostgreSQL REST API
│   ├── README.md                # Detailed backend documentation (schema, env vars, scripts, tests)
│   ├── Dockerfile               # Multi-stage Node 24 Alpine build -> non-root runner
│   ├── docker-compose.yml       # Local development PostgreSQL container (port 5438)
│   ├── openapi.yaml             # Single source of truth OpenAPI 3.1 contract
│   ├── prisma/                  # Prisma schema (14 tables) & SQL migrations
│   ├── content/                 # Curated Indonesian catalogs (triggers, coping, WHO-5, safety, fallbacks)
│   ├── src/                     # Express app, pure domain engines, Gemini AI gateway, & modules
│   └── test/                    # Unit, integration, & OpenAPI contract tests (Vitest + Supertest)
└── frontend/                    # React 19 + TypeScript + Vite 6 + Tailwind CSS v4 SPA
    ├── README.md                # Detailed frontend documentation (structure, env vars, scripts, tests)
    ├── Dockerfile               # Multi-stage Vite build -> non-root nginx-unprivileged runner
    ├── docker-compose.yml       # Standalone frontend container setup
    ├── src/                     # Features, guards, layouts, tokens.css, generated API types
    └── e2e/                     # Playwright E2E & axe-core accessibility audits
```

For deep-dive documentation on each service, see:
- **Backend documentation:** [`backend/README.md`](backend/README.md)
- **Frontend documentation:** [`frontend/README.md`](frontend/README.md)

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Node.js `>= 24`, TypeScript (`strict`), Express 5, PostgreSQL 17, Prisma `7.10.1` (`@prisma/adapter-pg`), Zod, Argon2 (`argon2id`), Helmet, Pino, Nodemailer, Google Gemini API (`v1beta`) |
| **Frontend** | React 19, TypeScript (`strict`), Vite 6, React Router v7, TanStack Query, Tailwind CSS v4 (custom design tokens, no UI kit/template), Recharts, Zod, `openapi-typescript` |
| **Reverse Proxy & Containers** | Docker Compose, Nginx `1.27-alpine` (`nginx-unprivileged`) with same-origin `/api/*` proxy, CSP headers, and per-IP rate/connection limiting |
| **Testing & Quality** | Vitest, Supertest, Ajv (OpenAPI contract verification), ESLint (`jsx-a11y`, React Hooks), Playwright, `@axe-core/playwright` |

---

## Quick Start — Production (Docker Compose)

The root [`docker-compose.yml`](docker-compose.yml) runs the full production stack (`postgres`, one-shot Prisma `migrate`, `backend`, and `frontend` Nginx proxy) on an isolated internal network (`mindbalance_net`). Only the frontend Nginx port (`APP_PORT`, default `127.0.0.1:8088`) is published to the host.

### Prerequisites
- Docker & Docker Compose v2

### Steps
1. Create the root `.env` file from `.env.example`:
   ```bash
   cp .env.example .env
   ```
2. Edit `.env` and fill in required secrets and production values:
   - `POSTGRES_PASSWORD` — strong database password (avoid unencoded URL special characters)
   - `FIELD_ENCRYPTION_KEY` — 32-byte Base64 key (`openssl rand -base64 32`)
   - `FRONTEND_ORIGIN` — exact public browser origin (e.g., `https://mindbalance.example.com`, or `http://localhost:8088` for local testing)
   - `TRUST_PROXY` — `1` behind container Nginx only, or `2` behind an external TLS reverse proxy (Caddy/Nginx/Cloudflare Tunnel) + container Nginx
   - `GEMINI_API_KEY` *(optional)* — Google Gemini API key (without it, deterministic fallback templates remain active)
3. Build and start all services:
   ```bash
   docker compose up -d --build
   ```
4. Verify container health:
   ```bash
   docker compose ps
   ```
   - Frontend SPA & same-origin `/api/*` proxy: `http://127.0.0.1:8088` (or your configured `APP_PORT`)
   - Frontend healthcheck: `GET /healthz`
   - Backend + DB healthcheck: `GET /api/health`

> **HTTPS & Production Cookies:** With `NODE_ENV=production`, session cookies are issued with `HttpOnly`, `SameSite=Lax`, and `Secure`. When hosting on a public domain, terminate TLS in front of `127.0.0.1:8088` (via Nginx + Certbot, Caddy, or Cloudflare Tunnel) and set `FRONTEND_ORIGIN` to the `https://` origin.

---

## Quick Start — Local Development

### Prerequisites
- Node.js `>= 24` and `pnpm`
- Docker & Docker Compose (for local PostgreSQL)

### 1. Start PostgreSQL & Backend (`http://localhost:4000`)
```bash
cd backend
pnpm install
cp .env.example .env
# Set DATABASE_URL=postgresql://mindbalance@127.0.0.1:5438/mindbalance?schema=public
# and FIELD_ENCRYPTION_KEY=$(openssl rand -base64 32) in backend/.env

docker compose up -d
pnpm prisma:generate
pnpm prisma:migrate:deploy
pnpm dev
```

### 2. Start Frontend (`http://localhost:5173`)
In a second terminal:
```bash
cd frontend
pnpm install
pnpm dev
```
Vite serves the frontend on `http://localhost:5173` and automatically proxies `/api/*` to `http://localhost:4000`.

### 3. Seed Sample Demo Data *(Optional — for Reviewers & Judges)*
```bash
cd backend
pnpm seed:demo
```

The seed script is idempotent and creates **clearly labeled sample accounts** (`is_sample = true`, displaying an in-app *"Data contoh"* banner):

| Role | Email | Password | Scenario |
| :--- | :--- | :--- | :--- |
| **Demo Account** | `demo@mindbalance.local` | `DemoJuri2026!` | 14-day check-in history, WHO-5 baseline & follow-up, coping ratings, reflections, and cached insights |
| **Showcase Account** | `farrel_ady_rangga@mhs.teknokrat.ac.id` | `FarrelDemo2026!` | 14-day progression from high stress in week 1 to improved stress & WHO-5 in week 2 |

> **Note:** Demo accounts contain fictitious sample data for evaluation and demonstration only — never real user data.

---

## Testing & Verification

### Backend
```bash
cd backend
pnpm typecheck          # Strict TypeScript check
pnpm check:content      # Validate JSON catalogs in content/
pnpm test:unit          # Pure domain engine & library tests
pnpm test:integration   # API, database, isolation, safety, & OpenAPI contract tests
```

### Frontend
```bash
cd frontend
pnpm typecheck          # Strict TypeScript check
pnpm lint               # ESLint (TypeScript, React Hooks, jsx-a11y)
pnpm check:api          # Verify schema.d.ts matches ../backend/openapi.yaml (0 diff)
pnpm check:fixtures     # Verify localDate parity fixtures match backend
pnpm test               # Vitest unit & component tests
pnpm build              # Production bundle build
pnpm test:e2e           # Playwright E2E & axe-core accessibility audits
```

---

## Privacy, Security & Ethical Guardrails

- **User Isolation:** Every repository query is scoped to the authenticated session's `userId`; accessing missing or foreign resources consistently returns `404 NOT_FOUND`.
- **Application-Layer Encryption:** Sensitive text fields (`other_context_enc`, `note_enc`, `hard_enc`, `good_enc`) are encrypted with `AES-256-GCM` before storage.
- **Session & CSRF Hardening:** `argon2id` password hashing, opaque random session tokens hashed with SHA-256 in PostgreSQL, `HttpOnly` + `SameSite=Lax` cookies, `Origin` + `X-Requested-With: mindbalance` verification on state-changing requests, and layered Nginx + Express rate limiting.
- **Bounded, Explainable AI:** All statistics are computed deterministically by backend engines before calling Gemini. Free-text reflections are sent only when the user opts in (`aiReflectionConsent = true`) and are scrubbed for PII (`piiScrub.ts`). AI outputs pass a strict schema and banned-term guard (`ai/guard.ts`), never diagnose, and never determine crisis triggers.
- **Graceful Degradation:** Check-ins, coping recommendations, daily summaries, weekly comparisons, WHO-5 tracking, and safety rules remain fully functional even when the AI service is offline or quota-exhausted.

---

## References & WHO-5 Attribution
1. Putri, N. M., Lutfina, E., & Mahmud, W. (2026). *Pendekatan Fenomenologi dalam Perancangan Aplikasi Coping Stres Akademik pada Mahasiswa Berbasis DSRM dan Evaluasi UEQ*. Jurnal INSTEK, 11(1), 298–312.
2. Maryani, F. et al. (2026). *Pemodelan Alat Deteksi Dini Mental Health di Perguruan Tinggi dengan Bantuan Artificial Intelligence*. Jurnal Ilmu Kedokteran dan Kesehatan, 13(2), 404–412.
3. Latifa, R., Chang, K., Liem, A., Idriyani, N., Roebiyanto, A., Rahmah, M., & Puri, V. G. S. (2023). *Indonesian Version of WHO-5 Well-being Index Amidst COVID-19 Pandemic Settings: Scale Validation and Standardisation*. JP3I, 12(2), 145–161. https://doi.org/10.15408/jp3i.v12i2.33964
4. Topp, C. W., Østergaard, S. D., Søndergaard, S., & Bech, P. (2015). *The WHO-5 Well-Being Index: A systematic review of the literature*. Psychotherapy and Psychosomatics, 84(3), 167–176.
5. **WHO-5 Citation & License:** World Health Organization. *The World Health Organization-Five Well-Being Index (WHO-5)*. Geneva: World Health Organization; 2024. Licence: `CC BY-NC-SA 3.0 IGO`. *This Indonesian translation was not created by the World Health Organization (WHO). The original English edition from WHO is the binding and authentic edition.*
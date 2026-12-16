## Backend

REST API backend for **MindBalance** (`mindbalance-backend` v0.1.0), built with a modular architecture using Node.js, Express 5, TypeScript (ESM), and PostgreSQL + Prisma.

### Key Characteristics
- **Authentication & Security:** `HttpOnly` cookie-based sessions (`SameSite=Lax`) with SHA-256 hashed tokens in PostgreSQL, `argon2id` password hashing, `Origin` & `X-Requested-With` CSRF protection, IP/user-based rate limiting, security headers via `helmet`, and log redaction via `pino`.
- **Encryption & Data Privacy:** Sensitive user text fields (custom trigger context, coping notes, and daily reflections) are encrypted at the application layer with AES-256-GCM (`FIELD_ENCRYPTION_KEY`) before persistence. Sending reflection context to the AI provider is opt-in (`aiReflectionConsent`) and scrubbed for PII via `src/lib/piiScrub.ts`.
- **Module Layout (`src/`):**
  - `src/app.ts` & `src/server.ts` — Express middleware setup, `/api/*` routing, graceful shutdown, expired session pruning, and daily email reminder scheduler.
  - `src/config/` — environment schema validation (`env.ts`) and static JSON catalog loaders from `content/` (triggers, coping suggestions, help guide, safety keywords, fallback solution templates, and AI guard terms).
  - `src/engines/` — deterministic domain logic (local date helpers, WHO-5 scoring & reassessment rules, 2-tier safety evaluation, check-in/coping statistics, trend series, insight fact detectors, and solution fallbacks).
  - `src/ai/` — Google Gemini REST (`v1beta`) provider adapter, quota store, retry + circuit breaker, and output guard.
  - `src/modules/` — routers, controllers, Zod validators, services, and repositories for `meta`, `auth`, `me`, `checkins`, `coping`, `help`, `reflections`, `summary`, `assessments`, `trends`, `insights`, `safety`, and `notifications`.
  - `src/scripts/` — CLI utilities for content validation, demo data seeding, and SMTP testing.

---

## Tech Stack

| Category | Technology / Package |
| :--- | :--- |
| **Runtime & Language** | Node.js `>= 24`, TypeScript `^5.9.3` (ESM / `NodeNext`), `tsx` `^4.21.0` |
| **Web Framework & HTTP** | Express `^5.3.0`, `cors` `^2.8.5`, `compression` `^1.8.1`, `cookie-parser` `^1.4.7` |
| **Security & Rate Limiting** | `helmet` `^8.1.0`, `express-rate-limit` `^8.2.1`, `argon2` `^0.44.0`, `node:crypto` (AES-256-GCM & SHA-256) |
| **Database & ORM** | PostgreSQL (`postgres:17-alpine`), Prisma `7.10.1` (`@prisma/client`, `@prisma/adapter-pg`, `pg` `^8.16.3`) |
| **Validation & Logging** | `zod` `^4.1.12`, `pino` `^10.1.0`, `pino-http` `^11.0.0`, `dotenv` `^17.2.3` |
| **Email & Notifications** | `nodemailer` `^10.6.7` (SMTP with SSL/TLS or STARTTLS) |
| **AI Provider** | Google Gemini API (`v1beta`, default model `gemini-2.5-flash`) via native Node `fetch` |
| **Testing & API Contract** | `vitest` `^5.1.2`, `supertest` `^7.1.4`, `ajv` `^8.17.1`, `ajv-formats` `^3.0.1`, `yaml` `^2.8.2`, `openapi.yaml` |

---

## Structure Tables

The PostgreSQL schema is defined in `prisma/schema.prisma` and consists of 14 tables:

| Table Name (`@@map`) | Prisma Model | Primary Key | Description, Relations & Key Constraints |
| :--- | :--- | :--- | :--- |
| `users` | `User` | `id` (`UUID`) | User accounts (`email` unique, Argon2id `password`, `is_sample`, `adult_confirmed_at`, `created_at`). Parent of `onDelete: Cascade` relations across all user-owned tables. |
| `user_settings` | `UserSetting` | `user_id` (`UUID`, FK → `users.id`) | Per-user preferences: `timezone`, `consent_version`, `consent_at`, `ai_reflection_consent`, `email_reminder_enabled`, `email_reminder_hour` (default `19`), `baseline_assessment_id`, `onboarding_done_at`, `followup_skipped_at`. Index: `(email_reminder_enabled, consent_version)`. |
| `sessions` | `Session` | `id` (`UUID`) | Active auth sessions (`user_id`, unique `token_hash`, `created_at`, `last_seen_at`, `expires_at`). Indexes: `(user_id)`, `(expires_at)`. |
| `consents` | `Consent` | `id` (`UUID`) | Audit log of privacy policy acceptance and AI reflection opt-in (`user_id`, `policy_version`, `accepted_at`, `ai_reflection_consent`). Index: `(user_id)`. |
| `checkins` | `Checkin` | `id` (`UUID`) | Daily check-in records (`mood`, `energy`, `stress`), encrypted `other_context_enc`, `local_date`, and `seq`. Unique constraints on `(user_id, client_id)`, `(user_id, local_date)`, and `(user_id, local_date, seq)`. |
| `checkin_triggers` | `CheckinTrigger` | `(checkin_id, category)` | Stress trigger categories linked to a check-in (`checkin_id` FK → `checkins.id` cascade, `category`). |
| `coping_ratings` | `CopingRating` | `id` (`UUID`) | Coping suggestion effectiveness ratings (`user_id`, `suggestion_key`, optional `checkin_id` `SetNull`, `mood_before`, `mood_after`, `note_enc`, `local_date`). Indexes: `(user_id, local_date)`, `(user_id, created_at)`. |
| `safety_events` | `SafetyEvent` | `id` (`UUID`) | Recorded safety escalation triggers (`user_id`, `reason`, `local_date`, `created_at`) without storing raw user text. Indexes: `(user_id, local_date)`, `(user_id, reason, created_at)`. |
| `reflections` | `Reflection` | `id` (`UUID`) | Encrypted daily reflection entries (`hard_enc`, `good_enc`) per local calendar date. Unique on `(user_id, local_date)`. |
| `assessments` | `Assessment` | `id` (`UUID`) | WHO-5 assessments (`instrument`, `instrument_version`, `kind` baseline/followup, `answers` `SmallInt[]`, `raw_score`, `score_pct`, `taken_at`, `local_date`). Index: `(user_id, kind, taken_at)`. |
| `insight_batches` | `InsightBatch` | `id` (`UUID`) | Daily cached insight & solution batches (`status`, `solutions` `Json`, `checkin_updated_at`). Unique on `(user_id, local_date)`. |
| `insights` | `Insight` | `id` (`UUID`) | Individual insight items within a batch (`batch_id` FK → `insight_batches.id` cascade, `user_id`, `type`, `text`, `facts` `Json`, `position`). Indexes: `(user_id, batch_id, position)`, `(batch_id, position)`. |
| `ai_usage` | `AiUsage` | `(user_id, local_date)` | Per-user daily AI generation quota counter (`count`, default `0`). Index: `(local_date)`. |
| `email_notifications` | `EmailNotification` | `id` (`UUID`) | Daily email reminder delivery log (`kind`, `local_date`, `status`, `attempt_count`, `message_id`, `error_code`, `sent_at`, `updated_at`). Unique on `(user_id, kind, local_date)`. |

---

## Environment Variables

All environment variables are validated on startup by `src/config/env.ts` (template reference: `.env.example`).

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | No | `development` | Runtime mode: `development`, `test`, or `production`. |
| `PORT` | No | `4000` | HTTP server port. |
| `LOG_LEVEL` | No | `info` | Pino log level: `fatal`, `error`, `warn`, `info`, `debug`, `trace`, or `silent`. |
| `FRONTEND_ORIGIN` | No | `http://localhost:5173` | Allowed frontend origin for CSRF checks and CORS (must be a valid URL). |
| `ENABLE_CORS` | No | `false` | `true` / `false` to enable CORS headers (with credentials). |
| `COOKIE_DOMAIN` | No | *(empty)* | Optional cookie domain for cross-subdomain deployments. |
| `TRUST_PROXY` | No | `0` | Number of reverse proxy hops trusted by Express (`>= 0`). |
| `DATABASE_URL` | **Yes** | — | PostgreSQL connection string (Docker dev example: `postgresql://mindbalance@127.0.0.1:5438/mindbalance?schema=public`). |
| `FIELD_ENCRYPTION_KEY` | **Yes** | — | Base64-encoded **32-byte** key used for AES-256-GCM field encryption. |
| `DEFAULT_TIMEZONE` | No | `Asia/Jakarta` | Default user timezone (must be a valid IANA timezone identifier). |
| `POLICY_VERSION` | No | `1.0.0` | Active privacy policy version required by consent guard. |
| `RATE_LIMIT_GLOBAL_MAX` | No | `120` | Global rate limit per minute per IP under `/api`. |
| `RATE_LIMIT_LOGIN_MAX` | No | `10` | Maximum login attempts per 15-minute window. |
| `AI_PROVIDER` | No | `gemini` | Active AI provider (`gemini`). |
| `GEMINI_API_KEY` | No | *(empty)* | Google Gemini API key (sent via `x-goog-api-key` header). When unset, insights use deterministic/template fallbacks. |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Gemini model name. |
| `AI_TIMEOUT_MS` | No | `8000` | AI request timeout in milliseconds. |
| `AI_DAILY_USER_LIMIT` | No | `5` | Daily AI generation quota per user. |
| `AI_DAILY_GLOBAL_LIMIT` | No | `500` | Global daily AI generation quota. |
| `EMAIL_REMINDER_ENABLED` | No | `false` | `true` / `false` to enable the daily SMTP check-in reminder scheduler. |
| `SMTP_HOST` | When reminders enabled | *(empty)* | SMTP server hostname (`.env.example` template: `smtp.sumopod.com`). |
| `SMTP_PORT` | No | `465` | SMTP port (`465` for implicit SSL/TLS, `587` for STARTTLS). |
| `SMTP_SECURE` | No | `true` | `true` for SSL/TLS (`465`); when `false`, `requireTLS: true` is enforced. |
| `SMTP_USER` | When reminders enabled | *(empty)* | SMTP authentication username. |
| `SMTP_PASS` | When reminders enabled | *(empty)* | SMTP authentication password. |
| `SMTP_FROM_NAME` | No | `MindBalance` | Sender display name. |
| `SMTP_FROM_EMAIL` | When reminders enabled | *(empty)* | Valid sender email address. |
| `REMINDER_SCHEDULER_INTERVAL_MS` | No | `60000` | Reminder scheduler polling interval in milliseconds (`0` disables interval polling). |

---

## How To Run

### Prerequisites
- Node.js `>= 24` and `pnpm`
- Docker & Docker Compose (or an existing PostgreSQL 17 instance)

### Local Development Setup
1. Navigate to the backend directory and install dependencies:
   ```bash
   cd backend
   pnpm install
   ```
2. Start PostgreSQL via `docker-compose.yml` (binds to `127.0.0.1:5438`):
   ```bash
   docker compose up -d
   ```
3. Create `.env` from `.env.example` and configure `DATABASE_URL` and `FIELD_ENCRYPTION_KEY`:
   ```bash
   cp .env.example .env
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```
   Example `DATABASE_URL` for the bundled Docker container:
   ```env
   DATABASE_URL="postgresql://mindbalance@127.0.0.1:5438/mindbalance?schema=public"
   ```
4. Generate Prisma Client and apply database migrations:
   ```bash
   pnpm prisma:generate
   pnpm prisma:migrate:dev
   ```
5. *(Optional)* Validate static content catalogs (`content/*.json`):
   ```bash
   pnpm check:content --strict
   ```
6. Start the development server (auto-reload via `tsx watch`, default `http://127.0.0.1:4000`):
   ```bash
   pnpm dev
   ```
7. Verify service health:
   ```bash
   curl -i http://127.0.0.1:4000/api/health
   ```

### Production Build & Start
```bash
pnpm check:content --strict
pnpm typecheck
pnpm build
pnpm prisma:migrate:deploy
pnpm start
```

---

## API Endpoints

All endpoints are mounted under `/api`. Full request/response schemas are documented in `backend/openapi.yaml`. Mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`) require an `Origin` matching `FRONTEND_ORIGIN` or an `X-Requested-With` header.

### Meta & Health
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Checks API availability and PostgreSQL database connectivity. |
| `GET` | `/api/meta` | Public | Returns public config (`policyVersion`, `defaultTimezone`, check-in limits/scales, and trigger catalog). |

### Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public *(rate limited)* | Registers a new account and issues a session cookie. |
| `POST` | `/api/auth/login` | Public *(rate limited)* | Authenticates an account and issues a new session cookie. |
| `POST` | `/api/auth/logout` | Auth | Revokes the active session in PostgreSQL and clears the session cookie. |

### Profile, Consent, & Settings (`/api/me`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/me` | Auth | Returns current user profile, consent status, onboarding status, and WHO-5 reassessment prompt status. |
| `POST` | `/api/me/consent` | Auth | Records privacy policy consent and AI reflection processing opt-in. |
| `PATCH` | `/api/me/settings` | Auth | Updates `timezone`, `aiReflectionConsent`, `emailReminderEnabled`, and `emailReminderHour`. |
| `POST` | `/api/me/onboarding/complete` | Auth | Marks initial user onboarding as completed. |
| `GET` | `/api/me/export` | Auth *(rate limited)* | Exports all user-owned data as JSON (including decrypted reflections/notes). |
| `DELETE` | `/api/me` | Auth *(rate limited)* | Permanently deletes the user account and cascades all related records (password verification required). |

### Check-ins & Stress Triggers (`/api/checkins`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/checkins` | Auth + Consent | Creates or updates today's check-in (`mood`, `energy`, `stress`) idempotently by `clientId`, returning safety flags. |
| `GET` | `/api/checkins/latest` | Auth + Consent | Returns the user's most recent check-in. |
| `GET` | `/api/checkins` | Auth + Consent | Lists check-ins and daily averages for `?from=YYYY-MM-DD&to=YYYY-MM-DD`. |
| `PUT` | `/api/checkins/:id/triggers` | Auth + Consent | Sets 1–3 stress trigger categories and optional `otherContext` on a specific check-in. |

### Coping Suggestions & Stats (`/api/coping`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/coping/suggestions` | Auth + Consent | Returns coping suggestions tailored to latest check-in, triggers, and benefit history (`?recentKeys=...`). |
| `POST` | `/api/coping/ratings` | Auth + Consent | Records post-coping mood rating and evaluates optional note text for safety keywords. |
| `GET` | `/api/coping/stats` | Auth + Consent | Returns coping effectiveness aggregates by suggestion and day (`?days=30`). |

### Help (`/api/help`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/help/guide` | Public | Returns crisis warning guidance and campus/professional support contacts from static content. |

### Reflections & Day Summary (`/api/reflections`, `/api/day-summary`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `PUT` | `/api/reflections/:date` | Auth + Consent | Creates or updates encrypted daily reflection for `YYYY-MM-DD` and evaluates text safety rules. |
| `GET` | `/api/day-summary` | Auth + Consent | Returns summary data for `?date=YYYY-MM-DD`: check-in, coping activities, reflection, and 7-day stress comparison. |

### WHO-5 Assessments (`/api/assessments`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/assessments/who5` | Auth + Consent | Returns the WHO-5 questionnaire items and answer scale catalog. |
| `GET` | `/api/assessments` | Auth + Consent | Returns the user's baseline and follow-up WHO-5 assessment history. |
| `POST` | `/api/assessments` | Auth + Consent | Submits 5-item WHO-5 answers (`baseline` or `followup`) and evaluates low-score safety triggers. |
| `POST` | `/api/assessments/followup-prompt` | Auth + Consent | Records skipping the WHO-5 follow-up reassessment prompt. |

### Trends & AI Insights (`/api/trends`, `/api/insights`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/trends` | Auth + Consent | Returns daily mood/energy/stress series (`?range=week\|month&end=YYYY-MM-DD`) and week-over-week comparison. |
| `GET` | `/api/insights` | Auth + Consent | Returns daily pattern insights and actionable recommendations (cached daily, AI-backed with deterministic/template fallback). |
| `GET` | `/api/insights/:id/explanation` | Auth + Consent | Returns deterministic fact-backed explanation ("Why am I seeing this?") for an insight item. |

---

## Scripts

Available scripts in `backend/package.json` (run from `backend/`):

| Script | Underlying Command | Purpose |
| :--- | :--- | :--- |
| `pnpm dev` | `tsx watch src/server.ts` | Starts the development server with auto-reload on source changes. |
| `pnpm build` | `tsc -p tsconfig.json` | Compiles TypeScript (`src/`) to JavaScript and `.js.map` files in `dist/`. |
| `pnpm start` | `node dist/server.js` | Starts the compiled production server from `dist/server.js`. |
| `pnpm typecheck` | `tsc -p tsconfig.json --noEmit` | Runs TypeScript type-checking without emitting output files. |
| `pnpm check:content` | `tsx src/scripts/checkContent.ts` | Validates all JSON content catalogs in `content/`. Pass `--strict` (`pnpm check:content --strict`) for strict release checks. |
| `pnpm seed:demo` | `tsx src/scripts/seedDemo.ts` | Idempotently seeds 14 days of demo data (blocks `NODE_ENV=production` unless `--allow-production` is passed). |
| `pnpm mail:test -- <email>` | `tsx src/scripts/testMail.ts` | Sends a test reminder email using the SMTP settings in `.env`. |
| `pnpm test` | `vitest run` | Runs all unit and integration test suites. |
| `pnpm test:unit` | `vitest run test/engines test/lib` | Runs unit tests only (`test/engines` & `test/lib`). |
| `pnpm test:integration` | `vitest run test/integration` | Runs integration tests only (`test/integration`, requires active test PostgreSQL database). |
| `pnpm prisma:generate` | `prisma generate` | Generates Prisma Client from `prisma/schema.prisma`. |
| `pnpm prisma:migrate:dev` | `prisma migrate dev` | Creates and applies database migrations in development. |
| `pnpm prisma:migrate:deploy` | `prisma migrate deploy` | Applies pending migrations in production/CI environments. |

## Frontend

Single-page web application for **MindBalance** (`mindbalance-frontend` v0.1.0), built with React 19, TypeScript (`strict: true`), Vite 6, Tailwind CSS v4, TanStack Query, and React Router v7.

### Key Characteristics
- **Auth, Onboarding Gates, & Crisis Access:** Cookie-authenticated SPA (`credentials: 'include'`) enforcing ordered onboarding guards (`RequireAuth` → `/setuju` → `/mulai/ukur` → `/mulai/pengenalan` → `/beranda`), global `401` / `403 CONSENT_REQUIRED` handling, and an unauthenticated emergency support route (`/bantuan/sekarang`) paired with a persistent floating `HelpFab`.
- **Non-Punitive UI & Accessibility:** Built on custom CSS variables (`src/common/styles/tokens.css`, calm teal/mint palette without punitive red states), WCAG 2.1 AA contrast & `>= 44px` touch targets, `Dialog` focus trap & focus restoration, `prefers-reduced-motion` + persisted in-app `.mb-reduce-motion` toggle (`motionPrefStore`), and two-tier `SafetyGate`.
- **Resilience & Code Splitting:** Local persistence for in-progress check-in drafts (`draftStorage.ts`) and daily coping step checks (`stepStorage.ts`), `15s` request timeout (`AbortController`), smart React Query retry skipping `4xx` errors, and `React.lazy` splitting on secondary routes and chart views (`NFR-PER-01`).

---

## Tech Stack

| Category | Technology / Package |
| :--- | :--- |
| **Runtime & Build** | Node.js `>= 24`, TypeScript `^5.9.3`, Vite `^6.4.6` (`@vitejs/plugin-react` `^4.5.2`) |
| **UI Framework & Routing** | React `^19.1.0`, `react-dom` `^19.1.0`, `react-router-dom` `^7.18.7` |
| **Server State & Validation** | `@tanstack/react-query` `^5.90.0`, `zod` `^4.1.12` |
| **Styling & Data Visualization** | Tailwind CSS `^4.1.18` (`@tailwindcss/vite`), `src/common/styles/tokens.css`, `recharts` `^3.11.3` |
| **API Contract Tooling** | `openapi-typescript` `^7.10.1` (`../backend/openapi.yaml` → `src/api-types/schema.d.ts`) |
| **Linting & Testing** | ESLint `^10.17.0` (`@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`), Vitest `^4.0.14` (`jsdom`, `@testing-library/react`), Playwright `^1.57.0`, `@axe-core/playwright` `^4.11.0` |

---

## Structure Folder

```text
frontend/
├── .dockerignore                # Excludes build artifacts, docs, & local secrets from Docker context
├── .env.example                 # Template for VITE_* environment variables
├── docker-compose.yml           # Standalone container setup serving built SPA + /api proxy
├── Dockerfile                   # Multi-stage Vite build -> non-root nginx-unprivileged runner
├── eslint.config.js             # ESLint flat config (TS, React Hooks, jsx-a11y)
├── index.html                   # HTML shell, favicon, Google Fonts, & production CSP note
├── nginx.conf.template          # Nginx config template (CSP headers, SPA fallback, /api proxy)
├── package.json                 # Dependencies and scripts
├── playwright.config.ts         # E2E config (desktop-chromium & mobile-chromium on :5173)
├── tsconfig.json                # Strict TypeScript compiler options
├── vite.config.ts               # Vite dev proxy (/api -> :4000) & manualChunks (vendor, charts)
├── vitest.config.ts             # Vitest + jsdom unit test setup
├── public/
│   └── mindbalance-logo.png     # Official MindBalance brand mark
├── docs/
│   ├── planning/                # Dated planning documents (planning-YYYY-MM-DD*.md)
│   └── task/                    # Dated implementation checklists (task-YYYY-MM-DD*.md)
├── e2e/
│   └── mindbalance.spec.ts      # End-to-end user flows & axe-core accessibility audits
└── src/
    ├── main.tsx                 # React root mount + tokens.css
    ├── vite-env.d.ts            # Vite client types
    ├── api-types/
    │   └── schema.d.ts          # Generated types from ../backend/openapi.yaml
    ├── app/
    │   ├── providers.tsx        # QueryClient (smart retry) & global auth/motion setup
    │   ├── router.tsx           # Route map with lazy-loaded secondary & chart routes
    │   ├── guards/              # RequireAuth, RequireConsent, RequireOnboarded + tests
    │   └── layouts/             # RootLayout, PublicLayout, AppShell (sidebar & bottom nav)
    ├── common/
    │   ├── api/                 # Fetch client (timeout, CSRF, SafetyGate hook), errors, queryKeys, types
    │   ├── components/          # ErrorBoundary, SafetyGate, HelpFab, WarmWelcome, AiStatusNote, SampleDataBanner
    │   ├── config/env.ts        # Zod validation for VITE_API_BASE_URL
    │   ├── lib/                 # localDate (WIB parity + fixtures), safetyStore, motionPrefStore, uuid
    │   ├── styles/tokens.css    # Design tokens, focus ring, & reduced-motion CSS rules
    │   └── ui/                  # Internal UI primitives (AlertBanner, BrandLogo, Button, Card, Chip, Dialog, Input, SliderWithChips)
    ├── content/                 # Static Indonesian copy (consent, evidence, onboarding, safety)
    ├── features/
    │   ├── assessment/          # WHO-5 baseline/follow-up pages, Who5Form, ReassessmentBanner, comparison view
    │   ├── auth/                # LandingPage, LoginPage, RegisterPage, & auth hooks
    │   ├── checkin/             # 2-step CheckinFlowModal, CheckinPage, TriggerPickerPage, draftStorage
    │   ├── consent/             # Privacy policy & AI opt-in page
    │   ├── coping/              # CopingPage (open cards + post-coping mood rating), stepStorage, sub-components
    │   ├── evidence/            # EvidencePage (WHO-5 citation & scientific basis)
    │   ├── help/                # HelpMenuPage (4-6 breathing & 5-4-3-2-1 grounding), HelpNowPage, modals
    │   ├── home/                # BerandaPage (daily summary, 7-day delta, coping shortcuts)
    │   ├── insights/            # InsightsSection ("Kenapa muncul ini?" explanation modal)
    │   ├── onboarding/          # 3-step onboarding walkthrough
    │   ├── profile/             # ProfilePage, ProfileDialogs (display, AI consent, export, cascade delete)
    │   ├── reflection/          # ReflectionPage & DaySummaryPage
    │   └── trends/              # TrendsPage, WeeklyComparisonCard, TrendLineChartCard (Recharts)
    └── test/
        ├── setup.ts             # Testing Library / Vitest global setup
        └── renderWithProviders.tsx
```

---

## Environment Variable

Environment variables are validated in `src/common/config/env.ts` (template reference: `.env.example`). Only `VITE_*` variables are exposed to client code.

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | No | `/api` | Base URL for backend API requests (trailing slashes are stripped). In local development, `/api` is proxied to `http://localhost:4000` by Vite. |

> **Production CSP Note:** When deploying the built static assets (`dist/`), configure a `Content-Security-Policy` HTTP header at the reverse proxy allowing `'self'` and Google Fonts (`https://fonts.googleapis.com` for styles, `https://fonts.gstatic.com` for fonts), as documented in `index.html`.

---

## How To Run

### Prerequisites
- Node.js `>= 24` and `pnpm`
- Running MindBalance backend server (`http://localhost:4000` by default)

### Local Development Setup
1. Navigate to the frontend directory and install dependencies:
   ```bash
   cd frontend
   pnpm install
   ```
2. *(Optional)* Copy `.env.example` to `.env` if you need to override the API base URL:
   ```bash
   cp .env.example .env
   ```
3. *(Optional)* Ensure generated API types match the backend contract:
   ```bash
   pnpm check:api
   ```
4. Start the Vite development server (default `http://localhost:5173`, proxying `/api/*` to `http://localhost:4000`):
   ```bash
   pnpm dev
   ```

### Verification & Production Build
```bash
pnpm check:api
pnpm check:fixtures
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm preview
```

### Run with Docker Compose
Builds the production bundle and serves it via non-root Nginx (default `http://127.0.0.1:5173`, proxying `/api/*` to `http://host.docker.internal:4000`):
```bash
docker compose up -d --build
```
Optional overrides:
- `FRONTEND_PORT=5174` — change the host port (useful if Vite dev server already uses `5173`).
- `BACKEND_UPSTREAM=http://host.docker.internal:4000` — point `/api/` proxy to another backend URL.

---

## Backend Integration

- **Dev Proxy & Session Cookies:** `vite.config.ts` proxies `/api/*` to `http://localhost:4000` (`changeOrigin: true`), keeping requests same-origin in development so `HttpOnly` `mb_session` cookies work cleanly via `credentials: 'include'`.
- **CSRF Header:** `src/common/api/client.ts` automatically sends `X-Requested-With: mindbalance` on all mutating methods (`POST`, `PUT`, `PATCH`, `DELETE`), matching backend `csrfOriginMiddleware`.
- **Single OpenAPI Contract (`../backend/openapi.yaml`):** No code or `shared/` workspace folder is imported across `backend/` and `frontend/`. API request/response types in `src/api-types/schema.d.ts` are generated directly from `../backend/openapi.yaml` via `pnpm gen:api` and guarded against drift via `pnpm check:api`.
- **Local Date Parity:** `src/common/lib/date.ts` mirrors `backend/src/engines/localDate.ts` (`Asia/Jakarta` default) and is verified against the shared fixture vectors (`src/common/lib/__fixtures__/local-date.json`) via `pnpm check:fixtures`.
- **Safety Interception & Auth Hooks:** Every successful API envelope in `apiRequest` checks `envelope.safety?.triggered` and automatically opens `safetyStore` (`SafetyGate`) when triggered. `401` and `403 CONSENT_REQUIRED` responses invoke registered QueryClient hooks in `src/app/providers.tsx`.

---

## Script

Available scripts in `frontend/package.json` (run from `frontend/`):

| Script | Underlying Command | Purpose |
| :--- | :--- | :--- |
| `pnpm dev` | `vite` | Starts the Vite development server on port `5173` with `/api` proxy. |
| `pnpm build` | `vite build` | Builds optimized production assets into `dist/` (`sourcemap: false`, split `vendor` and `charts` chunks). |
| `pnpm preview` | `vite preview` | Serves the production `dist/` bundle locally for preview. |
| `pnpm lint` | `eslint src e2e` | Runs ESLint across `src/` and `e2e/` (TypeScript, React Hooks, and `jsx-a11y` checks). |
| `pnpm typecheck` | `tsc -p tsconfig.json --noEmit` | Runs strict TypeScript type-checking across `src/`, configs, and `e2e/`. |
| `pnpm gen:api` | `openapi-typescript ../backend/openapi.yaml -o src/api-types/schema.d.ts` | Regenerates TypeScript API schemas from `../backend/openapi.yaml`. |
| `pnpm check:api` | `openapi-typescript ... && diff -u ...` | Verifies `src/api-types/schema.d.ts` matches `../backend/openapi.yaml` with zero drift. |
| `pnpm check:fixtures` | `diff -u ../backend/test/fixtures/local-date.json ...` | Verifies local-date test fixtures match backend fixtures identically. |
| `pnpm test` | `vitest run` | Runs all Vitest unit and component integration tests once. |
| `pnpm test:watch` | `vitest` | Runs Vitest in interactive watch mode. |
| `pnpm test:e2e` | `playwright test` | Runs Playwright E2E scenarios and `@axe-core/playwright` accessibility checks (`desktop-chromium` & `mobile-chromium`). |

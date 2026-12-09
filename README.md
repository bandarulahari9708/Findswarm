# FindSwarm AI — The Autonomous Campus Lost & Found Detective

Production-grade full-stack campus recovery platform featuring a **4-Agent Autonomous AI Collaboration Pipeline** (`Gemini 2.5 Flash` + Hybrid Offline Fallback), **Anti-Fraud Ownership Verification Gates**, **Supabase PostgreSQL persistence**, and **WCAG-tested Next.js UI** tailored for **BESTIU Campus**.

## Live Deployments

- **Frontend (Next.js App Router on Vercel):** https://findswarm-ai.vercel.app
- **Backend API (Express on Vercel):** https://findswarm-api.vercel.app
- **GitHub Repository:** https://github.com/mamillaramcharan2174/Findswarm

---

## Core Architecture & 4-Agent Autonomous Pipeline

1. **Agent 1 — Vision & Metadata Extraction (`backend/src/agents/visionAgent.js`)**
   - Analyzes uploaded images (converted in memory to Base64 for Gemini Multimodal) alongside user text, campus location, and timestamps.
   - Extracts `category`, `brand_or_model`, `primary_colors`, `distinctive_marks`, and `hidden_quiz_clues`.
2. **Agent 2 — Cross-Modal Semantic Matcher (`backend/src/agents/matcherAgent.js`)**
   - Compares `LOST` reports against `FOUND` items (and vice versa) across visual attributes, semantic text, campus zone proximity, and timestamp chronology.
   - Automatically escalates matches above **65% confidence** to Agent 3.
3. **Agent 3 — Anti-Fraud Ownership Verifier (`backend/src/agents/verifierAgent.js`)**
   - Generates **2 targeted verification questions** from hidden visual clues while keeping those secrets locked on public `OPEN` cards.
   - Evaluates free-text answers semantically via Gemini or weighted keyword fallback (`>= 65%` threshold to pass).
4. **Agent 4 — Recovery & Handover Coordinator (`backend/src/agents/recoveryAgent.js`)**
   - Issues a unique **4-digit Handover PIN**, assigns a BESTIU campus security locker, generates owner & finder Email/SMS previews, and manages `VERIFIED -> RECOVERED` handover confirmation.

---

## Security & Data Protection

- **Public Anti-Fraud Masking:** Secret clues and handover PINs are stripped from `OPEN` item payloads (`getPublicItem`, `getPublicState`) and only unlocked in the verified claimant's handover modal/record.
- **Credential & Recovery Security:** Strong password enforcement, disposable/placeholder email blocking, `scrypt` per-user password salts, SHA-256 hashed 6-digit password reset codes (`timingSafeEqual` verification + database regex constraint), and registered `fullName + email` verification prior to issuing recovery codes.
- **HTTP & Upload Hardening (`backend/src/middleware/security.js`, `frontend/next.config.ts`):**
  - Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `x-powered-by` disabled).
  - Strict CORS origin allowlist and per-IP rate limiting on `/api` and `/api/auth`.
  - Multer MIME validation (`PNG/JPEG/WebP/GIF/SVG` only, `8 MB` cap) and server-side field length bounds.

---

## Monorepo Structure

```text
findswarm-ai/
├── .github/workflows/ci.yml        # Automated CI: backend tests, tsc, lint, a11y, next build
├── backend/
│   ├── src/
│   │   ├── agents/                 # visionAgent, matcherAgent, verifierAgent, recoveryAgent
│   │   ├── data/itemsStore.js      # Seeded BESTIU campus demo dataset + state management
│   │   ├── middleware/security.js  # Security headers, rate limiter, 404 & error handlers
│   │   ├── routes/                 # authRoutes.js, itemRoutes.js
│   │   ├── utils/                  # geminiClient.js, supabaseClient.js, urlResolver.js
│   │   └── server.js               # Express entry point
│   ├── supabase/migrations/        # PostgreSQL + RLS schema & hashed token constraints
│   ├── tests/                      # agents.test.mjs, api.test.mjs, security.test.mjs
│   └── uploads/                    # Local static SVG/photo storage (/uploads/...)
└── frontend/
    ├── src/
    │   ├── app/                    # page.tsx, reset-password/page.tsx, layout.tsx, icon.svg
    │   ├── components/             # Modular dashboard, feed cards, quiz cards, modal, logs
    │   ├── hooks/useFindSwarm.ts   # Unified client state & action orchestrator
    │   └── lib/                    # apiClient.ts, authValidation.ts, matchEvidence.ts, metricsSelector.ts
    └── tests/                      # unit.test.mjs & ui-accessibility.test.mjs (axe-core + JSDOM)
```

---

## REST API Overview

- `GET /api/health` — Backend service health & AI mode
- `GET /api/state` — Sanitized public lost/found items, matches, challenges, and telemetry logs
- `POST /api/items/submit` — `multipart/form-data` item submission running Agents 1 -> 2 -> 3
- `POST /api/items/match/:itemId` — Re-run 4-agent matching on an existing item
- `POST /api/items/verify` — Evaluate ownership challenge answers & trigger Agent 4
- `POST /api/items/recover` — Verify 4-digit Handover PIN and mark case `RECOVERED`
- `POST /api/demo/reset` — Restore the seeded 6-item BESTIU campus demo dataset
- `POST /api/auth/signup`, `/api/auth/login`, `/api/auth/forgot-password`, `/api/auth/reset-password`, `GET /api/auth/me`

---

## Local Setup & Automated Verification

### Backend (`PORT=5000`)
```bash
cd backend
npm install
npm test      # Runs agent, API, and security suites
npm start
```

### Frontend (`PORT=3000`)
```bash
cd frontend
npm install
npm run typecheck
npm run lint
npm test      # Runs unit tests + JSDOM / axe-core WCAG accessibility suite
npm run build
npm run dev
```

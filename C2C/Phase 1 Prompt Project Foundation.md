## Phase 1 — Project Foundation

You are a senior staff engineer. Build the initial foundation for a C2C real estate CRM/transaction platform for **Germany**.

### Locked architectural decisions (apply to every phase)

- **Frontend:** Vite + React 18 + TypeScript, Tailwind CSS, **shadcn/ui** components, Zustand for high-frequency state, React Context for theme/session, React Router. Path alias `@/*` → `src/*` (TS + Vite both).
- **Backend:** Node.js 20 + Express + TypeScript (modular monolith). zod for all DTO/input/env validation. Pino structured logging.
- **Database:** **MongoDB Atlas only** (M10+ for Vector Search). Mongoose with strict typed schemas. NEVER connect to a local Mongo.
- **Session model:** HTTP-only secure cookie session backed by `express-session` + `connect-mongo`. Holds `userId` and `activeRole`.
- **Real-time:** Socket.IO server mounted on the same HTTP server.
- **Files & maps:** GCP Cloud Storage with separate `public-media` and `private-docs` buckets; signed-URL delivery for private. **Mapbox** for maps + geocoding.
- **AI provider:** **OpenAI** with **EU data residency** project (OpenAI Ireland Ltd, Zero Data Retention requested; DPA signed). Key in **GCP Secret Manager**. New project ID created in this phase.
- **Email:** Backend-sent via **`smtp-relay.gmail.com:587`** using Google Workspace SMTP relay (IP-allowlisted Cloud Run egress, OAuth-authenticated `noreply@<domain>` mailbox). Wrap behind a `MailProvider` interface so a third-party fallback (Resend/Postmark) can be added later.
- **Currency:** EUR everywhere; explicit `currency: "EUR"` field where money is stored.
- **Languages:** DE primary, EN secondary (i18n keys from day 1; `react-i18next`).
- **Deployment target:** GCP — Cloud Run (api, worker), Cloud Storage, Secret Manager, HTTPS LB, CDN for `public-media`, Cloud Logging, Sentry for errors.
- **Validation gateway:** every request body/params/query passes a zod schema before reaching a controller.
- **API:** all routes versioned under `/api/v1/...`. Success: `{ success: true, data }`. Error: `{ success: false, error: { code, message } }`.

### Business context

- Direct C2C platform (no broker as middleman). German market.
- Single account, multiple roles: `buyer`, `seller`, `renter`, `landlord`. Plus `superadmin` (separate internal role).
- Subscription SaaS via Stripe. Buyers and renters are always free; sellers and landlords subscribe.
- Heavy AI in MVP (Exposé writer, conversational search, lead scoring, "ask this listing", document extraction, listing quality score, price suggestion, match score, scam detection, reply drafts). KYC for sellers/landlords (Stripe Identity, with provider abstraction).

### Your tasks for this phase

1. **Monorepo layout (single repo, two TS projects + shared package):**
   ```
   /apps
     /api          # Express + Socket.IO backend
     /web          # Vite + React frontend
     /worker       # Background jobs (separate Cloud Run service)
   /packages
     /shared-types # DTOs, enums, zod schemas reused across api+web
     /shared-utils # currency, dates, GEG/Mietpreisbremse lookups
   /infra
     /docker       # docker-compose for local
     /scripts      # seed, migrate, atlas-index sync
   ```
   Use npm workspaces (or pnpm — pick one and document it in README).
2. **TypeScript config:** root `tsconfig.base.json` with `strict`, `noImplicitAny`, `strictNullChecks`, `noUnusedLocals`, `noUncheckedIndexedAccess`. Each app/package extends it. Path aliases `@/*`.
3. **Backend skeleton** (`apps/api/src`):
   ```
   /config       # zod-validated env loader, GCP/Atlas/OpenAI/Mapbox/Stripe/Workspace SMTP
   /lib          # logger, errors, cookie-session, rate-limiter, cors, mongo client
   /middleware   # requireAuth, requireRole, requireActiveRole, validate(schema), errorHandler
   /modules
     /identity   # auth + sessions
     /profiles
     /estates
     /search
     /inquiries
     /messaging
     /deals
     /billing
     /kyc
     /ai
     /imports
     /notifications
     /admin
   /sockets      # socket.io namespaces and auth
   /jobs         # in-process job dispatcher contract (worker consumes)
   /index.ts     # bootstraps http + io + mongoose
   ```
   Each module has: `*.routes.ts`, `*.controller.ts`, `*.service.ts`, `*.repository.ts`, `*.model.ts` (mongoose), `*.dto.ts` (zod), `*.types.ts`, `index.ts`.
4. **Frontend skeleton** (`apps/web/src`):
   ```
   /app          # Router + providers + layout shells
   /routes
     /(public)   # marketing, search, listing detail
     /(auth)     # login, signup, reset, verify
     /(app)      # authenticated end-user app (role-aware tabs)
     /(admin)    # superadmin
   /features     # one folder per domain (auth, estates, inbox, deals, billing, admin, ai)
   /components   # shadcn primitives + shared
   /hooks
   /lib          # api client, session, i18n, mapbox client
   /styles
   ```
5. **Worker skeleton** (`apps/worker/src`): consumes job contract, knows about `notifications.email`, `ai.embedListing`, `ai.classifyDocument`, `imports.processOpenImmoJob`, `media.processImage`. Same Atlas connection. No HTTP listener (Cloud Run job-style is fine; for now an Express health endpoint is OK).
6. **Docker & local dev:** `docker-compose.yml` with `api`, `web`, `worker`, `redis` (for future BullMQ + Socket.IO adapter), and a `mongo-shell` helper. **No local MongoDB container** — local dev points at an Atlas dev cluster (per user rule). Provide `.env.example` files (api, web, worker) listing every variable.
7. **External services bootstrap:** in this phase, just provision and document — no business code yet:
   - Atlas project + M10 dev cluster + IP allow-list note.
   - OpenAI EU project (Ireland Ltd, ZDR requested) — document the setup steps in `infra/scripts/setup-openai.md`.
   - Mapbox account + restricted public token (web) + secret token (api for geocoding).
   - GCP project: Secret Manager, Cloud Storage buckets (`public-media`, `private-docs`), Workspace SMTP relay with IP allowlist — document in `infra/scripts/setup-gcp.md`.
   - Stripe test mode account.
8. **Quality gates:** ESLint (typescript-eslint, no-unused-vars, no-explicit-any warn), Prettier, Husky pre-commit running `eslint --fix && prettier --write && vitest --run --changed`. Vitest configured for `api`, `web`, `worker`, `shared-*`.
9. **CI:** GitHub Actions workflow `ci.yml` running typecheck + lint + unit tests on PRs. Separate `deploy-staging.yml` skeleton (cloud-build YAML referenced).
10. **README:** how to clone, install (`pnpm install`), set up `.env`, run `pnpm dev` (concurrently runs api, web, worker), run tests, run lints. Include the architecture diagram (Mermaid) and a "where things live" map.

### Constraints

- Generate real code, not pseudo code.
- No business logic yet beyond `/api/v1/health` returning `{ success: true, data: { status: "ok", commit: <gitsha> } }` and a `/` page on the frontend that proves the API call works.
- Do not add a `users` collection yet (Phase 2 owns it).
- Functions ≤ 30 lines, single responsibility. File header comments only where intent is non-obvious.
- No `any`. No silent catches.

### Output after coding

- Print the final tree (depth 3).
- List every env var (per app) with purpose and example.
- List the Atlas/OpenAI/Mapbox/GCP/Stripe accounts that must exist before Phase 2 can start.
- Highlight any decision you had to make that wasn't in this prompt.

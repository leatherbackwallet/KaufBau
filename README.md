# KaufBau — C2C Estate CRM (Germany)

A direct consumer-to-consumer real-estate platform for Germany. Sellers,
landlords, buyers and renters share one account with multiple roles; the
platform replaces broker workflow but supports — never replaces — the
notarial process.

> **Status:** Phase 1 (Project Foundation). The application skeleton is in
> place; subsequent phases build the actual domain. See `C2C/` for the
> master plan and per-phase execution prompts.

## Stack at a glance

| Concern    | Choice                                                                  |
| ---------- | ----------------------------------------------------------------------- |
| Frontend   | Vite + React 18 + TypeScript + Tailwind + shadcn/ui (drop-in)           |
| Backend    | Node 20 + Express + Socket.IO + TypeScript (modular monolith)           |
| Worker     | Node 20 + BullMQ (consumes the same Redis the API publishes to)         |
| Database   | **MongoDB Atlas only** (M10+ for Vector Search). No local Mongo, ever.  |
| Real-time  | Socket.IO at `/realtime`; Redis adapter for horizontal scale            |
| Search     | MongoDB Atlas Search (text + facets) + Atlas Vector Search (embeddings) |
| Files      | GCP Cloud Storage — `public-media` (CDN) + `private-docs` (signed URLs) |
| Maps       | Mapbox (Geocoding v6 on save; GL JS on the web)                         |
| AI         | OpenAI EU project with Zero Data Retention                              |
| KYC        | Stripe Identity (DE beta) behind a provider abstraction                 |
| Billing    | Stripe subscriptions; buyers/renters free, sellers/landlords paid       |
| Email      | Google Workspace SMTP relay (`smtp-relay.gmail.com:587`)                |
| Sessions   | HTTP-only cookie session backed by `connect-mongo`                      |
| Deployment | GCP Cloud Run (api, worker, web)                                        |
| i18n       | DE primary, EN secondary via `react-i18next`                            |

## Repository layout

```
apps/
  api/          # Express + Socket.IO + Mongoose (modular monolith)
  web/          # Vite + React + Tailwind + shadcn-ready
  worker/       # BullMQ consumer + Cloud Run health endpoint
packages/
  shared-types/ # Shared zod schemas, enums, and DTOs
  shared-utils/ # currency, Mietpreisbremse lookup, future helpers
infra/
  docker/       # nginx config used by the web Docker image
  scripts/      # setup playbooks for OpenAI, GCP, Atlas
C2C/            # Master implementation plan + per-phase execution prompts
.github/        # CI workflow
.husky/         # Pre-commit hook (lint-staged)
docker-compose.yml
```

## Prerequisites

- Node 20+ (see `.nvmrc`; the project runs on any Node ≥ 20)
- npm 11+ (ships with Node 22+; or `npm install -g npm@latest`)
- A MongoDB Atlas dev cluster (M0 is fine for Phase 1; M10+ required from
  Phase 3.5 for Atlas Vector Search)
- A local Redis (or use the docker-compose one)
- (Later) OpenAI EU project key, Mapbox token, Stripe test key, Workspace
  SMTP credentials

## First-time setup

```bash
# 1. Install dependencies (npm workspaces resolve automatically)
npm install

# 2. Create your .env files from the examples
cp apps/api/.env.example   apps/api/.env
cp apps/web/.env.example   apps/web/.env
cp apps/worker/.env.example apps/worker/.env

# 3. Fill in MONGO_URI (Atlas) and SESSION_SECRET (32+ chars).
#    Generate a secret with: openssl rand -hex 32

# 4. Bring up Redis only (Mongo stays on Atlas)
docker compose up -d redis

# 5. Run everything in dev mode
npm run dev
```

This starts:

- API on <http://localhost:4000> (health: `GET /api/v1/health`)
- Worker on <http://localhost:4100> (health: `GET /health`)
- Web on <http://localhost:5173> (proxies `/api` and `/realtime` to the API)

Open <http://localhost:5173> and you should see the marketing home page with
a live system-status card backed by the API health check.

## Common scripts

| Script              | What it does                                    |
| ------------------- | ----------------------------------------------- |
| `npm run dev`       | Runs `api`, `web`, `worker` concurrently        |
| `npm run build`     | Builds every workspace                          |
| `npm run typecheck` | `tsc --noEmit` across every workspace           |
| `npm run lint`      | Repository-wide ESLint                          |
| `npm run format`    | Prettier across the repo                        |
| `npm run test:run`  | Vitest in non-watch mode across every workspace |

## Architecture diagram

```mermaid
flowchart LR
  Browser([Browser PWA]) -->|HTTPS / WSS| LB((HTTPS LB))
  LB --> API[Cloud Run · api]
  LB --> Web[Cloud Run · web nginx]
  API -->|cookie session| Mongo[(MongoDB Atlas)]
  API -->|enqueue| Redis[(Memorystore Redis)]
  API -->|signed URLs| GCS[(Cloud Storage<br/>public-media · private-docs)]
  API -->|LLM / embeddings| OpenAI[(OpenAI EU · ZDR)]
  API -->|geocode| Mapbox[(Mapbox)]
  API -->|Identity, Subscriptions| Stripe[(Stripe)]
  API -->|SMTP 587| Workspace[(Workspace SMTP relay)]
  Redis --> Worker[Cloud Run · worker]
  Worker --> Mongo
  Worker --> GCS
  Worker --> OpenAI
  Worker --> Workspace
```

## Phase roadmap

See `C2C/C2C Estate CRM Master Implementation Plan.md`. In order:

0. Discovery — 1–2 wk
1. **Project Foundation** ← you are here
2. Authentication & Multi-Role Accounts
   2.5. KYC Foundation
3. Estate Listing & Search
   3.5. AI Foundation
4. Inquiries, Messaging, Seller Kanban
5. Deal Room, Viewings, Offers
6. Billing with Stripe
7. Superadmin Backoffice
8. Import Foundation (OpenImmo 1.2.x)
9. Hardening, QA, Launch Readiness

## Rules of the road

- **Never** connect to a local MongoDB. The api and worker actively refuse
  to start if `MONGO_URI` looks local.
- **Never** import the OpenAI SDK outside `apps/api/src/modules/ai/`.
  Same rule for Stripe (`modules/billing`) and the GCS SDK (`lib/storage`).
- Money is always `{ currency: 'EUR', value }` — never bare numbers.
- Every request body, params, and query is validated by zod at the boundary.
- Functions stay ≤ 30 lines; modules stay single-responsibility.

## License

UNLICENSED — internal project.

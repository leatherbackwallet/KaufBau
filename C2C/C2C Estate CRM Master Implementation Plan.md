## Overview

This document is the single source of truth for the MVP planning and implementation of a direct C2C real estate CRM and transaction platform focused on Germany. It merges the roadmap, architecture, data model, delivery phases, execution prompts, and launch guidance into one repository-ready Markdown file.

The product connects estate owners directly with buyers or renters, reducing dependence on brokers for operational workflow while still respecting the legal realities of German property transactions. In this document, "estate" includes apartment, house, building, land, and rental property.

## Product Vision

The platform allows sellers, buyers, landlords, and renters to complete the operational side of a real estate transaction without a broker acting as the day-to-day middleman. The system supports listing creation, discovery, buyer interest, messaging, viewings, offers, document handling, and progression toward notary preparation.

The long-term vision is a modern, elegant, role-aware CRM and marketplace where one user can act in multiple roles at once. For example, a user may be selling one apartment while searching for another.

## Business Model

- Subscription SaaS via **Stripe**.
- **Buyers and renters are always free.** They sit on an implicit `free_buyer` plan with full search, AI conversational search, saved searches, favorites, "ask this listing" (rate-limited), and messaging.
- **Sellers and landlords subscribe.** One subscription per user covers ALL their paid roles.

Initial pricing (monthly, EUR, inkl. MwSt):

- **Starter — €19/month** — 1 active listing, basic AI quota.
- **Pro — €49/month** — 5 active listings, full AI quota incl. price suggestion + match score expansion. **14-day trial on signup, no card required.**
- **Business — €149/month** — 25 active listings, all AI, OpenImmo import access, priority support flag.

The first monetization focus is subscription revenue, not transaction payouts or escrow.

## Locked Architectural Decisions

These decisions apply to every phase and every module. They are repeated at the top of each phase prompt for self-contained execution.

| Concern       | Decision                                                                                                                                                                      |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend      | Vite + React 18 + TypeScript, Tailwind, **shadcn/ui**, Zustand for high-frequency state, React Context for theme/session, React Router. Path alias `@/*` → `src/*`.           |
| Backend       | Node.js 20 + Express + TypeScript (modular monolith). zod for all DTO/input/env validation. Pino structured logging.                                                          |
| Database      | **MongoDB Atlas only** (M10+ for Vector Search). Mongoose with strict typed schemas. **No local MongoDB anywhere, ever.**                                                     |
| Session model | HTTP-only secure cookie session via `express-session` + `connect-mongo`. Holds `{ userId, activeRole, csrfToken, createdAt }`.                                                |
| Real-time     | **Socket.IO** on the same HTTP server; Redis adapter for horizontal scale.                                                                                                    |
| Files         | GCP Cloud Storage — `public-media` (CDN) and `private-docs` (signed URLs only).                                                                                               |
| Maps          | **Mapbox** (Geocoding v6 on save; GL JS on the web).                                                                                                                          |
| Search        | **MongoDB Atlas Search** for text + facets. **Atlas Vector Search** for embeddings.                                                                                           |
| AI provider   | **OpenAI** with **EU data residency** (OpenAI Ireland Ltd, Zero Data Retention requested). Key in GCP Secret Manager.                                                         |
| KYC provider  | **Stripe Identity** (self-serve public beta in DE) as primary, behind a `KycProvider` abstraction with IDnow/Verimi/PostIdent fallback path.                                  |
| Email         | Sent from backend via **Google Workspace SMTP relay** (`smtp-relay.gmail.com:587`, IP-allowlisted Cloud Run egress, OAuth `noreply@<domain>`). Wrapped behind `MailProvider`. |
| Auth          | Email + password (argon2id). Cookie sessions. CSRF via double-submit. No social login in MVP.                                                                                 |
| Currency      | **EUR** everywhere; money fields are always `{ currency: 'EUR', value }`.                                                                                                     |
| Languages     | DE primary, EN secondary (i18n keys from day one).                                                                                                                            |
| API           | All routes under `/api/v1`. Success `{ success: true, data }`. Error `{ success: false, error: { code, message } }`.                                                          |
| Deployment    | GCP — Cloud Run (api, worker), Cloud Storage, Secret Manager, HTTPS LB, CDN, Cloud Logging, Sentry.                                                                           |

## German Legal & Compliance Baseline

The platform is consumer-facing in Germany, so the following are launch-blocking:

- **GEG §87 — Energieausweis disclosure** on every listing when an Energieausweis exists: type (Bedarfs/Verbrauchs), Endenergiebedarf/-verbrauch, primary heating energy source, Baujahr, Energieeffizienzklasse. Non-compliance is a fineable offence up to €10,000 (GEG §108). For non-residential buildings, heat and electricity values must be reported separately.
- **AGG (Anti-discrimination law)** — applies to listing copy AND any system that ranks human applicants. Our AI lead scoring and match scoring use observable behaviors and stated preferences only; never name, photo, ethnicity, religion, age, sex/gender, sexual identity, or disability. Rubrics are surfaced to the user; nothing auto-rejects. BGH I ZR 129/25 (Jan 2026) reinforces that the duty applies during pre-selection.
- **Mietpreisbremse** — extended to 31.12.2029 across many regions (Berlin flächendeckend; BY ~285 Gemeinden; BW ~130 Gemeinden; others). When applicable, the rental listing form shows the _ortsübliche Vergleichsmiete + 10%_ cap and the seller must acknowledge before publish.
- **Bestellerprinzip beim Immobilienkauf** (since 23.12.2020) — when a broker is involved, splitting is min. 50% seller / max. 50% buyer. For C2C the relevant signal is a `provisionsfrei: true` badge.
- **DSGVO / TTDSG** — data export + 14-day-grace erasure flows live, consent banner with essential vs analytics categories, signed-URL delivery for private documents, hash-chained admin audit, Workspace SMTP relay for all outbound.
- **TMG §5 Impressum** + Datenschutzerklärung + AGB in DE published before beta.

## User Types and Roles

### End-User Roles

- Buyer
- Seller
- Renter
- Landlord

### Internal

- `users.isSuperadmin = true` flag (NEVER set via API; only the one-off `pnpm cli grant-superadmin` script).

### Role Model

A single user account can hold multiple end-user roles. During onboarding the user selects one or more roles, and the UI exposes one tab/workspace per active role via a top-bar switcher.

The session carries `activeRole`. Switching it is a session mutation (`PATCH /me/active-role`). Profile rows are created/destroyed automatically when a role is added/removed. The last remaining end-user role cannot be removed.

Example: User A is selling one apartment and searching for a new home. The account exposes both seller and buyer workspaces; data and permissions remain role-aware; no second account is needed. The single subscription on User A covers all paid roles.

## Core User Journeys

### Seller Journey

1. Sign up; pick seller role.
2. Complete KYC (Stripe Identity) — required before first publish.
3. Create estate listing (wizard incl. Energieausweis, Mietpreisbremse where applicable). Optionally use the **AI Exposé Writer** for the description and the **Listing Quality Score** to close gaps.
4. Upload images and relevant documents.
5. Publish listing.
6. Receive buyer interest; see them in the kanban with **engagement scores** (rubric-explained).
7. Communicate via in-app chat (Socket.IO real-time); use **AI reply drafts** when helpful.
8. Schedule viewings (.ics export).
9. Receive and compare offers; counter as needed.
10. Shortlist one buyer → **promote inquiry to deal**.
11. Move the transaction toward notary preparation with the auto-seeded checklist.

### Buyer Journey

1. Sign up; pick buyer role.
2. Fill preferences and search profile.
3. Search estates via filters, map (Mapbox), or **conversational search**.
4. Open listing detail; optionally **ask the listing** questions (RAG over description + docs).
5. Express interest.
6. Chat with seller.
7. Book or confirm viewing.
8. Submit offer; upload financing proof if relevant.
9. Track deal progress.

### Landlord and Renter Journey

Mirror the seller and buyer flows. The same domain concepts are extended with rental-specific attributes (Kalt-/Nebenkosten/Warmmiete, Kaution, Mietpreisbremse, Bezugsfrei ab, Möbliert, Haustiere, etc.). Renter onboarding can optionally include a Selbstauskunft / Bonitäts placeholder for the post-MVP SCHUFA integration.

## MVP Goals

The MVP must prove one complete operational loop:

- A seller completes KYC, creates and publishes an estate.
- A buyer discovers it and expresses interest.
- The seller manages buyer interest via kanban with explainable engagement scoring.
- Buyer and seller communicate and schedule a viewing.
- The buyer submits an offer.
- The seller promotes the inquiry into a deal.
- The deal progresses toward notary preparation with documents classified and key fields extracted.

If this loop works smoothly, the platform has validated its core C2C value proposition.

## MVP Scope

### Included

- Multi-role user accounts; role switcher.
- KYC (Stripe Identity DE beta) for sellers/landlords.
- Public listing discovery (full DE fields, Energieausweis, Mietpreisbremse).
- Estate CRUD with media + private document handling.
- Atlas Search (text + facets) + Mapbox map view (radius/polygon/bbox).
- Saved searches with email alerts; favorites; compare drawer.
- Interest and inquiry system with separate `status` vs `stage`.
- Seller kanban (per estate) with AGG-safe engagement score.
- In-app real-time messaging (Socket.IO) with scam classifier on every message.
- Viewing scheduling with `.ics`.
- Offer management with counter-offer support.
- Deal room with timeline, checklist, document classifier, "ask this listing", price suggestion (Pro+), match score (Pro+).
- Server-rendered Besichtigungsprotokoll and Übergabeprotokoll PDFs.
- Stripe subscriptions with freemium-for-buyers/renters and entitlement enforcement.
- Superadmin backoffice with hash-chained audit, AI moderation copilot, AI usage dashboard.
- Import foundation with **OpenImmo 1.2.x XML** as the first concrete adapter.
- DSGVO export/erasure; TTDSG consent; AGG audit doc.

### Excluded from MVP

- Native iOS / Android app (PWA covers MVP).
- TOTP MFA for admins.
- Real notary workflow integration.
- Escrow or payouts.
- Wide portal export coverage (ImmoScout24, Immowelt, Kleinanzeigen).
- SCHUFA Bonitätsauskunft integration.
- Ratings/reviews; trust score; advanced fraud tooling.
- More vendor connectors (onOffice, Propstack, FIO).
- More languages (TR, PL, RU).
- More AI surfaces (photo enhancement, virtual staging, auto floor plan).

## Product Principles

- Build one complete loop before adding breadth.
- Favor trust, clarity, and simplicity.
- Support the legal process; never replace the notary.
- Mobile-first, even on web.
- Keep the UI elegant and role-aware.
- Modular monolith first; preserve a future extraction path.
- Every AI surface in a transactional context wears an "AI-assisted" badge and disclaimer.
- AI never auto-acts on humans (no auto-reject, no auto-archive).

## Success Metrics

- Time to publish first estate (after KYC).
- KYC pass rate.
- Inquiries per active estate.
- Seller response time.
- Viewing request conversion rate.
- Offer submission rate.
- Deal conversion from inquiry to notary prep.
- Trial-to-paid conversion (sellers/landlords).
- AI feature adoption per active seller per week.
- Import success rate (records created/updated vs failed).

## Suggested Team

- 1 product owner.
- 1 backend engineer.
- 1 frontend engineer.
- 1 full-stack engineer.
- 1 UI/UX designer (part-time acceptable).
- 1 QA engineer (part-time until hardening).

## High-Level Architecture

Modular monolith with clearly separated business modules in one primary backend codebase. Same architecture also runs the worker as a separate Cloud Run service.

Core parts:

- Responsive frontend web application (Vite + React + TS, PWA-capable).
- Node.js + TypeScript backend API (Express + Socket.IO).
- Async worker process for jobs (notifications, AI embeddings, AI document classification, image processing, imports).
- MongoDB Atlas (operational store + Atlas Search + Atlas Vector Search).
- GCP Cloud Storage (`public-media` via CDN; `private-docs` signed URLs only).
- Redis (Socket.IO adapter + rate-limit store + BullMQ).
- Stripe (subscriptions + Stripe Identity for KYC).
- OpenAI (EU project, ZDR) for LLM + embeddings.
- Mapbox for maps + geocoding.
- Workspace SMTP relay for transactional email.

## Frontend Architecture

- Public marketplace views.
- Authenticated end-user app shell (role-aware).
- Superadmin app shell.
- Shared design system (shadcn/ui + Tailwind).

Suggested structure:

```
apps/web/src
├── app                # Router + providers + layout shells
├── routes
│   ├── (public)       # marketing, search, listing detail
│   ├── (auth)         # login, signup, reset, verify
│   ├── (app)          # authenticated end-user app (role-aware tabs)
│   └── (admin)        # superadmin
├── features           # one folder per domain (auth, estates, inbox, deals, billing, admin, ai, kyc)
├── components         # shadcn primitives + shared
├── hooks
├── lib                # api client, session, i18n, mapbox client
└── styles
```

## Backend Architecture

TypeScript modular monolith with:

- Domain modules
- Route handlers
- Service layer for business logic
- Repository layer for persistence (Mongoose models)
- Validation layer (zod) for every DTO and input
- Worker integration for async jobs

Modules:

- `identity` (auth + sessions)
- `profiles` (per-role profile data)
- `kyc` (KycProvider abstraction; Stripe Identity primary)
- `estates` (listing + media + private docs)
- `search` (Atlas Search + saved searches + favorites)
- `inquiries` (interest + kanban)
- `messaging` (conversations + messages + sockets)
- `deals` (deal room + offers + viewings + checklist + timeline + PDF)
- `billing` (Stripe + entitlements)
- `ai` (provider abstraction + prompt registry + safety + cost + embeddings + audit)
- `imports` (vendor abstraction; OpenImmo adapter)
- `notifications` (MailProvider + email templates + Web Push)
- `admin` (superadmin endpoints + audit + moderation)

## Background Workers

Use worker processes / async jobs for:

- `notifications.email` and `notifications.webpush`.
- `media.processImage` (variants, EXIF strip, AV scan, image moderation).
- `ai.embedListing` (on `estate.published` / `estate.updated`).
- `ai.classifyDocument` (on document upload).
- `search.runSavedSearches` (instant + daily digests).
- `imports.runConnection` and `imports.processBatch`.
- `billing.trialReminders` (T-3, T-1 days).
- Subscription state reconciliation if needed.
- Scheduled cleanup (e.g., expired sessions, processed_stripe_events TTL).

## Domain Modules

### Identity

Responsibilities: signup, login, logout, password reset, email verification, session handling, permission enforcement.

Entities: `User`, `Session` (managed by `connect-mongo`).

### Profile

Responsibilities: buyer/seller/landlord/renter profile data and preferences. Per-role zod sub-schemas.

Entities: `Profile (userId, roleType, data)`.

### KYC

Responsibilities: identity verification for sellers and landlords before first publish. Provider abstraction with Stripe Identity primary.

Entities: `KycVerification`.

### Estate

Responsibilities: estate CRUD, listing workflow, public listing state, media + private document linkage, Energieausweis enforcement, Mietpreisbremse evaluation.

Entities: `Estate`, `EstateMedia`, `EstateDocument`.

### Search

Responsibilities: text + faceted + geo search (Atlas Search), saved searches with email alerts, favorites, AI search-parse handoff.

Entities: `SavedSearch`, `Favorite`.

### Inquiry

Responsibilities: buyer interest creation, seller-side kanban, separate `status` vs `stage`, engagement scoring, seller private notes.

Entities: `Inquiry`.

### Messaging

Responsibilities: conversations scoped to an inquiry or a deal, real-time message delivery via Socket.IO, scam flagging, read receipts, notification hooks. Conversations are auto-created on first interest submission and migrate intact when an inquiry is promoted to a deal.

Entities: `Conversation`, `Message`.

### Deal

Responsibilities: promotion from inquiry, offer management, viewing scheduling (.ics), timeline, checklist, document classification, notary-prep helpers, server-rendered PDFs.

Entities: `Deal`, `Offer`, `Viewing`, `DealChecklistItem`, `DealTimelineEvent`.

### AI

Responsibilities: single facade for LLM + embeddings + moderation; per-call zod-validated output; AGG safety filter; PII scrub; jailbreak guard; cost tracker; audit log. No other module calls OpenAI directly.

Entities: `AiAuditEvent`, `Embedding`, `AiDailyUsage`.

### Billing

Responsibilities: plans, subscriptions, Stripe Checkout + Customer Portal + webhooks, entitlement composition, AI quota enforcement, active-listing quota.

Entities: `Plan` (config-as-data), `Subscription`, `ProcessedStripeEvent`.

### Import

Responsibilities: vendor adapter interface, canonical import model, OpenImmo 1.2.x parser, job storage + progress, conflict detection, never auto-publish.

Entities: `VendorConnection`, `ImportJob`, `ImportRecord`, `ImportConflict`.

### Notifications

Responsibilities: `MailProvider` abstraction (Workspace SMTP relay primary; third-party fallback path), Web Push registration + send, templated emails, per-conversation digest rate limiting.

Entities: `WebPushSubscription`.

### Admin

Responsibilities: platform-wide CRUD, moderation, hash-chained audit visibility, AI usage dashboard, KYC manual-review queue, scam-report triage.

Entities: `AuditEvent` (append-only, hash-chained), `ModerationCase`, `ScamReport`.

## Request Flow

1. Client sends request.
2. Cookie session validated; CSRF checked on writes.
3. Role / ownership / KYC / entitlement guards run.
4. Controller delegates to service.
5. Service validates rules and interacts with repositories.
6. Repository reads or writes MongoDB.
7. Domain event may enqueue async work.
8. Audit event written (for mutations) inside the same transaction.
9. API returns normalized DTO.

## GCP Infrastructure

### Runtime

- Cloud Run for `apps/api`.
- Cloud Run for `apps/worker`.
- Cloud Run jobs for scheduled routines (e.g., trial reminders, saved-search digests).

### Storage and Data

- MongoDB Atlas (M10+ dev; sized appropriately for prod).
- Cloud Storage: `public-media` (CDN-fronted) + `public-media-quarantine` (AV staging) + `private-docs` (signed URLs only).
- Secret Manager for all credentials (OpenAI, Stripe, Mapbox, Workspace SMTP OAuth, vendor SFTP).
- Memorystore (Redis) for Socket.IO adapter, BullMQ, and rate-limit store.

### Networking and Delivery

- HTTPS load balancer.
- CDN in front of `public-media`.
- Custom domain and SSL.
- Cloud Armor rules for basic L7 protection.

### Async and Scheduling

- BullMQ on Redis for job queues.
- Cloud Scheduler triggering Cloud Run jobs for periodic work.

### Observability

- Cloud Logging (Pino structured JSON to stdout).
- Sentry for error reporting in api / web / worker.
- Uptime checks + a status page (Statuspage.io / Instatus / Uptime Kuma — pick one in Phase 9).

### Email

- Workspace SMTP relay (`smtp-relay.gmail.com:587`, IP-allowlisted, OAuth). Wrapped in `MailProvider`. Fallback path to a third-party documented; switch is a config change.

## Media and Document Strategy

- Public estate images: `public-media` bucket → CDN. Server-side EXIF strip, AV scan (ClamAV sidecar in Phase 9), image moderation (Vision SafeSearch in Phase 9), webp variants at 320/640/1280/1920.
- Private documents (Grundbuch, Energieausweis, Teilungserklärung, Wohngeldabrechnung, Mietvertrag draft): `private-docs` bucket with 5-minute signed URLs.
- Metadata in MongoDB; binary always in object storage.

## Security Baseline

- Argon2id password hashing.
- Cookie sessions (HTTP-only, Secure, SameSite=Lax) backed by `connect-mongo`.
- CSRF via double-submit cookie.
- Role + ownership + KYC + entitlement validation on every sensitive endpoint.
- Upload validation: magic bytes + size cap + AV scan + image moderation.
- Rate limiting on `/auth/*`, `/inquiries`, `/messages`, `/ai/*`.
- Signed delivery for private documents.
- Append-only, hash-chained `audit_events`.
- Admin step-up auth after inactivity.
- Sentry alerts on auth/billing anomalies.

## Minimal Data Model

Money fields are always `{ currency: 'EUR', value }`.

### users

- `_id`, `email` (unique, lowercase), `passwordHash`, `roles[]` (enum), `isSuperadmin` (bool, default false), `status` (`pending_verification|active|suspended|deleted`), `emailVerifiedAt`, `lastLoginAt`, `locale` (`de|en`), `createdAt`, `updatedAt`.

### profiles

- `_id`, `userId`, `roleType`, `data` (per-role zod sub-schema), `createdAt`, `updatedAt`.

### kyc_verifications

- `_id`, `userId`, `providerName`, `providerRef`, `status` (`requires_input|processing|verified|failed|expired`), `verifiedAt`, `failureReason`, `documentType`, `documentCountry`, `lastSyncedAt`, `createdAt`, `updatedAt`.

### estates

- `_id`, `ownerUserId`, `listingMode` (`sale|rent`), `estateType` (`apartment|house|land|commercial|rental_unit|parking|other`), `title`, `description`, `address`, `geo` (Point), `price` (mode-specific sub-shape), `attributes` (full DE set incl. Baujahr, Heizung, Ausstattung, Barrierefrei, Möbliert, Haustiere, WG-geeignet, etc.), `energieausweis` (GEG §87 fields), `mietpreisbremse` (computed), `status` (`draft|published|archived`), `publishState`, counters, `createdAt`, `updatedAt`.

### estate_media

- `_id`, `estateId`, `storagePath`, `publicUrl`, `contentType`, `width`, `height`, `order`, `kind` (`photo|floorplan|360`), `altText`, `createdAt`.

### estate_documents

- `_id`, `estateId`, `uploaderUserId`, `category` (`energieausweis|grundbuch|teilungserklaerung|wohngeldabrechnung|mietvertrag_draft|other`), `storagePath`, `contentType`, `sizeBytes`, `visibility` (`private|shared_in_deal`), `createdAt`.

### saved_searches

- `_id`, `userId`, `query` (the full structured filter), `notifyChannel` (`email|none`), `notifyFrequency` (`instant|daily`), `lastRunAt`, `createdAt`, `updatedAt`.

### favorites

- `_id`, `userId`, `estateId`, `createdAt`.

### inquiries

- `_id`, `estateId`, `ownerUserId` (snapshot), `buyerUserId`, `status` (`open|closed|archived`), `stage` (`new|contacted|viewing_planned|offer_expected|negotiating|shortlisted|rejected`), `source`, `initialMessage`, `engagementScore` (`{ score, rubric, computedAt, promptVersion }`), `scamFlags`, `sellerNotes`, `createdAt`, `updatedAt`.
- Unique on `(estateId, buyerUserId)`.

### conversations

- `_id`, `scope` (`{ kind: 'inquiry'|'deal', refId }`), `estateId`, `participantUserIds[]`, `lastMessageAt`, `lastMessagePreview`, `createdAt`, `updatedAt`.

### messages

- `_id`, `conversationId`, `senderUserId`, `body`, `attachments[]`, `scamFlag`, `readBy[]`, `systemEvent?`, `createdAt`.

### deals

- `_id`, `estateId`, `sellerUserId`, `buyerUserId`, `conversationId`, `status` (`active|paused|cancelled|closed`), `stage` (`interest|viewing|offer|negotiation|notary_prep|signed|closing|handover|closed`), `selectedOfferId`, `closedReason`, `closedAt`, `createdAt`, `updatedAt`.

### offers

- `_id`, `dealId`, `buyerUserId`, `amount`, `type` (`purchase|rental_application`), `financingStatus`, `conditions`, `parentOfferId`, `status` (`submitted|countered|accepted|rejected|withdrawn`), `message`, `createdAt`, `updatedAt`.

### viewings

- `_id`, `dealId`, `estateId`, `sellerUserId`, `buyerUserId`, `mode` (`in_person|remote`), `scheduledAt`, `durationMin`, `location`, `status` (`proposed|confirmed|completed|no_show|cancelled`), `protocolDocumentId?`, `notes`, `createdAt`.

### deal_checklist_items

- `_id`, `dealId`, `stage`, `title`, `description?`, `dueAt?`, `ownerRole` (`seller|buyer|either`), `status` (`open|in_progress|done|na`), `completedAt`, `completedByUserId`.

### deal_timeline_events (append-only)

- `_id`, `dealId`, `kind`, `actorUserId`, `payload`, `createdAt`.

### subscriptions

- `_id`, `userId`, `planCode`, `status` (`trialing|active|past_due|canceled|incomplete|unpaid`), `stripeCustomerId`, `stripeSubscriptionId`, `currentPeriodStart`, `currentPeriodEnd`, `cancelAtPeriodEnd`, `trialEnd?`, `createdAt`, `updatedAt`.
- Unique on `userId`.

### processed_stripe_events

- `_id` (= Stripe event id), `receivedAt`, `type`, `processedAt`, `result`. TTL 60 days.

### ai_audit_events

- `_id`, `tenantUserId`, `actorUserId`, `promptId`, `promptVersion`, `modelId`, `featureKey`, `inputHash`, `outputHash`, `inputTokens`, `outputTokens`, `costEur`, `latencyMs`, `status`, `traceId`, `createdAt`.

### embeddings

- `_id`, `entityType` (`estate|document|message_thread`), `entityId`, `vector`, `model`, `dim`, `sourceHash`, `updatedAt`. Atlas Vector Search index per `entityType`.

### ai_daily_usage

- `_id` (= `userId + date`), `userId`, `date` (YYYY-MM-DD), `tokens`, `costEur`, `callsByFeature`.

### audit_events (append-only, hash-chained)

- `_id`, `actorUserId`, `actorType` (`user|admin|system`), `entityType`, `entityId`, `action`, `diff`, `ip`, `userAgent`, `reason?`, `prevHash`, `currentHash`, `createdAt`.

### moderation_cases

- `_id`, `reasonCode`, `openedByUserId?`, `status` (`open|investigating|resolved`), `targetEntityType`, `targetEntityId`, `events[]`, `aiSummary?`, `createdAt`, `updatedAt`.

### scam_reports

- `_id`, `reportedByUserId`, `conversationId`, `messageId`, `reason`, `status` (`pending|reviewed`), `reviewedByAdminId?`, `reviewedAt`.

### vendor_connections

- `_id`, `ownerUserId`, `vendor`, `label`, `mode` (`sftp_pull|sftp_push_inbox`), `credentials` (`{ hostname?, port?, username?, secretRef }`), `pollIntervalMinutes?`, `lastSyncedAt?`, `lastError?`, `active`, `createdAt`, `updatedAt`.

### import_jobs

- `_id`, `vendor`, `ownerUserId`, `initiatedBy` (`user|schedule|webhook`), `status` (`queued|running|completed|failed|partial`), `batchRef`, `counts`, `summary`, `startedAt`, `finishedAt`, `createdAt`, `updatedAt`.

### import_records / import_conflicts

- See Phase 8.

## API Surface

All routes under `/api/v1`. Responses follow the standard envelopes.

### Auth

- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/logout`
- `POST /auth/forgot-password`
- `POST /auth/reset-password`
- `POST /auth/verify-email`
- `POST /auth/resend-verification`

### Me / Roles / Profiles

- `GET /me`
- `PATCH /me/roles`
- `PATCH /me/active-role`
- `GET /me/profiles/:roleType`
- `PATCH /me/profiles/:roleType`
- `POST /me/export` (DSGVO)
- `POST /me/delete` (DSGVO)
- `GET /me/data-map` (DSGVO)

### KYC

- `POST /kyc/start`
- `GET /kyc/me`
- `POST /kyc/webhooks/stripe`

### Estates

- `POST /estates`
- `GET /estates/:id`
- `PATCH /estates/:id`
- `POST /estates/:id/publish`
- `POST /estates/:id/archive`
- `POST /estates/:id/media`
- `DELETE /estates/:id/media/:mediaId`
- `POST /estates/:id/media/reorder`
- `POST /estates/:id/documents`
- `GET /me/estates`

### Search

- `GET /search/estates`
- `POST /search/saved-searches`
- `GET /search/saved-searches`
- `DELETE /search/saved-searches/:id`
- `GET /me/favorites`
- `POST /me/favorites/:estateId`
- `DELETE /me/favorites/:estateId`

### AI

- `POST /ai/expose/write`
- `POST /ai/search/parse`
- `POST /ai/listing/quality-score`
- `POST /ai/listing/price-suggestion`
- `POST /ai/listing/:id/ask`
- `POST /ai/reply/draft`

### Inquiries & Messaging

- `POST /estates/:id/inquiries`
- `GET /me/inquiries`
- `GET /estates/:id/inquiries`
- `PATCH /inquiries/:id/stage`
- `PATCH /inquiries/:id/status`
- `PATCH /inquiries/:id/notes`
- `POST /inquiries/:id/promote-to-deal`
- `GET /conversations`
- `GET /conversations/:id/messages`
- `POST /conversations/:id/messages`
- `POST /conversations/:id/read`

### Deals

- `GET /deals/:id`
- `PATCH /deals/:id/stage`
- `POST /deals/:id/offers`
- `PATCH /deals/:id/offers/:offerId`
- `POST /deals/:id/viewings`
- `PATCH /deals/:id/viewings/:viewingId`
- `GET /deals/:id/viewings/:viewingId.ics`
- `POST /deals/:id/checklist-items`
- `PATCH /deals/:id/checklist-items/:itemId`
- `POST /deals/:id/documents`
- `GET /deals/:id/documents/:docId/download`

### Billing

- `GET /billing/plans`
- `GET /billing/subscription`
- `POST /billing/checkout-session`
- `POST /billing/customer-portal`
- `POST /billing/webhooks/stripe`

### Imports

- `POST /imports/connections`
- `GET /imports/connections`
- `PATCH /imports/connections/:id`
- `DELETE /imports/connections/:id`
- `POST /imports/connections/:id/test`
- `POST /imports/connections/:id/sync`
- `POST /imports/manual-upload`
- `GET /imports/jobs`
- `GET /imports/jobs/:id`
- `GET /imports/jobs/:id/records`

### Admin (`/api/v1/admin/...`)

See Phase 7. Every primary entity has the standard list/detail/patch/audit triad plus entity-specific actions.

### Real-time (Socket.IO `/realtime`)

Rooms: `user:<userId>`, `conversation:<conversationId>`, `estate-inquiries:<estateId>`, `deal:<dealId>`.
Events: `message.new`, `message.read`, `typing.start/stop`, `inquiry.created`, `inquiry.stageChanged`, `inquiry.scoreUpdated`, `deal.stageChanged`, `import.recordProcessed`.

## MVP Roadmap

### Phase 0 — Discovery and Foundation (1–2 weeks)

Objectives: lock product language, confirm domain boundaries, freeze MVP scope, map user journeys, produce wireframes.
Deliverables: PRD, role matrix, user journeys, domain model, IA, desktop + mobile wireframes.
Exit criteria: scope approved, workflows approved, initial schema approved.

### Phase 1 — Project Foundation (2 weeks)

Objectives: establish technical baseline; provision external services (Atlas, OpenAI EU project, Mapbox, GCP buckets + Workspace SMTP relay, Stripe).
Deliverables: monorepo, shared TS setup, CI, backend skeleton, frontend skeleton, worker skeleton, docker-compose for local dev (no local Mongo), `.env.example`, README.
Exit criteria: local dev works against Atlas; staging deploy works; shared standards enforced.

### Phase 2 — Identity and Multi-Role Accounts (1–2 weeks)

Objectives: cookie-session auth, multi-role support, role switcher.
Deliverables: auth endpoints, password reset, email verification (via Workspace SMTP), `users`+`profiles`, role-aware dashboard shell.
Exit criteria: one user can hold multiple roles; role switching works on the session.

### Phase 2.5 — KYC Foundation (NEW, 0.5 weeks)

Objectives: KycProvider abstraction; Stripe Identity DE beta wired; admin manual approval path.
Deliverables: `kyc_verifications`, `/kyc/*` endpoints, Stripe webhook, `requireKycVerified` guard.
Exit criteria: a seller/landlord cannot publish a listing without verification (or an admin override).

### Phase 3 — Estate Listing and Search (2–3 weeks)

Objectives: full DE listing schema (Energieausweis, Mietpreisbremse, all required attributes), Mapbox geocoding + map view, Atlas Search, saved searches with alerts, favorites, compare.
Deliverables: listing wizard, estate detail page, public search page, seller estate management.
Exit criteria: seller can publish; buyer can discover via filters and map.

### Phase 3.5 — AI Foundation (NEW, 1 week)

Objectives: `ai` module (providers/prompts/safety/cost/embeddings/audit), OpenAI EU + ZDR, Atlas Vector Search, AGG safety filter, cost cap.
Deliverables (shipped surfaces): AI Exposé Writer, Conversational Search, Listing Quality Score. Stubs for the rest used by Phase 4/5.
Exit criteria: every AI call is zod-validated, audited, and cost-capped; AGG filter active on sensitive prompts.

### Phase 4 — Interest, Messaging, Seller Kanban (2 weeks)

Objectives: inquiry flow, AGG-safe engagement scoring, Socket.IO real-time messaging, scam classifier, kanban.
Deliverables: inquiry endpoints, conversation auto-creation, kanban UI, scam-flag UX, AI reply drafts.
Exit criteria: seller sees scored inquiries in kanban; buyer and seller chat live; scam-flag visible.

### Phase 5 — Deal Room, Viewings, Offers (2–3 weeks)

Objectives: promote inquiry to deal, offers + counter-offers, viewings with `.ics`, document classifier, PDFs, price suggestion, match score, ask-this-listing RAG.
Deliverables: deal overview, offer comparison, viewing scheduling, deal timeline + checklist, Besichtigungs-/Übergabeprotokoll PDFs, notary-prep checklist.
Exit criteria: seller can promote, compare offers, progress to notary prep; document classifier pre-fills Energieausweis fields.

### Phase 6 — Billing and Access Control (1 week)

Objectives: launch Stripe with freemium for buyers/renters, entitlement enforcement (active listings + AI quotas).
Deliverables: plans config, checkout session, customer portal, webhooks with idempotency, entitlement helper, pricing + account billing pages.
Exit criteria: subscriptions end-to-end work; limits enforced; trial flow works.

### Phase 7 — Superadmin Backoffice (2 weeks)

Objectives: management, moderation, AI usage visibility, KYC manual queue, hash-chained audit.
Deliverables: admin shell, entity tables + detail + edit, audit trail viewer, AI moderation copilot, AI cost dashboard.
Exit criteria: superadmin can manage all major entities and run moderation flows with audit guarantees.

### Phase 8 — Import Foundation (OpenImmo 1.2.x) (2 weeks)

Objectives: canonical import model, vendor abstraction, OpenImmo XML adapter, job + records storage, conflict resolution.
Deliverables: `imports` module, OpenImmoAdapter, admin + user import dashboards.
Exit criteria: fixture and live OpenImmo import works; never auto-publishes; conflicts surface correctly.

### Phase 9 — Hardening and Launch Readiness (2 weeks)

Objectives: close quality, security, legal, and operational gaps before beta.
Deliverables: validation/authorization audit, rate limiting final, AV + image moderation, DSGVO export/erasure, AGG audit doc, TTDSG consent, PWA, analytics, seed/demo mode, runbooks, status page, launch checklist.
Exit criteria: MVP passes QA; beta launch is feasible.

## Suggested ~13-Week Delivery Plan

### Month 1

- Phase 0
- Phase 1
- Phase 2 + Phase 2.5
- Start Phase 3

### Month 2

- Finish Phase 3
- Phase 3.5
- Phase 4
- Start Phase 5

### Month 3

- Finish Phase 5
- Phase 6
- Phase 7
- Start Phase 8
- Phase 9 hardening in parallel with Phase 8 tail

The added Phase 2.5 (0.5 wk) and Phase 3.5 (1 wk) consume slack in Phases 7 and 8 (both admin/import surfaces that should not block beta).

## Testing and QA

See `Testing and QA Strategy.md` for the full strategy. Highlights:

- Vitest everywhere; Supertest for API; Playwright for browser; Socket.IO client tests for real-time.
- Mandatory end-to-end funnels cover the full operational loop (signup → KYC → publish → discover → inquire → kanban → viewing → offer → deal → notary prep → subscription).
- AGG-specific tests assert engagement and match scores are identical regardless of name and never receive protected attributes.
- Webhook idempotency tests for Stripe.
- OpenImmo fixture tests for the importer.

## Cursor Execution Prompts by Phase

Phase-based execution keeps code generation bounded and reviewable. Use the per-phase prompts in this folder in order:

1. `Phase 1 Prompt Project Foundation.md`
2. `Phase 2  Authentication and Multi-Role Accounts.md`
3. `Phase 2.5 Prompt KYC Foundation.md`
4. `Phase 3 Prompt Estate Listing and Search.md`
5. `Phase 3.5 Prompt AI Foundation.md`
6. `Phase 4 Prompt  Inquiries, Messaging, and Seller Kanban.md`
7. `Phase 5 Prompt Deal Room, Viewings, and Offers.md`
8. `Phase 6 Prompt Billing with Stripe.md`
9. `Phase 7 Prompt Superadmin Backoffice.md`
10. `Phase 8 Prompt Import Foundation and Vendor Abstraction.md`
11. `Phase 9 Prompt Hardening, QA, and Launch Readiness.md`

Each prompt repeats the locked architectural decisions at the top so it can be executed independently. After the last phase, run `Final Refactor Prompt.md` for a consistency sweep.

## Risks (active register)

- **Marketplace liquidity** — too few sellers or buyers. Mitigation: OpenImmo import pipeline + free for buyers/renters + Pro trial for sellers.
- **Trust barrier for brokerless transactions** — Mitigation: KYC for sellers/landlords, scam classifier on every message, hash-chained audit, AI-assisted disclaimers, post-MVP ratings.
- **Stripe Identity DE beta fragility** — Mitigation: KycProvider abstraction; IDnow/Verimi/PostIdent ready as fallbacks.
- **DSGVO / AGG exposure** — Mitigation: EU OpenAI project with ZDR, export/erasure flows, hash-chained audit, AGG filter on AI ranking, rubric-based scoring shown to user.
- **Data inconsistency from OpenImmo imports** — Mitigation: never auto-publish, per-record conflict UI, source attribution preserved.
- **Legal expectation mismatch** — Mitigation: every AI legal-adjacent output carries a disclaimer; notary remains the binding step; no e-sign in MVP for Kaufverträge.
- **Sale/rental divergence** — Mitigation: mirrored entities; mode-specific wizard steps; shared core listing schema.
- **Role-switching confusion** — Mitigation: single visible active-role + tab/segment switcher; per-role empty states and onboarding.
- **AI cost runaway** — Mitigation: per-user daily €cap, per-tenant cap, per-feature rate limits, audit + dashboard.

## Post-MVP Enhancements

- Native iOS / Android.
- TOTP MFA for admins.
- Real notary workflow integration.
- More vendor adapters (onOffice, Propstack, FIO, CSV).
- Portal export (ImmoScout24, Immowelt, Kleinanzeigen).
- Ratings / reviews; trust score.
- Advanced fraud tooling (reverse image search, stolen-photo detection across portals).
- SCHUFA Bonitätsauskunft integration.
- More languages (TR, PL, RU).
- More AI surfaces: photo enhancement, virtual staging, auto floor plans, neighborhood AI summary, affordability advisor.
- Mortgage / affordability calculator.
- Mietspiegel-backed reference rent in more cities.
- E-signature for rental contracts (Mietverträge allow simple sign).

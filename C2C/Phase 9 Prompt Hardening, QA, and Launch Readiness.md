## Phase 9 — Hardening, QA, and Launch Readiness

Extend the current project. Close the security, legal, performance, and operational gaps required for a German consumer-facing C2C beta launch.

### Locked decisions (carry forward)

- DSGVO (GDPR) and TTDSG compliance is **launch-blocking**.
- AGG audit (anti-discrimination) is launch-blocking for any AI surface that ranks people.
- Cookie consent (TTDSG) banner required for any non-essential cookie/script.
- Mobile and PWA quality must be strong (offline shell, install banner, web push).

### Tasks

#### 1. Validation & authorization sweep

- Audit every route under `/api/v1` for: zod-validated body/params/query, `requireSession`/`requireRole` correctness, ownership/participant checks, idempotency on writes that take external IDs.
- Produce `docs/route-audit.md` — one row per route with status, owner, gaps closed.

#### 2. Rate limiting (final)

- `auth/*`: 5/min/IP, 20/hour/IP+email composite.
- `messaging POST`: 60/min/user.
- `inquiries POST`: 10/day/user/IP.
- `ai/*`: per-feature caps + per-user €/day cap (see Phase 3.5).
- All limits use Redis (BullMQ + rate-limiter share infra).

#### 3. Upload hardening

- Verify file magic bytes server-side (don't trust `Content-Type`).
- Cap file sizes per route (images 10 MB, docs 25 MB).
- Strip EXIF on images (already in Phase 3; re-verify).
- **AV scan**: integrate ClamAV running in a sidecar container or via Cloud Run job; quarantine bucket pattern (`public-media-quarantine` → on clean → move to `public-media`).
- **Image moderation**: implement the `ImageModerationClient` interface introduced in Phase 3 (Google Cloud Vision SafeSearch is the easiest fit since we're on GCP). NSFW / unrelated images flagged → moderation case.

#### 4. DSGVO data subject rights

- `POST /api/v1/me/export` (auth) — enqueues a worker job that assembles a ZIP of the user's data (profiles, listings, inquiries, conversations, deals, offers, viewings, subscriptions, audit, AI audit). Emails a 7-day signed download link.
- `POST /api/v1/me/delete` (auth) — initiates a 14-day grace period; after that the worker `users.anonymize(userId)`:
  - replaces `email`, `passwordHash` with random/non-PII placeholders,
  - replaces buyer/landlord display names with `Gelöschter Nutzer`,
  - retains transactional records (invoices, deals) per legal retention but with PII stripped,
  - removes the user from `participantUserIds` of conversations they have no transactional retention duty in,
  - logs the action via the hash-chained audit (with `actorType = 'system'`).
- `GET /api/v1/me/data-map` (auth) — returns a human-readable summary of "what data we hold about you and why" (the basis for the privacy page).

#### 5. AGG audit (focused review)

- Review prompts `inquiry.engagementScore.v1`, `listing.matchScore.v1`, and any UI surface that ranks people:
  - Confirm zero use of protected attributes in inputs.
  - Confirm the rubric is shown to the user.
  - Confirm no auto-rejection / auto-hide path exists.
- Write `docs/agg-review.md` with the audit findings and a sample trace per surface.

#### 6. Cookie consent (TTDSG)

- Implement a consent layer (own component; no external SDK that itself requires consent). Two categories: **essential** (always on: session cookie, CSRF) and **analytics / product** (default off; controls PostHog or whichever analytics is enabled).
- Persist user choice in `localStorage` + a server-side `consentEvent` for auditability.

#### 7. Frontend polish

- Loading states: skeleton on every list; spinner only for actions.
- Empty states: every list has an illustrated empty state with a clear next-action CTA.
- Error states: friendly, non-blaming copy; include support contact and a "Details" expander with the trace id.
- Mobile: every page tested at 360×640 and 414×896; bottom-tab nav for app routes.
- **PWA**: web manifest, service worker (Workbox), offline shell for `/app`, install prompt UX, web push wired (uses Phase 4 plumbing).

#### 8. Analytics & funnels

- Light-touch product analytics (PostHog EU host or self-host). Events:
  - `auth.signup_completed`, `auth.role_added`
  - `kyc.started`, `kyc.verified`, `kyc.failed`
  - `estate.publish_attempted`, `estate.published`
  - `inquiry.submitted`, `message.sent`
  - `deal.created`, `deal.stage_changed`
  - `billing.checkout_started`, `billing.subscription_activated`
  - `ai.<feature>.used`, `ai.quota_exhausted`
- All events respect the consent layer.

#### 9. Seed / demo mode

- `pnpm cli seed-demo` populates one Atlas db (separate name) with: 3 verified sellers, 3 buyers, 1 landlord, 12 listings spread across Berlin/München, 30 inquiries, 4 deals at different stages, 2 finished imports.
- A `DEMO_MODE=true` env makes the homepage show a guided tour.

#### 10. Operational essentials

- Health endpoint expanded: `/api/v1/health` returns subsystem checks (mongo, redis, stripe, openai, mapbox, smtp).
- Sentry wired in api / web / worker.
- Cloud Logging: structured logs (Pino → stdout, GCP captures).
- Backup & restore plan documented: Atlas continuous backups, point-in-time restore steps, secret rotation steps, OpenAI key rotation procedure.
- Status page (Statuspage.io / Instatus / self-hosted Uptime Kuma) — pick one, document the choice.
- On-call rotation doc + Sentry-to-PagerDuty (or to email-only for MVP) wiring.

#### 11. Performance pass

- All public list/search routes have indexes verified by `explain()`.
- N+1 review on `GET /me`, `GET /estates`, `GET /deals/:id`, `GET /conversations`.
- Image delivery: confirm CDN caching headers and webp variants.
- Lighthouse mobile score ≥ 85 on `/`, `/search`, `/listings/:id`.

#### 12. Launch checklist (file: `docs/launch-checklist.md`)

- Auth / Authorization audit signed off.
- Validation audit signed off.
- AV + image moderation live.
- DSGVO export + erasure tested end-to-end.
- AGG review signed off.
- Rate limiting on.
- Stripe live keys, webhook live URL, tax registration confirmed.
- KYC live (Stripe Identity DE beta acceptance) and manual-review fallback documented.
- OpenAI EU project with ZDR confirmed.
- Backups + restore drill executed once.
- Status page + on-call documented.
- Privacy policy, Imprint (Impressum per TMG §5), Terms of Service in DE published.
- Beta invite codes flow tested.

### Output after implementation

- The launch checklist (above) with all checkboxes status'd.
- A concise risk register: must-fix vs nice-to-fix vs accepted-for-beta.
- A "next 30 days post-launch" backlog of items intentionally deferred (e.g., TOTP MFA for admins, real notary integration, more vendor adapters, more languages).

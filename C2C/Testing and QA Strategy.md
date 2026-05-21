## Testing and QA Strategy

This is the operating testing strategy across all phases of the C2C Estate CRM. It assumes the locked architectural decisions (Vite/React/TS web, Node/Express/TS api+worker, MongoDB Atlas, Socket.IO, cookie sessions, Stripe, OpenAI EU, Mapbox, GCP Workspace SMTP relay).

### Tooling

- **Unit & integration:** Vitest in every workspace (api, web, worker, shared-\*).
- **API e2e:** Supertest against an in-process Express app using an isolated Atlas database per test run (db name = `kaufbau_test_<runId>`). No mocks for Mongo — point at a dedicated Atlas test cluster.
- **Browser e2e:** Playwright on Chromium + WebKit, mobile viewport included.
- **Socket.IO:** Socket.IO client in tests; assert events end-to-end.
- **Contract tests for AI:** snapshot-based assertions on the prompt's JSON-schema output using fixture inputs; recorded OpenAI responses replayed via a tape (no live calls in CI).
- **Lint & types:** ESLint + Prettier + `tsc --noEmit` per workspace, on PR.

### Test pyramid

- **Unit:** all pure logic — services, validators, entitlements, AGG safety filter, hash chain, mietpreisbremse lookup, OpenImmo field map, scam classifier rubric, deal stage transitions.
- **Integration (API):** every route under `/api/v1` — happy + 4xx + 5xx + auth/ownership boundary cases.
- **E2E (browser):** the mandatory funnels (below).
- **Permission tests:** every route asserted against the role matrix (anon, buyer, seller, renter, landlord, superadmin, KYC-verified, plan tier).
- **Billing flow tests:** Stripe events replayed via fixtures into the webhook endpoint and asserted to produce correct DB state and idempotent reprocessing.
- **Import workflow tests:** fixture OpenImmo ZIPs (small/medium/with-errors) parsed end-to-end into draft estates with the expected counts and `import_records`.

### Mandatory end-to-end scenarios

1. Signup as multi-role user (seller + buyer); add a role mid-session; switch active role.
2. Complete Stripe Identity KYC (mocked provider) as a seller.
3. Seller creates a listing with full DE fields incl. Energieausweis; AI Exposé Writer used; publishes.
4. Buyer uses conversational search to find the listing on the map.
5. Buyer submits interest; engagement score appears for seller; reply draft used.
6. Seller moves inquiry through kanban stages; conversation persists across stages.
7. Viewing scheduled; ICS file generated; viewing completed; Besichtigungsprotokoll PDF produced.
8. Buyer submits offer; seller counters; seller selects an offer.
9. Deal progresses to `notary_prep`; document classifier extracts Energieausweis fields from an uploaded PDF.
10. Subscription activates (Stripe webhook fixture); entitlement gates lift; AI quota resets.
11. Active-listing quota enforced on next publish.
12. Superadmin manually approves a KYC, suspends a user, runs the AI moderation copilot, resolves the case — all entries appear in the audit hash chain.
13. Import a fixture OpenImmo ZIP; verify draft creation, image processing, conflict surfaces.
14. DSGVO data export downloaded; DSGVO erasure flow completes after the grace period.
15. Cookie consent: non-essential scripts blocked until accept; analytics events flow only after consent.

### AGG-specific test cases

- Engagement score with two identical buyer profiles where only the name differs (German vs. non-German) produces **identical** scores.
- Match score never receives `BuyerProfile.firstName/lastName/photo` (the input contract enforces it; assert via schema).
- No code path auto-changes inquiry `status` based on an AI output.

### Security testing

- OWASP API Top 10 checklist; automated checks via `npm audit`, `osv-scanner`, and a Snyk/Dependabot equivalent.
- Authorization fuzz: a generator that, for every authenticated route, runs the request as every other role and asserts the expected 401/403.
- File upload: malicious PDFs / oversized files / wrong magic bytes / EICAR test string for AV pipeline.

### Performance testing

- k6 smoke against the staging api: 50 RPS on `/search/estates`, 10 RPS on `/estates/:id`, p95 < 500 ms.
- Lighthouse mobile budget: ≥ 85 score on `/`, `/search`, `/listings/:id`.

### Launch Readiness Checklist

See `Phase 9 Prompt Hardening, QA, and Launch Readiness.md` for the canonical checklist. In short:

- Auth, authorization, validation, upload safety, rate limits, logging, error tracking, monitoring, backup/restore, beta onboarding, admin moderation flow, support flow, DSGVO export/erasure, AGG audit, cookie consent, Stripe live, KYC live, OpenAI EU project + ZDR, status page, Impressum/Datenschutz/AGB published.

### Risks

- Marketplace liquidity (too few sellers or buyers) — mitigated by import pipeline and seller-focused freemium-not-applicable gating that funnels them to Pro trial.
- Trust barrier for brokerless transactions — mitigated by KYC, scam classifier, audit, "AI-assisted" disclaimers, ratings (post-MVP).
- Data inconsistency from OpenImmo imports — mitigated by strict canonical mapping + per-record conflict UI + never auto-publish.
- Legal expectation mismatch — every AI legal-adjacent output carries a disclaimer; notary remains the binding step.
- Sale/rental divergence — mirrored entities and a shared listing wizard with mode-specific steps.
- Role-switching confusion — single visible active-role + tab/segment switcher in the shell.

### Post-MVP enhancements (intentionally deferred)

- Native iOS / Android apps (PWA covers MVP).
- TOTP MFA for admins.
- Real notary workflow integration.
- More vendor connectors (onOffice, Propstack, FIO).
- Portal export (ImmoScout24, Immowelt, Kleinanzeigen).
- Ratings / reviews for sellers and buyers.
- Trust score + advanced fraud tooling.
- SCHUFA Bonitätsauskunft integration for renters.
- More languages (TR, PL, RU).
- More AI surfaces (photo enhancement, virtual staging, auto floor plan).

### Execution notes

Keep the Master Implementation Plan as the single source of truth in the repository root. Each phase prompt is meant to be fed to Cursor in sequence — the architectural decisions block at the top of each prompt is intentionally repeated so the prompts can be used independently.

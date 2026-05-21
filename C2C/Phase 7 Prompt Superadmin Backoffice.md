## Phase 7 — Superadmin Backoffice

Extend the current project. Build the internal backoffice that lets operations manage every user-facing entity, run moderation, and supervise KYC and AI usage — with strong audit guarantees.

### Locked decisions (carry forward)

- Superadmin is a `users.isSuperadmin = true` flag, NEVER toggled via API. Granted only via the one-off `pnpm cli grant-superadmin --email=…` script with a 2-person review note.
- All admin mutations write an `audit_events` entry. Audit is append-only with a SHA-256 hash chain (`prevHash → currentHash`) for tamper evidence.
- AI Moderation Copilot uses the existing `ai` module (prompt `admin.moderationSummary.v1`).
- Read-only Stripe data (we link out to Stripe Dashboard for changes).

### Backend tasks (`apps/api/src/modules/admin`)

#### 1. Admin guard

- `requireSuperadmin` middleware applied to every route under `/api/v1/admin/*`.
- Admin sessions are short-lived (4h) and require step-up auth: re-enter password after 30 min of inactivity. (TOTP MFA can be Phase 9.)
- Per-admin daily action rate limit; spikes alert into Sentry.

#### 2. Endpoints (`/api/v1/admin`)

Each entity exposes a consistent set:

```
GET    /admin/<entity>                # list with filter, search, pagination
GET    /admin/<entity>/:id            # detail
PATCH  /admin/<entity>/:id            # safe-field updates only
POST   /admin/<entity>/:id/<action>   # entity-specific actions
GET    /admin/<entity>/:id/audit      # audit trail for this entity
```

Entities: `users`, `profiles`, `estates`, `estate-documents`, `inquiries`, `conversations`, `deals`, `offers`, `viewings`, `subscriptions`, `kyc-verifications`, `imports`, `ai-audit`, `moderation-cases`, `scam-reports`.

Entity-specific actions:

- `users`:
  - `POST /users/:id/suspend` (reason)
  - `POST /users/:id/reactivate`
  - `POST /users/:id/anonymize` (DSGVO erasure helper — see Phase 9)
  - `POST /users/:id/impersonate` (issues a short-lived read-only session for support; banner shown to the user on next login)
- `estates`:
  - `POST /estates/:id/force-archive` (reason)
  - `POST /estates/:id/flag-moderation` (reason) — creates a `moderation_case`
- `kyc-verifications`:
  - `POST /kyc-verifications/:id/manual-approve` (reason, evidence link)
  - `POST /kyc-verifications/:id/reject` (reason)
- `moderation-cases`:
  - `PATCH` status `open|investigating|resolved`
  - `POST /moderation-cases/:id/ai-summarize` → calls `admin.moderationSummary.v1` returning `{ summary, suspicions, suggestedAction, citedMessageIds }`
- `imports`:
  - `POST /imports/:id/retry`
  - `POST /imports/:id/cancel`

#### 3. Collections

- **`audit_events`** (already present, finalize here)

  ```
  _id, actorUserId, actorType: 'user'|'admin'|'system',
  entityType, entityId, action, diff (BSON of changed fields),
  ip, userAgent, reason?,
  prevHash, currentHash, createdAt
  ```

  - `currentHash = sha256(prevHash || canonical(payload))`.
  - Index `(entityType, entityId, createdAt -1)` and `(actorUserId, createdAt -1)`.
  - Writes are wrapped in a Mongoose transaction together with the mutation they record.

- **`moderation_cases`**
  ```
  _id, reasonCode, openedByUserId?, status: 'open'|'investigating'|'resolved',
  targetEntityType, targetEntityId,
  events: [{ at, byAdminId, kind, note }],
  aiSummary?: { summary, suspicions, suggestedAction, generatedAt, promptVersion },
  createdAt, updatedAt
  ```
- **`scam_reports`**
  ```
  _id, reportedByUserId, conversationId, messageId, reason, status: 'pending'|'reviewed', reviewedByAdminId?, reviewedAt
  ```
  Hook: any `messages.scamFlag.flagged = true` auto-creates a `scam_report` with `reportedByUserId = 'system'`.

#### 4. AI Moderation Copilot

- New prompt `admin.moderationSummary.v1`. Input: target entity + recent messages/inquiries/deals around it. Output schema:
  ```
  { summary: string,
    suspicions: [{ kind, evidence: { messageIds[], fields[] } }],
    suggestedAction: 'no_action'|'warn_user'|'temporarily_suspend'|'archive_listing'|'escalate',
    confidence: 0..1 }
  ```
- The admin can accept the suggestion (auto-fills the next action form) or override. Always logged.

#### 5. AI cost dashboard

- `GET /admin/ai-audit/usage?from=&to=&groupBy=user|prompt|day` aggregates `ai_audit_events` for trend lines.
- Top spenders, top prompts, error rate, average latency.

### Frontend tasks (`apps/web/src/routes/(admin)`)

1. **Admin app shell** at `/admin`:
   - Left nav with entity sections (Users, Estates, Inquiries, Conversations, Deals, KYC, Subscriptions, Imports, Moderation, AI Usage, Audit).
   - Top bar with global search (kbar-style ⌘K) across users / estates / deals.
   - "Step-up auth" modal kicks in after inactivity.
2. **Entity index pages**: searchable, filterable tables (`tanstack/react-table`), sticky filters, CSV export per page (max 10k rows).
3. **Entity detail pages**:
   - Summary card, raw JSON (collapsed), action buttons, audit trail viewer (entity-scoped).
   - Permitted edits as form (only safe fields; no direct status overrides without a reason field).
4. **Moderation case page**:
   - Conversation viewer (rendered as the participants saw it).
   - "AI-Zusammenfassung anfordern" button → renders structured suspicions and suggested action.
   - Action panel: warn user / suspend / archive listing / escalate. Each opens a confirm dialog with the reason field required.
5. **KYC queue**: shows users awaiting manual review; per-row provider status; "manual approve" requires `reason` + `evidence link` (a Drive/Notion URL).
6. **AI Usage dashboard**: line + bar charts (`recharts`), per-tenant drill-down, per-prompt cost.
7. **Audit log viewer**: global search across `audit_events`, with hash-chain integrity badge on the entity detail.

### Constraints

- Reuse `<DataTable>`, `<DetailPage>`, `<EditableField>`, `<AuditTrail>` so adding a new entity admin view is mostly config.
- Never expose raw passwords, tokens, full Stripe keys, document URLs (always signed, 5-min expiry).
- For impersonation: backend session must carry `impersonatedBy` and the user must see a yellow banner on the next session.
- Confirm dangerous actions twice (modal with typed entity name).

### Output after implementation

- A list of all admin endpoints and which audit events they emit.
- The exact hash-chain construction (canonicalization rules) so a future verifier can replay it.
- A short doc explaining what is intentionally read-only in MVP (e.g., Stripe subscriptions, Mailgun-like email logs).

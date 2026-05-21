## Phase 4 — Inquiries, Real-Time Messaging, and Seller Kanban

Extend the current project. Turn listing views into a structured pipeline with real-time messaging, an estate-level kanban, and AGG-safe AI assistance for the seller.

### Locked decisions (carry forward)

- Real-time: **Socket.IO** on the same HTTP server as Express; Redis adapter for horizontal scale on Cloud Run.
- AI prompts `inquiry.engagementScore.v1`, `inquiry.replyDraft.v1`, `safety.scamClassify.v1` from Phase 3.5 are wired here.
- AGG: engagement scoring is rubric-based and explainable; it never uses name/photo/inferred attributes; it never auto-hides or auto-rejects an inquiry.
- Conversations are auto-created on first interest submission and **migrate to the deal** when promoted (Phase 5) without losing history.

### Business rules

- A buyer/renter can submit interest on any published listing once. Re-submitting updates the existing inquiry.
- Inquiry has both a `status` (`open` | `closed` | `archived`) AND a `stage` (kanban column). They are separate.
- Kanban stages: `new`, `contacted`, `viewing_planned`, `offer_expected`, `negotiating`, `shortlisted`, `rejected`. Forward transitions are free; backward transitions are allowed but logged.
- Only the listing owner manages inquiries for their estate.
- Messaging is allowed only between users that share an `inquiry` or `deal`.

### Backend tasks

#### 1. Collections

- **`inquiries`**
  ```
  _id, estateId, ownerUserId (snapshotted seller/landlord), buyerUserId,
  status: 'open'|'closed'|'archived',
  stage: KanbanStage,
  source: 'listing_cta'|'saved_search_email'|'ai_chat',
  initialMessage,
  engagementScore: { score: 0..100, rubric: { responseSpeed, profileCompleteness, financingProof, messageClarity, viewingAttendance }, computedAt, promptVersion },
  scamFlags: { flagged: bool, reasons: string[], promptVersion },
  sellerNotes (private),
  createdAt, updatedAt
  ```
  Unique `(estateId, buyerUserId)`.
- **`conversations`**
  ```
  _id, scope: { kind: 'inquiry'|'deal', refId },
  estateId, participantUserIds[], lastMessageAt, lastMessagePreview,
  createdAt, updatedAt
  ```
- **`messages`**
  ```
  _id, conversationId, senderUserId, body, attachments[],
  scamFlag?: { flagged: bool, reasons: string[] },
  readBy: [{ userId, at }],
  systemEvent?: 'stage_changed'|'viewing_proposed'|'offer_submitted'|...,
  createdAt
  ```
  Append-only; edits not supported in MVP; deletes only via Superadmin.

#### 2. Endpoints (`/api/v1`)

- `POST /estates/:id/inquiries` (auth, buyer/renter) — creates or updates an inquiry, creates the conversation if missing, sends initial message, emits `inquiry.created`. Triggers `safety.scamClassify` on the initial message and `inquiry.engagementScore` as a background job.
- `GET /me/inquiries` (buyer/renter) — your own inquiries.
- `GET /estates/:id/inquiries` (owner) — paginated, filter by `stage`, sort by `engagementScore.score desc | createdAt desc`. Always returns scores with the rubric and "this is an aid, not a decision" footer.
- `PATCH /inquiries/:id/stage` (owner) — `{ stage }`. Append a `systemEvent` message.
- `PATCH /inquiries/:id/status` (owner) — `open|closed|archived`.
- `PATCH /inquiries/:id/notes` (owner) — private seller-only notes; never sent to the buyer.
- `GET /conversations` (auth) — list user's conversations across roles.
- `GET /conversations/:id/messages` (participant only) — paginated, newest first.
- `POST /conversations/:id/messages` (participant only) — body + optional attachments. Server runs `safety.scamClassify` synchronously on the body; if flagged with severity `high`, the message is sent but tagged `scamFlag.flagged: true` and the recipient sees a "Achtung: mögliche Betrugsmasche" badge with reasons.
- `POST /conversations/:id/read` (participant only) — marks all messages read.

#### 3. AI integration

- After every inbound inquiry or message, enqueue a worker job to recompute `engagementScore` for the inquiry. Rubric inputs are observable behaviors only:
  - profileCompleteness (BuyerProfile fields filled / total)
  - financingProof (uploaded `?` y/n)
  - messageClarity (LLM rates 0–25 on signal-to-noise; never persona)
  - responseSpeed (avg reply time across this thread)
  - viewingAttendance (no-show streak)
- Reply Draft: `POST /api/v1/ai/reply/draft` (owner only) — given `conversationId`, returns 2–3 reply drafts in the user's locale and tone. UI lets the seller pick/edit/send.
- Scam classifier on every message (with caching by `messageHash`).

#### 4. Real-time (Socket.IO)

- Namespace `/realtime` authenticated by the same cookie session.
- Rooms:
  - `user:<userId>` — for unread count updates and notification toasts.
  - `conversation:<conversationId>` — for live messages and typing indicators.
  - `estate-inquiries:<estateId>` — for the seller kanban (live new inquiries, score updates, stage changes by another seller-side device).
- Server emits: `message.new`, `message.read`, `typing.start/stop`, `inquiry.created`, `inquiry.stageChanged`, `inquiry.scoreUpdated`.

#### 5. Notifications module (`modules/notifications`)

- Email templates: `inquiry-new`, `message-new`, `inquiry-stage-changed`, `viewing-proposed`, `daily-digest-sellers`.
- Email rate limit: max 1 `message-new` email per conversation per 30 min (digest the rest).
- All emails sent through `MailProvider` (Workspace SMTP relay primary).
- Web Push (PWA) plumbing: register service worker, save subscription, emit on `message.new` if the user is offline.

#### 6. Rate limits

- `POST /estates/:id/inquiries`: 10/day/user/IP composite.
- `POST /conversations/:id/messages`: 60/min/user.
- `PATCH /inquiries/:id/stage`: 100/min/user.

### Frontend tasks (`apps/web/src/features/inquiries` + `features/inbox`)

1. **Estate detail CTA "Interesse bekunden"** (Phase 3 page) opens a modal: optional `initialMessage`, optional toggles ("Ich habe eine Finanzierungsbestätigung", "Ich möchte einen Besichtigungstermin"), submit.
2. **Buyer/renter inbox** (`/app/inbox`):
   - Conversation list grouped by estate.
   - Conversation view with infinite scroll, typing indicator, read receipts, scam badge if flagged.
   - Attachments shown inline (images) or as cards (docs).
3. **Seller kanban** (`/app/estates/:id/inquiries`):
   - Columns per stage; drag-and-drop to change stage (optimistic UI; rollback on failure).
   - Each card shows: buyer display name (no photo), engagement score donut, last message preview, response time chip, attachments count, scam badge if any.
   - Card click opens a side drawer with conversation, seller notes, AI Reply Draft button.
   - Header chip: "Engagement Score: aid, not decision — based on behavior only" linking to the rubric.
4. **Reply Draft drawer**: pressing "KI-Antwort vorschlagen" calls the API, shows 3 drafts; user edits and sends. Badge "KI-unterstützt".
5. **Notifications UX**: top-bar bell with unread inquiry/message count; toast on `message.new`.

### Constraints

- Strict ownership checks on every endpoint (no `:id` leakage across users).
- Optimistic UI only on stage drag and on outgoing message (queue+retry; rollback with toast on failure).
- Drag-and-drop must be keyboard-accessible (use `@dnd-kit`).
- Mobile: kanban switches to a vertical list grouped by stage with bottom-sheet for card detail.
- Never auto-archive or auto-reject any inquiry based on the engagement score. Owner action only.

### Output after implementation

- A table of kanban transitions including which transitions emit which `systemEvent`.
- All messaging routes and Socket.IO events.
- AGG audit: a short paragraph explaining exactly which inputs feed the engagement score and an example of an inquiry+score+rubric trace.
- Edge cases (still pending): blocked users, abusive content, soft-deletion semantics for messages, multi-device read sync.

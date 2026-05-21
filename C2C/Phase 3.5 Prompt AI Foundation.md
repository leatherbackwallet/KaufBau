## Phase 3.5 — AI Foundation (NEW)

Extend the current project. Establish the AI layer of the platform: provider abstraction, prompt registry, safety guards, cost ceilings, embeddings, audit log, and the first three user-facing AI surfaces.

### Locked decisions (carry forward)

- AI provider: **OpenAI** with **EU data residency** (OpenAI Ireland Ltd, Zero Data Retention). Key in GCP Secret Manager.
- Embeddings store: **MongoDB Atlas Vector Search** in the same Atlas cluster as the operational data. BYO embeddings via OpenAI `text-embedding-3-large` (3072) for listings, `text-embedding-3-small` (1536) for messages.
- All AI output that is shown to a user in a transactional context (price, score, contract summary) must carry an "**AI-assisted**" badge and a disclaimer line.
- **AGG compliance:** lead scoring, match scoring, and any AI ranking of human applicants must NEVER use protected attributes (name, photo, ethnicity, religion, age, sex/gender, sexual identity, disability) and must surface its rubric to the user. We score behavior, not identity.
- Entitlement-gated: heavy AI features (price suggestion, document extraction, listing match scoring beyond a daily free quota) are reserved for Pro/Business plans. Phase 6 wires the actual entitlement; this phase exposes the check via `billing.aiQuotaAvailable(feature, scope)` returning `true` for now.

### Goal

Stand up the `ai` module and ship the first three AI surfaces end-to-end:

1. **Exposé Writer** — generates a German listing description in 3 voice variants from structured listing data.
2. **Conversational Search** — natural-language query → structured Atlas Search query.
3. **Listing Quality Score** — explainable 0–100 score with concrete improvement tips.

Lay the groundwork for the rest (used in Phases 4, 5, 7): embeddings worker, document classifier interface, RAG retrieval helper, scam classifier interface, engagement-score interface.

### Backend tasks (`apps/api/src/modules/ai`)

#### 1. Module layout

```
modules/ai/
├── providers/
│   ├── provider.interface.ts        # Llm, Embedder, Moderation contracts
│   └── openai.provider.ts           # EU project; retries; cost+latency logs
├── prompts/                          # versioned, code-owned, type-safe
│   ├── expose.write.v1.ts
│   ├── search.parseQuery.v1.ts
│   ├── listing.qualityScore.v1.ts
│   ├── listing.priceSuggestion.v1.ts   # stub; used in Phase 5
│   ├── listing.matchScore.v1.ts        # stub
│   ├── listing.askListing.v1.ts        # stub; used in Phase 5
│   ├── document.extract.v1.ts          # stub; used in Phase 5
│   ├── inquiry.engagementScore.v1.ts   # stub; used in Phase 4
│   ├── inquiry.replyDraft.v1.ts        # stub; used in Phase 4
│   └── safety.scamClassify.v1.ts       # stub; used in Phase 4
├── schemas/                          # zod schemas for prompt outputs
├── safety/
│   ├── agg.filter.ts                 # rejects protected-attribute usage in output
│   ├── pii.scrub.ts                  # strips/hashes inbound PII before LLM call
│   └── jailbreak.guard.ts            # blocks user prompts that attempt to override system
├── cost/
│   └── cost.tracker.ts               # tokens × model rate; per-user/day; per-tenant/day caps
├── embeddings/
│   ├── embeddings.service.ts         # upsert, search, delete
│   └── atlas.vector.config.ts        # index definitions
├── audit/
│   └── audit.service.ts              # writes ai_audit_events
└── ai.service.ts                     # the single facade other modules import
```

- No other module talks to the LLM provider directly. They call `aiService.runPrompt(promptId, input, ctx)`.
- Every `runPrompt`:
  1. checks `billing.aiQuotaAvailable(feature, ctx)`,
  2. runs `pii.scrub` on input,
  3. runs `jailbreak.guard` on any user-supplied free text,
  4. dispatches to provider with the prompt's system message + JSON-mode schema,
  5. validates output against the prompt's zod schema (one retry on validation failure),
  6. runs `agg.filter` if the schema is on the AGG-sensitive list,
  7. records `cost.tracker.record(...)` and `audit.service.log(...)`.

#### 2. Collections

- **`ai_audit_events`**
  ```
  _id, tenantUserId, actorUserId, promptId, promptVersion, modelId, featureKey,
  inputHash (sha256), outputHash (sha256), inputTokens, outputTokens,
  costEur, latencyMs, status: 'ok'|'schema_failed'|'safety_blocked'|'quota_blocked'|'provider_error',
  traceId, createdAt
  ```
  Indexes: `(tenantUserId, createdAt -1)`, `(promptId, createdAt -1)`.
- **`embeddings`**
  ```
  _id, entityType: 'estate'|'document'|'message_thread',
  entityId, vector (float[]), model, dim, sourceHash, updatedAt
  ```
  Atlas Vector Search index `embeddings_vector` configured per `entityType`.
- **`ai_daily_usage`** (rollup)
  ```
  _id (userId+date), userId, date (YYYY-MM-DD), tokens, costEur, callsByFeature: { … }
  ```

#### 3. Worker jobs (`apps/worker/src/jobs/ai/*`)

- `ai.embedListing` — on `estate.published` or `estate.updated`: compute embedding from `{ title, description, address, key attributes }` and upsert to `embeddings`. Idempotent on `sourceHash`.
- `ai.classifyDocument` (stub here; wires real impl in Phase 5).

#### 4. Endpoints (`/api/v1/ai`)

- `POST /ai/expose/write` (`estateId`) → returns `{ variants: [{ voice: 'sachlich'|'emotional'|'kurz', headline, body }] }`. Owner of the estate only.
- `POST /ai/search/parse` (`{ naturalQuery, locale }`) → returns the structured query consumed by `/search/estates`. Public (rate-limited by IP+session).
- `POST /ai/listing/quality-score` (`estateId`) → returns `{ score (0–100), missing: [{ field, why, impactPoints }], strengths: [...], suggestionsText }`. Owner only.

#### 5. Prompt design (apply to every prompt)

- System message in German for German-only output, in English for non-user-facing internal extraction.
- Three-layer prompt: **Context → Instruction → Output format (JSON only, no markdown)**.
- Hard cap: temperature ≤ 0.4 for structured prompts, ≤ 0.7 for creative (Exposé Writer).
- Hallucination guard: every Exposé variant says "Beschreibung KI-unterstützt — bitte Inhalte vor Veröffentlichung prüfen." The save endpoint requires the seller to actively click "Übernehmen" — generations are NOT auto-saved.
- AGG guard for the Listing Quality Score: never reference any attribute of a potential viewer.

#### 6. Cost & rate limits

- Per-user daily euro cap (env: `AI_DAILY_EUR_PER_USER_DEFAULT`, default 1.50).
- Per-tenant daily euro cap.
- Rate limit on `/ai/expose/write` to 20/day per estate; `/ai/listing/quality-score` to 50/day per estate; `/ai/search/parse` to 200/day per session.
- When quota is exhausted: return `402 Payment Required`-shaped error with `error.code = 'AI_QUOTA_EXHAUSTED'`; the UI shows a tasteful upsell card.

### Frontend tasks (`apps/web/src/features/ai` + integrations)

1. **Exposé Writer panel** inside the Phase 3 listing wizard step 6 (review). "Beschreibung mit KI erstellen" button → calls the endpoint → shows 3 cards (sachlich / emotional / kurz) → "Übernehmen" copies into the description editor. Each card has an "AI-assisted" badge.
2. **Search bar AI mode** — `/search` page top: a toggle "Natürlich suchen" expands a textbox ("z.B. 3 Zimmer in Charlottenburg, Balkon, max 1500 € warm, Haustiere ok"). On submit, calls `/ai/search/parse`, then runs the existing `/search/estates`, and shows a "From your query" chip row that the user can edit.
3. **Listing Quality Score widget** in the seller estate management page — donut score + bullet list of "missing" items with direct deep-links into the wizard step that owns each field.
4. Shared **`<AiBadge variant="assisted"|"summary"|"score" />`** component used everywhere AI output is displayed.

### Compliance & UX

- Add a short DSGVO-friendly notice in the Exposé Writer modal: which provider receives data (OpenAI, EU region), what is sent (the listing draft fields), retention (Zero Data Retention).
- Save the **content** of every AI generation that the user adopts into the listing audit trail so we can prove provenance.

### Output after implementation

- The prompt registry table (`promptId`, version, model, system summary, output schema name, AGG-sensitive y/n).
- Cost model: print the per-call expected token usage and €/call for each shipped prompt.
- A clear contract document for Phase 4 and Phase 5 to consume the stub prompts.
- Highlight any provider quirk discovered (e.g., EU project caveats, JSON-mode rough edges).

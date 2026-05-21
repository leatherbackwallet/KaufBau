## Phase 5 — Deal Room, Viewings, and Offers

Extend the current project. Implement the lightweight deal room that progresses a shortlisted inquiry into a structured C2C transaction, with viewings, offers, document handling, and AI deal assistance — without faking legal automation.

### Locked decisions (carry forward)

- Deal creation is **not** `POST /deals`. It is `POST /inquiries/:id/promote-to-deal`. The inquiry's conversation migrates into the new deal.
- Viewings emit an `.ics` calendar attachment in the confirmation email.
- AI prompts wired here: `document.extract.v1`, `listing.priceSuggestion.v1`, `listing.matchScore.v1`, `listing.askListing.v1`.
- "Übergabeprotokoll" (handover protocol) and "Besichtigungsprotokoll" (viewing protocol) PDFs are generated server-side.
- The platform helps with notary preparation; it does NOT replace the notary and never produces final Kaufvertrag text.

### Business rules

- Only the listing owner can promote an inquiry into a deal.
- A listing can have at most one **active** deal at a time (status not in `closed`, `cancelled`). If owner promotes another inquiry, the previous deal moves to `paused` automatically and is logged.
- Deal stages: `interest` → `viewing` → `offer` → `negotiation` → `notary_prep` → `signed` → `closing` → `handover` → `closed`. Backward moves allowed but audited.
- Offers belong to a deal. Multiple offers allowed; the seller can mark one `selected`. Counter-offers create a new offer linked via `parentOfferId`.
- Viewings can be in-person or remote (Mapbox location for in-person; video link for remote).

### Backend tasks

#### 1. Collections

- **`deals`**
  ```
  _id, estateId, sellerUserId, buyerUserId,
  conversationId (migrated from inquiry),
  status: 'active'|'paused'|'cancelled'|'closed',
  stage: DealStage,
  selectedOfferId?,
  closedReason?: 'completed'|'withdrawn_buyer'|'withdrawn_seller'|'other',
  closedAt?, createdAt, updatedAt
  ```
- **`offers`**
  ```
  _id, dealId, buyerUserId,
  amount { currency: 'EUR', value },
  type: 'purchase'|'rental_application',
  financingStatus?: 'self_funded'|'mortgage_pre_approved'|'mortgage_in_progress'|'none',
  conditions (markdown),
  parentOfferId?,
  status: 'submitted'|'countered'|'accepted'|'rejected'|'withdrawn',
  message, createdAt, updatedAt
  ```
- **`viewings`**
  ```
  _id, dealId, estateId, sellerUserId, buyerUserId,
  mode: 'in_person'|'remote',
  scheduledAt, durationMin, location { address?, geo?, videoUrl? },
  status: 'proposed'|'confirmed'|'completed'|'no_show'|'cancelled',
  protocolDocumentId?,
  notes, createdAt
  ```
- **`deal_checklist_items`**
  ```
  _id, dealId, stage, title, description?, dueAt?, ownerRole: 'seller'|'buyer'|'either',
  status: 'open'|'in_progress'|'done'|'na', completedAt, completedByUserId
  ```
- **`deal_timeline_events`** (append-only)
  ```
  _id, dealId, kind: 'stage_changed'|'offer_submitted'|'offer_selected'|'viewing_scheduled'|'viewing_completed'|'document_uploaded'|'document_classified'|'note_added',
  actorUserId, payload, createdAt
  ```

#### 2. Endpoints (`/api/v1`)

- `POST /inquiries/:id/promote-to-deal` (owner) — creates deal, pauses sibling deals on the same estate, migrates conversation, seeds `deal_checklist_items` for the `interest` stage.
- `GET /deals/:id` (participant only) — full deal payload (deal + offers + viewings + checklist + timeline).
- `PATCH /deals/:id/stage` (participant) — validated transitions; some transitions are role-restricted (e.g., `signed` only by seller after `notary_prep`).
- `POST /deals/:id/offers` (buyer) — submit or counter-offer.
- `PATCH /deals/:id/offers/:offerId` (buyer for `withdrawn`; seller for `accepted|rejected|countered`).
- `POST /deals/:id/viewings` (either) — propose a viewing.
- `PATCH /deals/:id/viewings/:viewingId` (either) — confirm / cancel / complete.
- `GET /deals/:id/viewings/:viewingId.ics` — calendar download.
- `POST /deals/:id/checklist-items` (either) — custom checklist item.
- `PATCH /deals/:id/checklist-items/:itemId` (either) — toggle status.
- `POST /deals/:id/documents` (either) — uploads to `private-docs` bucket, enqueues `ai.classifyDocument`.
- `GET /deals/:id/documents/:docId/download` — returns a 5-min signed URL.

#### 3. PDF generators (`modules/deals/pdf`)

- `besichtigungsprotokoll.pdf` — generated when a `viewing.status = completed` event with `notes`. Sent to both parties.
- `uebergabeprotokoll.pdf` — generated at the `handover` stage. Includes room-by-room condition table, meter readings (Strom/Gas/Wasser kWh and dates), key counts, signatures placeholder (server-rendered, e-sign optional).
- Use a deterministic engine (e.g., `@react-pdf/renderer` or `pdfkit`). Templates in `modules/deals/pdf/templates/`.

#### 4. AI wiring

- **Document classifier** (`document.extract.v1`): on every doc upload, the worker calls the prompt with the text extracted (use `pdf-parse` for PDFs; image docs go through OCR via `tesseract.js` in the worker or a GCP Vision call — pick `tesseract.js` for MVP). The output is `{ category, extractedFields }` (`extractedFields` typed per category — e.g., for `energieausweis`: `{ endenergieWertKWhM2a, energieeffizienzklasse, type, baujahrGebaeude, energietraegerHeizung }`). If the document is classified as an Energieausweis, propose pre-filling the listing's `energieausweis.*` fields; the seller must confirm.
- **Price suggestion** (`listing.priceSuggestion.v1`): a seller can call `POST /ai/listing/price-suggestion` (Pro/Business). Inputs: this listing's attributes + comparables (Atlas Search nearest within 3 km + same `estateType` ± attributes) + Mietspiegel reference (rent only, when available). Output: `{ band: { lowEur, midEur, highEur }, rationaleBullets: [...], comparablesCount, methodVersion }`. AI-assisted badge mandatory.
- **Match score** (`listing.matchScore.v1`): given `BuyerProfile` and a listing, returns `{ score 0..100, matchedCriteria: [{label, weight}], missedCriteria: [{label, why}] }`. Used in saved-search digest emails and on listing cards for logged-in buyers. AGG-safe: only the buyer's stated preferences and the listing's attributes feed the score.
- **Ask this listing** (`listing.askListing.v1`): RAG over `description` + accepted Exposé content + uploaded `energieausweis|teilungserklaerung|wohngeldabrechnung` extracts. Endpoint: `POST /api/v1/ai/listing/:id/ask` (`{ question }`) → `{ answer, citations: [{docId|"listing", quote}] }`. The answer always ends with "Verbindlich sind nur Angaben des Anbieters."

#### 5. Notary preparation helper

- At `notary_prep` stage entry, the system auto-creates checklist items: "Notar wählen", "Kaufpreis bestätigt", "Finanzierungsbestätigung hochgeladen", "Grundbuchauszug hochgeladen", "Energieausweis vorhanden", "Termin abstimmen". The system does NOT contact any notary; it stays support-oriented.

### Frontend tasks (`apps/web/src/features/deals`)

1. **Deal overview** (`/app/deals/:id`):
   - Header: estate cover image, address, parties, stage stepper, selected offer chip.
   - Left: timeline (latest first).
   - Center: tabs `Verhandlung` (conversation continued), `Angebote`, `Besichtigungen`, `Dokumente`, `Checkliste`.
   - Right: stage controls (validated against current stage + role).
2. **Offer submission form** (buyer): amount, financingStatus, conditions (markdown), message. On submit: optimistic timeline entry.
3. **Offer comparison UI** (seller): side-by-side cards with key fields, "Auswählen" CTA, counter-offer dialog.
4. **Viewing scheduling**: propose (mode, date, duration, location/video link). Email triggers `.ics` attachment. Calendar embed (`fullcalendar` or similar) optional.
5. **Document area**: drop zone; for each doc show classification badge once worker completes; for an `energieausweis` doc show a "Energieausweis-Felder übernehmen?" prompt.
6. **Checklist panel**: grouped by stage; check/uncheck; due dates; per-item assignee.
7. **Notary prep card**: pre-filled checklist with explanatory copy "Wir bereiten vor — beurkundet wird beim Notar."
8. **PDF actions**: "Besichtigungsprotokoll erstellen", "Übergabeprotokoll erstellen" — preview, then send to both parties.

### Constraints

- Stage transitions and offer status changes are **always** audited via `deal_timeline_events`.
- No e-signature in MVP; PDFs go out with a signature line. Document this limit clearly in the UI.
- Never present any text the AI generates as legal advice. Every AI output has the standard disclaimer.
- Private documents: signed URLs only; never publicly cacheable; never sent through email body (link to the deal page instead).

### Output after implementation

- The deal lifecycle diagram (Mermaid) with role restrictions per transition.
- All deal-related endpoints + Socket.IO events (deal-scoped room `deal:<id>`).
- A short note on where notary integrations (e.g., Notarbüro APIs) could later hook in.
- Edge cases still open (e.g., simultaneous offers, partial offer acceptance, withdrawn buyer after `signed`).

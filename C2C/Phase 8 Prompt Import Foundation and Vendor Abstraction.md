## Phase 8 — Import Foundation (OpenImmo 1.2.x as the primary adapter)

Extend the current project. Build the vendor import pipeline with **OpenImmo 1.2.x XML** as the first concrete adapter (it is the de-facto German exchange standard, ~300 fields, ZIP-delivered via FTP/SFTP).

### Locked decisions (carry forward)

- The canonical import model mirrors our `estates` schema (incl. Energieausweis, Mietpreisbremse, full DE attribute set).
- Source identifiers are preserved end-to-end so re-imports are idempotent.
- Imports run as background jobs in the worker (long-running, retryable).
- Imports are a **Business**-tier entitlement (Phase 6 gates).
- Imported listings are owner-attributed to a real user account (the agency or estate owner who set up the connection) and inherit that user's KYC status.

### Business context

- Future adapters likely include onOffice, Propstack, FIO, and a generic CSV. They all eventually map to the same canonical schema.
- OpenImmo 1.2.x ships as ZIPs containing `*.xml` + binary images (JPEG/PNG), delivered via SFTP push or pulled from a vendor's SFTP endpoint.
- An object's primary key in OpenImmo is `verwaltung_techn/objektnr_extern` (vendor's external ID).

### Backend tasks (`apps/api/src/modules/imports` + worker)

#### 1. Canonical import model (`packages/shared-types/canonical/EstateCanonical.ts`)

- Superset of our `estates` schema with extra source metadata: `source: { vendor, vendorRef, vendorObjectId, importedAt, importJobId, sourceVersion }`.
- zod schema; this is the **only** representation the rest of the system consumes.

#### 2. Vendor abstraction

```ts
export interface VendorAdapter {
  readonly name: "openimmo" | "onoffice" | "propstack" | "fio" | "csv";
  validateConnection(conn: VendorConnection): Promise<ConnectionStatus>;
  listAvailable(conn: VendorConnection, since?: Date): Promise<VendorBatchRef[]>;
  fetchBatch(conn: VendorConnection, batchRef: VendorBatchRef): Promise<VendorBatchPayload>; // returns local-disk path
  parseBatch(payload: VendorBatchPayload): AsyncGenerator<ParsedEstateRecord>; // streaming
  shutdown?(): Promise<void>;
}
```

#### 3. Concrete adapter — `OpenImmoAdapter`

- Connection types supported: `sftp_pull` (we connect to vendor) and `sftp_push_inbox` (vendor pushes to our inbox bucket).
- Validates ZIP file structure: must contain exactly one root `openimmo` XML.
- Streams each `immobilie` element into a `ParsedEstateRecord` via a streaming XML parser (`sax` or `fast-xml-parser` in streaming mode).
- Maps the **~50 most important fields** for MVP (full mapping table in `imports/openimmo/field-map.ts`):
  - `objektart` (apartment/house/land/commercial) → `estateType`
  - `vermarktungsart` (kauf/miete) → `listingMode`
  - `verwaltung_techn/objektnr_extern` → `source.vendorObjectId`
  - `geo/strasse`, `hausnummer`, `plz`, `ort`, `regionaler_zusatz` → `address.*`
  - `flaechen/wohnflaeche`, `grundstuecksflaeche`, `anzahl_zimmer` → `attributes.*`
  - `preise/kaufpreis|kaltmiete|nebenkosten|warmmiete|kaution|provision*` → `price.*`
  - `zustand_angaben/baujahr`, `letzte_modernisierung` → `attributes.*`
  - `ausstattung/*` → `attributes.ausstattung[]`
  - `freitexte/objekttitel|lage|ausstatt_beschr|objektbeschreibung` → `title` + `description` (concatenated and lightly normalized)
  - `epass/*` → `energieausweis.*` (the GEG §87 essentials)
  - `anhaenge/anhang` → enqueue per-image download and write to `public-media` bucket
- Defensive parsing: missing required fields → record-level error with the offending element captured (not job-level failure).

#### 4. Collections

- **`vendor_connections`**
  ```
  _id, ownerUserId, vendor, label, mode: 'sftp_pull'|'sftp_push_inbox',
  credentials: { hostname?, port?, username?, secretRef (Secret Manager path) },
  pollIntervalMinutes?, lastSyncedAt?, lastError?,
  active: bool, createdAt, updatedAt
  ```
- **`import_jobs`**
  ```
  _id, vendor, ownerUserId, initiatedBy: 'user'|'schedule'|'webhook',
  status: 'queued'|'running'|'completed'|'failed'|'partial',
  batchRef (vendor batch identifier),
  counts: { discovered, created, updated, skipped, failed },
  summary, startedAt, finishedAt, createdAt, updatedAt
  ```
- **`import_records`**
  ```
  _id, importJobId, vendorObjectId, action: 'created'|'updated'|'skipped'|'failed',
  estateId?, conflictId?, errorMessage?, createdAt
  ```
- **`import_conflicts`**
  ```
  _id, vendorObjectId, leftEstateId, rightEstateId, kind: 'duplicate_address'|'duplicate_vendorRef'|'owner_mismatch',
  resolution: 'pending'|'kept_left'|'kept_right'|'merged', resolvedByAdminId?, resolvedAt?
  ```

#### 5. Endpoints (`/api/v1`)

- `POST /imports/connections` (auth, Business tier) — provisions a connection. Credentials never returned in subsequent reads; only the `secretRef`.
- `GET /imports/connections`, `PATCH /imports/connections/:id`, `DELETE /imports/connections/:id`.
- `POST /imports/connections/:id/test` — runs `validateConnection`.
- `POST /imports/connections/:id/sync` — enqueues an `imports.runConnection` job.
- `POST /imports/manual-upload` (multipart `.zip`) — for one-off ad-hoc imports (admin or Business user).
- `GET /imports/jobs`, `GET /imports/jobs/:id`, `GET /imports/jobs/:id/records?filter=failed|skipped|created|updated`.

#### 6. Worker job — `imports.runConnection`

1. List available batches since `lastSyncedAt`.
2. For each batch: download (resumable if possible), parse streaming.
3. For each record:
   - Compute `dedupeKey = (ownerUserId + vendorObjectId)`.
   - If a matching `estate` exists → update (preserve any owner-edited fields if `manualOverrideAt > importedAt`).
   - Else → create as `status = 'draft'` (NEVER auto-publish; owner must review and publish).
   - On every record decision, append an `import_records` row and emit a websocket event to `user:<ownerUserId>` so the admin dashboard ticks live.
4. Enqueue `media.processImage` per attached image.
5. Update `vendor_connections.lastSyncedAt`.

#### 7. Conflict & duplicate handling

- Two estates with the same `(postalCode, street, houseNumber, etage, wohnflaecheSqm ± 1)` flagged as `duplicate_address`.
- Two records with the same `vendorObjectId` but different `ownerUserId` flagged as `owner_mismatch` (likely a vendor connection misconfiguration).
- Surface in the admin import dashboard with explicit merge/skip controls.

### Frontend tasks (`apps/web/src/routes/(app)/imports` + `(admin)`)

1. **User-facing import dashboard** (`/app/imports`) — Business only:
   - Connections list with status chips, "Test connection", "Sync now", "Edit credentials" (re-enter only).
   - Jobs table with progress bar and last-error preview.
   - Drill-down to per-job records; tabs `Erstellt`, `Aktualisiert`, `Übersprungen`, `Fehler`.
   - "Hochladen" (manual ZIP) for ad-hoc imports.
2. **Admin import view** (`/admin/imports`):
   - All jobs across tenants; filters by vendor, status, owner.
   - Conflict resolver UI: side-by-side diff and "Keep A / Keep B / Merge" with field-level radio picks.

### Constraints

- Vendor-specific code stays inside `imports/<vendor>/`. No vendor names leak into core modules.
- Imported drafts inherit the owner's `kyc_verified` status; if not verified, drafts remain unpublishable.
- Never overwrite owner-edited fields without explicit conflict resolution.
- Streaming parsers only — never load a multi-MB XML wholesale into memory.
- Credentials in GCP Secret Manager; the DB only stores the `secretRef`.

### Output after implementation

- The canonical import model (zod).
- The `VendorAdapter` interface and a one-paragraph description of how to add a new vendor.
- The OpenImmo field-map table.
- A short note on what production hardening remains for at-scale imports (e.g., per-tenant concurrency, batch checkpointing).

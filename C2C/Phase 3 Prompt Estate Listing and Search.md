## Phase 3 — Estate Listing, Media, and Search

Extend the current project. Implement estate listing creation, media upload, and the public discovery experience, **with full German market parity** from day one.

### Locked decisions (carry forward)

- All German legally required and competitive listing fields are in MVP.
- Search infra: **MongoDB Atlas Search** for text + faceted search.
- Maps: **Mapbox** (geocoding-v6 on save; GL JS on the web).
- Mietpreisbremse city lookup table from `packages/shared-utils/mietpreisbremse.json` (refreshable).
- Energieausweis fields are mandatory per GEG §87 when an Energieausweis exists. Listings without one allowed only when explicitly flagged (e.g. pre-completion `Neubau`).
- Publishing requires `kyc_verified = true` for sellers/landlords (Phase 2.5 guard).
- Currency: EUR.

### Business rules

- Sellers (`listingMode = 'sale'`) and landlords (`listingMode = 'rent'`) create listings.
- Buyers/renters discover listings publicly (no auth required to browse) but interest submission requires session.
- Listing lifecycle: `draft → published → archived` (no other states).
- Plan limits on active listings are enforced in Phase 6, but the publish path calls a `billing.checkActiveListingQuota()` helper that returns `true` for now.

### Backend tasks

#### 1. `estates` collection (single source of truth)

```
_id
ownerUserId
listingMode               'sale' | 'rent'
estateType                'apartment' | 'house' | 'land' | 'commercial' | 'rental_unit' | 'parking' | 'other'
title                     string (3..100)
description               string (markdown-safe, 50..5000)
address                   { street, houseNumber, postalCode, city, district, state, country='DE' }
geo                       { type: 'Point', coordinates: [lng, lat] }   // 2dsphere index
price                     { currency: 'EUR',
                            sale?:  { askingPrice, hausgeldMonthly?, grundsteuerYearly?, commissionMode: 'provisionsfrei'|'split'|'buyer'|'seller', commissionPercent?, courtageHinweis? },
                            rent?:  { kaltmiete, nebenkosten?, warmmiete?, kaution?, kautionType?: 'cash'|'bank_guarantee', heizkostenIncluded? } }
attributes                {
                            wohnflaecheSqm, grundstuecksflaecheSqm?, nutzflaecheSqm?,
                            zimmer (decimal), schlafzimmer?, badezimmer?,
                            etage?, etagenAnzahl?,
                            baujahr?, modernisierungsJahr?,
                            heizungsart?, heizungsenergietraeger?,
                            ausstattung: ['balkon','terrasse','garten','keller','aufzug','stellplatz','garage','einbaukueche','klimaanlage','sauna', ...],
                            barrierefrei?: bool,
                            moebliert?: 'fully'|'partial'|'none',
                            haustiere?: 'allowed'|'on_request'|'not_allowed',
                            raucher?: bool,
                            bezugsfreiAb?: ISODate,
                            denkmalschutz?: bool,
                            wgGeeignet?: bool,
                            wbsErforderlich?: bool,
                            bauphase?: 'neubau'|'bestand'
                          }
energieausweis            {
                            present: bool,
                            reasonAbsent?: 'pre_completion'|'historic_monument'|'other',
                            type?: 'bedarf'|'verbrauch',
                            endenergieWertKWhM2a?: number,
                            energietraegerHeizung?: string,                // primary heating energy source
                            baujahrGebaeude?: number,
                            energieeffizienzklasse?: 'A+'|'A'|'B'|'C'|'D'|'E'|'F'|'G'|'H',
                            ausstellungsdatum?: ISODate
                          }
mietpreisbremse           { applicable: bool, referenceRentEurM2?: number, capEurM2?: number, sourceVersion: string }
status                    'draft' | 'published' | 'archived'
publishState              { publishedAt?, archivedAt?, archivedReason? }
mediaCount, documentsCount, viewCount, favoriteCount
createdAt, updatedAt
```

Validate via zod on the API boundary; mongoose schema mirrors it.

#### 2. `estate_media` and `estate_documents`

- `estate_media`: `{ _id, estateId, storagePath, publicUrl, contentType, width, height, order, kind: 'photo'|'floorplan'|'360', altText, createdAt }`.
- `estate_documents`: `{ _id, estateId, uploaderUserId, category: 'energieausweis'|'grundbuch'|'teilungserklaerung'|'wohngeldabrechnung'|'mietvertrag_draft'|'other', storagePath, contentType, sizeBytes, visibility: 'private'|'shared_in_deal', createdAt }`.

#### 3. Endpoints (`/api/v1`)

- `POST /estates` (draft) — requires session + `seller|landlord`.
- `GET /estates/:id` — public if `published`, owner-only if `draft|archived`.
- `PATCH /estates/:id` — owner only.
- `POST /estates/:id/publish` — owner only; requires KYC verified, requires Energieausweis fields valid OR `reasonAbsent` set, runs Mietpreisbremse computation (see §5).
- `POST /estates/:id/archive` (`reason`).
- `POST /estates/:id/media` (multipart) — uploads to `public-media` bucket, strips EXIF, generates 320/640/1280/1920 webp variants in the worker.
- `DELETE /estates/:id/media/:mediaId`.
- `POST /estates/:id/media/reorder` (`[mediaId,...]`).
- `POST /estates/:id/documents` (multipart) — `private-docs` bucket, signed-URL delivery only.
- `GET /me/estates` — owner's listings with filters and pagination.

#### 4. Search endpoints (`/api/v1/search`)

- `GET /search/estates` — Atlas Search compound query:
  - text on `title`, `description`, `address.city`, `address.district`
  - filters: `listingMode`, `estateType[]`, `priceMin/Max` (kalt for rent), `roomsMin/Max`, `wohnflaecheMin/Max`, `attributesAll[]`, `provisionsfreiOnly`, `barrierefrei`, `haustiereAllowed`
  - geo: bounding-box `bbox=swLng,swLat,neLng,neLat` and radius `center=lng,lat&radiusKm=`
  - sort: `relevance`, `priceAsc`, `priceDesc`, `newest`, `nearest`
  - facets returned: `estateType`, `priceBucket`, `roomsBucket`, `cities`
- `POST /search/saved-searches`, `GET /search/saved-searches`, `DELETE /search/saved-searches/:id`.
  - Saved search persists the query + `notifyChannel: 'email'|'none'` + `notifyFrequency: 'instant'|'daily'`.
  - A worker job `search.runSavedSearches` runs every 15 min (instant) and 09:00 (daily) and emails matches.
- `GET /me/favorites`, `POST /me/favorites/:estateId`, `DELETE /me/favorites/:estateId`.

#### 5. Mietpreisbremse helper

- `mietpreisbremseService.evaluate({ city, postalCode, listingMode, baujahr })`:
  - lookup against `packages/shared-utils/mietpreisbremse.json` (keyed by `Bundesland` and `Gemeinde`),
  - returns `{ applicable, referenceRentEurM2?, capEurM2?, sourceVersion }`,
  - if applicable, the UI must show the cap and a confirm checkbox before publish.

#### 6. Storage abstraction

- `lib/storage/StorageClient.ts` with `putObject`, `getSignedUrl`, `deleteObject`, `listByPrefix`. Implementations: `GcsStorageClient` (real) and `LocalStorageClient` (for tests). Buckets configured per env.

#### 7. Atlas Search indexes

- Atlas Search index named `estates_search` covering text + filter fields above.
- `2dsphere` index on `geo`.
- Compound index `(ownerUserId, status)`, `(status, publishState.publishedAt -1)` for the public feed.
- Sync via `infra/scripts/sync-atlas-indexes.ts`.

### Frontend tasks (`apps/web/src/features/estates` + `features/search`)

1. **Listing wizard** (`/app/estates/new`), 6 steps with progress bar:
   1. Listing mode + estate type.
   2. Address (Mapbox autocomplete; we snap to lat/lng and lock the marker).
   3. Attributes (`zimmer`, `wohnflaeche`, `etage`, `baujahr`, `heizung*`, `ausstattung` chips, `barrierefrei`, `moebliert`, `haustiere`, `bezugsfreiAb`, `wgGeeignet`).
   4. Price (mode-specific form: sale → askingPrice + provisionsfrei toggle + hausgeld; rent → kalt/neben/warm/kaution with auto-derivation).
   5. **Energieausweis** card (mandatory unless `reasonAbsent` chosen). Inline GEG §87 helper text.
   6. Media + documents + review + publish. Publish CTA disabled until validation passes; tooltip shows missing fields.
2. **Listing detail page** (`/listings/:id`) — public; hero gallery, key stats row, Mapbox static map + interactive map dialog, description, attributes grid, Energieausweis card (legally formatted), Mietpreisbremse banner (if applicable), CTA "Interesse bekunden" (Phase 4).
3. **Search page** (`/search`) — left filter panel (collapsible on mobile), main list, **map view toggle** with Mapbox GL, results sync to URL params. Polygon and radius draw tools.
4. **Saved searches** — small "Suche speichern" CTA in search results header; manage in `/app/searches`.
5. **Seller estate management** (`/app/estates`) — table with status, inquiries count, views, edit/archive/publish actions; bulk archive.
6. **Compare drawer** — pick up to 3 listings, opens a side-by-side comparison.

### Constraints

- All forms validate against the same zod schemas the API uses (import from `@kaufbau/shared-types`).
- File uploads: max 20 photos per listing in MVP; per-file ≤ 10 MB; types `image/jpeg|png|webp`. Reject anything else server-side.
- EXIF strip on the server during image processing. Don't trust the client.
- Image moderation hook is a no-op interface for now (`ImageModerationClient.review() → 'ok'`). Phase 3.5 wires a real implementation.
- Public listing detail page is SSR-friendly (use React Router data routes; pre-render meta tags for OG/share).
- Mobile-first responsive design.

### Output after implementation

- All routes (auth requirements + zod schema name + response shape).
- Final estate schema (zod source).
- A "missing for production" TODO list, especially around image moderation, AV scan, and Mietpreisbremse data refresh.

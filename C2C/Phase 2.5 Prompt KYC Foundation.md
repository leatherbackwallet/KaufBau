## Phase 2.5 — KYC Foundation (NEW)

Extend the current project. Before a seller or landlord is allowed to publish a listing (Phase 3), we must verify their identity. This phase establishes a vendor-abstracted KYC pipeline.

### Why this exists

- Trust is the #1 risk in a brokerless platform.
- Stripe Identity is the chosen primary provider, but it is in **self-serve public beta in Germany** (GA only in GB/JP/US) and has business-category restrictions. We therefore wrap it behind an abstraction so we can swap or augment with **IDnow**, **Verimi**, **WebID**, or **PostIdent** without touching domain code.

### Locked decisions (carry forward)

- Primary provider: **Stripe Identity** (beta in DE).
- Fallback providers we must be able to add later: IDnow / Verimi / PostIdent.
- KYC is required for `seller` and `landlord` roles before their first listing publish. Not required for `buyer` or `renter`.
- Verification result is per **user**, not per role (one identity verification covers both seller and landlord roles).

### Backend tasks (`apps/api/src/modules/kyc`)

1. **Provider abstraction** (`kyc/providers/`):
   ```ts
   export interface KycProvider {
     readonly name: "stripe_identity" | "idnow" | "verimi" | "postident";
     startVerification(input: KycStartInput): Promise<KycStartResult>;
     getStatus(verificationRef: string): Promise<KycStatus>;
     handleWebhook(req: Request): Promise<KycEvent | null>;
   }
   ```
   Implement `StripeIdentityProvider`. Stub `IdnowProvider` (throws "not configured" but compiles).
2. **`kyc_verifications` collection:**
   ```
   _id, userId, providerName, providerRef, status ('requires_input'|'processing'|'verified'|'failed'|'expired'),
   verifiedAt, failureReason, documentType, documentCountry, lastSyncedAt,
   createdAt, updatedAt
   ```
   Unique index on `(userId, status='verified')` so a user has at most one verified record.
3. **Endpoints:**
   - `POST /api/v1/kyc/start` → creates a Stripe Identity verification session, returns `{ clientSecret, hostedUrl }`. Requires session + active role of `seller` or `landlord`.
   - `GET /api/v1/kyc/me` → current user's verification status.
   - `POST /api/v1/kyc/webhooks/stripe` → idempotent webhook handler (verify signature, update `kyc_verifications`, emit `kyc.verified` event when complete).
4. **Domain event:** on first verification, publish `kyc.verified` (consumed by `notifications` to email "you can now publish listings").
5. **Helper:** `requireKycVerified(roleScope: 'seller'|'landlord')` middleware to be used by Phase 3 publish endpoint.
6. **Admin handle:** expose a service method `kycService.adminOverrideVerified(userId, reason)` (Superadmin only) to mark a user verified when documents are submitted out-of-band. Writes an `audit_event` with the reason.
7. **No PII in our DB.** Only store provider refs, status, last-4 of document number if returned (optional). Document images NEVER leave the provider's vault.

### Frontend tasks (`apps/web/src/features/kyc`)

1. **`/app/kyc` page** with three states:
   - `not_started`: explanation copy (GDPR-friendly, why we ask, what we store), CTA "Identität verifizieren" → opens Stripe Identity hosted flow (or modal with `stripe.verifyIdentity(clientSecret)`).
   - `processing`: spinner + "this usually takes 1–2 minutes" + auto-refresh via SWR every 5s.
   - `verified`: success card + "Verified on <date>" badge.
   - `failed`: failure reason + retry CTA + link to manual-review request form.
2. **Block guard:** when an unverified seller/landlord tries to publish a listing (Phase 3), they are redirected to `/app/kyc` with a banner.
3. **Header badge:** verified users see a small green check next to their name; never expose to the public-facing buyer view yet.

### Compliance & UX

- DSGVO copy explaining lawful basis (Art. 6(1)(f) — legitimate interest in marketplace trust), data retention (we store status not documents), data processor (Stripe Payments Europe Ltd / Persona), and right to withdraw.
- Provide a "request manual verification" mailto fallback for users who fail digital ID (e.g., older Personalausweis without NFC).
- Localize all copy DE/EN.

### Output after implementation

- Sequence diagram (Mermaid) of the verification flow including the webhook.
- The list of Stripe events handled and how idempotency is enforced.
- A clearly-marked TODO list for the IDnow adapter so a future engineer can pick it up.
- Note any decisions about Stripe's DE beta status that may need re-evaluation at launch.

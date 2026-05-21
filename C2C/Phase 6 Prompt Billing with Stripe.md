## Phase 6 — Billing with Stripe (Freemium for Buyers/Renters, Paid for Sellers/Landlords)

Extend the current project. Implement Stripe subscription billing and turn the AI quota / listing limits / KYC requirement into actual entitlements.

### Locked decisions (carry forward)

- **Buyers and renters NEVER pay.** They sit on an implicit `free_buyer` plan with full search, AI conversational search, saved searches, favorites, "ask this listing" (rate-limited), and messaging.
- Sellers and landlords subscribe. Three tiers (monthly, EUR, inkl. MwSt):
  - **Starter** — €19 / month — 1 active listing, basic AI quota.
  - **Pro** — €49 / month — 5 active listings, full AI quota incl. price suggestion + match score expansion.
  - **Business** — €149 / month — 25 active listings, all AI, import access, priority support flag.
- One subscription per user covers ALL their paid roles (so a "Seller+Landlord" user pays once).
- 14-day trial on Pro for new seller/landlord signups (no card required).
- Stripe Tax enabled (DE 19% Umsatzsteuer).
- Webhook idempotency via a `processed_stripe_events` collection.

### Backend tasks (`apps/api/src/modules/billing`)

#### 1. Collections

- **`plans`** (config-as-data; seeded from `billing/plans.config.ts`)
  ```
  code: 'free_buyer'|'starter'|'pro'|'business'|'trial_pro',
  displayName, monthlyPriceEur,
  entitlements: {
    activeListingsMax,
    aiDailyEurPerUser,
    features: { aiExposeWriter, aiQualityScore, aiPriceSuggestion, aiMatchScore, aiAskListing, aiReplyDrafts, aiDocumentExtract, importsEnabled, prioritySupport }
  },
  stripeProductId, stripePriceId
  ```
- **`subscriptions`**
  ```
  _id, userId, planCode, status: 'trialing'|'active'|'past_due'|'canceled'|'incomplete'|'unpaid',
  stripeCustomerId, stripeSubscriptionId,
  currentPeriodStart, currentPeriodEnd, cancelAtPeriodEnd: bool,
  trialEnd?,
  createdAt, updatedAt
  ```
  Unique on `userId`.
- **`processed_stripe_events`**
  ```
  _id (= stripe event id), receivedAt, type, processedAt, result
  ```
  TTL index for housekeeping (e.g., 60 days).
- **`ai_daily_usage`** (already created in Phase 3.5) is read here for quota checks.

#### 2. Endpoints (`/api/v1/billing`)

- `GET /billing/plans` — public — returns sanitized plan catalog (excludes `stripePriceId`).
- `GET /billing/subscription` (auth) — returns the user's current effective subscription + computed entitlements + active-listings counter + AI usage today.
- `POST /billing/checkout-session` (auth, `seller|landlord`) — `{ planCode, returnUrl }` — creates a Stripe Checkout session for the price; reuses Stripe customer for the user if exists.
- `POST /billing/customer-portal` (auth) — returns a Customer Portal URL for the user.
- `POST /billing/webhooks/stripe` — public, raw body — verifies signature, dedupes via `processed_stripe_events`, dispatches.

#### 3. Stripe events handled

- `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.trial_will_end`
- `invoice.payment_succeeded`, `invoice.payment_failed`
- `checkout.session.completed`
  For each, update or create the local `subscriptions` row. Emit domain events: `billing.subscription.activated`, `billing.subscription.canceled`, `billing.payment_failed`.

#### 4. Entitlements helper (`modules/billing/entitlements.ts`)

- `entitlements.getFor(userId): Promise<EffectiveEntitlements>` — merges plan defaults + any per-user override.
- `entitlements.requireFeature(feature)` middleware — 402-shaped error when missing.
- `entitlements.checkActiveListingQuota(userId)` — returns `{ allowed, current, max }`. Phase 3's publish path calls this.
- `entitlements.aiQuotaAvailable(feature, ctx)` — Phase 3.5's `ai.service.ts` calls this. Uses `ai_daily_usage` and the plan's `aiDailyEurPerUser`.

#### 5. Trial logic

- When a seller/landlord role is added to a brand-new account (no prior subscription), `subscriptions` is created with `planCode = 'trial_pro'`, `status = 'trialing'`, `trialEnd = now + 14d`. No Stripe object is created until the user converts.
- `trial_will_end` event (Stripe) is replaced by a worker job `billing.trialReminders` that runs daily and emails users at T-3 and T-1 days, since there's no Stripe sub yet for the trial.
- On day 0 the trial auto-downgrades to `free_buyer` (which for sellers/landlords means: cannot publish, can manage existing drafts/messages, archived listings stay archived).

#### 6. Active-listing rule

- "Active" = `status = 'published'`.
- Quota is checked when calling `/estates/:id/publish`.
- Reducing the limit (downgrade) does NOT auto-archive listings; instead, the next publish is blocked until the user archives down to the limit. Make this UX clear.

### Frontend tasks (`apps/web/src/features/billing`)

1. **Pricing page** (`/pricing`) — public:
   - 3 plan cards + a clear note "Käufer und Mieter nutzen die Plattform kostenlos."
   - Feature comparison table.
   - CTA per card → `/signup?plan=pro` or directly `/app/billing` if logged in.
2. **Account billing** (`/app/billing`):
   - Current plan card, next renewal date, trial banner if applicable.
   - "Plan ändern" → checkout session.
   - "Rechnungen / Zahlungsmethode" → customer portal.
   - Counters: active listings (X/Y), AI today (€X / €Y), with link to upgrade if at cap.
3. **Upgrade nudges** (cross-feature):
   - Listing publish blocked → "Du nutzt 1/1 aktive Inserate (Starter). Upgrade auf Pro für 5 aktive Inserate." with a single CTA.
   - AI quota exhausted → "Tageslimit erreicht. Upgrade oder warte bis morgen."
   - These are reusable `<EntitlementGate feature="..." />` components.
4. **Receipts page** — link out to Stripe-hosted invoice URLs from the customer portal.

### Constraints

- Stripe code (anything that imports `stripe`) lives only in `modules/billing`.
- Webhooks must be idempotent and re-runnable.
- Never trust the client for plan or entitlement state; the API is the source of truth.
- Show prices inkl. MwSt with a "zzgl. MwSt: €X" sub-line.
- DSGVO: payment receipts are retained 10 years per German tax law; document this in the privacy policy.

### Output after implementation

- A table of every Stripe event and what it changes in our DB.
- A clear explanation of how entitlements compose with the AI cost cap and the active-listing cap.
- Production setup checklist for Stripe (Tax registration, webhook secret, Customer Portal configuration, restricted API keys, Stripe Identity org link).
- A short note on what changes if we ever introduce per-role pricing.

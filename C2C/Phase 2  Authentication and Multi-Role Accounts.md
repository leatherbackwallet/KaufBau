## Phase 2 — Authentication and Multi-Role Accounts

Extend the Phase 1 foundation. Implement authentication and multi-role accounts for the C2C estate CRM.

### Locked decisions (carry forward)

- Session model: HTTP-only secure cookie session via `express-session` + `connect-mongo`. Session shape: `{ userId, activeRole, csrfToken, createdAt }`.
- Roles for end users: `buyer`, `seller`, `renter`, `landlord`. Internal: `superadmin` (managed via flag, NEVER toggled by user).
- Buyers and renters are free; sellers and landlords subscribe (Phase 6). Auth doesn't care about plan, only roles.
- Email goes through the `MailProvider` interface (Workspace SMTP relay primary).
- All UI is i18n-ready (DE primary, EN fallback). Auth screens DE first.

### Goal

- Email/password signup, login, logout, password reset, email verification.
- One user can hold multiple end-user roles; superadmin is separate.
- An **active role** lives on the session and drives the dashboard shell.
- Profile rows are created/destroyed automatically when a role is added/removed.

### Backend tasks (`apps/api/src/modules/identity` + `modules/profiles`)

1. **`users` collection** (mongoose model):
   ```
   _id, email (unique, lowercase), passwordHash, roles[] (enum), isSuperadmin (bool, default false),
   status ('pending_verification'|'active'|'suspended'|'deleted'),
   emailVerifiedAt, lastLoginAt, locale ('de'|'en'),
   createdAt, updatedAt
   ```
   `roles` is an enum array. `isSuperadmin` is not in the roles array.
2. **`sessions` collection** is fully managed by `connect-mongo`. Do not hand-roll.
3. **`profiles` collection** keyed by `(userId, roleType)`:
   ```
   _id, userId, roleType, data (JSON sub-schema per role), createdAt, updatedAt
   ```
   Per-role zod schemas in `profiles/schemas/*.ts`:
   - `BuyerProfile`: budgetMin, budgetMax, preferredCities[], minRooms, mustHaveAttrs[].
   - `SellerProfile`: payoutBankIban (encrypted), defaultListingContactName.
   - `RenterProfile`: monthlyNetIncome, householdSize, hasPets, smoker, employmentStatus, schufaConsentGivenAt, schufaProvidedAt.
   - `LandlordProfile`: companyName?, vatId?, defaultListingContactName.
4. **Endpoints** (all under `/api/v1`):
   - `POST /auth/register` (email, password, locale) → creates `pending_verification` user, sends verification email.
   - `POST /auth/login` (email, password) → if verified+active, starts session with `activeRole = roles[0]`.
   - `POST /auth/logout` → destroys session.
   - `POST /auth/verify-email` (token) → flips `emailVerifiedAt`, status → `active`.
   - `POST /auth/resend-verification` (email).
   - `POST /auth/forgot-password` (email) → token mail.
   - `POST /auth/reset-password` (token, newPassword).
   - `GET /me` → user, roles, activeRole, profiles.
   - `PATCH /me/roles` (action: 'add'|'remove', role) → adds/removes role and corresponding profile row. Removing the last role is rejected.
   - `PATCH /me/active-role` (role) → updates session if user owns that role.
   - `GET /me/profiles/:roleType` / `PATCH /me/profiles/:roleType` → per-role profile CRUD.
5. **Middleware:**
   - `requireSession` → 401 if no valid session.
   - `requireRole(role)` → 403 if `session.activeRole !== role`.
   - `requireAnyRole(roles[])` → 403 if `activeRole` not in list.
   - `requireSuperadmin` → 403 unless `user.isSuperadmin === true`.
   - `csrfGuard` for state-changing routes (double-submit cookie).
6. **Password hashing:** argon2id with sensible memory/time params; never bcrypt.
7. **Email content:** plain HTML + plaintext alt. Token URLs are signed JWTs (15-min TTL for password reset, 24h for verification) — stateless tokens; not session-backed.
8. **Rate limiting:** `express-rate-limit` with Redis store on `/auth/*` (IP+email composite key).
9. **Audit:** on `register`, `login`, `password-reset`, `role-added`, `role-removed`, write to `audit_events`.

### Frontend tasks (`apps/web/src/features/auth` + `app shell`)

1. **Pages:** `/login`, `/signup`, `/verify-email`, `/forgot-password`, `/reset-password`.
2. **Signup wizard:** step 1 email+password, step 2 multi-role selection (checkboxes for buyer/seller/renter/landlord with brief explainers), step 3 locale, step 4 "Verify your email" wait screen.
3. **Authenticated app shell:**
   - Top bar with **role switcher** (tabs/segments showing only the user's roles) that calls `PATCH /me/active-role`.
   - Sidebar adapts to `activeRole`. Each role has placeholder dashboard:
     - Buyer: "Your searches", "Favorites", "Inbox", "Offers".
     - Seller: "Your listings", "Inquiries", "Deals", "Inbox".
     - Renter: "Your searches", "Applications", "Inbox".
     - Landlord: "Your listings", "Applicants", "Inbox".
4. **Session bootstrap:** on app load, `GET /me`; if 401 redirect to `/login`. Use a `<SessionProvider>`.
5. **Role-add flow inside app:** "Add another role" CTA in settings → calls `PATCH /me/roles`.
6. **CSRF token** read from cookie on bootstrap, attached on writes.
7. **Mobile-first** layouts; sidebar collapses to bottom tab bar on small screens.

### Constraints

- TypeScript end-to-end via `@kaufbau/shared-types`.
- No social login this phase.
- No magic links this phase.
- Do not gate any role behind a paid plan yet (Phase 6 enforces).
- Do NOT seed any superadmin accounts in code; document the one-off `pnpm cli grant-superadmin --email=…` script instead.

### Output after implementation

- List every new route with method, auth requirements, and request/response shape.
- One-paragraph explanation of role vs activeRole vs superadmin.
- List of all email templates added (subject + purpose).
- Any assumptions you had to make.

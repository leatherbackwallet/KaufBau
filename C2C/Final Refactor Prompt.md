## Final Refactor Pass

Review the entire codebase as a staff engineer once the 11 phases are complete.

### Goals

- Improve consistency across modules (naming, error shapes, response envelopes, zod schema patterns).
- Remove dead code and duplication.
- Normalize naming across backend and frontend (DTO names, file names, route segment casing).
- Tighten DTO and schema validation: every route body/params/query passes through zod; nothing reaches a controller untyped.
- Improve folder structure where needed without breaking functionality.
- Improve comments only where they explain non-obvious intent.
- Verify alignment between the running code and the Master Implementation Plan; flag drift.

### Specific sweeps

- All AI prompts live in `modules/ai/prompts/` with a `*.v<N>.ts` filename, exported via the registry.
- All audited mutations call the audit helper (no module hand-rolls audit_events writes).
- All money fields use `{ currency, value }` shape; never bare numbers.
- All emails go through `MailProvider`; no `nodemailer` import outside `notifications`.
- All Stripe code stays inside `modules/billing`; no direct Stripe SDK imports elsewhere.
- All file uploads go through the storage abstraction; no direct GCS SDK imports outside `lib/storage`.
- All real-time emits flow through `sockets/emit.ts`; no `io.emit` in business code.
- All Mongoose models export a paired zod schema and a typed repository.
- Active role checks use `requireActiveRole(...)`, not ad-hoc string compares.
- Frontend imports use `@/...`; no `../../..`.

### Output

- Make code changes directly.
- Then provide a CHANGELOG grouped by module.
- Produce a final architecture summary diagram (Mermaid) reflecting reality, not the plan.
- Highlight any technical debt intentionally left for post-MVP, mapped against the post-MVP enhancements list.

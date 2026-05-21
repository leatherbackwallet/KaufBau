# Backend modules

Each module owns one bounded context. Files inside a module follow a fixed shape:

```
modules/<name>/
├── <name>.routes.ts        Express Router; mounts controllers
├── <name>.controller.ts    HTTP boundary; calls service
├── <name>.service.ts       Business logic; calls repository
├── <name>.repository.ts    Mongo access; only place that touches the model
├── <name>.model.ts         Mongoose schema + model
├── <name>.dto.ts           zod schemas for request DTOs
├── <name>.types.ts         TS types derived from DTOs (`z.infer<...>`)
└── index.ts                Public exports (router, service interface)
```

Modules currently scaffolded as placeholders (filled in their respective phases):

| Module          | Phase | Purpose                                                        |
| --------------- | ----- | -------------------------------------------------------------- |
| `health`        | 1     | `/api/v1/health` for uptime + subsystem checks                 |
| `identity`      | 2     | Auth, sessions, CSRF, password reset, email verification       |
| `profiles`      | 2     | Per-role profile data                                          |
| `kyc`           | 2.5   | KycProvider abstraction; Stripe Identity primary               |
| `estates`       | 3     | Listings + media + private documents (full DE fields)          |
| `search`        | 3     | Atlas Search + saved searches + favorites                      |
| `ai`            | 3.5   | Provider abstraction, prompts, safety, cost, embeddings, audit |
| `inquiries`     | 4     | Interest + kanban + engagement score                           |
| `messaging`     | 4     | Conversations, messages, real-time via Socket.IO               |
| `deals`         | 5     | Deal room, offers, viewings, PDFs                              |
| `billing`       | 6     | Stripe subs + entitlements                                     |
| `notifications` | 4     | MailProvider + Web Push                                        |
| `imports`       | 8     | Vendor abstraction + OpenImmo 1.2.x adapter                    |
| `admin`         | 7     | Hash-chained audit, moderation, AI usage                       |

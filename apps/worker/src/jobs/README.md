# Worker jobs

Jobs are registered as BullMQ Workers in `src/index.ts` once their owning
phase lands. The contract is shared with the `api` via `@kaufbau/shared-types`
so both ends agree on payload shape.

| Job                       | Phase | Trigger                               |
| ------------------------- | ----- | ------------------------------------- |
| `notifications.email`     | 4     | `mail.send` event from notifications  |
| `notifications.webpush`   | 4     | `push.send` event                     |
| `media.processImage`      | 3     | image upload                          |
| `ai.embedListing`         | 3.5   | `estate.published` / `estate.updated` |
| `ai.classifyDocument`     | 5     | `document.uploaded`                   |
| `search.runSavedSearches` | 3     | Cloud Scheduler (instant + daily)     |
| `imports.runConnection`   | 8     | manual / scheduled                    |
| `billing.trialReminders`  | 6     | Cloud Scheduler (daily 09:00 CET)     |

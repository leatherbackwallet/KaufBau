# Jobs (in-process dispatcher contract)

The `api` enqueues jobs that the `worker` consumes. Both processes share the
Redis-backed queue (BullMQ) — see Phase 4 onward. For Phase 1 this folder
holds only the contract types as soon as we have any.

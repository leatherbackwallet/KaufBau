import express from "express";
import mongoose from "mongoose";
import pino from "pino";

import { ok } from "@kaufbau/shared-types";

import { loadEnv } from "@/config/env";

async function main(): Promise<void> {
  const env = loadEnv();
  const logger = pino({
    level: env.LOG_LEVEL,
    base: { service: "worker", commit: env.COMMIT_SHA, env: env.NODE_ENV },
  });

  if (/(localhost|127\.0\.0\.1|0\.0\.0\.0)/.test(env.MONGO_URI)) {
    throw new Error(
      "Refusing to start worker: MONGO_URI points at a local Mongo. Always use Atlas.",
    );
  }

  mongoose.set("strictQuery", true);
  await mongoose.connect(env.MONGO_URI, {
    dbName: env.MONGO_DB_NAME,
    serverSelectionTimeoutMS: 10_000,
  });
  logger.info({ db: env.MONGO_DB_NAME }, "worker mongo connected");

  // Phase 4+: BullMQ Workers wired here (notifications, ai.embed, ai.classify, imports, media).
  logger.info("worker started (no queues registered yet — Phase 1 skeleton)");

  // Cloud Run requires an HTTP listener — expose /health so the platform marks the revision healthy.
  const app = express();
  app.get("/health", (_req, res) => {
    res.json(
      ok({
        status: "ok",
        service: "worker",
        commit: env.COMMIT_SHA,
        timestamp: new Date().toISOString(),
      }),
    );
  });
  app.listen(env.PORT, () => logger.info({ port: env.PORT }, "worker health endpoint listening"));

  const shutdown = (signal: string): void => {
    logger.warn({ signal }, "worker shutting down");
    mongoose.disconnect().finally(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((err: unknown) => {
  // eslint-disable-next-line no-console
  console.error("fatal: failed to start worker", err);
  process.exit(1);
});

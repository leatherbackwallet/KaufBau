import "dotenv/config";

import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4100),
  LOG_LEVEL: z.enum(["trace", "debug", "info", "warn", "error", "fatal"]).default("info"),
  COMMIT_SHA: z.string().default("local-dev"),

  MONGO_URI: z.string().min(1, "MONGO_URI is required (use Atlas, not local Mongo)"),
  MONGO_DB_NAME: z.string().min(1).default("kaufbau_dev"),

  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),

  WORKER_DEFAULT_CONCURRENCY: z.coerce.number().int().positive().default(2),
});

export type WorkerEnv = z.infer<typeof envSchema>;

let cached: WorkerEnv | undefined;

export function loadEnv(): WorkerEnv {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    // eslint-disable-next-line no-console
    console.error(
      `Invalid worker environment:\n${JSON.stringify(parsed.error.flatten().fieldErrors, null, 2)}`,
    );
    throw new Error("Invalid worker environment");
  }
  cached = parsed.data;
  return cached;
}

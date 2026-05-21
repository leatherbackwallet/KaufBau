import "dotenv/config";

import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(["trace", "debug", "info", "warn", "error", "fatal"]).default("info"),
  COMMIT_SHA: z.string().default("local-dev"),

  WEB_ORIGIN: z.string().url().default("http://localhost:5173"),

  // Atlas only — local Mongo is explicitly disallowed.
  MONGO_URI: z.string().min(1, "MONGO_URI is required (use Atlas, not local Mongo)"),
  MONGO_DB_NAME: z.string().min(1).default("kaufbau_dev"),

  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),

  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 chars"),
  SESSION_COOKIE_NAME: z.string().default("kaufbau.sid"),
  SESSION_COOKIE_DOMAIN: z.string().optional(),
  SESSION_COOKIE_SECURE: z.coerce.boolean().default(false),
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(72),

  OPENAI_API_KEY: z.string().optional(),
  OPENAI_PROJECT_ID: z.string().optional(),
  OPENAI_BASE_URL: z.string().url().default("https://api.openai.com/v1"),

  MAPBOX_SECRET_TOKEN: z.string().optional(),

  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),

  SMTP_HOST: z.string().default("smtp-relay.gmail.com"),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  GMAIL_OAUTH_CLIENT_ID: z.string().optional(),
  GMAIL_OAUTH_CLIENT_SECRET: z.string().optional(),
  GMAIL_OAUTH_REFRESH_TOKEN: z.string().optional(),

  GCP_PROJECT_ID: z.string().optional(),
  GCS_BUCKET_PUBLIC_MEDIA: z.string().optional(),
  GCS_BUCKET_PRIVATE_DOCS: z.string().optional(),

  AI_DAILY_EUR_PER_USER_DEFAULT: z.coerce.number().nonnegative().default(1.5),
  AI_DAILY_EUR_PER_TENANT_DEFAULT: z.coerce.number().nonnegative().default(50),
});

export type AppEnv = z.infer<typeof envSchema>;

let cached: AppEnv | undefined;

export function loadEnv(): AppEnv {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const formatted = JSON.stringify(parsed.error.flatten().fieldErrors, null, 2);
    // eslint-disable-next-line no-console
    console.error(`Invalid environment variables:\n${formatted}`);
    throw new Error("Invalid environment configuration");
  }
  cached = parsed.data;
  return cached;
}

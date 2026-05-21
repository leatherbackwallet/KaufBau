import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import pino from "pino";

import { createApp } from "@/app";
import type { AppEnv } from "@/config/env";

vi.mock("@/lib/mongo", () => ({
  connectMongo: vi.fn(async () => {}),
  disconnectMongo: vi.fn(async () => {}),
}));

function testEnv(): AppEnv {
  return {
    NODE_ENV: "test",
    PORT: 0,
    LOG_LEVEL: "fatal",
    COMMIT_SHA: "test",
    WEB_ORIGIN: "http://localhost:5173",
    MONGO_URI: "mongodb+srv://test:test@example.mongodb.net",
    MONGO_DB_NAME: "kaufbau_test",
    REDIS_URL: "redis://localhost:6379",
    SESSION_SECRET: "x".repeat(32),
    SESSION_COOKIE_NAME: "kaufbau.sid",
    SESSION_COOKIE_SECURE: false,
    SESSION_TTL_HOURS: 72,
    OPENAI_BASE_URL: "https://api.openai.com/v1",
    SMTP_HOST: "smtp-relay.gmail.com",
    SMTP_PORT: 587,
    AI_DAILY_EUR_PER_USER_DEFAULT: 1.5,
    AI_DAILY_EUR_PER_TENANT_DEFAULT: 50,
  } as AppEnv;
}

describe("GET /api/v1/health", () => {
  it("returns ok with commit and env", async () => {
    const env = testEnv();
    const logger = pino({ level: "fatal" });
    const app = createApp({ env, logger });

    const res = await request(app).get("/api/v1/health");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe("ok");
    expect(res.body.data.commit).toBe("test");
    expect(res.body.data.env).toBe("test");
  });

  it("returns standard NOT_FOUND envelope on unknown route", async () => {
    const env = testEnv();
    const logger = pino({ level: "fatal" });
    const app = createApp({ env, logger });

    const res = await request(app).get("/api/v1/does-not-exist");

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});

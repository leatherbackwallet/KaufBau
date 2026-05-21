import compression from "compression";
import MongoStore from "connect-mongo";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import pinoHttp from "pino-http";
import type { Logger } from "pino";
import session from "express-session";

import type { AppEnv } from "@/config/env";
import type { MailProvider } from "@/lib/mail/mail.provider";
import { errorHandler } from "@/middleware/error-handler";
import { notFoundHandler } from "@/middleware/not-found";
import { healthRouter } from "@/modules/health/health.routes";
import { authRouter } from "@/modules/identity/auth.routes";
import { meRouter } from "@/modules/identity/me.routes";

// Loads session type augmentation into scope.
import "@/types/session.d.ts";

export type AppDependencies = {
  env: AppEnv;
  logger: Logger;
  mail: MailProvider;
};

function buildSessionMiddleware(env: AppEnv) {
  return session({
    name: env.SESSION_COOKIE_NAME,
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
      mongoUrl: env.MONGO_URI,
      dbName: env.MONGO_DB_NAME,
      ttl: env.SESSION_TTL_HOURS * 3600,
      collectionName: "sessions",
    }),
    cookie: {
      httpOnly: true,
      secure: env.SESSION_COOKIE_SECURE,
      sameSite: "lax",
      maxAge: env.SESSION_TTL_HOURS * 3600 * 1000,
      domain: env.SESSION_COOKIE_DOMAIN,
    },
  });
}

export function createApp({ env, logger, mail }: AppDependencies): Express {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", env.NODE_ENV === "production" ? 1 : false);

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors({ origin: env.WEB_ORIGIN, credentials: true }));
  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: false, limit: "1mb" }));
  app.use(pinoHttp({ logger }));
  app.use(buildSessionMiddleware(env));

  app.use("/api/v1/health", healthRouter(env));
  app.use("/api/v1/auth", authRouter({ env, logger, mail }));
  app.use("/api/v1/me", meRouter({ logger }));

  app.use(notFoundHandler);
  app.use(errorHandler(logger));

  return app;
}

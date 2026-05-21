import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import pinoHttp from "pino-http";
import type { Logger } from "pino";

import type { AppEnv } from "@/config/env";
import { healthRouter } from "@/modules/health/health.routes";
import { errorHandler } from "@/middleware/error-handler";
import { notFoundHandler } from "@/middleware/not-found";

export type AppDependencies = {
  env: AppEnv;
  logger: Logger;
};

export function createApp({ env, logger }: AppDependencies): Express {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", env.NODE_ENV === "production" ? 1 : false);

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: env.WEB_ORIGIN,
      credentials: true,
    }),
  );
  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: false, limit: "1mb" }));
  app.use(pinoHttp({ logger }));

  app.use("/api/v1/health", healthRouter(env));

  app.use(notFoundHandler);
  app.use(errorHandler(logger));

  return app;
}

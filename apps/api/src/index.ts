import { createServer } from "node:http";

import { Server as SocketIOServer } from "socket.io";

import { loadEnv } from "@/config/env";
import { connectMongo } from "@/lib/mongo";
import { createLogger } from "@/lib/logger";
import { createMailProvider } from "@/lib/mail/smtp.provider";
import { createApp } from "@/app";
import { registerSocketHandlers } from "@/sockets";

async function main(): Promise<void> {
  const env = loadEnv();
  const logger = createLogger(env);

  await connectMongo(env, logger);

  const mail = createMailProvider(env, logger);
  const app = createApp({ env, logger, mail });
  const httpServer = createServer(app);

  const io = new SocketIOServer(httpServer, {
    cors: { origin: env.WEB_ORIGIN, credentials: true },
    path: "/realtime",
  });
  registerSocketHandlers(io, { logger });

  httpServer.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT, nodeEnv: env.NODE_ENV, webOrigin: env.WEB_ORIGIN },
      "api listening",
    );
  });

  const shutdown = (signal: string): void => {
    logger.warn({ signal }, "shutting down");
    httpServer.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((err: unknown) => {
  // eslint-disable-next-line no-console
  console.error("fatal: failed to start api", err);
  process.exit(1);
});

import mongoose from "mongoose";
import type { Logger } from "pino";

import type { AppEnv } from "@/config/env";

let connected = false;

export async function connectMongo(env: AppEnv, logger: Logger): Promise<void> {
  if (connected) return;

  // Defensive guard against the user-level rule: never connect to local Mongo.
  if (/(localhost|127\.0\.0\.1|0\.0\.0\.0)/.test(env.MONGO_URI)) {
    throw new Error(
      "Refusing to start: MONGO_URI points at a local Mongo. Always use MongoDB Atlas.",
    );
  }

  mongoose.set("strictQuery", true);

  await mongoose.connect(env.MONGO_URI, {
    dbName: env.MONGO_DB_NAME,
    serverSelectionTimeoutMS: 10_000,
    maxPoolSize: 20,
    minPoolSize: 2,
  });

  connected = true;
  logger.info({ db: env.MONGO_DB_NAME }, "mongo connected");

  mongoose.connection.on("error", (err) => logger.error({ err }, "mongo connection error"));
  mongoose.connection.on("disconnected", () => logger.warn("mongo disconnected"));
}

export async function disconnectMongo(): Promise<void> {
  if (!connected) return;
  await mongoose.disconnect();
  connected = false;
}

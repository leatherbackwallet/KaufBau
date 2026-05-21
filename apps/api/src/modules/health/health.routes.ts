import { Router } from "express";
import mongoose from "mongoose";

import { ok } from "@kaufbau/shared-types";

import type { AppEnv } from "@/config/env";

export function healthRouter(env: AppEnv): Router {
  const router = Router();

  router.get("/", (_req, res) => {
    const mongoStatus = mongoStateLabel(mongoose.connection.readyState);
    res.json(
      ok({
        status: "ok",
        commit: env.COMMIT_SHA,
        env: env.NODE_ENV,
        subsystems: {
          mongo: mongoStatus,
        },
        timestamp: new Date().toISOString(),
      }),
    );
  });

  return router;
}

function mongoStateLabel(
  state: number,
): "connected" | "connecting" | "disconnecting" | "disconnected" {
  switch (state) {
    case 0:
      return "disconnected";
    case 1:
      return "connected";
    case 2:
      return "connecting";
    case 3:
      return "disconnecting";
    default:
      return "disconnected";
  }
}

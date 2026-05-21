import type { ErrorRequestHandler } from "express";
import type { Logger } from "pino";
import { ZodError } from "zod";

import { fail } from "@kaufbau/shared-types";

import { HttpError } from "@/lib/errors";

export function errorHandler(logger: Logger): ErrorRequestHandler {
  return (err, _req, res, _next): void => {
    if (err instanceof HttpError) {
      res.status(err.status).json(fail(err.code, err.message, err.details));
      return;
    }
    if (err instanceof ZodError) {
      res.status(400).json(fail("VALIDATION", "Invalid request payload", err.flatten()));
      return;
    }
    logger.error({ err }, "unhandled error");
    res.status(500).json(fail("INTERNAL", "Internal server error"));
  };
}

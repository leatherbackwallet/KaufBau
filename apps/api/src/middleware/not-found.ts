import type { RequestHandler } from "express";

import { fail } from "@kaufbau/shared-types";

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json(fail("NOT_FOUND", `No handler for ${req.method} ${req.originalUrl}`));
};

import type { NextFunction, Request, RequestHandler, Response } from "express";
import { ZodError, type ZodSchema } from "zod";

import { Errors } from "@/lib/errors";

type ValidationTarget = "body" | "query" | "params";

/**
 * Wrap a zod schema into an Express middleware that validates and replaces the
 * targeted request slot with the parsed/typed value. Throws an HttpError on
 * failure which the error handler converts to a standard envelope.
 */
export function validate(target: ValidationTarget, schema: ZodSchema): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      const parsed = schema.parse(req[target]);
      Object.assign(req, { [target]: parsed });
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        next(Errors.badRequest("Invalid request payload", err.flatten()));
        return;
      }
      next(err);
    }
  };
}

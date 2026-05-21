/**
 * Auth guard middleware: requireSession, requireRole, requireAnyRole,
 * requireSuperadmin, and csrfGuard (double-submit cookie pattern).
 */
import type { NextFunction, Request, RequestHandler, Response } from "express";

import type { EndUserRole } from "@kaufbau/shared-types";

import { Errors } from "@/lib/errors";

// Ensure session type augmentation is loaded.
import "@/types/session.d.ts";

export function requireSession(): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.session?.userId) {
      next(Errors.unauthorized());
      return;
    }
    next();
  };
}

export function requireRole(role: EndUserRole): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.session?.userId) {
      next(Errors.unauthorized());
      return;
    }
    if (req.session.activeRole !== role) {
      next(Errors.forbidden());
      return;
    }
    next();
  };
}

export function requireAnyRole(roles: EndUserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.session?.userId) {
      next(Errors.unauthorized());
      return;
    }
    const active = req.session.activeRole;
    if (!active || !roles.includes(active)) {
      next(Errors.forbidden());
      return;
    }
    next();
  };
}

export function requireSuperadmin(): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!(req as Request & { isSuperadmin?: boolean }).isSuperadmin) {
      next(Errors.forbidden("Superadmin access required"));
      return;
    }
    next();
  };
}

/** Double-submit cookie CSRF guard for state-changing routes. */
export function csrfGuard(): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.session?.userId) {
      next();
      return;
    }
    const header = req.headers["x-csrf-token"];
    if (!header || header !== req.session.csrfToken) {
      next(Errors.forbidden("CSRF token mismatch"));
      return;
    }
    next();
  };
}

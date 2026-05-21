/**
 * /me routes: current user info, role management, active-role switching,
 * per-role profile CRUD.
 */
import express from "express";
import type { Logger } from "pino";

import { endUserRoleEnum, ok } from "@kaufbau/shared-types";
import { z } from "zod";

import { csrfGuard, requireSession } from "@/middleware/auth";
import { validate } from "@/middleware/validate";
import { ModifyRoleDto, SetActiveRoleDto } from "./auth.dto";
import { addRole, getMe, removeRole, updateProfile } from "./me.service";

type Deps = { logger: Logger };

export function meRouter({ logger }: Deps) {
  const router = express.Router();
  router.use(requireSession());

  router.get("/", async (req, res, next) => {
    try {
      const data = await getMe(req.session.userId!);
      res.json(ok({ ...data, activeRole: req.session.activeRole }));
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    "/active-role",
    csrfGuard(),
    validate("body", SetActiveRoleDto),
    async (req, res, next) => {
      try {
        const { role } = req.body as SetActiveRoleDto;
        const { user } = await getMe(req.session.userId!);
        if (!(user.roles as string[]).includes(role)) {
          res
            .status(403)
            .json({ success: false, error: { message: "Role not assigned", code: "FORBIDDEN" } });
          return;
        }
        req.session.activeRole = role;
        res.json(ok({ activeRole: role }));
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch("/roles", csrfGuard(), validate("body", ModifyRoleDto), async (req, res, next) => {
    try {
      const { action, role } = req.body as ModifyRoleDto;
      const ctx = { ip: req.ip, userAgent: req.headers["user-agent"], logger };
      if (action === "add") {
        await addRole(req.session.userId!, role, ctx);
      } else {
        await removeRole(req.session.userId!, role, ctx);
      }
      const data = await getMe(req.session.userId!);
      res.json(ok(data));
    } catch (err) {
      next(err);
    }
  });

  const roleParam = z.object({ roleType: endUserRoleEnum });

  router.get("/profiles/:roleType", validate("params", roleParam), async (req, res, next) => {
    try {
      const { profiles } = await getMe(req.session.userId!);
      const profile = profiles[req.params.roleType as keyof typeof profiles];
      res.json(ok({ roleType: req.params.roleType, data: profile ?? {} }));
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    "/profiles/:roleType",
    csrfGuard(),
    validate("params", roleParam),
    async (req, res, next) => {
      try {
        const profile = await updateProfile(
          req.session.userId!,
          req.params.roleType as Parameters<typeof updateProfile>[1],
          req.body as Record<string, unknown>,
        );
        res.json(ok(profile));
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

/**
 * Auth routes: register, login, logout, verify-email, forgot/reset password.
 * Rate-limited per IP on all /auth/* endpoints.
 */
import express from "express";
import rateLimit from "express-rate-limit";
import type { Logger } from "pino";

import { ok } from "@kaufbau/shared-types";

import type { AppEnv } from "@/config/env";
import type { MailProvider } from "@/lib/mail/mail.provider";
import { randomHex } from "@/lib/crypto";
import { validate } from "@/middleware/validate";
import {
  LoginDto,
  RegisterDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  ResendVerificationDto,
  VerifyEmailDto,
} from "./auth.dto";
import {
  loginUser,
  registerUser,
  requestPasswordReset,
  resendVerification,
  resetPassword,
  verifyEmail,
} from "./auth.service";

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { message: "Too many requests", code: "RATE_LIMITED" } },
});

type Deps = { env: AppEnv; logger: Logger; mail: MailProvider };

export function authRouter({ env, logger, mail }: Deps) {
  const router = express.Router();
  router.use(authLimiter);

  router.post("/register", validate("body", RegisterDto), async (req, res, next) => {
    try {
      const ctx = { ip: req.ip, userAgent: req.headers["user-agent"], logger };
      const user = await registerUser(req.body as RegisterDto, env, mail, ctx);
      res.status(201).json(ok({ id: user.id, email: user.email, status: user.status }));
    } catch (err) {
      next(err);
    }
  });

  router.post("/verify-email", validate("body", VerifyEmailDto), async (req, res, next) => {
    try {
      await verifyEmail((req.body as VerifyEmailDto).token, env, { logger });
      res.json(ok({ verified: true }));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/resend-verification",
    validate("body", ResendVerificationDto),
    async (req, res, next) => {
      try {
        await resendVerification((req.body as ResendVerificationDto).email, env, mail, { logger });
        res.json(ok({ sent: true }));
      } catch (err) {
        next(err);
      }
    },
  );

  router.post("/login", validate("body", LoginDto), async (req, res, next) => {
    try {
      const { email, password } = req.body as LoginDto;
      const ctx = { ip: req.ip, userAgent: req.headers["user-agent"], logger };
      const user = await loginUser(email, password, ctx);

      const csrfToken = randomHex(32);
      req.session.userId = String(user._id);
      req.session.activeRole = user.roles[0];
      req.session.csrfToken = csrfToken;
      req.session.createdAt = Date.now();

      res.cookie("XSRF-TOKEN", csrfToken, {
        sameSite: "lax",
        secure: env.SESSION_COOKIE_SECURE,
        httpOnly: false,
      });

      const { passwordHash: _pw, ...safeUser } = user;
      res.json(ok({ user: safeUser, activeRole: user.roles[0], csrfToken }));
    } catch (err) {
      next(err);
    }
  });

  router.post("/logout", (req, res, next) => {
    req.session.destroy((err) => {
      if (err) {
        next(err);
        return;
      }
      res.clearCookie(env.SESSION_COOKIE_NAME);
      res.clearCookie("XSRF-TOKEN");
      res.json(ok({ loggedOut: true }));
    });
  });

  router.post("/forgot-password", validate("body", ForgotPasswordDto), async (req, res, next) => {
    try {
      await requestPasswordReset((req.body as ForgotPasswordDto).email, env, mail, { logger });
      res.json(ok({ sent: true }));
    } catch (err) {
      next(err);
    }
  });

  router.post("/reset-password", validate("body", ResetPasswordDto), async (req, res, next) => {
    try {
      const { token, newPassword } = req.body as ResetPasswordDto;
      await resetPassword(token, newPassword, env, { logger });
      res.json(ok({ reset: true }));
    } catch (err) {
      next(err);
    }
  });

  return router;
}

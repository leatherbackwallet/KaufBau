/**
 * Auth business logic: register, verify-email, login, forgot/reset password.
 * All functions are pure — they receive what they need and return results.
 */
import argon2 from "argon2";
import type { Logger } from "pino";

import type { AppEnv } from "@/config/env";
import { signAuthToken, verifyAuthToken } from "@/lib/crypto";
import type { MailProvider } from "@/lib/mail/mail.provider";
import { buildPasswordReset, buildVerifyEmail } from "@/lib/mail/templates";
import { Errors } from "@/lib/errors";
import { recordAuditEvent } from "@/modules/audit/audit.service";
import { User } from "./user.model";
import type { RegisterDto } from "./auth.dto";

const ARGON2_OPTIONS = { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 };

export async function registerUser(
  dto: RegisterDto,
  env: AppEnv,
  mail: MailProvider,
  ctx: { ip?: string; userAgent?: string; logger: Logger },
) {
  const existing = await User.findOne({ email: dto.email.toLowerCase() }).lean();
  if (existing) throw Errors.conflict("Email already registered");

  const passwordHash = await argon2.hash(dto.password, ARGON2_OPTIONS);
  const user = await User.create({
    email: dto.email.toLowerCase(),
    passwordHash,
    roles: dto.roles,
    locale: dto.locale,
  });

  const token = signAuthToken(user.id as string, "email-verify", env.SESSION_SECRET);
  const verifyUrl = `${env.WEB_ORIGIN}/verify-email?token=${token}`;
  const tpl = buildVerifyEmail(verifyUrl, dto.locale);
  await mail.send({ to: user.email, ...tpl });

  await recordAuditEvent(
    "register",
    { email: user.email, roles: user.roles },
    { ...ctx, userId: user.id as string },
  );
  return user;
}

export async function verifyEmail(token: string, env: AppEnv, ctx: { logger: Logger }) {
  let userId: string;
  try {
    userId = verifyAuthToken(token, "email-verify", env.SESSION_SECRET);
  } catch {
    throw Errors.badRequest("Invalid or expired verification token");
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { status: "active", emailVerifiedAt: new Date() } },
    { new: true },
  ).lean();
  if (!user) throw Errors.notFound("User not found");

  await recordAuditEvent("email-verified", {}, { logger: ctx.logger, userId });
  return user;
}

export async function loginUser(
  email: string,
  password: string,
  ctx: { ip?: string; userAgent?: string; logger: Logger },
) {
  const user = await User.findOne({ email: email.toLowerCase() }).select("+passwordHash").lean();
  if (!user) throw Errors.unauthorized("Invalid credentials");
  if (user.status === "pending_verification") throw Errors.unauthorized("Email not verified");
  if (user.status !== "active") throw Errors.unauthorized("Account is not active");

  const match = await argon2.verify(user.passwordHash, password);
  if (!match) throw Errors.unauthorized("Invalid credentials");

  await User.findByIdAndUpdate(user._id, { lastLoginAt: new Date() });
  await recordAuditEvent("login", { email }, { ...ctx, userId: String(user._id) });
  return user;
}

export async function requestPasswordReset(
  email: string,
  env: AppEnv,
  mail: MailProvider,
  ctx: { logger: Logger },
) {
  const user = await User.findOne({ email: email.toLowerCase() }).lean();
  // Always resolve to prevent email enumeration.
  if (!user || user.status !== "active") return;

  const token = signAuthToken(String(user._id), "password-reset", env.SESSION_SECRET);
  const resetUrl = `${env.WEB_ORIGIN}/reset-password?token=${token}`;
  const tpl = buildPasswordReset(resetUrl, user.locale);
  await mail.send({ to: user.email, ...tpl });

  await recordAuditEvent(
    "password-reset-request",
    { email },
    { logger: ctx.logger, userId: String(user._id) },
  );
}

export async function resetPassword(
  token: string,
  newPassword: string,
  env: AppEnv,
  ctx: { logger: Logger },
) {
  let userId: string;
  try {
    userId = verifyAuthToken(token, "password-reset", env.SESSION_SECRET);
  } catch {
    throw Errors.badRequest("Invalid or expired reset token");
  }

  const passwordHash = await argon2.hash(newPassword, ARGON2_OPTIONS);
  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { passwordHash } },
    { new: true },
  ).lean();
  if (!user) throw Errors.notFound("User not found");

  await recordAuditEvent("password-reset-complete", {}, { logger: ctx.logger, userId });
  return user;
}

export async function resendVerification(
  email: string,
  env: AppEnv,
  mail: MailProvider,
  _ctx: { logger: Logger },
) {
  const user = await User.findOne({ email: email.toLowerCase() }).lean();
  if (!user || user.status !== "pending_verification") return;

  const token = signAuthToken(String(user._id), "email-verify", env.SESSION_SECRET);
  const verifyUrl = `${env.WEB_ORIGIN}/verify-email?token=${token}`;
  const tpl = buildVerifyEmail(verifyUrl, user.locale);
  await mail.send({ to: user.email, ...tpl });
}

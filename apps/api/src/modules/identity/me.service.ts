/**
 * /me business logic: fetch current user + profiles, add/remove roles,
 * switch active role, update per-role profiles.
 */
import type { Logger } from "pino";

import type { EndUserRole } from "@kaufbau/shared-types";

import { Errors } from "@/lib/errors";
import { recordAuditEvent } from "@/modules/audit/audit.service";
import { Profile } from "@/modules/profiles/profile.model";
import { validateProfileData } from "@/modules/profiles/profiles.service";
import { User } from "./user.model";

export async function getMe(userId: string) {
  const user = await User.findById(userId).lean();
  if (!user) throw Errors.unauthorized();

  const profiles = await Profile.find({ userId }).lean();
  const profilesByRole = Object.fromEntries(profiles.map((p) => [p.roleType, p.data]));
  const { passwordHash: _pw, ...safeUser } = user as typeof user & { passwordHash?: string };
  return { user: safeUser, profiles: profilesByRole };
}

export async function addRole(
  userId: string,
  role: EndUserRole,
  ctx: { ip?: string; userAgent?: string; logger: Logger },
) {
  const user = await User.findById(userId).lean();
  if (!user) throw Errors.notFound("User not found");
  if (user.roles.includes(role)) throw Errors.conflict("Role already assigned");

  await User.findByIdAndUpdate(userId, { $addToSet: { roles: role } });
  await Profile.create({ userId, roleType: role, data: {} });
  await recordAuditEvent("role-added", { role }, { ...ctx, userId });
}

export async function removeRole(
  userId: string,
  role: EndUserRole,
  ctx: { ip?: string; userAgent?: string; logger: Logger },
) {
  const user = await User.findById(userId).lean();
  if (!user) throw Errors.notFound("User not found");
  if (user.roles.length <= 1) throw Errors.badRequest("Cannot remove last role");
  if (!user.roles.includes(role)) throw Errors.badRequest("Role not assigned");

  await User.findByIdAndUpdate(userId, { $pull: { roles: role } });
  await Profile.deleteOne({ userId, roleType: role });
  await recordAuditEvent("role-removed", { role }, { ...ctx, userId });
}

export async function updateProfile(
  userId: string,
  roleType: EndUserRole,
  data: Record<string, unknown>,
) {
  const user = await User.findById(userId).lean();
  if (!user) throw Errors.notFound("User not found");
  if (!user.roles.includes(roleType)) throw Errors.forbidden("Role not assigned");

  const validated = validateProfileData(roleType, data);
  const profile = await Profile.findOneAndUpdate(
    { userId, roleType },
    { $set: { data: validated } },
    { new: true, upsert: true },
  ).lean();
  return profile;
}

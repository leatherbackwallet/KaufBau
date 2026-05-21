/** Zod request DTOs and inferred types for all auth endpoints. */
import { z } from "zod";

import { endUserRoleEnum } from "@kaufbau/shared-types";

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password too long");

export const RegisterDto = z.object({
  email: z.string().email(),
  password: passwordSchema,
  locale: z.enum(["de", "en"]).default("de"),
  roles: z.array(endUserRoleEnum).min(1, "Select at least one role").default(["buyer"]),
});
export type RegisterDto = z.infer<typeof RegisterDto>;

export const LoginDto = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type LoginDto = z.infer<typeof LoginDto>;

export const VerifyEmailDto = z.object({ token: z.string().min(1) });
export type VerifyEmailDto = z.infer<typeof VerifyEmailDto>;

export const ForgotPasswordDto = z.object({ email: z.string().email() });
export type ForgotPasswordDto = z.infer<typeof ForgotPasswordDto>;

export const ResetPasswordDto = z.object({
  token: z.string().min(1),
  newPassword: passwordSchema,
});
export type ResetPasswordDto = z.infer<typeof ResetPasswordDto>;

export const ResendVerificationDto = z.object({ email: z.string().email() });
export type ResendVerificationDto = z.infer<typeof ResendVerificationDto>;

export const SetActiveRoleDto = z.object({ role: endUserRoleEnum });
export type SetActiveRoleDto = z.infer<typeof SetActiveRoleDto>;

export const ModifyRoleDto = z.object({
  action: z.enum(["add", "remove"]),
  role: endUserRoleEnum,
});
export type ModifyRoleDto = z.infer<typeof ModifyRoleDto>;

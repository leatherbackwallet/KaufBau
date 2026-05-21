/**
 * Typed wrappers around every /auth and /me endpoint.
 * All functions throw ApiClientError on failure.
 */
import type { EndUserRole } from "@kaufbau/shared-types";

import { apiRequest } from "@/lib/api-client";

export interface AuthUser {
  id: string;
  email: string;
  roles: EndUserRole[];
  isSuperadmin: boolean;
  status: string;
  locale: "de" | "en";
  emailVerifiedAt?: string;
  lastLoginAt?: string;
}

export interface MeResponse {
  user: AuthUser;
  activeRole: EndUserRole;
  profiles: Partial<Record<EndUserRole, Record<string, unknown>>>;
}

export interface LoginResponse {
  user: AuthUser;
  activeRole: EndUserRole;
  csrfToken: string;
}

export const authApi = {
  register: (body: {
    email: string;
    password: string;
    locale: "de" | "en";
    roles: EndUserRole[];
  }) =>
    apiRequest<{ id: string; email: string; status: string }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  login: (email: string, password: string) =>
    apiRequest<LoginResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  logout: () => apiRequest<{ loggedOut: boolean }>("/auth/logout", { method: "POST" }),

  verifyEmail: (token: string) =>
    apiRequest<{ verified: boolean }>("/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    }),

  resendVerification: (email: string) =>
    apiRequest<{ sent: boolean }>("/auth/resend-verification", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  forgotPassword: (email: string) =>
    apiRequest<{ sent: boolean }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  resetPassword: (token: string, newPassword: string) =>
    apiRequest<{ reset: boolean }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, newPassword }),
    }),
};

export const meApi = {
  getMe: () => apiRequest<MeResponse>("/me"),

  setActiveRole: (role: EndUserRole) =>
    apiRequest<{ activeRole: EndUserRole }>("/me/active-role", {
      method: "PATCH",
      body: JSON.stringify({ role }),
    }),

  addRole: (role: EndUserRole) =>
    apiRequest<MeResponse>("/me/roles", {
      method: "PATCH",
      body: JSON.stringify({ action: "add", role }),
    }),

  removeRole: (role: EndUserRole) =>
    apiRequest<MeResponse>("/me/roles", {
      method: "PATCH",
      body: JSON.stringify({ action: "remove", role }),
    }),

  updateProfile: (roleType: EndUserRole, data: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>(`/me/profiles/${roleType}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
};

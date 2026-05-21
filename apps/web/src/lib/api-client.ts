import type { ApiResponse } from "@kaufbau/shared-types";

const BASE = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

export type ApiClientError = {
  code: string;
  message: string;
  status: number;
  details?: unknown;
};

/** Reads the XSRF-TOKEN cookie set by the server at login. */
function getCsrfToken(): string {
  const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
  return match ? decodeURIComponent(match[1] ?? "") : "";
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isWrite = ["POST", "PUT", "PATCH", "DELETE"].includes((init.method ?? "GET").toUpperCase());

  const res = await fetch(`${BASE}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(isWrite ? { "X-CSRF-Token": getCsrfToken() } : {}),
      ...(init.headers ?? {}),
    },
    ...init,
  });

  const body = (await res.json()) as ApiResponse<T>;
  if (!body.success) {
    const err: ApiClientError = {
      code: body.error.code,
      message: body.error.message,
      status: res.status,
      details: body.error.details,
    };
    throw err;
  }
  return body.data;
}

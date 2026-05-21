import type { ApiResponse } from "@kaufbau/shared-types";

const BASE = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

export type ApiClientError = {
  code: string;
  message: string;
  status: number;
  details?: unknown;
};

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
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

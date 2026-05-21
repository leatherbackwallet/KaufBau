export type HttpErrorOptions = {
  status: number;
  code: string;
  message: string;
  details?: unknown;
};

export class HttpError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(opts: HttpErrorOptions) {
    super(opts.message);
    this.status = opts.status;
    this.code = opts.code;
    this.details = opts.details;
    this.name = "HttpError";
  }
}

export const Errors = {
  badRequest: (message: string, details?: unknown): HttpError =>
    new HttpError({ status: 400, code: "BAD_REQUEST", message, details }),
  unauthorized: (message = "Unauthorized"): HttpError =>
    new HttpError({ status: 401, code: "UNAUTHORIZED", message }),
  forbidden: (message = "Forbidden"): HttpError =>
    new HttpError({ status: 403, code: "FORBIDDEN", message }),
  notFound: (message = "Not found"): HttpError =>
    new HttpError({ status: 404, code: "NOT_FOUND", message }),
  conflict: (message: string): HttpError =>
    new HttpError({ status: 409, code: "CONFLICT", message }),
  tooManyRequests: (message = "Too many requests"): HttpError =>
    new HttpError({ status: 429, code: "RATE_LIMITED", message }),
  internal: (message = "Internal server error"): HttpError =>
    new HttpError({ status: 500, code: "INTERNAL", message }),
} as const;

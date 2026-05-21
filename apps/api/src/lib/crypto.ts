/**
 * Stateless JWT helpers for email verification and password reset tokens.
 * Tokens are short-lived and signed with the SESSION_SECRET.
 */
import crypto from "node:crypto";

import jwt from "jsonwebtoken";

export type AuthTokenType = "email-verify" | "password-reset";

interface TokenPayload {
  sub: string;
  type: AuthTokenType;
}

const TTL: Record<AuthTokenType, string> = {
  "email-verify": "24h",
  "password-reset": "15m",
};

export function signAuthToken(userId: string, type: AuthTokenType, secret: string): string {
  // expiresIn expects StringValue; cast is safe since TTL values are valid ms strings.
  return jwt.sign({ sub: userId, type } satisfies TokenPayload, secret, {
    expiresIn: TTL[type] as jwt.SignOptions["expiresIn"],
  });
}

export function verifyAuthToken(token: string, type: AuthTokenType, secret: string): string {
  const payload = jwt.verify(token, secret) as TokenPayload;
  if (payload.type !== type) throw new Error("Unexpected token type");
  return payload.sub;
}

export function randomHex(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

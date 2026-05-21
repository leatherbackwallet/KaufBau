/** Fire-and-forget audit event recorder. Never throws — failures are logged only. */
import type { Logger } from "pino";

import { AuditEvent, type AuditEventType } from "./audit.model";

interface AuditContext {
  userId?: string;
  ip?: string;
  userAgent?: string;
  logger: Logger;
}

export async function recordAuditEvent(
  type: AuditEventType,
  metadata: Record<string, unknown>,
  ctx: AuditContext,
): Promise<void> {
  try {
    await AuditEvent.create({
      type,
      userId: ctx.userId ? ctx.userId : undefined,
      metadata,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
    });
  } catch (err) {
    ctx.logger.error({ err, type }, "audit event write failed");
  }
}

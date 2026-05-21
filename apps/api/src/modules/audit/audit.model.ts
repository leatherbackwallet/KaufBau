/** Append-only audit log for security-relevant user actions. */
import mongoose from "mongoose";

export const AUDIT_EVENT_TYPES = [
  "register",
  "login",
  "logout",
  "email-verified",
  "password-reset-request",
  "password-reset-complete",
  "role-added",
  "role-removed",
] as const;

export type AuditEventType = (typeof AUDIT_EVENT_TYPES)[number];

export interface IAuditEvent {
  _id: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  type: AuditEventType;
  metadata: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
  createdAt: Date;
}

const auditEventSchema = new mongoose.Schema<IAuditEvent>(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    type: { type: String, enum: AUDIT_EVENT_TYPES, required: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    ip: String,
    userAgent: String,
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    capped: false,
  },
);

auditEventSchema.index({ userId: 1, createdAt: -1 });
auditEventSchema.index({ type: 1, createdAt: -1 });

export const AuditEvent = mongoose.model<IAuditEvent>("AuditEvent", auditEventSchema);

/**
 * Augments express-session's SessionData with KaufBau fields.
 * Import this file anywhere session properties are used to get type safety.
 */
import type { EndUserRole } from "@kaufbau/shared-types";

declare module "express-session" {
  interface SessionData {
    userId: string;
    activeRole: EndUserRole;
    csrfToken: string;
    createdAt: number;
  }
}

import { z } from "zod";

export const dealStageEnum = z.enum([
  "interest",
  "viewing",
  "offer",
  "negotiation",
  "notary_prep",
  "signed",
  "closing",
  "handover",
  "closed",
]);

export type DealStage = z.infer<typeof dealStageEnum>;

export const dealStatusEnum = z.enum(["active", "paused", "cancelled", "closed"]);
export type DealStatus = z.infer<typeof dealStatusEnum>;

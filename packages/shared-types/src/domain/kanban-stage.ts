import { z } from "zod";

export const kanbanStageEnum = z.enum([
  "new",
  "contacted",
  "viewing_planned",
  "offer_expected",
  "negotiating",
  "shortlisted",
  "rejected",
]);

export type KanbanStage = z.infer<typeof kanbanStageEnum>;

export const KANBAN_STAGES_ORDERED: ReadonlyArray<KanbanStage> = [
  "new",
  "contacted",
  "viewing_planned",
  "offer_expected",
  "negotiating",
  "shortlisted",
  "rejected",
];

export const inquiryStatusEnum = z.enum(["open", "closed", "archived"]);
export type InquiryStatus = z.infer<typeof inquiryStatusEnum>;

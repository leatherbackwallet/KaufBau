import { z } from "zod";

export const planCodeEnum = z.enum(["free_buyer", "trial_pro", "starter", "pro", "business"]);

export type PlanCode = z.infer<typeof planCodeEnum>;

export const subscriptionStatusEnum = z.enum([
  "trialing",
  "active",
  "past_due",
  "canceled",
  "incomplete",
  "unpaid",
]);

export type SubscriptionStatus = z.infer<typeof subscriptionStatusEnum>;

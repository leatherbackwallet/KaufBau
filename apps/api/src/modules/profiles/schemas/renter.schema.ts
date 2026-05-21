import { z } from "zod";

export const RenterProfileSchema = z.object({
  monthlyNetIncome: z.number().nonnegative().optional(),
  householdSize: z.number().int().positive().optional(),
  hasPets: z.boolean().optional(),
  smoker: z.boolean().optional(),
  employmentStatus: z
    .enum(["employed", "self_employed", "student", "retired", "unemployed"])
    .optional(),
  schufaConsentGivenAt: z.coerce.date().optional(),
  schufaProvidedAt: z.coerce.date().optional(),
});

export type RenterProfile = z.infer<typeof RenterProfileSchema>;

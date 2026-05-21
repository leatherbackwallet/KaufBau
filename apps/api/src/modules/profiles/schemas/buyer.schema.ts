import { z } from "zod";

export const BuyerProfileSchema = z.object({
  budgetMin: z.number().nonnegative().optional(),
  budgetMax: z.number().nonnegative().optional(),
  preferredCities: z.array(z.string()).default([]),
  minRooms: z.number().int().nonnegative().optional(),
  mustHaveAttrs: z.array(z.string()).default([]),
});

export type BuyerProfile = z.infer<typeof BuyerProfileSchema>;

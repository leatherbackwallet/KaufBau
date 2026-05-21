import { z } from "zod";

export const LandlordProfileSchema = z.object({
  companyName: z.string().max(200).optional(),
  vatId: z.string().optional(),
  defaultListingContactName: z.string().max(120).optional(),
});

export type LandlordProfile = z.infer<typeof LandlordProfileSchema>;

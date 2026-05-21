import { z } from "zod";

export const SellerProfileSchema = z.object({
  defaultListingContactName: z.string().max(120).optional(),
  // payoutBankIban is stored encrypted in Phase 6 when billing is wired.
  payoutBankIban: z.string().optional(),
});

export type SellerProfile = z.infer<typeof SellerProfileSchema>;

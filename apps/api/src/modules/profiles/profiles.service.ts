/**
 * Validates and normalises per-role profile data using the role-specific schema.
 * Throws a standard HttpError on invalid input.
 */
import type { EndUserRole } from "@kaufbau/shared-types";
import type { ZodSchema } from "zod";

import { Errors } from "@/lib/errors";
import { BuyerProfileSchema } from "./schemas/buyer.schema";
import { LandlordProfileSchema } from "./schemas/landlord.schema";
import { RenterProfileSchema } from "./schemas/renter.schema";
import { SellerProfileSchema } from "./schemas/seller.schema";

const SCHEMAS: Record<EndUserRole, ZodSchema> = {
  buyer: BuyerProfileSchema,
  seller: SellerProfileSchema,
  renter: RenterProfileSchema,
  landlord: LandlordProfileSchema,
};

export function validateProfileData(
  roleType: EndUserRole,
  data: Record<string, unknown>,
): Record<string, unknown> {
  const schema = SCHEMAS[roleType];
  const result = schema.safeParse(data);
  if (!result.success) {
    throw Errors.badRequest("Invalid profile data", result.error.flatten());
  }
  return result.data as Record<string, unknown>;
}

import { z } from "zod";

export const listingModeEnum = z.enum(["sale", "rent"]);
export type ListingMode = z.infer<typeof listingModeEnum>;

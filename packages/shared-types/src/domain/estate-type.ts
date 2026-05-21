import { z } from "zod";

export const estateTypeEnum = z.enum([
  "apartment",
  "house",
  "land",
  "commercial",
  "rental_unit",
  "parking",
  "other",
]);

export type EstateType = z.infer<typeof estateTypeEnum>;

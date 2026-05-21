import { z } from "zod";

export const localeEnum = z.enum(["de", "en"]);
export type Locale = z.infer<typeof localeEnum>;
export const DEFAULT_LOCALE: Locale = "de";

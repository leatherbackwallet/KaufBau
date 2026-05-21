import { z } from "zod";

export const currencyEnum = z.enum(["EUR"]);
export type Currency = z.infer<typeof currencyEnum>;

export const moneySchema = z.object({
  currency: currencyEnum,
  value: z.number().nonnegative().finite(),
});

export type Money = z.infer<typeof moneySchema>;

export function eur(value: number): Money {
  return { currency: "EUR", value };
}

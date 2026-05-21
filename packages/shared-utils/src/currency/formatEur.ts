import type { Money } from "@kaufbau/shared-types";

const FORMATTER_DE = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 2,
});

const FORMATTER_EN = new Intl.NumberFormat("en-IE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 2,
});

export function formatEur(money: Money, locale: "de" | "en" = "de"): string {
  const formatter = locale === "de" ? FORMATTER_DE : FORMATTER_EN;
  return formatter.format(money.value);
}

/**
 * Mietpreisbremse lookup.
 *
 * Backed by a static dataset that is refreshed manually (Phase 9 wires a
 * worker to pull regulation PDFs per Land). The dataset is intentionally
 * small in MVP; the goal is to make the disclosure correct for the cities
 * with the highest user volume (Berlin, München, Hamburg, large Bayern and
 * Baden-Württemberg Gemeinden). Other entries return `applicable: false`.
 *
 * Source of truth: per-Land Mieterschutzverordnungen, last reviewed 2026-01.
 */
import dataset from "./dataset.json" with { type: "json" };

export type MietpreisbremseResult = {
  applicable: boolean;
  sourceVersion: string;
  referenceRentEurM2?: number;
  capEurM2?: number;
};

export type MietpreisbremseInput = {
  postalCode: string;
  city: string;
  baujahr?: number;
  listingMode: "sale" | "rent";
};

type DatasetEntry = {
  postalCodePrefix: string;
  city: string;
  referenceRentEurM2?: number;
};

type Dataset = {
  sourceVersion: string;
  entries: DatasetEntry[];
};

const TYPED_DATASET = dataset as Dataset;

export function evaluateMietpreisbremse(input: MietpreisbremseInput): MietpreisbremseResult {
  // Mietpreisbremse only applies to NEW residential rentals in pre-2014 buildings.
  if (input.listingMode !== "rent") {
    return { applicable: false, sourceVersion: TYPED_DATASET.sourceVersion };
  }
  if (typeof input.baujahr === "number" && input.baujahr >= 2014) {
    return { applicable: false, sourceVersion: TYPED_DATASET.sourceVersion };
  }

  const match = TYPED_DATASET.entries.find(
    (entry) =>
      input.postalCode.startsWith(entry.postalCodePrefix) &&
      entry.city.localeCompare(input.city, "de", { sensitivity: "accent" }) === 0,
  );

  if (!match) {
    return { applicable: false, sourceVersion: TYPED_DATASET.sourceVersion };
  }

  // Cap = ortsübliche Vergleichsmiete + 10 %.
  const capEurM2 =
    match.referenceRentEurM2 !== undefined
      ? Math.round(match.referenceRentEurM2 * 1.1 * 100) / 100
      : undefined;

  return {
    applicable: true,
    sourceVersion: TYPED_DATASET.sourceVersion,
    referenceRentEurM2: match.referenceRentEurM2,
    capEurM2,
  };
}

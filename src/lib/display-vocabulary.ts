/**
 * The one place that decides which word a reader sees for a machine value.
 *
 * Enums stay English in the schema and prompts in both locales, because the eval
 * harness compares them across runs. Translation therefore happens here, at
 * render time. Neither renderer (`analysis-report.tsx`, `report-markdown.ts`)
 * may print an enum, category or archetype id directly.
 *
 * Tables are full `Record`s so a new enum member is a compile error, not a
 * stray English word on an Indonesian page.
 */

import { FAILURE_ARCHETYPES } from "@/lib/archetypes";
import type { Category } from "@/lib/categories";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/types";
import type {
  FailureAnalysis,
  FailureModeKey,
  LikelihoodBand,
  StressVerdict,
  VelocityBand,
} from "@/types/analysis";

/** Confidence and draft agreement use subsets of the likelihood bands. */
const BAND_ID: Record<LikelihoodBand, string> = {
  "Very Low": "Sangat rendah",
  Low: "Rendah",
  Medium: "Sedang",
  High: "Tinggi",
  "Very High": "Sangat tinggi",
};

const VELOCITY_ID: Record<VelocityBand, string> = {
  Fast: "Cepat",
  Medium: "Sedang",
  Slow: "Lambat",
};

const VERDICT: Record<Locale, Record<StressVerdict, string>> = {
  en: { Yes: "Yes — breaks", Maybe: "Maybe", No: "No — holds" },
  id: { Yes: "Ya — rusak", Maybe: "Mungkin", No: "Tidak — aman" },
};

const CATEGORY_ID: Record<Category, string> = {
  Startup: "Startup",
  Business: "Bisnis",
  "Software App": "Perangkat lunak",
  API: "API",
  SaaS: "SaaS",
  "Mobile App": "Aplikasi HP",
  "AI Product": "Produk AI",
  Game: "Gim",
  Marketplace: "Marketplace",
  Hardware: "Perangkat keras",
  Other: "Lainnya",
};

export function bandLabel(band: LikelihoodBand, locale: Locale): string {
  return locale === "id" ? BAND_ID[band] : band;
}

export function velocityLabel(band: VelocityBand, locale: Locale): string {
  return locale === "id" ? VELOCITY_ID[band] : band;
}

export function verdictLabel(verdict: StressVerdict, locale: Locale): string {
  return VERDICT[locale][verdict];
}

/** `meta.category` is a plain string, so an unknown one falls through as-is. */
export function categoryLabel(category: string, locale: Locale): string {
  return locale === "id"
    ? (CATEGORY_ID[category as Category] ?? category)
    : category;
}

export function domainLabel(
  key: FailureModeKey | "trust",
  locale: Locale,
): string {
  if (key === "trust") return locale === "id" ? "Kepercayaan" : "Trust";
  return getDictionary(locale).modes[key];
}

/** `technical` is the English name, shown in small print under an Indonesian title. */
export function archetypeLabel(
  archetypeId: string,
  locale: Locale,
): { title: string; technical?: string } {
  const entry = FAILURE_ARCHETYPES.find((a) => a.id === archetypeId);
  if (!entry) return { title: archetypeId.replace(/_/g, " ") };
  return locale === "id"
    ? { title: entry.label_id, technical: entry.name }
    : { title: entry.name };
}

export function modeLabel(deep: boolean, locale: Locale): string {
  if (locale === "id") return deep ? "Mendalam" : "Standar";
  return deep ? "Deep" : "Standard";
}

/**
 * Newer Deep reports carry an English, pipeline-written reason
 * (`deriveSpofAgreement`). Indonesian readers get the same meaning;
 * a reason the model wrote itself is already in the report's language.
 */
export function agreementReason(
  sc: NonNullable<FailureAnalysis["self_consistency"]>,
  locale: Locale,
): string {
  if (locale !== "id" || !/^Agreement (High|Medium|Low):/.test(sc.reason)) {
    return sc.reason;
  }
  if (sc.runs < 2) {
    return "Hanya satu draf yang selesai, jadi kecocokannya belum terukur. Ini bukan berarti drafnya berbeda pendapat.";
  }
  if (sc.spof_agreement === "High") {
    return "Kedua draf memilih titik yang sama dari beberapa kandidat, dan titik itu yang dipakai di laporan ini.";
  }
  if (/the drafts chose different/.test(sc.reason)) {
    return sc.spof_agreement === "Low"
      ? "Kedua draf memilih titik yang berbeda."
      : "Kedua draf memilih titik dengan kata yang berbeda. Bisa jadi maksudnya sama, jadi kecocokannya belum pasti.";
  }
  return "Kecocokan kedua draf belum bisa dipastikan.";
}

/**
 * I1 (docs/dogfood/02 §5) — how many foreign/technical terms does an Indonesian
 * reader meet, and who wrote them?
 *
 *   ours  — renders the real report page and Markdown export around placeholder
 *           prose, so every hit is a string this repo owns. Fixable for $0.
 *   model — scans the prose of stored Indonesian reports. Needs a prompt change.
 *
 * It counts, it does not judge: a term missing from TERMS is invisible, and a
 * bad translation scores as clean. Zero is not proof that the report reads well.
 * The one deliberate exception on our side is the technical name kept in small
 * print under an Indonesian title.
 *
 * Offline, no provider calls.
 * Usage: npm run eval:jargon-screen [-- <file-or-dir> ...]
 */

import { renderToStaticMarkup } from "react-dom/server";
import { AnalysisReport } from "../src/components/analysis-report";
import { FAILURE_ARCHETYPES } from "../src/lib/archetypes";
import { LanguageContext } from "../src/lib/i18n/context";
import { getDictionary } from "../src/lib/i18n/dictionaries";
import { analysisToMarkdown } from "../src/lib/report-markdown";
import type { FailureAnalysis } from "../src/types/analysis";
import { loadReports, looksIndonesian } from "./report-corpus";

const TERMS = [
  "Very High", "Very Low", "High", "Medium", "Low", "Fast", "Slow", "Yes", "Maybe", "Business",
  "Single Point of Failure", "SPOF", "hinge", "engsel", "runner-up", "verdict", "pipeline",
  "restatement", "provenans", "pass", "run", "band", "draft", "stress test", "arketipe",
  "archetype", "sumbu", "unit economics", "build", "liabilitas", "likelihood", "provider", "host",
  "end state", "input", "local storage", "cold-start", "chicken-egg", "death spiral",
  "lock-in", "moat", "fraud", "trust erosion", "quality ceiling", "regulatory",
  "churn", "bottleneck", "kohort", "cohort", "counterfactual", "leverage", "kejadian ekor",
  "paparan material", "sensitif-waktu", "dashboard", "ETA", "free tier", "output", "prompt",
  "engine", "retention", "retensi", "core loop", "workflow", "framework", "insight", "launch",
];

export function countTerms(text: string): Map<string, number> {
  const out = new Map<string, number>();
  let rest = text;
  for (const term of [...TERMS].sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`(?<![\\p{L}\\d-])${term}(?![\\p{L}\\d-])`, "giu");
    const n = (rest.match(re) ?? []).length;
    if (n) out.set(term, n);
    rest = rest.replace(re, " "); // longest first, so "Very High" is not also "High"
  }
  return out;
}

const P = "Contoh kalimat isi.";
const placeholder: FailureAnalysis = {
  meta: {
    idea_input: P,
    category: "Business",
    generated_at: "2026-01-01T00:00:00.000Z",
    run: { mode: "deep", locale: "id", pass1_model: "model-a", pass2_model: "model-b", provider_host: "contoh.id", pass1_runs: 2 },
  },
  summary: `${P} ${P}`,
  assumptions: [P, P, P],
  single_point_of_failure: { component: P, confidence: "High", confidence_reason: P, explanation: P, critical_assumption_indices: [0] },
  spof_candidates: [
    { label: P, mechanism: P, verdict: "winner" },
    { label: P, mechanism: P, verdict: "rejected", reject_reason: P },
  ],
  cascade: { nodes: Array.from({ length: 4 }, () => ({ step: P, observable_signal: P })), point_of_no_return_index: 1 },
  failure_modes: { technical: [P], business: [P], security: [P], legal: [P], operations: [P], compounding_note: P },
  likelihood: { band: "High", reason: P },
  resilience_score: { technical: 35, business: 30, legal: 40, operations: 10, trust: 20 },
  stress_test: {
    items: FAILURE_ARCHETYPES.map((a, i) => ({ archetype_id: a.id, verdict: (["Yes", "Maybe", "No"] as const)[i % 3], reason: P })),
  },
  failure_velocity: { band: "Fast", reason: P },
  self_consistency: {
    runs: 2,
    spof_agreement: "High",
    reason: "Agreement High: both drafts chose the same hinge out of 3 distinct candidates, and it is the one selected.",
    candidate_spofs: [P],
  },
};

function renderPage(): string {
  const html = renderToStaticMarkup(
    <LanguageContext.Provider value={{ locale: "id", setLocale: () => {}, t: getDictionary("id") }}>
      <AnalysisReport analysis={placeholder} warnings={[]} restoredFromStorage onReset={() => {}} />
    </LanguageContext.Provider>,
  );
  return html.replace(/<[^>]+>/g, "\n");
}

function print(label: string, counts: Map<string, number>) {
  const rows = [...counts].sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((s, [, n]) => s + n, 0);
  console.log(`  ${label}: ${total}`);
  if (rows.length) console.log(`    ${rows.map(([t, n]) => `${t} ×${n}`).join(" · ")}`);
}

async function main() {
  console.log("\nJargon screen (I1) — offline, Indonesian reports only\n");
  console.log("Ours (fixable in copy):");
  print("report page", countTerms(renderPage()));
  print("Markdown export", countTerms(analysisToMarkdown(placeholder, { locale: "id" })));

  const reports = (await loadReports(process.argv.slice(2))).filter((r) => looksIndonesian(r.prose));
  console.log(`\nModel prose (needs a prompt change) — ${reports.length} stored report(s):`);
  for (const r of reports) print(r.source, countTerms(r.prose));
  console.log("\nCounts listed terms only; it cannot tell whether a translation is good.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

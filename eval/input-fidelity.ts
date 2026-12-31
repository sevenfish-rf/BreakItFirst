/**
 * I2 (docs/dogfood/02 §5) — do the numbers in a report match the idea it read?
 *
 * Two set differences per stored report:
 *   (a) invented: a number in the report that is not in the idea — a candidate
 *       for made-up precision presented as the user's own figure (critique #12)
 *   (b) ignored: a number in the idea the report never mentions — a candidate
 *       for a stated lever the analysis skipped (critique #11)
 *
 * A candidate is not a defect. Correct arithmetic on the user's figures lands in
 * (a), and an irrelevant figure lands in (b). Numbers spelled as words and
 * contradictions in meaning ("no locked-in revenue" against a prepaid model)
 * are invisible here. Zero findings is not proof of fidelity.
 *
 * Offline, no provider calls.
 * Usage: npm run eval:input-fidelity [-- <file-or-dir> ...]
 */

import assert from "node:assert/strict";
import { loadReports } from "./report-corpus";

const SCALE: Record<string, number> = {
  rb: 1e3, ribu: 1e3, k: 1e3, thousand: 1e3,
  jt: 1e6, juta: 1e6, million: 1e6, miliar: 1e9, billion: 1e9,
};

/** Numbers normalised so "Rp 175.000", "175rb" and "175,000" are one value. */
export function numbersIn(text: string): Map<string, string> {
  const out = new Map<string, string>();
  const re = /(?<![\p{L}\d#])(\d+(?:[.,:]\d+)*)(?:\s?(rb|ribu|k|thousand|jt|juta|million|miliar|billion)(?!\p{L}))?/giu;
  for (const m of text.matchAll(re)) {
    const raw = m[1];
    let key: string;
    if (/^([01]?\d|2[0-3])[.:][0-5]\d$/.test(raw) && !m[2]) {
      key = raw.replace(":", "."); // clock time, or a two-decimal figure
    } else {
      const grouped = /^\d{1,3}([.,]\d{3})+$/.test(raw);
      const value = Number(grouped ? raw.replace(/[.,]/g, "") : raw.replace(",", "."));
      if (Number.isNaN(value)) continue;
      key = String(value * (m[2] ? SCALE[m[2].toLowerCase()] : 1));
    }
    if (!out.has(key)) out.set(key, m[0].trim());
  }
  return out;
}

export function compareNumbers(idea: string, prose: string) {
  const inIdea = numbersIn(idea);
  const inReport = numbersIn(prose);
  const missing = (from: Map<string, string>, other: Map<string, string>) =>
    [...from].filter(([k]) => !other.has(k)).map(([, raw]) => raw);
  return { invented: missing(inReport, inIdea), ignored: missing(inIdea, inReport) };
}

function selfCheck() {
  // The two defects from the DapurBekal critique, in miniature.
  const r = compareNumbers(
    "Prabayar Rp 175.000/minggu, target tiba 11.30, jaminan refund jam 12.00, 3 kurir",
    "Dengan 3 kurir kapasitas hanya ~225–375 porsi/hari; refund jika lewat 12:00",
  );
  assert.deepEqual(r.invented, ["225", "375"]);
  assert.deepEqual(r.ignored, ["175.000", "11.30"]);
  assert.deepEqual(compareNumbers("Rp 175.000", "175rb per minggu"), { invented: [], ignored: [] });
}

async function main() {
  selfCheck();
  const reports = (await loadReports(process.argv.slice(2))).filter((r) => r.idea);
  console.log(`\nInput fidelity (I2) — offline · ${reports.length} report(s)\n`);
  let invented = 0;
  let ignored = 0;
  for (const r of reports) {
    const c = compareNumbers(r.idea, r.prose);
    invented += c.invented.length;
    ignored += c.ignored.length;
    console.log(`  ${r.source}`);
    console.log(`    in report, not in idea: ${c.invented.length}  ${c.invented.join(" · ")}`);
    console.log(`    in idea, not in report: ${c.ignored.length}  ${c.ignored.join(" · ")}`);
  }
  console.log(`\nTotal candidates: ${invented} possibly invented · ${ignored} possibly ignored.`);
  console.log("Candidates, not defects: arithmetic on the user's own figures also lands here.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

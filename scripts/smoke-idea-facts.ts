/**
 * Smoke test for E25: facts under the SPOF and the confidence cap (no provider).
 * Uses the real KosBersih idea and claims from the 2026-12-31 Deep runs.
 * E26: the break condition must be marked, and reported evidence is quote-checked.
 *
 * Run: npm run smoke:facts
 */

import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { runFailureAnalysisPipeline } from "../src/lib/pipeline";
import { quoteIsInIdea } from "../src/lib/premises";

const idea = `KosBersih: langganan bersih-bersih kamar kos

Pelanggan membayar Rp120.000 per bulan untuk 4 kali kunjungan, masing-masing 45 menit. Pemesanan dan pembayaran lewat WhatsApp dan QRIS.

Petugasnya pekerja lepas yang dibayar Rp20.000 per kunjungan. Satu petugas menangani 6 kamar per hari. Hanya di Yogyakarta.

Sejauh ini kami sudah mewawancarai 15 anak kos. 9 orang bilang tertarik, tapi belum ada yang membayar.`;

const stated = { claim: "Nine of 15 interviewees are interested", basis: "stated", idea_quote: "9 orang bilang tertarik, tapi belum ada yang membayar" };
const upfront = { claim: "Residents must pay upfront.", basis: "assumed" };
const text = "Wawancara kamar kos";

const base = {
  meta: { idea_input: "", category: "Business", generated_at: "" },
  summary: text,
  assumptions: Array.from({ length: 5 }, (_, i) => `${text} ${i}`),
  cascade: { nodes: Array.from({ length: 8 }, (_, i) => ({ step: `${text} ${i}`, observable_signal: text })) },
  failure_modes: { technical: [text], business: [text], security: [], legal: [], operations: [text] },
  likelihood: { band: "High", reason: text },
  resilience_score: { technical: 30, business: 40, legal: 60, operations: 35, trust: 20 },
  stress_test: { items: [{ archetype_id: "trust_erosion", verdict: "Yes", reason: text }] },
  failure_velocity: { band: "Medium", reason: text },
};

type Case = { name: string; premises: unknown; critical?: number[]; evidence?: unknown; evidenceKept?: number; confidence?: string; expect: string; assumed?: number; mentions?: RegExp };
const cases: Case[] = [
  { name: "only plan facts listed → linked assumption is added and marked", premises: [stated], critical: [1], expect: "Medium", assumed: 1, mentions: /Wawancara kamar kos 1"/ },
  { name: "break condition already reported in the idea → High stays", premises: [{ ...stated, is_break: true }], critical: [1], expect: "High", assumed: 0 },
  { name: "evidence with a real quote is kept, a fake one dropped", premises: [stated], expect: "High", assumed: 0, evidenceKept: 1,
    evidence: [{ idea_quote: "9 orang bilang tertarik, tapi belum ada yang membayar", shows: "x", does_not_show: "y" }, { idea_quote: "3 orang sudah membayar", shows: "x", does_not_show: "y" }] },
  { name: "malformed evidence never fails the run", premises: [stated], expect: "High", assumed: 0, evidence: [{ shows: 1 }] },
  { name: "every fact quoted → High stays", premises: [stated], expect: "High", assumed: 0 },
  { name: "invented fact → Medium, and the reason names it", premises: [stated, upfront], expect: "Medium", assumed: 1, mentions: /Residents must pay upfront"/ },
  { name: "fake quote → downgraded to assumption", premises: [{ ...upfront, basis: "stated", idea_quote: "Pelanggan membayar di muka" }], expect: "Medium", assumed: 1 },
  { name: "translated quote → not accepted", premises: [{ ...stated, idea_quote: "9 people said they were interested" }], expect: "Medium", assumed: 1 },
  { name: "no facts listed → Medium", premises: undefined, expect: "Medium" },
  { name: "malformed list never fails the run", premises: "nonsense", expect: "Medium" },
  { name: "Low is never raised", premises: [stated], confidence: "Low", expect: "Low", assumed: 0 },
];

async function main() {
  let current = cases[0];
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const structured = Boolean(JSON.parse(raw).response_format);
      const spof = { component: "Interview interest is untested", confidence: current.confidence ?? "High", confidence_reason: text, explanation: text, premises: current.premises, critical_assumption_indices: current.critical };
      const content = structured ? JSON.stringify({ ...base, reported_evidence: current.evidence, single_point_of_failure: spof }) : text;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ choices: [{ message: { content }, finish_reason: "stop" }] }));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
  console.info = () => undefined;
  console.warn = () => undefined;
  try {
    for (current of cases) {
      const r = await runFailureAnalysisPipeline({
        idea, category: "Business", deepAnalysis: false,
        provider: { baseUrl, apiKey: "stub", pass1Model: "stub", pass2Model: "stub" },
      });
      assert.ok(r.ok, `${current.name}: ${JSON.stringify(r)}`);
      const spof = r.analysis.single_point_of_failure;
      assert.equal(spof.confidence, current.expect, `${current.name}: ${spof.confidence_reason}`);
      assert.equal(spof.premises?.filter((p) => p.basis === "assumed").length, current.assumed, current.name);
      assert.equal(r.analysis.reported_evidence?.length, current.evidenceKept, current.name);
      if (current.mentions) assert.match(spof.confidence_reason, current.mentions);
      console.log(`  ✓ ${current.name}`);
    }
    assert.ok(quoteIsInIdea("“membayar  RP120.000 per bulan”", idea));
    assert.ok(!quoteIsInIdea("QRIS", idea), "one word is not evidence");
    assert.ok(!quoteIsInIdea("yar Rp120", idea), "must match whole words");
    console.log("  ✓ quote matching ignores case, spacing and punctuation only");
  } finally {
    server.close();
  }
  console.log("\n✅ smoke-idea-facts: all checks passed");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

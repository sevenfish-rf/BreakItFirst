/**
 * Smoke test for Deep-mode SPOF agreement (no live model provider).
 *
 * Runs the real pipeline against a local stub of an OpenAI-compatible API, so
 * the draft marker, its removal and the derived level are checked end to end.
 *
 * Run: npm run smoke:agreement
 */

import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { splitDraftWinner } from "../src/lib/agreement";
import { runFailureAnalysisPipeline } from "../src/lib/pipeline";
import { buildPass1UserMessage } from "../src/lib/prompts";

const OVERWRITE = "Weekly overwrite without human review";
const PRICING = "Flat seat price under rising token cost";
const NOISE = "Slack noise extracted as canonical truth";

type Level = "High" | "Medium" | "Low";
type Scenario = {
  name: string;
  drafts: [string, string];
  final?: string;
  claim: Level;
  candidates?: string[];
  expect: Level;
  runs?: number;
};

const draft = (winner: string) => `Draft prose.\n\nFINAL_SPOF: ${winner}`;

const scenarios: Scenario[] = [
  { name: "same winner → High", drafts: [draft(OVERWRITE), draft(`**${OVERWRITE}**`)], claim: "High", expect: "High" },
  { name: "different winners, one rejected as separate → Low even if model claims High", drafts: [draft(OVERWRITE), draft(PRICING)], claim: "High", expect: "Low" },
  { name: "different winners, model concedes Low → Low", drafts: [draft(OVERWRITE), draft(PRICING)], claim: "Low", expect: "Low" },
  // Labels from the KosBersih Deep run of 2026-12-31, which read Medium.
  { name: "KosBersih: payment vs routing → Low", drafts: [draft("Interview interest never becomes payment"), draft("Six-room daily routing assumption")], final: "Prepaid conversion fails", candidates: ["Prepaid conversion fails", "Six-room daily routing fails", "Kos-owner referrals fail"], claim: "Medium", expect: "Low" },
  { name: "possible paraphrase, nothing separates them → Medium", drafts: [draft(OVERWRITE), draft("Unreviewed auto-edits replace pages")], claim: "High", expect: "Medium" },
  { name: "marker missing → Medium", drafts: [draft(OVERWRITE), "Draft cut short"], claim: "High", expect: "Medium" },
  { name: "critique replaced the agreed winner → Medium", drafts: [draft(OVERWRITE), draft(OVERWRITE)], final: PRICING, claim: "High", expect: "Medium" },
  { name: "only one candidate considered → Medium", drafts: [draft(OVERWRITE), draft(OVERWRITE)], candidates: [OVERWRITE], claim: "High", expect: "Medium" },
  { name: "draft with only a marker counts as empty → Low", drafts: [draft(OVERWRITE), `FINAL_SPOF: ${OVERWRITE}`], claim: "High", expect: "Low", runs: 1 },
];

function report(s: Scenario) {
  const winner = s.final ?? OVERWRITE;
  const labels = s.candidates ?? [OVERWRITE, PRICING, NOISE];
  const text = "Weekly overwrite removes canonical wiki pages";
  return {
    meta: { idea_input: "", category: "SaaS", generated_at: new Date().toISOString() },
    summary: text,
    assumptions: Array.from({ length: 5 }, (_, i) => `${text} ${i}`),
    single_point_of_failure: { component: winner, confidence: "Medium", confidence_reason: text, explanation: text },
    cascade: { nodes: Array.from({ length: 8 }, (_, i) => ({ step: `${text} ${i}`, observable_signal: text })) },
    failure_modes: { technical: [text], business: [text], security: [], legal: [], operations: [text] },
    likelihood: { band: "High", reason: text },
    resilience_score: { technical: 30, business: 40, legal: 60, operations: 35, trust: 20 },
    stress_test: { items: [{ archetype_id: "trust_erosion", verdict: "Yes", reason: text }] },
    failure_velocity: { band: "Medium", reason: text },
    spof_candidates: labels.map((label) => ({
      label,
      mechanism: text,
      verdict: label === winner ? "winner" : "rejected",
      ...(label === winner ? {} : { reject_reason: text }),
    })),
    self_consistency: { runs: 2, spof_agreement: s.claim, reason: text, candidate_spofs: labels },
  };
}

async function main() {
  let scenario = scenarios[0];
  let requests: string[] = [];

  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      const body = JSON.parse(raw);
      const user: string = body.messages.at(-1).content;
      requests.push(user);
      let content = "Revised analysis prose.";
      if (body.response_format) content = JSON.stringify(report(scenario));
      else if (user.includes("Analyze this idea's failure modes"))
        // Draft A runs at 0.45, draft B at 0.7
        content = scenario.drafts[body.temperature === 0.7 ? 1 : 0];
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ choices: [{ message: { content }, finish_reason: "stop" }] }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;

  const idea = "A team wiki that rewrites its pages weekly from Slack threads.";
  const run = (deepAnalysis: boolean) =>
    runFailureAnalysisPipeline({
      idea,
      category: "SaaS",
      deepAnalysis,
      provider: { baseUrl, apiKey: "stub", pass1Model: "stub", pass2Model: "stub" },
    });

  console.info = () => undefined;
  console.warn = () => undefined;

  try {
    for (scenario of scenarios) {
      requests = [];
      const result = await run(true);
      assert.ok(result.ok, `${scenario.name}: ${JSON.stringify(result)}`);
      const sc = result.analysis.self_consistency;
      assert.equal(sc?.spof_agreement, scenario.expect, `${scenario.name}: ${sc?.reason}`);
      assert.equal(sc?.runs, scenario.runs ?? 2, scenario.name);
      assert.equal(requests.filter((r) => r.includes("FINAL_SPOF:")).length, 2,
        "marker is requested from both drafts and never reaches later passes");
      const [a, b] = scenario.drafts.map((d) => splitDraftWinner(d).winner);
      if (a && b && !scenario.runs) {
        const pass2 = requests.at(-1) ?? "";
        assert.ok(pass2.includes(`Draft A: "${a}"`) && pass2.includes(`Draft B: "${b}"`), "Pass 2 compares both winners");
      }
      console.log(`  ✓ ${scenario.name}`);
    }

    requests = [];
    const standard = await run(false);
    assert.ok(standard.ok);
    assert.equal(standard.analysis.self_consistency, undefined);
    assert.equal(requests[0], buildPass1UserMessage(idea, "SaaS", "en"));
    console.log("  ✓ standard mode prompt has no marker");

    assert.equal(splitDraftWinner("x\n**FINAL_SPOF:** `Label`").winner, "Label");
    assert.equal(splitDraftWinner("x\r\nFINAL_SPOF:").winner, undefined);
    console.log("  ✓ marker parsing tolerates markdown and empty labels");
  } finally {
    server.close();
  }
  console.log("\n✅ smoke-spof-agreement: all checks passed");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

/**
 * Shared loader for the offline reading screens (`jargon-screen`,
 * `input-fidelity`): turns whatever reports are on disk into {idea, prose}.
 *
 * Accepts raw run JSON (`{analysis}` or a bare analysis) and Markdown exports.
 * With no arguments it reads the five committed dogfood exports plus every
 * stored baseline/stability run, which are gitignored and so exist only on the
 * machine that ran them.
 */

import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { FailureAnalysis } from "../src/types/analysis";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_PATHS = [
  "docs/dogfood/1test.md",
  "docs/dogfood/1test-deepanalyst.md",
  "docs/dogfood/2test.md",
  "docs/dogfood/2test-deepanalyst.md",
  "docs/dogfood/3test-deepanalyst.md",
  "eval/baselines",
  "eval/stability",
];

export type StoredReport = { source: string; idea: string; prose: string };

/** Every string the model wrote; pipeline metadata and enums are left out. */
export function modelProse(a: FailureAnalysis): string {
  const spof = a.single_point_of_failure;
  const m = a.failure_modes;
  return [
    a.summary,
    ...a.assumptions,
    spof.component,
    spof.explanation,
    spof.confidence_reason,
    ...(a.spof_candidates ?? []).flatMap((c) => [c.label, c.mechanism, c.reject_reason ?? ""]),
    ...a.cascade.nodes.flatMap((n) => [n.step, n.observable_signal]),
    ...m.technical, ...m.business, ...m.security, ...m.legal, ...m.operations,
    m.compounding_note ?? "",
    a.likelihood.reason,
    ...a.stress_test.items.map((i) => i.reason),
    a.failure_velocity.reason,
  ].join("\n");
}

/**
 * An export mixes our labels with the model's prose. Drop what is ours: the
 * headings that are not cascade steps, `_captions_`, provenance and enum rows,
 * the score table, and the `**Label:**` in front of a value.
 */
function parseExport(md: string): { idea: string; prose: string } | null {
  if (!/^\uFEFF?# (Laporan kegagalan|Failure report)/.test(md)) return null;
  // Some committed exports had their idea block removed; keep their prose.
  const fence = /```\r?\n([\s\S]*?)\r?\n```/.exec(md);
  const prose = md
    .slice(fence ? fence.index + fence[0].length : md.indexOf("\n---"))
    .split(/\r?\n/)
    .filter((l) => !/^#{1,3} (?!\d+\. )/.test(l) && !/^_.*_$/.test(l) && !/^[|]/.test(l))
    .filter((l) => !/`/.test(l) && !/\*\*[^*]+:\*\*\s*(Very )?(High|Medium|Low|Fast|Slow|Yes|No|Maybe|\d+)$/.test(l))
    .map((l) =>
      l
        .replace(/^#{1,3} \d+\. /, "")
        .replace(/^[-\s>]*(\d+\. )?/, "")
        .replace(/\*\*[^*]+:\*\*/, "")
        .replace(/\*\*#\d+\*\*|\*\([^)]*\)\*|\*\*\[[^\]]*\]\*\*|\*(Sinyal|Signal)\*:/g, ""),
    )
    .join("\n");
  return { idea: fence?.[1] ?? "", prose };
}

async function walk(target: string): Promise<string[]> {
  const info = await stat(target).catch(() => null);
  if (!info) return [];
  if (info.isFile()) return [target];
  const out: string[] = [];
  for (const e of await readdir(target, { withFileTypes: true })) {
    out.push(...(await walk(path.join(target, e.name))));
  }
  return out.filter((f) => /\.(json|md)$/.test(f)).sort();
}

export async function loadReports(paths: string[]): Promise<StoredReport[]> {
  const targets = paths.length ? paths : DEFAULT_PATHS.map((p) => path.join(ROOT, p));
  const out: StoredReport[] = [];
  for (const file of (await Promise.all(targets.map(walk))).flat()) {
    const text = await readFile(file, "utf8");
    const source = path.relative(ROOT, file);
    if (file.endsWith(".md")) {
      const parsed = parseExport(text);
      if (parsed) out.push({ source, ...parsed });
      continue;
    }
    let a: FailureAnalysis | undefined;
    try {
      const raw = JSON.parse(text);
      a = raw.analysis ?? raw;
    } catch {
      continue;
    }
    if (typeof a?.meta?.idea_input !== "string" || !a.cascade || !a.stress_test) continue;
    out.push({ source, idea: a.meta.idea_input, prose: modelProse(a) });
  }
  return out;
}

/** Crude but sufficient: Indonesian function words outnumber English ones. */
export function looksIndonesian(text: string): boolean {
  const count = (re: RegExp) => (text.match(re) ?? []).length;
  return count(/\b(yang|dan|tidak|dengan|untuk|dari)\b/gi) > count(/\b(the|and|not|with|for|from)\b/gi);
}

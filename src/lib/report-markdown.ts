import {
  agreementReason,
  archetypeLabel,
  bandLabel,
  categoryLabel,
  domainLabel,
  modeLabel,
  velocityLabel,
  verdictLabel,
} from "@/lib/display-vocabulary";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { FailureAnalysis } from "@/types/analysis";

function esc(s: string): string {
  return s.replace(/\r\n/g, "\n").trim();
}

/**
 * Same grounding as report UI "Why this hinge":
 * linked critical assumptions, else first useful sentence of SPOF explanation.
 */
export function spofWhyHingeText(analysis: FailureAnalysis): string | null {
  const spof = analysis.single_point_of_failure;
  const idxs = spof.critical_assumption_indices ?? [];
  const linked = idxs
    .map((i) => analysis.assumptions[i])
    .filter((s): s is string => Boolean(s?.trim()));
  if (linked.length > 0) {
    return linked.slice(0, 2).join(" · ");
  }
  const sentence = spof.explanation
    ?.split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .find((s) => s.length > 24 && s.length < 220);
  return sentence?.trim() || null;
}

/**
 * Serialize a full FailureAnalysis into one Markdown document for download/share.
 * Keeps parity with major report UI sections (SPOF why-hinge, pathway likelihood, etc.).
 */
export function analysisToMarkdown(
  analysis: FailureAnalysis,
  opts?: { locale?: "en" | "id"; warnings?: string[] },
): string {
  const locale = opts?.locale ?? "en";
  const id = locale === "id";
  const t = getDictionary(locale).report;
  const a = analysis;
  const spof = a.single_point_of_failure;
  const lines: string[] = [];

  const h = (n: number, t: string) => `${"#".repeat(n)} ${t}`;
  const title = id ? "Laporan kegagalan" : "Failure report";
  const generated = id ? "Dibuat" : "Generated";

  lines.push(`# ${title}`);
  lines.push("");
  lines.push(
    `**${id ? "Kategori" : "Category"}:** ${categoryLabel(a.meta.category, locale)}  `,
  );
  lines.push(`**${generated}:** ${a.meta.generated_at}`);
  lines.push("");

  lines.push("---");
  lines.push("");

  lines.push(
    h(2, t.analysisBase),
  );
  lines.push("");
  lines.push("```");
  lines.push(esc(a.meta.idea_input));
  lines.push("```");
  lines.push("");

  lines.push(
    h(2, t.summary),
  );
  lines.push("");
  lines.push(esc(a.summary));
  lines.push("");

  lines.push(h(2, t.spof));
  lines.push("");
  if (id) {
    lines.push("_Istilah teknis: Single Point of Failure._");
    lines.push("");
  }
  lines.push(`**${esc(spof.component)}**`);
  lines.push("");
  lines.push(
    `- **${id ? "Keyakinan" : "Confidence"}:** ${bandLabel(spof.confidence, locale)}`,
  );
  lines.push(
    `- **${id ? "Alasan keyakinan" : "Confidence reason"}:** ${esc(spof.confidence_reason)}`,
  );
  lines.push("");

  const whyHinge = spofWhyHingeText(a);
  if (whyHinge) {
    lines.push(
      h(3, id ? "Kenapa titik ini" : "Why this hinge"),
    );
    lines.push("");
    lines.push(
      id
        ? "_Asumsi yang menopang titik ini — bukan risiko umum yang sudah semua orang sebut._"
        : "_Structural assumptions this SPOF depends on — not the generic risk everyone already names._",
    );
    lines.push("");
    lines.push(esc(whyHinge));
    lines.push("");
  }

  lines.push(
    h(3, id ? "Penjelasan mekanisme" : "Mechanism explanation"),
  );
  lines.push("");
  lines.push(esc(spof.explanation));
  lines.push("");

  if (
    spof.critical_assumption_indices &&
    spof.critical_assumption_indices.length > 0
  ) {
    lines.push(
      h(3, id ? "Asumsi kritis untuk titik ini" : "Critical assumptions for this SPOF"),
    );
    lines.push("");
    for (const idx of spof.critical_assumption_indices) {
      const text = a.assumptions[idx];
      if (text) lines.push(`- **#${idx + 1}** — ${esc(text)}`);
    }
    lines.push("");
  }

  if (spof.premises?.length) {
    lines.push(h(3, id ? "Dasar kesimpulan ini" : "What this conclusion rests on"));
    lines.push("");
    for (const p of spof.premises) {
      const source =
        p.basis === "stated"
          ? `${id ? "ada di idemu" : "in your idea"}: "${esc(p.idea_quote ?? "")}"`
          : id
            ? "asumsi AI, tidak ada di idemu"
            : "AI assumption, not in your idea";
      lines.push(`- ${esc(p.claim)} _(${source})_`);
    }
    lines.push("");
  }

  if (a.reported_evidence?.length) {
    lines.push(h(3, id ? "Bukti yang kamu tulis" : "Evidence you wrote"));
    lines.push("");
    for (const e of a.reported_evidence) {
      lines.push(`- "${esc(e.idea_quote)}"`);
      lines.push(`  - ${id ? "Yang terlihat" : "Shows"}: ${esc(e.shows)}`);
      lines.push(`  - ${id ? "Yang belum terbukti" : "Does not show"}: ${esc(e.does_not_show)}`);
    }
    lines.push("");
  }

  // K3 — SPOF selection margin (both modes): winner vs runners-up
  if (a.spof_candidates && a.spof_candidates.some((c) => c.verdict === "rejected")) {
    lines.push(h(3, id ? "Kenapa titik ini yang dipilih" : "Why this hinge won"));
    lines.push("");
    for (const c of a.spof_candidates) {
      const tag =
        c.verdict === "winner"
          ? id
            ? "dipilih"
            : "winner"
          : id
            ? "tidak dipilih"
            : "rejected";
      let line = `- **${esc(c.label)}** _(${tag})_ — ${esc(c.mechanism)}`;
      if (c.verdict === "rejected" && c.reject_reason) {
        line += ` ${id ? "· tidak dipilih karena:" : "· rejected:"} ${esc(c.reject_reason)}`;
      }
      lines.push(line);
    }
    lines.push("");
  }

  if (a.self_consistency) {
    const sc = a.self_consistency;
    lines.push(h(3, t.calibration));
    lines.push("");
    lines.push(
      `- **${id ? "Kecocokan" : "Agreement"}:** ${bandLabel(sc.spof_agreement, locale)}`,
    );
    lines.push(`- **${t.calibrationRuns}:** ${sc.runs}`);
    lines.push(`- **${id ? "Alasan" : "Reason"}:** ${esc(agreementReason(sc, locale))}`);
    if (sc.candidate_spofs?.length) {
      lines.push(
        `- **${id ? "Kandidat" : "Candidates"}:** ${sc.candidate_spofs.map(esc).join("; ")}`,
      );
    }
    lines.push("");
  }

  lines.push(
    h(2, id ? "Kemungkinan jalur gagal" : "Pathway likelihood"),
  );
  lines.push("");
  lines.push(
    id
      ? "_Peluang jalur kegagalan ini terjadi — bukan peluang keseluruhan perusahaan gagal._"
      : "_Chance this failure path materializes — not overall odds the company fails._",
  );
  lines.push("");
  lines.push(`- **${id ? "Tingkat" : "Band"}:** ${bandLabel(a.likelihood.band, locale)}`);
  lines.push(`- **${id ? "Alasan" : "Reason"}:** ${esc(a.likelihood.reason)}`);
  lines.push("");

  lines.push(h(2, id ? "Kecepatan kegagalan" : "Failure velocity"));
  lines.push("");
  lines.push(
    id
      ? "_Seberapa cepat jalur gagal ini cenderung terjadi._"
      : "_How quickly this failure path tends to unfold._",
  );
  lines.push("");
  lines.push(`- **${id ? "Tingkat" : "Band"}:** ${velocityLabel(a.failure_velocity.band, locale)}`);
  lines.push(
    `- **${id ? "Alasan" : "Reason"}:** ${esc(a.failure_velocity.reason)}`,
  );
  lines.push("");

  lines.push(h(2, id ? "Asumsi tersembunyi" : "Hidden assumptions"));
  lines.push("");
  a.assumptions.forEach((item, i) => {
    const crit = spof.critical_assumption_indices?.includes(i);
    lines.push(
      `${i + 1}. ${esc(item)}${crit ? (id ? " *(kritis: menopang titik paling rapuh)*" : " *(linked to SPOF)*") : ""}`,
    );
  });
  lines.push("");

  lines.push(h(2, id ? "Skor ketahanan" : "Resilience score"));
  lines.push("");
  lines.push(
    id
      ? "_0–100 kemampuan menahan jalur gagal ini — semakin rendah semakin rapuh._"
      : "_0–100 ability to absorb this failure path — lower is more fragile._",
  );
  lines.push("");
  lines.push(id ? "| Sisi | Skor |" : "| Dimension | Score |");
  lines.push("|-----------|------:|");
  for (const [k, v] of Object.entries(a.resilience_score)) {
    lines.push(`| ${domainLabel(k as keyof typeof a.resilience_score, locale)} | ${v} |`);
  }
  lines.push("");

  lines.push(h(2, id ? "Rantai kegagalan" : "Failure cascade"));
  lines.push("");
  lines.push(
    id
      ? "_Rantai sebab-akibat dari titik paling rapuh sampai kolaps — tiap langkah ada sinyal yang bisa diamati._"
      : "_Causal chain from fragile point to end state — each step includes an observable signal._",
  );
  lines.push("");
  if (
    a.cascade.point_of_no_return_index !== undefined &&
    a.cascade.point_of_no_return_index >= 0
  ) {
    lines.push(
      `- **${id ? "Titik tanpa kembali (langkah ke-)" : "Point of no return (step index)"}:** ${a.cascade.point_of_no_return_index + 1}`,
    );
    lines.push("");
  }
  a.cascade.nodes.forEach((node, i) => {
    const ponr =
      a.cascade.point_of_no_return_index === i
        ? id
          ? " **[Titik tanpa kembali]**"
          : " **[Point of no return]**"
        : "";
    lines.push(`### ${i + 1}. ${esc(node.step)}${ponr}`);
    lines.push("");
    lines.push(
      `*${id ? "Sinyal" : "Signal"}:* ${esc(node.observable_signal)}`,
    );
    lines.push("");
  });

  lines.push(h(2, t.stressTest));
  lines.push("");
  lines.push(
    id
      ? "_Pola kegagalan yang sering terjadi, diuji ke ide ini — bukan satu skor bahaya keseluruhan._"
      : "_Pattern exposure for this idea — not one overall danger score._",
  );
  lines.push("");
  for (const item of a.stress_test.items) {
    const name = archetypeLabel(item.archetype_id, locale);
    lines.push(`### ${name.title}`);
    lines.push("");
    if (name.technical) {
      lines.push(`_Istilah teknis: ${name.technical}_`);
      lines.push("");
    }
    lines.push(`- **${id ? "Hasil" : "Verdict"}:** ${verdictLabel(item.verdict, locale)}`);
    lines.push(`- **${id ? "Alasan" : "Reason"}:** ${esc(item.reason)}`);
    lines.push("");
  }

  lines.push(h(2, id ? "Mode kegagalan" : "Failure modes"));
  lines.push("");
  if (a.failure_modes.compounding_note?.trim()) {
    lines.push(
      `> **${id ? "Domain yang saling memperparah" : "Compounding domains"}:** ${esc(a.failure_modes.compounding_note)}`,
    );
    lines.push("");
  }
  for (const key of [
    "technical",
    "business",
    "security",
    "legal",
    "operations",
  ] as const) {
    const bucket = a.failure_modes[key];
    lines.push(h(3, domainLabel(key, locale)));
    lines.push("");
    if (!bucket.length) {
      lines.push(id ? "_Tidak ada item._" : "_None listed._");
    } else {
      for (const b of bucket) lines.push(`- ${esc(b)}`);
    }
    lines.push("");
  }

  if (opts?.warnings?.length) {
    lines.push(h(2, t.warnings));
    lines.push("");
    for (const w of opts.warnings) lines.push(`- ${esc(w)}`);
    lines.push("");
  }

  lines.push(`> ${t.stance}`);
  lines.push("");

  // K1 — an exported report with no model id cannot be compared to another one.
  // Kept last and labelled, so it does not read as part of the verdict.
  const run = a.meta.run;
  if (run) {
    lines.push(h(2, t.aboutRun));
    lines.push("");
    lines.push(`_${t.aboutRunHint}_`);
    lines.push("");
    lines.push(`- **${t.runMode}:** ${modeLabel(run.mode === "deep", locale)}`);
    lines.push(`- **${id ? "Bahasa" : "Language"}:** ${run.locale}`);
    lines.push(`- **${t.runModel1}:** \`${run.pass1_model}\``);
    lines.push(`- **${t.runModel2}:** \`${run.pass2_model}\``);
    lines.push(`- **${id ? "Alamat layanan model" : "Provider host"}:** \`${run.provider_host}\``);
    lines.push(`- **${id ? "Draf penalaran" : "Reasoning drafts"}:** ${run.pass1_runs}`);
    lines.push("");
  }

  lines.push("---");
  lines.push("");
  lines.push(
    `*${id ? "Diekspor dari" : "Exported from"} BreakItFirst · What Would Break This?*`,
  );
  lines.push("");

  return lines.join("\n");
}

export function downloadAnalysisMarkdown(
  analysis: FailureAnalysis,
  opts?: { locale?: "en" | "id"; warnings?: string[] },
): void {
  const md = analysisToMarkdown(analysis, opts);
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  const cat = analysis.meta.category.replace(/\s+/g, "-").toLowerCase();
  const filename = `breakitfirst-report-${cat}-${stamp}.md`;
  const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Copy full report Markdown to the clipboard (same body as download).
 * Falls back to execCommand if clipboard API is unavailable.
 */
export async function copyAnalysisMarkdown(
  analysis: FailureAnalysis,
  opts?: { locale?: "en" | "id"; warnings?: string[] },
): Promise<boolean> {
  const md = analysisToMarkdown(analysis, opts);
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(md);
      return true;
    }
  } catch {
    // fall through to legacy path
  }
  try {
    if (typeof document === "undefined") return false;
    const ta = document.createElement("textarea");
    ta.value = md;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

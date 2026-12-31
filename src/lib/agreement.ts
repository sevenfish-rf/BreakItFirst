/**
 * E22 / N8 — derive Deep-mode `spof_agreement` instead of asking the model to
 * rate itself.
 *
 * The dogfood corpus produced "High" agreement over **two candidates that were
 * paraphrases of each other** ("forced specificity from thin inputs" vs
 * "single-SPOF compression of ambiguous ideas"). High agreement over one idea
 * expressed twice is a tautology, not calibration, and the High/Medium/Low enum
 * cannot tell it apart from "two drafts examined different alternatives and
 * still converged". Today Pass 2 assigns that enum to itself.
 *
 * This module derives it from evidence instead. High requires ALL of:
 *   - both drafts named their own winner, and the two labels match;
 *   - the selected hinge is that winner;
 *   - at least two DISTINCT candidate hinges were considered.
 * The first rule is the one that measures agreement. Candidate diversity alone
 * does not: every draft lists three candidates, so counting them returned High
 * even when the drafts picked different winners.
 *
 * WHAT THIS CANNOT DO — read before trusting the enum:
 *   1. Paraphrase collapse here is LEXICAL (shared content tokens). The dogfood
 *      pair that motivated E22 shares almost no vocabulary, so this would NOT
 *      have collapsed it. Catching that needs semantic judgement — an embedding
 *      or a judge call — which is a separate, paid change.
 *   2. The spec's third component, max resilience deviation between drafts, is
 *      not derivable: Pass 2 emits one merged structured report, so there are no
 *      per-draft resilience scores to diff. Getting them means running Pass 2
 *      per draft, i.e. doubling the most expensive call.
 *   3. For the same lexical reason, two winners that do not match may still be
 *      one hinge in different words. That case is Medium ("not confirmed").
 *      It is Low when something separates them: Pass 2, shown both labels,
 *      called them different mechanisms, or the report lists one draft's winner
 *      as a rejected candidate that the other draft's winner does not match.
 * Every one of these is reported in `limits` and surfaced in the reason string,
 * so the number is never presented as more than it is.
 */

export type AgreementLevel = "High" | "Medium" | "Low";

/** Local copy of the eval harness's token overlap — kept local on purpose so
 * `src/` never imports from `eval/`. Jaccard over content tokens of 4+ chars. */
function contentTokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((t) => t.length >= 4),
  );
}

export function labelOverlap(a: string, b: string): number {
  const ta = contentTokens(a);
  const tb = contentTokens(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let shared = 0;
  for (const t of ta) if (tb.has(t)) shared += 1;
  return shared / (ta.size + tb.size - shared);
}

/** Two candidate labels this similar are treated as one claim worded twice.
 * Stricter than the eval harness's 0.25 "echo" bar: collapsing a genuinely
 * different candidate would understate diversity, which is the safer error to
 * avoid here. */
export const PARAPHRASE_MIN_OVERLAP = 0.5;

/** Group labels into paraphrase clusters (first-match clustering, order-stable). */
export function collapseParaphrases(labels: string[]): string[][] {
  const groups: string[][] = [];
  for (const label of labels) {
    const trimmed = label.trim();
    if (!trimmed) continue;
    const hit = groups.find((g) =>
      g.some((existing) => labelOverlap(existing, trimmed) >= PARAPHRASE_MIN_OVERLAP),
    );
    if (hit) hit.push(trimmed);
    else groups.push([trimmed]);
  }
  return groups;
}

/** Marker each Deep draft ends with, so its winner is read, not guessed. */
export const DRAFT_WINNER_MARKER = "FINAL_SPOF:";

const DRAFT_WINNER_LINE = /^[\s>*_`#-]*FINAL_SPOF[*_`]*\s*:(.*)$/i;

/**
 * Split a Deep Pass 1 draft into its prose and the winner it declared. The
 * marker line is removed so later passes see the same prose shape as before.
 * `winner` is undefined when the draft was cut short or ignored the marker.
 */
export function splitDraftWinner(draft: string): {
  prose: string;
  winner?: string;
} {
  let winner: string | undefined;
  const kept = draft.split(/\r?\n/).filter((line) => {
    const match = DRAFT_WINNER_LINE.exec(line);
    if (!match) return true;
    const label = match[1].replace(/^[\s*_`"“<]+|[\s*_`"”>.]+$/g, "");
    if (label) winner = label;
    return false;
  });
  return { prose: kept.join("\n").trim(), winner };
}

export type AgreementDerivation = {
  level: AgreementLevel;
  /** Distinct candidate hinges after paraphrase collapse — the gating number. */
  distinctCandidates: number;
  /** Candidate labels seen before collapse. */
  rawCandidates: number;
  /** Clusters with more than one member: the same claim worded twice. */
  paraphraseGroups: string[][];
  /** Do the two drafts' own winners match? Null when either one is unknown. */
  draftsMatch: boolean | null;
  /** Is the selected hinge one of the drafts' own winners? */
  winnerTraceable: boolean;
  /** Pipeline-authored prose for `self_consistency.reason`. */
  reason: string;
  /** What this derivation could not measure. Always non-empty. */
  limits: string[];
};

export function deriveSpofAgreement(params: {
  /** Candidates Pass 2 reported across drafts (`self_consistency.candidate_spofs`). */
  candidateSpofs: string[];
  /** Top-level `spof_candidates` labels (E23), any verdict. */
  spofCandidateLabels: string[];
  winnerComponent: string;
  /** The winner each Pass 1 draft declared for itself, in draft order. */
  draftWinners: (string | undefined)[];
  /** Number of Pass 1 drafts that actually completed. */
  runs: number;
  /** `spof_candidates` labels the final report rejected as separate hinges. */
  rejectedLabels?: string[];
  /** Pass 2's comparison of the two draft winners. Can lower the level, never raise it. */
  modelClaim?: AgreementLevel;
}): AgreementDerivation {
  const { candidateSpofs, spofCandidateLabels, winnerComponent, draftWinners, runs, rejectedLabels = [], modelClaim } = params;

  const pool = [...candidateSpofs, ...spofCandidateLabels].map((s) => s.trim()).filter(Boolean);
  const groups = collapseParaphrases(pool);
  const distinctCandidates = groups.length;
  const paraphraseGroups = groups.filter((g) => g.length > 1);
  const sameHinge = (a: string, b: string) =>
    a.trim().toLowerCase() === b.trim().toLowerCase() ||
    labelOverlap(a, b) >= PARAPHRASE_MIN_OVERLAP;
  const [winnerA, winnerB] = draftWinners.map((w) => w?.trim() || undefined);
  const draftsMatch =
    winnerA && winnerB ? sameHinge(winnerA, winnerB) : null;
  const isSeparateCandidate = (own?: string, other?: string) =>
    Boolean(own && other) &&
    rejectedLabels.some((r) => sameHinge(r, own!) && !sameHinge(r, other!));
  const separated =
    isSeparateCandidate(winnerA, winnerB) || isSeparateCandidate(winnerB, winnerA);
  const winnerTraceable = [winnerA, winnerB].some(
    (w) => w !== undefined && sameHinge(w, winnerComponent),
  );

  const limits = [
    "paraphrase detection is lexical, so two candidates that mean the same thing in different words still count as two",
    "no per-draft resilience scores exist to diff (Pass 2 emits one merged report)",
  ];

  let level: AgreementLevel;
  let why: string;
  if (runs < 2) {
    level = "Low";
    why =
      "only one reasoning draft completed, so agreement was not measured — read this as unmeasured, not as disagreement";
  } else if (draftsMatch === null) {
    level = "Medium";
    why =
      "at least one draft did not state its own winning hinge, so the drafts could not be compared";
  } else if (!draftsMatch) {
    const picks = `the drafts chose different hinges ("${winnerA}" and "${winnerB}")`;
    if (modelClaim === "Low" || separated) {
      level = "Low";
      why = picks;
    } else {
      level = "Medium";
      why = `${picks}; they may describe one failure in different words, so agreement is not confirmed`;
    }
  } else if (distinctCandidates <= 1) {
    level = "Medium";
    why = `${runs} drafts produced ${distinctCandidates} distinct candidate hinge after collapsing paraphrases, so convergence is not independent evidence`;
  } else if (!winnerTraceable) {
    level = "Medium";
    why = `both drafts chose "${winnerA}", but the final hinge is worded differently or was replaced during critique`;
  } else {
    level = "High";
    why = `both drafts chose the same hinge out of ${distinctCandidates} distinct candidates, and it is the one selected`;
  }

  const claimNote =
    modelClaim && modelClaim !== level
      ? ` Pass 2 rated its own agreement ${modelClaim}; this figure is derived from the candidates instead.`
      : "";

  return {
    level,
    distinctCandidates,
    rawCandidates: pool.length,
    paraphraseGroups,
    draftsMatch,
    winnerTraceable,
    reason: `Agreement ${level}: ${why}.${claimNote}`,
    limits,
  };
}

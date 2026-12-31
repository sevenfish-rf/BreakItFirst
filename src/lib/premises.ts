/**
 * E25 — which facts does the main conclusion rest on, and did the user say them?
 *
 * On a real Deep run the engine turned "pays Rp120,000 per month" into "must pay
 * upfront" and built the whole report on it. Prompt rules make that rarer; this
 * module makes it visible when it still happens. Pass 2 lists the facts behind
 * the SPOF, each with a verbatim quote from the idea, and we check the quote
 * against the submitted text. A fact without a real quote is an assumption,
 * whatever the model called it.
 *
 * LIMIT: this proves the quoted words are in the idea, not that they support the
 * claim. A true quote attached to an overreaching claim still passes, which is
 * why both are shown to the reader side by side.
 */

import type { ReportedEvidence, SpofPremise } from "@/types/analysis";

const MIN_QUOTE_WORDS = 2;

function words(text: string): string[] {
  return text.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

/** True when the quote's words appear in the idea, contiguous and in order. */
export function quoteIsInIdea(quote: string, idea: string): boolean {
  const q = words(quote);
  return (
    q.length >= MIN_QUOTE_WORDS &&
    ` ${words(idea).join(" ")} `.includes(` ${q.join(" ")} `)
  );
}

/**
 * Check every quote. Then make sure the list also covers what makes the SPOF
 * fail: on a real run it held only true facts about the plan, while the failure
 * itself was assumed and went unmarked. If Pass 2 marked no break condition, the
 * assumptions it linked to the SPOF stand in for it.
 */
export function verifyPremises(
  premises: SpofPremise[],
  idea: string,
  linkedAssumptions: string[] = [],
): SpofPremise[] {
  const checked = premises.map(
    ({ claim, basis, idea_quote, is_break }): SpofPremise => ({
      claim,
      ...(basis === "stated" && idea_quote && quoteIsInIdea(idea_quote, idea)
        ? { basis, idea_quote }
        : { basis: "assumed" }),
      ...(is_break ? { is_break } : {}),
    }),
  );
  if (checked.some((p) => p.is_break || p.basis === "assumed")) return checked;
  return [
    ...checked,
    ...linkedAssumptions.map(
      (claim): SpofPremise => ({ claim, basis: "assumed", is_break: true }),
    ),
  ];
}

/** Keep only evidence whose quote is really in the idea. */
export function verifyEvidence(
  evidence: ReportedEvidence[],
  idea: string,
): ReportedEvidence[] {
  return evidence.filter((e) => quoteIsInIdea(e.idea_quote, idea));
}

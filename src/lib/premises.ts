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

import type { SpofPremise } from "@/types/analysis";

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

export function verifyPremises(
  premises: SpofPremise[],
  idea: string,
): SpofPremise[] {
  return premises.map(({ claim, basis, idea_quote }) =>
    basis === "stated" && idea_quote && quoteIsInIdea(idea_quote, idea)
      ? { claim, basis, idea_quote }
      : { claim, basis: "assumed" },
  );
}

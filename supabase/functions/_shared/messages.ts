// Prompt, answer check and template fallback for the match messages (no I/O, so it's unit-tested).
import type { FruitAttributes, FruitPreferences, FruitType } from "./generateFruit.ts";
import type { Match, WeightedScore } from "./score.ts";

export interface MatchMessages {
  toNewcomer: {
    intro: string;
    matches: { candidateId: string; mutualPercent: number; why: string }[];
  };
  toMatches: { candidateId: string; mutualPercent: number; message: string }[];
}

export type FallbackReason = "no_matches" | "no_api_key" | "llm_failed";

export interface WrittenMessages extends MatchMessages {
  source: "llm" | "fallback";
  attempts: number; // LLM calls made
  fallbackReason?: FallbackReason;
}

export interface MessageInput {
  newcomer: {
    type: FruitType;
    attributes: FruitAttributes;
    said: { attributes: string; preferences: string };
  };
  matches: Match[];
  candidateAttributes: Record<string, FruitAttributes>; // by candidate id
}

export const toPercent = (score: number) => Math.round(score * 100);

const otherType = (type: FruitType): FruitType => (type === "apple" ? "orange" : "apple");

// No raw sub-scores, so the only numbers the LLM can quote are the mutual percentages.
function describe(d: WeightedScore) {
  const met =
    d.actual === null || d.actual === undefined ? "unknown"
    : d.score === 1 ? "yes"
    : d.score === 0 ? "no"
    : "partly";
  return { preference: d.preference, wanted: d.wanted, actual: d.actual, met, importance: d.tier };
}

const SYSTEM = `You are the matchmaker of a dating app for fruit: apples date oranges.
Write short, warm, playful messages telling fruits about their matches.

Rules:
- Use only the facts in the data. Never invent attributes, preferences or scores.
- The only numbers you may write are the mutualPercent values, exactly as given, written like "87%".
  Describe sizes and weights in words ("a little small for you"), never as numbers.
- Include every match exactly once in each list, with its exact candidateId and mutualPercent.
- Explain each match with the preferences that were met, and be honest about any that weren't.
  importance "must" means non-negotiable; "dontMind" means it didn't matter to that fruit.
- toNewcomer.intro: under 40 words, and don't compare the matches' scores (no "tied", "closest", "best");
  the scores are shown next to each match. Each why: under 35 words, written to the new fruit.
- Each toMatches message: under 50 words, written to that match, about the new fruit that just arrived.`;

/** System and user prompt for one arrival. */
export function buildPrompt(input: MessageInput): { system: string; prompt: string } {
  const data = {
    newcomer: {
      type: input.newcomer.type,
      attributes: input.newcomer.attributes,
      inTheirOwnWords: input.newcomer.said,
    },
    matches: input.matches.map((m) => ({
      candidateId: m.candidateId,
      mutualPercent: toPercent(m.mutual),
      candidate: { type: otherType(input.newcomer.type), attributes: input.candidateAttributes[m.candidateId] },
      whatTheNewcomerWanted: m.newcomerSide.details.map(describe),
      whatTheCandidateWanted: m.candidateSide.details.map(describe),
    })),
  };
  return {
    system: SYSTEM,
    prompt: `A new ${input.newcomer.type} just arrived. Here are its top matches:\n\n${JSON.stringify(data, null, 2)}`,
  };
}

const percentsIn = (text: string) =>
  [...text.matchAll(/(\d+(?:\.\d+)?)\s*(?:%|percent\b)/gi)].map((m) => Number(m[1]));

// Returns the problems found; empty means the answer matches the real scores.
export function checkFaithful(messages: MatchMessages, matches: Match[]): string[] {
  const problems: string[] = [];
  const real = new Map(matches.map((m) => [m.candidateId, toPercent(m.mutual)]));

  const checkList = (list: string, items: { candidateId: string; mutualPercent: number; text: string }[]) => {
    const seen = new Set<string>();
    for (const item of items) {
      const percent = real.get(item.candidateId);
      if (percent === undefined) {
        problems.push(`${list}: unknown fruit ${item.candidateId}`);
        continue;
      }
      if (seen.has(item.candidateId)) problems.push(`${list}: ${item.candidateId} appears twice`);
      seen.add(item.candidateId);
      if (item.mutualPercent !== percent) {
        problems.push(`${list}: ${item.candidateId} is ${item.mutualPercent}%, real score is ${percent}%`);
      }
      for (const p of percentsIn(item.text)) {
        if (p !== percent) problems.push(`${list}: ${item.candidateId}'s text says ${p}%, real score is ${percent}%`);
      }
    }
    for (const id of real.keys()) if (!seen.has(id)) problems.push(`${list}: missing ${id}`);
  };

  checkList("toNewcomer", messages.toNewcomer.matches.map((m) => ({ ...m, text: m.why })));
  checkList("toMatches", messages.toMatches.map((m) => ({ ...m, text: m.message })));
  const allowed = new Set(real.values());
  for (const p of percentsIn(messages.toNewcomer.intro)) {
    if (!allowed.has(p)) problems.push(`intro says ${p}%, which is not one of the real scores`);
  }
  return problems;
}

function label(preference: keyof FruitPreferences, wanted: unknown): string {
  switch (preference) {
    case "size": return "size";
    case "weight": return "weight";
    case "shineFactor": return "shine";
    case "hasStem": return wanted ? "a stem" : "no stem";
    case "hasLeaf": return wanted ? "a leaf" : "no leaf";
    case "hasWorm": return wanted ? "a worm" : "no worm";
    case "hasChemicals": return wanted ? "chemicals being fine" : "no chemicals";
  }
}

// e.g. "Ticks: no worm, size. Not quite: shine."
function summary(details: WeightedScore[]): string {
  const counted = details.filter((d) => d.tier !== "dontMind");
  const ticks = counted.filter((d) => d.score === 1).map((d) => label(d.preference, d.wanted));
  const misses = counted.filter((d) => d.score < 1).map((d) => label(d.preference, d.wanted));
  return [ticks.length ? `Ticks: ${ticks.join(", ")}.` : "", misses.length ? `Not quite: ${misses.join(", ")}.` : ""]
    .filter(Boolean)
    .join(" ");
}

export function fallbackMessages(input: MessageInput): MatchMessages {
  const { type } = input.newcomer;
  const other = otherType(type);
  const n = input.matches.length;
  const intro = n === 0
    ? `Welcome, ${type}! No good ${other} matches yet, but we'll keep looking.`
    : `Welcome, ${type}! We found ${n} ${other} match${n === 1 ? "" : "es"} for you.`;
  return {
    toNewcomer: {
      intro,
      matches: input.matches.map((m) => ({
        candidateId: m.candidateId,
        mutualPercent: toPercent(m.mutual),
        why: `${toPercent(m.mutual)}% match. ${summary(m.newcomerSide.details)}`.trim(),
      })),
    },
    toMatches: input.matches.map((m) => ({
      candidateId: m.candidateId,
      mutualPercent: toPercent(m.mutual),
      message: `A new ${type} just arrived and you're one of its top matches (${toPercent(m.mutual)}%). ${
        summary(m.candidateSide.details)
      }`.trim(),
    })),
  };
}

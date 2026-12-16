// Matching. No I/O, so it runs in the edge functions (Deno) and in the tests (Node).
import type {
  FruitAttributes,
  FruitPreferences,
  NumberRange,
  ShineFactor,
} from "./generateFruit.ts";
import { type Importance, type Tier, TIER_WEIGHTS } from "./importance.ts";

export type PreferenceKey = keyof FruitPreferences;

export interface PreferenceScore {
  preference: PreferenceKey;
  wanted: FruitPreferences[PreferenceKey];
  actual: FruitAttributes[PreferenceKey];
  score: number;
}

export interface WeightedScore extends PreferenceScore {
  tier: Tier;
}

export interface DirectionScore {
  score: number;
  details: WeightedScore[];
}

export interface Profile {
  attributes: FruitAttributes;
  preferences: FruitPreferences;
  importance?: Importance; // missing tier = "normal"
}

export interface Candidate extends Profile {
  id: string;
  picks?: number; // top-3 lists it's already in; only breaks ties
}

export interface Match {
  candidateId: string;
  newcomerSide: DirectionScore; // candidate vs what the newcomer wants
  candidateSide: DirectionScore; // newcomer vs what the candidate wants
  mutual: number;
}

export const TOP_N = 3;

// Credit drops to 0 one standard deviation outside the range (mirrors the generator's std devs).
export const DECAY = { size: 2, weight: 50 } as const;

export const UNKNOWN = 0.5;

const SHINE_LEVELS: ShineFactor[] = ["dull", "neutral", "shiny", "extraShiny"];

export function scorePreference(
  preference: PreferenceKey,
  wanted: FruitPreferences[PreferenceKey],
  attributes: FruitAttributes,
): PreferenceScore {
  const actual = attributes[preference];
  const result = (score: number): PreferenceScore => ({ preference, wanted, actual, score });

  if (actual === null || actual === undefined) return result(UNKNOWN);

  switch (preference) {
    case "size":
    case "weight": {
      const { min, max } = wanted as NumberRange;
      const value = actual as number;
      const distance =
        min !== undefined && value < min ? min - value
        : max !== undefined && value > max ? value - max
        : 0;
      return result(Math.max(0, 1 - distance / DECAY[preference]));
    }
    case "shineFactor": {
      // Each step away from an acceptable level costs half.
      const acceptable = Array.isArray(wanted) ? wanted : [wanted as ShineFactor];
      const index = SHINE_LEVELS.indexOf(actual as ShineFactor);
      const steps = Math.min(...acceptable.map((s) => Math.abs(SHINE_LEVELS.indexOf(s) - index)));
      return result(Math.max(0, 1 - steps / 2));
    }
    default:
      return result(actual === wanted ? 1 : 0);
  }
}

// Weighted by tier. No preferences (or only "doesn't mind") scores 1.
export function scoreDirection(
  preferences: FruitPreferences,
  attributes: FruitAttributes,
  importance: Importance = {},
): DirectionScore {
  const details = (Object.keys(preferences) as PreferenceKey[])
    .filter((key) => preferences[key] !== undefined)
    .map((key): WeightedScore => ({
      ...scorePreference(key, preferences[key], attributes),
      tier: importance[key] ?? "normal",
    }));

  const totalWeight = details.reduce((sum, d) => sum + TIER_WEIGHTS[d.tier], 0);
  if (totalWeight === 0) return { score: 1, details };

  const weighted = details.reduce((sum, d) => sum + d.score * TIER_WEIGHTS[d.tier], 0);
  return { score: weighted / totalWeight, details };
}

// Harmonic mean: one-sided matches score low.
export function mutualScore(a: number, b: number): number {
  return a + b === 0 ? 0 : (2 * a * b) / (a + b);
}

// Unknown values score 0.5, so they don't break a "must".
export function breaksMust(
  preferences: FruitPreferences,
  importance: Importance,
  attributes: FruitAttributes,
): boolean {
  return (Object.keys(importance) as PreferenceKey[]).some(
    (key) =>
      importance[key] === "must" &&
      preferences[key] !== undefined &&
      scorePreference(key, preferences[key], attributes).score === 0,
  );
}

const weakerSide = (m: Match) => Math.min(m.newcomerSide.score, m.candidateSide.score);

// Treat float noise as a tie.
const higherFirst = (a: number, b: number) => (Math.abs(a - b) < 1e-9 ? 0 : b - a);

// Ties: happier weaker side, then the less-picked candidate, then id.
export function rankCandidates(newcomer: Profile, candidates: Candidate[]): Match[] {
  const mine = newcomer.importance ?? {};
  const picks = new Map(candidates.map((c) => [c.id, c.picks ?? 0]));
  return candidates
    .filter((c) =>
      !breaksMust(newcomer.preferences, mine, c.attributes) &&
      !breaksMust(c.preferences, c.importance ?? {}, newcomer.attributes)
    )
    .map((c) => {
      const newcomerSide = scoreDirection(newcomer.preferences, c.attributes, mine);
      const candidateSide = scoreDirection(c.preferences, newcomer.attributes, c.importance);
      return {
        candidateId: c.id,
        newcomerSide,
        candidateSide,
        mutual: mutualScore(newcomerSide.score, candidateSide.score),
      };
    })
    .sort((a, b) =>
      higherFirst(a.mutual, b.mutual) ||
      higherFirst(weakerSide(a), weakerSide(b)) ||
      (picks.get(a.candidateId) ?? 0) - (picks.get(b.candidateId) ?? 0) ||
      a.candidateId.localeCompare(b.candidateId)
    );
}

export function pickTopMatches(ranking: Match[], n: number): Match[] {
  return ranking.filter((m) => m.mutual > 0).slice(0, n);
}

// Dashboard only below this point.

// Strict count: only full credit is a met wish, and "doesn't mind" isn't a wish.
export function countWishes(details: WeightedScore[]): { met: number; total: number } {
  const wishes = details.filter((d) => d.tier !== "dontMind");
  return { met: wishes.filter((d) => d.score === 1).length, total: wishes.length };
}

export const HAPPY_SHARE = 0.75;

export function isHappy(details: WeightedScore[]): boolean {
  const { met, total } = countWishes(details);
  return total === 0 || met / total >= HAPPY_SHARE;
}

export interface BasketBaseline {
  basketSize: number;
  mutual: number;
  wishesMet: number;
  wishesTotal: number;
  bothHappy: number;
  oneSided: number;
  bothUnhappy: number;
}

// Expected result of a random pick: the average over the whole basket, "must" breakers included.
export function basketBaseline(newcomer: Profile, candidates: Candidate[]): BasketBaseline | null {
  const n = candidates.length;
  if (n === 0) return null;

  const sum = { mutual: 0, wishesMet: 0, wishesTotal: 0, bothHappy: 0, oneSided: 0, bothUnhappy: 0 };
  for (const c of candidates) {
    const mine = scoreDirection(newcomer.preferences, c.attributes, newcomer.importance);
    const theirs = scoreDirection(c.preferences, newcomer.attributes, c.importance);
    const myWishes = countWishes(mine.details);
    const theirWishes = countWishes(theirs.details);
    const happy = Number(isHappy(mine.details)) + Number(isHappy(theirs.details));

    sum.mutual += mutualScore(mine.score, theirs.score);
    sum.wishesMet += myWishes.met + theirWishes.met;
    sum.wishesTotal += myWishes.total + theirWishes.total;
    sum[happy === 2 ? "bothHappy" : happy === 1 ? "oneSided" : "bothUnhappy"] += 1;
  }

  return {
    basketSize: n,
    mutual: sum.mutual / n,
    wishesMet: sum.wishesMet / n,
    wishesTotal: sum.wishesTotal / n,
    bothHappy: sum.bothHappy / n,
    oneSided: sum.oneSided / n,
    bothUnhappy: sum.bothUnhappy / n,
  };
}

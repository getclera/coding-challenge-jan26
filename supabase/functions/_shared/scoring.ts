import type {
  Fruit,
  FruitPreferences,
  NumberRange,
  ShineFactor,
} from "./generateFruit.ts";

export interface FruitRecord extends Fruit {
  id: string;
}

export interface RankedMatch {
  id: string;
  seekerToCandidate: number;
  candidateToSeeker: number;
  mutualScore: number;
}

export function scoreNumericRange(
  value: number | null,
  range: NumberRange
): number {
  if (value === null) return 0.5;

  const { min, max } = range;

  if (min !== undefined && max !== undefined) {
    if (value >= min && value <= max) return 1.0;
    const dist = value < min ? min - value : value - max;
    const span = max - min || 1;
    return Math.max(0, 1.0 - dist / span);
  }

  if (min !== undefined) {
    if (value >= min) return 1.0;
    return Math.max(0, 1.0 - (min - value) / min);
  }

  if (max !== undefined) {
    if (value <= max) return 1.0;
    return Math.max(0, 1.0 - (value - max) / max);
  }

  return 1.0;
}

export function scoreBooleanMatch(
  value: boolean | null,
  preference: boolean
): number {
  if (value === null) return 0.5;
  return value === preference ? 1.0 : 0.0;
}

export function scoreShineMatch(
  value: ShineFactor | null,
  preference: ShineFactor | ShineFactor[]
): number {
  if (value === null) return 0.5;
  const acceptable = Array.isArray(preference) ? preference : [preference];
  return acceptable.includes(value) ? 1.0 : 0.0;
}

export function scoreOneDirection(seeker: Fruit, candidate: Fruit): number {
  const prefs = seeker.preferences;
  const attrs = candidate.attributes;
  const scores: { score: number; weight: number }[] = [];

  if (prefs.size !== undefined) {
    scores.push({ score: scoreNumericRange(attrs.size, prefs.size), weight: 1 });
  }
  if (prefs.weight !== undefined) {
    scores.push({
      score: scoreNumericRange(attrs.weight, prefs.weight),
      weight: 1,
    });
  }
  if (prefs.hasStem !== undefined) {
    scores.push({
      score: scoreBooleanMatch(attrs.hasStem, prefs.hasStem),
      weight: 1,
    });
  }
  if (prefs.hasLeaf !== undefined) {
    scores.push({
      score: scoreBooleanMatch(attrs.hasLeaf, prefs.hasLeaf),
      weight: 1,
    });
  }
  if (prefs.hasWorm !== undefined) {
    scores.push({
      score: scoreBooleanMatch(attrs.hasWorm, prefs.hasWorm),
      weight: 2,
    });
  }
  if (prefs.shineFactor !== undefined) {
    scores.push({
      score: scoreShineMatch(attrs.shineFactor, prefs.shineFactor),
      weight: 1,
    });
  }
  if (prefs.hasChemicals !== undefined) {
    scores.push({
      score: scoreBooleanMatch(attrs.hasChemicals, prefs.hasChemicals),
      weight: 1,
    });
  }

  if (scores.length === 0) return 1.0;

  const totalWeight = scores.reduce((sum, s) => sum + s.weight, 0);
  const weightedSum = scores.reduce((sum, s) => sum + s.score * s.weight, 0);
  return weightedSum / totalWeight;
}

export function scoreMutual(a: number, b: number): number {
  return Math.sqrt(a * b);
}

export function rankCandidates(
  seeker: Fruit,
  candidates: FruitRecord[],
  topN: number = 3
): RankedMatch[] {
  const scored = candidates.map((candidate) => {
    const seekerToCandidate = scoreOneDirection(seeker, candidate);
    const candidateToSeeker = scoreOneDirection(candidate, seeker);
    return {
      id: candidate.id,
      seekerToCandidate,
      candidateToSeeker,
      mutualScore: scoreMutual(seekerToCandidate, candidateToSeeker),
    };
  });

  scored.sort((a, b) => b.mutualScore - a.mutualScore);
  return scored.slice(0, topN);
}

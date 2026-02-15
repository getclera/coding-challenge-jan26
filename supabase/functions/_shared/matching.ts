import type { Fruit, FruitAttributes, FruitPreferences } from "./generateFruit.ts";
import type Surreal from "npm:surrealdb@^1.0.0";

export interface CompatibilityScore {
  score: number;
  breakdown: {
    matched: number;
    total: number;
    mismatched: string[];
  };
}

export interface MatchResult {
  candidate: Fruit & { id: string };
  newToMatchedScore: CompatibilityScore;
  matchedToNewScore: CompatibilityScore;
  mutualScore: number;
}

export function calculateCompatibility(
  candidateAttributes: FruitAttributes,
  seekerPreferences: FruitPreferences
): CompatibilityScore {
  const checks: { passed: boolean; key: string }[] = [];

  if (seekerPreferences.size) {
    const { min, max } = seekerPreferences.size;
    const size = candidateAttributes.size;

    if (size !== null) {
      const sizeOk =
        (min === undefined || size >= min) &&
        (max === undefined || size <= max);
      checks.push({ passed: sizeOk, key: 'size' });
    } else {
      checks.push({ passed: false, key: 'size (unknown)' });
    }
  }

  if (seekerPreferences.weight) {
    const { min, max } = seekerPreferences.weight;
    const weight = candidateAttributes.weight;

    if (weight !== null) {
      const weightOk =
        (min === undefined || weight >= min) &&
        (max === undefined || weight <= max);
      checks.push({ passed: weightOk, key: 'weight' });
    } else {
      checks.push({ passed: false, key: 'weight (unknown)' });
    }
  }

  const booleanFields: Array<keyof Pick<FruitAttributes, 'hasStem' | 'hasLeaf' | 'hasWorm' | 'hasChemicals'>> =
    ['hasStem', 'hasLeaf', 'hasWorm', 'hasChemicals'];

  for (const field of booleanFields) {
    if (seekerPreferences[field] !== undefined) {
      const attrValue = candidateAttributes[field];
      if (attrValue !== null) {
        checks.push({
          passed: attrValue === seekerPreferences[field],
          key: field
        });
      } else {
        checks.push({ passed: false, key: `${field} (unknown)` });
      }
    }
  }

  if (seekerPreferences.shineFactor) {
    const shine = candidateAttributes.shineFactor;
    if (shine !== null) {
      const acceptable = Array.isArray(seekerPreferences.shineFactor)
        ? seekerPreferences.shineFactor
        : [seekerPreferences.shineFactor];
      checks.push({
        passed: acceptable.includes(shine),
        key: 'shineFactor'
      });
    } else {
      checks.push({ passed: false, key: 'shineFactor (unknown)' });
    }
  }

  const totalPreferences = checks.length;
  const matchedPreferences = checks.filter(c => c.passed).length;
  const score = totalPreferences > 0
    ? Math.round((matchedPreferences / totalPreferences) * 100)
    : 100;

  const mismatched = checks.filter(c => !c.passed).map(c => c.key);

  return {
    score,
    breakdown: {
      matched: matchedPreferences,
      total: totalPreferences,
      mismatched
    }
  };
}

export function calculateMutualScore(scoreA: number, scoreB: number): number {
  if (scoreA === 0 || scoreB === 0) return 0;
  return Math.round((2 * scoreA * scoreB) / (scoreA + scoreB));
}

export async function findTopMatches(
  db: Surreal,
  newFruit: Fruit & { id: string },
  topN = 5
): Promise<MatchResult[]> {
  const oppositeType = newFruit.type === "apple" ? "orange" : "apple";

  const result = await db.query<[Array<Fruit & { id: string }>]>(
    `SELECT * FROM fruits WHERE type = $type`,
    { type: oppositeType }
  );

  const candidates = result[0] || [];

  const scored: MatchResult[] = candidates.map((candidate: Fruit & { id: string }) => {
    const newToMatchedScore = calculateCompatibility(
      candidate.attributes,
      newFruit.preferences
    );
    const matchedToNewScore = calculateCompatibility(
      newFruit.attributes,
      candidate.preferences
    );
    const mutualScore = calculateMutualScore(
      newToMatchedScore.score,
      matchedToNewScore.score
    );

    return {
      candidate,
      newToMatchedScore,
      matchedToNewScore,
      mutualScore,
    };
  });

  return scored
    .sort((a, b) => b.mutualScore - a.mutualScore)
    .slice(0, topN);
}

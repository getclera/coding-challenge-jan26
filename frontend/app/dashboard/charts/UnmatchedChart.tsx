import type { UnmatchedData } from "../loader";
import type { FruitAttributes, FruitPreferences, ShineFactor } from "@/lib/surrealdb";
import { UNMATCHED_ANALYSIS } from "@/lib/constants";

/**
 * Unmatched / Hardest to Match Analysis
 * 
 * Shows which fruits haven't been matched and identifies common traits.
 */

interface Props {
  unmatched: UnmatchedData;
  totalApples: number;
  totalOranges: number;
}

/** Identify traits that might make a fruit hard to match */
function getDifficultTraits(
  attrs: FruitAttributes,
  prefs: FruitPreferences
): string[] {
  const traits: string[] = [];

  // Extreme attributes
  if (attrs.size !== null && (attrs.size < UNMATCHED_ANALYSIS.UNUSUAL_SIZE_MIN || attrs.size > UNMATCHED_ANALYSIS.UNUSUAL_SIZE_MAX))
    traits.push("Unusual size");
  if (attrs.weight !== null && (attrs.weight < UNMATCHED_ANALYSIS.UNUSUAL_WEIGHT_MIN || attrs.weight > UNMATCHED_ANALYSIS.UNUSUAL_WEIGHT_MAX))
    traits.push("Unusual weight");
  if (attrs.hasWorm === true) traits.push("Has worm");
  if (attrs.hasChemicals === true) traits.push("Has chemicals");
  if (attrs.shineFactor === "dull") traits.push("Dull shine");

  // Strict preferences
  const prefCount = Object.keys(prefs).length;
  if (prefCount >= UNMATCHED_ANALYSIS.PICKY_PREFERENCE_COUNT)
    traits.push(`Very picky (${UNMATCHED_ANALYSIS.PICKY_PREFERENCE_COUNT}+ preferences)`);

  if (prefs.size?.min !== undefined && prefs.size?.max !== undefined) {
    const range = prefs.size.max - prefs.size.min;
    if (range < UNMATCHED_ANALYSIS.NARROW_SIZE_RANGE) traits.push("Narrow size range");
  }

  if (prefs.weight?.min !== undefined && prefs.weight?.max !== undefined) {
    const range = prefs.weight.max - prefs.weight.min;
    if (range < UNMATCHED_ANALYSIS.NARROW_WEIGHT_RANGE) traits.push("Narrow weight range");
  }

  return traits;
}

/** Count how often each trait appears across unmatched fruits */
function getTraitFrequency(
  fruits: { attributes: FruitAttributes; preferences: FruitPreferences }[]
): { trait: string; count: number }[] {
  const freq: Record<string, number> = {};

  for (const fruit of fruits) {
    const traits = getDifficultTraits(fruit.attributes, fruit.preferences);
    for (const trait of traits) {
      freq[trait] = (freq[trait] || 0) + 1;
    }
  }

  return Object.entries(freq)
    .map(([trait, count]) => ({ trait, count }))
    .sort((a, b) => b.count - a.count);
}

export function UnmatchedChart({ unmatched, totalApples, totalOranges }: Props) {
  const totalUnmatched = unmatched.apples.length + unmatched.oranges.length;
  const totalFruits = totalApples + totalOranges;

  const allUnmatched = [
    ...unmatched.apples.map((a) => ({
      attributes: a.attributes,
      preferences: a.preferences,
    })),
    ...unmatched.oranges.map((o) => ({
      attributes: o.attributes,
      preferences: o.preferences,
    })),
  ];

  const traitFrequency = getTraitFrequency(allUnmatched);

  if (totalFruits === 0) {
    return (
      <div className="flex h-full min-h-[200px] items-center justify-center text-muted">
        <p className="text-sm">No fruit data yet.</p>
      </div>
    );
  }

  return (
    <div>
      {/* Summary */}
      <div className="mb-4 flex gap-6 text-sm">
        <div>
          <span className="text-muted">Unmatched: </span>
          <span className="font-semibold">
            {totalUnmatched} / {totalFruits}
          </span>
        </div>
        <div>
          <span className="text-muted">🍎 </span>
          <span className="font-semibold">{unmatched.apples.length}</span>
        </div>
        <div>
          <span className="text-muted">🍊 </span>
          <span className="font-semibold">{unmatched.oranges.length}</span>
        </div>
      </div>

      {/* Unmatched ratio bars */}
      <div className="mb-5 space-y-2">
        <div className="flex items-center gap-3">
          <span className="w-16 text-right text-xs text-muted shrink-0">
            Apples
          </span>
          <div className="flex-1 h-5 bg-zinc-100 dark:bg-zinc-800 rounded overflow-hidden">
            {totalApples > 0 && (
              <div
                className="h-full bg-red-400 rounded transition-all duration-500 flex items-center justify-end px-2"
                style={{
                  width: `${(unmatched.apples.length / totalApples) * 100}%`,
                }}
              >
                {unmatched.apples.length > 0 && (
                  <span className="text-[10px] font-medium text-white">
                    {Math.round((unmatched.apples.length / totalApples) * 100)}%
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="w-16 text-right text-xs text-muted shrink-0">
            Oranges
          </span>
          <div className="flex-1 h-5 bg-zinc-100 dark:bg-zinc-800 rounded overflow-hidden">
            {totalOranges > 0 && (
              <div
                className="h-full bg-orange-400 rounded transition-all duration-500 flex items-center justify-end px-2"
                style={{
                  width: `${(unmatched.oranges.length / totalOranges) * 100}%`,
                }}
              >
                {unmatched.oranges.length > 0 && (
                  <span className="text-[10px] font-medium text-white">
                    {Math.round(
                      (unmatched.oranges.length / totalOranges) * 100
                    )}
                    %
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Common traits */}
      {traitFrequency.length > 0 ? (
        <div>
          <p className="mb-2 text-xs font-medium text-muted uppercase tracking-wide">
            Common traits of unmatched fruits
          </p>
          <div className="flex flex-wrap gap-2">
            {traitFrequency.map(({ trait, count }) => (
              <span
                key={trait}
                className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 dark:bg-amber-950/30 dark:text-amber-400"
              >
                {trait}
                <span className="rounded-full bg-amber-200 px-1.5 text-[10px] dark:bg-amber-900">
                  {count}
                </span>
              </span>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-sm text-green-600 dark:text-green-400">
          All fruits with matches have found at least one partner!
        </p>
      )}
    </div>
  );
}

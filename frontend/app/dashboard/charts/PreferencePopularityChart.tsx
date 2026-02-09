import type { PreferencesData } from "../loader";
import type { FruitPreferences } from "@/lib/surrealdb";

/**
 * Preference Popularity Chart
 * 
 * Shows which traits are most/least requested across all fruits.
 */

interface Props {
  preferences: PreferencesData;
}

const PREF_LABELS: Record<string, string> = {
  size: "Size",
  weight: "Weight",
  hasStem: "Stem",
  hasLeaf: "Leaf",
  hasWorm: "No Worm",
  shineFactor: "Shine",
  hasChemicals: "No Chemicals",
};

function countPreferences(allPrefs: FruitPreferences[]): Record<string, number> {
  const counts: Record<string, number> = {};
  
  for (const key of Object.keys(PREF_LABELS)) {
    counts[key] = 0;
  }

  for (const prefs of allPrefs) {
    if (prefs.size !== undefined) counts.size++;
    if (prefs.weight !== undefined) counts.weight++;
    if (prefs.hasStem !== undefined) counts.hasStem++;
    if (prefs.hasLeaf !== undefined) counts.hasLeaf++;
    if (prefs.hasWorm !== undefined) counts.hasWorm++;
    if (prefs.shineFactor !== undefined) counts.shineFactor++;
    if (prefs.hasChemicals !== undefined) counts.hasChemicals++;
  }

  return counts;
}

export function PreferencePopularityChart({ preferences }: Props) {
  const allPrefs = [...preferences.apples, ...preferences.oranges];
  const total = allPrefs.length;

  if (total === 0) {
    return (
      <div className="flex h-full min-h-[200px] items-center justify-center text-muted">
        <p className="text-sm">No fruit data yet.</p>
      </div>
    );
  }

  const appleCounts = countPreferences(preferences.apples);
  const orangeCounts = countPreferences(preferences.oranges);
  const totalCounts = countPreferences(allPrefs);

  // Sort by total popularity
  const sorted = Object.keys(PREF_LABELS).sort(
    (a, b) => totalCounts[b] - totalCounts[a]
  );

  const maxCount = Math.max(...Object.values(totalCounts), 1);

  return (
    <div>
      {/* Summary */}
      <div className="mb-4 text-sm text-muted">
        How many fruits specified each preference
      </div>

      {/* Bars */}
      <div className="space-y-3">
        {sorted.map((key) => {
          const appleCount = appleCounts[key];
          const orangeCount = orangeCounts[key];
          const pct = Math.round((totalCounts[key] / total) * 100);

          return (
            <div key={key}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium">{PREF_LABELS[key]}</span>
                <span className="text-xs text-muted">{pct}% of fruits</span>
              </div>
              <div className="flex h-5 bg-zinc-100 dark:bg-zinc-800 rounded overflow-hidden">
                {/* Apple portion */}
                <div
                  className="h-full bg-red-400 transition-all duration-500"
                  style={{
                    width: `${(appleCount / maxCount) * 100}%`,
                  }}
                />
                {/* Orange portion */}
                <div
                  className="h-full bg-orange-400 transition-all duration-500"
                  style={{
                    width: `${(orangeCount / maxCount) * 100}%`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-4 flex gap-4 text-xs text-muted">
        <div className="flex items-center gap-1.5">
          <div className="h-2.5 w-2.5 rounded-sm bg-red-400" />
          Apples
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-2.5 w-2.5 rounded-sm bg-orange-400" />
          Oranges
        </div>
      </div>
    </div>
  );
}

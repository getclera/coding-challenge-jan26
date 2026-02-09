import type { PreferencesData, AttributesData } from "../loader";
import type { FruitAttributes, FruitPreferences } from "@/lib/surrealdb";

/**
 * Supply vs Demand Chart
 * 
 * Compares what the pool has (supply) vs what fruits want (demand).
 * Helps identify mismatches in the marketplace.
 */

interface Props {
  preferences: PreferencesData;
  attributes: AttributesData;
}

interface SupplyDemandItem {
  label: string;
  demand: number; // % of fruits that want this
  supply: number; // % of fruits that have this
  gap: number; // supply - demand (positive = surplus, negative = shortage)
}

function analyzeBoolean(
  allAttrs: FruitAttributes[],
  allPrefs: FruitPreferences[],
  attrKey: keyof FruitAttributes,
  prefKey: keyof FruitPreferences,
  wantedValue: boolean,
  label: string
): SupplyDemandItem {
  const totalFruits = allAttrs.length;

  // Demand: how many prefer this value
  const demandCount = allPrefs.filter(
    (p) => p[prefKey] === wantedValue
  ).length;

  // Supply: how many have this attribute value
  const supplyCount = allAttrs.filter(
    (a) => a[attrKey] === wantedValue
  ).length;

  const demand = totalFruits > 0 ? Math.round((demandCount / totalFruits) * 100) : 0;
  const supply = totalFruits > 0 ? Math.round((supplyCount / totalFruits) * 100) : 0;

  return { label, demand, supply, gap: supply - demand };
}

function analyzeShine(
  allAttrs: FruitAttributes[],
  allPrefs: FruitPreferences[],
  shine: string,
  label: string
): SupplyDemandItem {
  const totalFruits = allAttrs.length;

  // Demand: prefs that include this shine value
  const demandCount = allPrefs.filter((p) => {
    if (p.shineFactor === undefined) return false;
    if (Array.isArray(p.shineFactor)) return p.shineFactor.includes(shine as never);
    return p.shineFactor === shine;
  }).length;

  // Supply: fruits that have this shine
  const supplyCount = allAttrs.filter(
    (a) => a.shineFactor === shine
  ).length;

  const demand = totalFruits > 0 ? Math.round((demandCount / totalFruits) * 100) : 0;
  const supply = totalFruits > 0 ? Math.round((supplyCount / totalFruits) * 100) : 0;

  return { label, demand, supply, gap: supply - demand };
}

export function SupplyDemandChart({ preferences, attributes }: Props) {
  const allAttrs = [...attributes.apples, ...attributes.oranges];
  const allPrefs = [...preferences.apples, ...preferences.oranges];

  if (allAttrs.length === 0) {
    return (
      <div className="flex h-full min-h-[200px] items-center justify-center text-muted">
        <p className="text-sm">No fruit data yet.</p>
      </div>
    );
  }

  const items: SupplyDemandItem[] = [
    analyzeBoolean(allAttrs, allPrefs, "hasWorm", "hasWorm", false, "Worm-free"),
    analyzeBoolean(allAttrs, allPrefs, "hasChemicals", "hasChemicals", false, "Chemical-free"),
    analyzeBoolean(allAttrs, allPrefs, "hasStem", "hasStem", true, "Has stem"),
    analyzeBoolean(allAttrs, allPrefs, "hasLeaf", "hasLeaf", true, "Has leaf"),
    analyzeShine(allAttrs, allPrefs, "shiny", "Shiny"),
    analyzeShine(allAttrs, allPrefs, "extraShiny", "Extra shiny"),
  ];

  // Sort by absolute gap (biggest mismatches first)
  items.sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));

  const maxValue = Math.max(
    ...items.flatMap((i) => [i.demand, i.supply]),
    1
  );

  return (
    <div>
      {/* Summary */}
      <div className="mb-4 text-sm text-muted">
        Comparing what fruits want vs what the pool offers
      </div>

      {/* Chart */}
      <div className="space-y-4">
        {items.map((item) => (
          <div key={item.label}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-medium">{item.label}</span>
              <span
                className={`text-xs font-medium ${
                  item.gap >= 0
                    ? "text-green-600 dark:text-green-400"
                    : "text-red-600 dark:text-red-400"
                }`}
              >
                {item.gap >= 0 ? "+" : ""}{item.gap}%
                {item.gap >= 0 ? " surplus" : " shortage"}
              </span>
            </div>
            {/* Demand bar */}
            <div className="flex items-center gap-2 mb-0.5">
              <span className="w-14 text-right text-[10px] text-muted shrink-0">
                Want
              </span>
              <div className="flex-1 h-3.5 bg-zinc-100 dark:bg-zinc-800 rounded overflow-hidden">
                <div
                  className="h-full bg-blue-400 rounded transition-all duration-500"
                  style={{ width: `${(item.demand / maxValue) * 100}%` }}
                />
              </div>
              <span className="w-10 text-[10px] text-muted tabular-nums">
                {item.demand}%
              </span>
            </div>
            {/* Supply bar */}
            <div className="flex items-center gap-2">
              <span className="w-14 text-right text-[10px] text-muted shrink-0">
                Have
              </span>
              <div className="flex-1 h-3.5 bg-zinc-100 dark:bg-zinc-800 rounded overflow-hidden">
                <div
                  className="h-full bg-emerald-400 rounded transition-all duration-500"
                  style={{ width: `${(item.supply / maxValue) * 100}%` }}
                />
              </div>
              <span className="w-10 text-[10px] text-muted tabular-nums">
                {item.supply}%
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="mt-4 flex gap-4 text-xs text-muted">
        <div className="flex items-center gap-1.5">
          <div className="h-2.5 w-2.5 rounded-sm bg-blue-400" />
          Demand (want)
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
          Supply (have)
        </div>
      </div>
    </div>
  );
}

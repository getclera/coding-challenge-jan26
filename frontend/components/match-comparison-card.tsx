"use client";

import type {
  Fruit,
  FruitAttributes,
  FruitPreferences,
  PreferenceAttributes,
  NumberRange,
  ShineFactor,
} from "@/types/fruit";

interface MatchComparisonCardProps {
  apple: Fruit;
  orange: Fruit;
  mutualScore: number;
  appleToOrangeScore: number;
  orangeToAppleScore: number;
  appleToOrangeCompleteness?: number;
  orangeToAppleCompleteness?: number;
  combinedCompleteness?: number;
  announcement?: string;
  createdAt: string;
}

type MatchStatus = "satisfied" | "not-satisfied" | "unknown" | "neutral";

interface ComparisonResult {
  status: MatchStatus;
  label: string;
  preference?: string;
  actual?: string;
  isMustHave?: boolean;
}

interface FruitPerspectiveProps {
  self: Fruit;
  target: Fruit;
  emoji: string;
  satisfactionScore: number;
  completeness?: number;
  comparisons: Record<string, ComparisonResult>;
  hasPreferences: boolean;
}

const ATTRIBUTE_LABELS: Record<keyof FruitAttributes, string> = {
  size: "Size",
  weight: "Weight",
  hasStem: "Has Stem",
  hasLeaf: "Has Leaf",
  hasWorm: "Has Worm",
  shineFactor: "Shine Factor",
  hasChemicals: "Has Chemicals",
};

const SHINE_LABELS: Record<ShineFactor, string> = {
  dull: "Dull",
  neutral: "Neutral",
  shiny: "Shiny",
  extraShiny: "Extra Shiny",
};

function formatValue(key: keyof FruitAttributes, value: any): string {
  if (value === null) return "Unknown";

  if (key === "size") return `${value} units`;
  if (key === "weight") return `${value}g`;
  if (key === "shineFactor") return SHINE_LABELS[value as ShineFactor];
  if (typeof value === "boolean") return value ? "Yes" : "No";

  return String(value);
}

function formatPreference(key: keyof FruitAttributes, pref: any): string {
  if (key === "size" || key === "weight") {
    const range = pref as NumberRange;
    const parts: string[] = [];
    if (range.min !== undefined) parts.push(`≥ ${range.min}`);
    if (range.max !== undefined) parts.push(`≤ ${range.max}`);
    return parts.join(" and ");
  }

  if (key === "shineFactor") {
    if (Array.isArray(pref)) {
      return pref.map(s => SHINE_LABELS[s as ShineFactor]).join(" or ");
    }
    return SHINE_LABELS[pref as ShineFactor];
  }

  if (typeof pref === "boolean") {
    return pref ? "Yes" : "No";
  }

  return String(pref);
}

function checkMatch(
  key: keyof FruitAttributes,
  actualValue: any,
  preference: any
): MatchStatus {
  // Unknown data
  if (actualValue === null) return "unknown";

  // Number ranges
  if (key === "size" || key === "weight") {
    const range = preference as NumberRange;
    const value = actualValue as number;

    const meetsMin = range.min === undefined || value >= range.min;
    const meetsMax = range.max === undefined || value <= range.max;

    if (meetsMin && meetsMax) return "satisfied";
    return "not-satisfied";
  }

  // Shine factor (can be array or single value)
  if (key === "shineFactor") {
    const acceptable = Array.isArray(preference) ? preference : [preference];
    return acceptable.includes(actualValue) ? "satisfied" : "not-satisfied";
  }

  // Boolean attributes
  if (typeof preference === "boolean") {
    return actualValue === preference ? "satisfied" : "not-satisfied";
  }

  return "neutral";
}

function compareAttributes(
  attributes: FruitAttributes,
  preferences: FruitPreferences
): Record<string, ComparisonResult> {
  const results: Record<string, ComparisonResult> = {};

  // Handle missing preferences
  if (!preferences) {
    return results;
  }

  // Combine mustHaves and niceToHaves
  const allPrefs = {
    ...(preferences.niceToHaves || {}),
    ...(preferences.mustHaves || {}),
  };

  for (const [key, pref] of Object.entries(allPrefs)) {
    const attrKey = key as keyof FruitAttributes;
    const actualValue = attributes[attrKey];
    const isMustHave = preferences.mustHaves && key in preferences.mustHaves;

    results[key] = {
      status: checkMatch(attrKey, actualValue, pref),
      label: ATTRIBUTE_LABELS[attrKey],
      preference: formatPreference(attrKey, pref),
      actual: formatValue(attrKey, actualValue),
      isMustHave,
    };
  }

  return results;
}

function StatusIcon({ status }: { status: MatchStatus }) {
  switch (status) {
    case "satisfied":
      return <span className="text-base">✅</span>;
    case "not-satisfied":
      return <span className="text-base">❌</span>;
    case "unknown":
      return <span className="text-base">❓</span>;
    default:
      return <span className="text-base">⚪</span>;
  }
}

function ComparisonRow({ result, attributeKey }: { result: ComparisonResult; attributeKey: string }) {
  return (
    <div className="grid grid-cols-[100px_1fr_auto_1fr] items-center gap-2 border-b border-zinc-200 py-1.5 text-xs dark:border-zinc-700 last:border-0">
      {/* Attribute Label */}
      <div className="flex items-center gap-1">
        <span className="font-medium text-zinc-600 dark:text-zinc-400">{result.label}</span>
        {result.isMustHave && (
          <span className="text-red-600 dark:text-red-400">⚠</span>
        )}
      </div>

      {/* Preference (What self wants) */}
      <div className="font-mono text-purple-700 dark:text-purple-300">
        {result.preference}
      </div>

      {/* Status Icon */}
      <div className="flex-shrink-0">
        <StatusIcon status={result.status} />
      </div>

      {/* Actual Value (What partner has) */}
      <div className="font-mono text-blue-700 dark:text-blue-300">
        {result.actual}
      </div>
    </div>
  );
}

// Helper function to get color based on score (0-100)
// Green at 100%, Yellow at 50%, Red at 0%
function getScoreColor(score: number): string {
  if (score >= 50) {
    // Interpolate from yellow (50%) to green (100%)
    const ratio = (score - 50) / 50;
    const r = Math.round(255 * (1 - ratio));
    const g = 220;
    const b = 0;
    return `rgb(${r}, ${g}, ${b})`;
  } else {
    // Interpolate from red (0%) to yellow (50%)
    const ratio = score / 50;
    const r = 220;
    const g = Math.round(220 * ratio);
    const b = 0;
    return `rgb(${r}, ${g}, ${b})`;
  }
}

// Component for one fruit's perspective (what they want vs what the other has)
function FruitPerspective({
  self,
  target,
  emoji,
  satisfactionScore,
  completeness,
  comparisons,
  hasPreferences,
}: FruitPerspectiveProps) {
  const selfType = self.type === "apple" ? "Apple" : "Orange";
  const targetType = target.type === "apple" ? "Apple" : "Orange";

  const mustHaves = Object.entries(comparisons).filter(([_, result]) => result.isMustHave);
  const niceToHaves = Object.entries(comparisons).filter(([_, result]) => !result.isMustHave);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="flex items-center gap-2 text-sm font-semibold">
            <span className="text-2xl">{emoji}</span>
            {selfType}'s Perspective
          </h4>
          <div className="text-right">
            <div className="text-xl font-bold" style={{ color: getScoreColor(satisfactionScore) }}>
              {satisfactionScore}%
            </div>
            <div className="text-xs text-muted">Satisfaction</div>
            {completeness !== undefined && (
              <div className="mt-0.5 text-xs text-muted">
                {Math.round(completeness)}% complete
              </div>
            )}
          </div>
        </div>
        <p className="text-sm text-muted">
          What {selfType} wants vs what {targetType} has
        </p>
      </div>

      {/* Must-Haves Section - Always render for vertical alignment */}
      {!hasPreferences ? (
        <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center dark:border-zinc-700 dark:bg-zinc-800/30">
          <p className="text-sm text-muted">{selfType} has no preferences</p>
        </div>
      ) : mustHaves.length > 0 ? (
        <div className="rounded-lg border border-red-200 bg-red-50/30 dark:border-red-900 dark:bg-red-950/20">
          <div className="border-b border-red-200 px-3 py-2 dark:border-red-900">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-red-600 dark:text-red-400">
                ⚠️ Deal-Breakers
              </span>
              <span className="text-xs text-muted">(Must Pass)</span>
            </div>
          </div>
          <div className="grid grid-cols-[100px_1fr_auto_1fr] gap-2 border-b border-red-200 px-3 py-1 text-xs font-medium text-muted dark:border-red-900">
            <div>Attribute</div>
            <div>Wants</div>
            <div></div>
            <div>Partner Has</div>
          </div>
          <div className="px-3">
            {mustHaves.map(([key, result]) => (
              <ComparisonRow key={key} result={result} attributeKey={key} />
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center dark:border-zinc-700 dark:bg-zinc-800/30">
          <p className="text-sm text-muted">No must-haves</p>
        </div>
      )}

      {/* Nice-to-Haves Section - Always render for vertical alignment */}
      {!hasPreferences ? (
        <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center dark:border-zinc-700 dark:bg-zinc-800/30">
          <p className="text-sm text-muted">No preferences</p>
        </div>
      ) : niceToHaves.length > 0 ? (
        <div className="rounded-lg border border-purple-200 bg-purple-50/30 dark:border-purple-900 dark:bg-purple-950/20">
          <div className="border-b border-purple-200 px-3 py-2 dark:border-purple-900">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-purple-600 dark:text-purple-400">
                💫 Preferences
              </span>
              <span className="text-xs text-muted">(Scored)</span>
            </div>
          </div>
          <div className="grid grid-cols-[100px_1fr_auto_1fr] gap-2 border-b border-purple-200 px-3 py-1 text-xs font-medium text-muted dark:border-purple-900">
            <div>Attribute</div>
            <div>Wants</div>
            <div></div>
            <div>Partner Has</div>
          </div>
          <div className="px-3">
            {niceToHaves.map(([key, result]) => (
              <ComparisonRow key={key} result={result} attributeKey={key} />
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center dark:border-zinc-700 dark:bg-zinc-800/30">
          <p className="text-sm text-muted">No nice-to-haves</p>
        </div>
      )}
    </div>
  );
}

export function MatchComparisonCard({
  apple,
  orange,
  mutualScore,
  appleToOrangeScore,
  orangeToAppleScore,
  appleToOrangeCompleteness,
  orangeToAppleCompleteness,
  combinedCompleteness,
  announcement,
  createdAt,
}: MatchComparisonCardProps) {
  // Handle missing fruit data
  if (!apple || !orange) {
    return (
      <div className="card">
        <p className="text-red-500">Error: Missing fruit data in match</p>
      </div>
    );
  }

  // Apple's perspective: what Apple wants vs what Orange has
  const appleWants = compareAttributes(orange.attributes, apple.preferences);
  const hasApplePreferences = Object.keys(appleWants).length > 0;

  // Orange's perspective: what Orange wants vs what Apple has
  const orangeWants = compareAttributes(apple.attributes, orange.preferences);
  const hasOrangePreferences = Object.keys(orangeWants).length > 0;

  return (
    <div className="card space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-200 pb-4 dark:border-zinc-700">
        <div className="flex items-center gap-3">
          <span className="text-3xl">{apple.type === "apple" ? "🍎" : "🍊"}</span>
          <span className="text-xl">↔️</span>
          <span className="text-3xl">{orange.type === "apple" ? "🍎" : "🍊"}</span>
          <div>
            <h3 className="text-lg font-semibold">
              {apple.name || `Unnamed ${apple.type}`} + {orange.name || `Unnamed ${orange.type}`}
            </h3>
            <p className="text-sm text-muted">
              Matched {new Date(createdAt).toLocaleDateString()}
            </p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-3xl font-bold" style={{ color: getScoreColor(mutualScore) }}>
            {mutualScore}%
          </div>
          <div className="text-xs text-muted">Overall Match</div>
          {combinedCompleteness !== undefined && (
            <div className="mt-1 text-sm text-muted">
              {Math.round(combinedCompleteness)}% data completeness
            </div>
          )}
        </div>
      </div>

      {/* Comparison Grid - Left fruit (first param) on left, Right fruit (second param) on right */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left Fruit's Perspective */}
        <FruitPerspective
          self={apple}
          target={orange}
          emoji={apple.type === "apple" ? "🍎" : "🍊"}
          satisfactionScore={appleToOrangeScore}
          completeness={appleToOrangeCompleteness}
          comparisons={appleWants}
          hasPreferences={hasApplePreferences}
        />

        {/* Right Fruit's Perspective */}
        <FruitPerspective
          self={orange}
          target={apple}
          emoji={orange.type === "apple" ? "🍎" : "🍊"}
          satisfactionScore={orangeToAppleScore}
          completeness={orangeToAppleCompleteness}
          comparisons={orangeWants}
          hasPreferences={hasOrangePreferences}
        />
      </div>

      {/* Announcement */}
      {announcement && (
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-800/50">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-base">📢</span>
            <h4 className="text-sm font-semibold">Match Announcement</h4>
          </div>
          <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            {announcement}
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Formatting & Display Utilities
 *
 * Functions and constants for displaying fruit attributes, preferences,
 * and match comparison results in the UI.
 */

import type { MatchStatus } from "./types";

// =============================================================================
// Attribute Labels
// =============================================================================

export const ATTRIBUTE_LABELS: Record<string, string> = {
  size: "Size",
  weight: "Weight",
  hasStem: "Has Stem",
  hasLeaf: "Has Leaf",
  hasWorm: "Has Worm",
  shineFactor: "Shine",
  hasChemicals: "Chemicals",
};

// =============================================================================
// Match Status Display
// =============================================================================

export const STATUS_STYLES: Record<MatchStatus, string> = {
  match: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  no_match: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  unknown: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400",
  no_preference: "bg-zinc-50 text-zinc-400 dark:bg-zinc-800/50 dark:text-zinc-500",
};

export const STATUS_LABELS: Record<MatchStatus, string> = {
  match: "Match",
  no_match: "No match",
  unknown: "Unknown",
  no_preference: "No pref",
};

// =============================================================================
// Formatting Functions
// =============================================================================

/** Formats a preference value for display */
export function formatPreference(key: string, value: unknown): string {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object" && value !== null) {
    const range = value as { min?: number; max?: number };
    if (range.min !== undefined && range.max !== undefined) return `${range.min} – ${range.max}`;
    if (range.min !== undefined) return `≥ ${range.min}`;
    if (range.max !== undefined) return `≤ ${range.max}`;
  }
  return String(value);
}

/** Formats an attribute value for display */
export function formatAttribute(value: unknown): string {
  if (value === null) return "Unknown";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

/** Check if an attribute value satisfies a preference */
export function checkMatch(
  key: string,
  attrValue: unknown,
  prefValue: unknown
): MatchStatus {
  if (prefValue === undefined) return "no_preference";
  if (attrValue === null) return "unknown";

  // Range check (size, weight)
  if (typeof prefValue === "object" && !Array.isArray(prefValue) && prefValue !== null) {
    const range = prefValue as { min?: number; max?: number };
    const num = attrValue as number;
    if (range.min !== undefined && num < range.min) return "no_match";
    if (range.max !== undefined && num > range.max) return "no_match";
    return "match";
  }

  // Array check (shineFactor)
  if (Array.isArray(prefValue)) {
    return prefValue.includes(attrValue) ? "match" : "no_match";
  }

  // Boolean / exact check
  return attrValue === prefValue ? "match" : "no_match";
}

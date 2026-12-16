// How much each preference matters, read from the fruit's own wording. The generator only
// uses a fixed set of phrases, so a lookup table is exact. Tiers follow OkCupid's scale.
import type { FruitPreferences } from "./generateFruit.ts";

type PreferenceKey = keyof FruitPreferences;

// "must" is a hard filter; the rest are weights.
export type Tier = "must" | "strong" | "normal" | "soft" | "dontMind";

export type Importance = Partial<Record<PreferenceKey, Tier>>;

export const TIER_WEIGHTS: Record<Tier, number> = {
  must: 2,
  strong: 2,
  normal: 1,
  soft: 0.5,
  dontMind: 0,
};

// For neutral phrases, the opener ({c}) sets the tier.
export const OPENER_TIERS: Record<string, Tier> = {
  "I'd really like": "strong",
  "I value": "normal",
  "I'm looking for": "normal",
  "I'd prefer": "normal",
  "I'm hoping for": "normal",
  "I'm drawn to": "normal",
  "I tend to go for": "normal",
  "I appreciate": "normal",
  "Ideally,": "soft",
  "It would be nice if": "soft",
};

type Rule = [phrase: string, tier: Tier | "opener"];

// Every phrase communicatePreferences() can produce.
export const PHRASES: Record<PreferenceKey, Rule[]> = {
  size: [
    ["size matters to me – ideally between {min} and {max}.", "strong"],
    ["I'm into {other}s in the {min}-{max} size range.", "normal"],
    ["I like my {other}s at least {min} in size.", "normal"],
    ["I prefer {other}s that are {max} or smaller.", "normal"],
    ["not too big – {max} max for me.", "normal"],
    ["size-wise, {min}+ would be ideal.", "soft"],
    ["{c} an {other} that's between {min} and {max} in size.", "opener"],
    ["{c} someone sized around {min} to {max}.", "opener"],
    ["{c} an {other} that's at least {min} in size.", "opener"],
    ["{c} someone who's not too small – {min} or bigger.", "opener"],
    ["{c} an {other} no bigger than {max}.", "opener"],
    ["{c} someone on the smaller side – max {max}.", "opener"],
  ],
  weight: [
    ["weight-wise, I'm looking at {min}-{max}g.", "normal"],
    ["I like {other}s that weigh somewhere between {min} and {max}.", "normal"],
    ["I appreciate some substance – {min}g minimum.", "normal"],
    ["I prefer lighter {other}s – {max}g max.", "normal"],
    ["not too heavy, please – {max}g or less.", "normal"],
    ["don't be too light – {min}g or more is nice.", "soft"],
    ["{c} weight in the {min}g to {max}g range.", "opener"],
    ["{c} an {other} weighing between {min} and {max} grams.", "opener"],
    ["{c} someone with a bit of heft – at least {min}g.", "opener"],
    ["{c} an {other} that's at least {min} grams.", "opener"],
    ["{c} someone on the lighter side – under {max}g.", "opener"],
    ["{c} an {other} no heavier than {max} grams.", "opener"],
  ],
  hasStem: [
    ["a stem is important to me.", "strong"],
    ["I find stems attractive, honestly.", "normal"],
    ["I prefer stemless, actually.", "normal"],
    ["stems aren't really my thing.", "soft"],
    ["{c} an {other} with a stem still attached.", "opener"],
    ["{c} {other}s that have kept their stem.", "opener"],
    ["{c} an {other} without a stem.", "opener"],
    ["{c} {other}s that don't have a stem.", "opener"],
  ],
  hasLeaf: [
    ["I'm drawn to {other}s with leaves.", "normal"],
    ["{c} an {other} with a leaf – it's a nice touch.", "soft"],
    ["leaves are charming to me.", "soft"],
    ["a leaf would be lovely.", "soft"],
    ["I don't really care for leaves.", "soft"],
    ["leaves aren't necessary for me.", "dontMind"],
    ["no leaf needed.", "dontMind"],
    ["{c} an {other} without a leaf.", "opener"],
  ],
  hasWorm: [
    ["And please, no worms. That's a dealbreaker.", "must"],
    ["Definitely no worms – that's non-negotiable.", "must"],
    ["Worm-free is a must for me.", "must"],
    ["No worms, please. I have standards.", "must"],
    ["I'd really rather not deal with any worm situations.", "strong"],
    ["Surprisingly, I don't mind a worm. It adds character.", "dontMind"],
  ],
  shineFactor: [
    ["I'm into the {label} look.", "normal"],
    ["{label} is my aesthetic preference.", "normal"],
    ["I find {label} {other}s most attractive.", "normal"],
    ["I'm fine with {labels} finishes.", "soft"],
    ["{labels} – any of those work for me.", "soft"],
    ["appearance-wise, {labels} would be great.", "soft"],
    ["{c} an {other} that's {label}.", "opener"],
    ["{c} an {other} that's {labels}.", "opener"],
  ],
  hasChemicals: [
    ["organic is important to me.", "strong"],
    ["no chemicals, please – I care about that.", "strong"],
    ["{c} I'd prefer someone chemical-free.", "normal"],
    ["I'm looking for an all-natural {other}.", "normal"],
    ["{c} I don't mind if they've been chemically treated.", "dontMind"],
    ["chemical treatment doesn't bother me.", "dontMind"],
    ["I'm okay with non-organic.", "dontMind"],
  ],
};

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const LABEL = "(?:matte/dull|naturally finished|extra shiny|shiny)";
const SLOTS: Record<string, string> = {
  c: `(${Object.keys(OPENER_TIERS).map(escapeRegex).join("|")})`,
  other: "(?:apple|orange)",
  min: "[\\d.]+",
  max: "[\\d.]+",
  label: LABEL,
  labels: `${LABEL}(?: or ${LABEL})*`,
};

function toPattern(phrase: string): RegExp {
  const source = phrase
    .split(/(\{\w+\})/)
    .map((part) => {
      const slot = /^\{(\w+)\}$/.exec(part);
      return slot ? SLOTS[slot[1]] : escapeRegex(part);
    })
    .join("");
  return new RegExp(source);
}

const PATTERNS = Object.fromEntries(
  Object.entries(PHRASES).map(([key, rules]) => [key, rules.map(([phrase, tier]) => [toPattern(phrase), tier] as const)]),
) as Record<PreferenceKey, (readonly [RegExp, Tier | "opener"])[]>;

export function tierFromText(preference: PreferenceKey, saidPreferences: string): Tier | undefined {
  for (const [pattern, tier] of PATTERNS[preference]) {
    const match = pattern.exec(saidPreferences);
    if (match) return tier === "opener" ? OPENER_TIERS[match[1]] : tier;
  }
  return undefined;
}

// Unknown wording falls back to "normal"; log it so a reworded "must" doesn't go unnoticed.
export function readImportance(preferences: FruitPreferences, saidPreferences: string): Importance {
  const importance: Importance = {};
  for (const key of Object.keys(preferences) as PreferenceKey[]) {
    if (preferences[key] === undefined) continue;
    const tier = tierFromText(key, saidPreferences);
    if (!tier) console.warn(`importance: no known phrase for "${key}", counted as normal. Text: ${JSON.stringify(saidPreferences)}`);
    importance[key] = tier ?? "normal";
  }
  return importance;
}

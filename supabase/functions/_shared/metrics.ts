// Dashboard numbers. Matching quality comes from replaying the 40 seed fruits through the
// real scorer (deterministic); LLM numbers come from real arrivals.
import type { FruitType } from "./generateFruit.ts";
import type { FallbackReason } from "./messages.ts";
import {
  basketBaseline,
  type Candidate,
  countWishes,
  isHappy,
  mutualScore,
  pickTopMatches,
  type PreferenceKey,
  rankCandidates,
  scoreDirection,
  scorePreference,
  TOP_N,
} from "./score.ts";

export interface MetricsFruit extends Candidate {
  type: FruitType;
  seed?: boolean;
  reply?: { source: "llm" | "fallback"; attempts?: number; fallback_reason?: FallbackReason };
}

interface Shares {
  bothHappy: number;
  oneSided: number;
  bothUnhappy: number;
}

export interface DashboardMetrics {
  totals: { apples: number; oranges: number; seedFruits: number; arrivals: number; storedMatches: number };
  replay: {
    fruits: number;
    matched: number;
    score: { ours: number; random: number };
    wishes: { ours: { met: number; total: number }; random: { met: number; total: number } };
    balance: { ours: Shares; random: Shares };
    distribution: { from: number; to: number; ours: number; random: number }[];
    popularity: {
      slots: number;
      top10Share: number; // slots held by the most-picked 10% of fruits
      neverPicked: number;
      picks: { id: string; type: FruitType; count: number }[];
    };
    supply: { feature: PreferenceKey; wisher: FruitType; wanted: number; grantable: number | null }[];
  };
  llm: {
    arrivals: number;
    firstTry: number;
    retried: number;
    llmFailed: number;
    noMatches: number;
    noApiKey: number;
    untracked: number; // saved before attempts were recorded
  };
}

const FEATURES: PreferenceKey[] = ["hasWorm", "hasChemicals", "hasStem", "hasLeaf", "shineFactor", "size", "weight"];
const BINS = 10;
const mean = (values: number[]) => (values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length);
const other = (type: FruitType): FruitType => (type === "apple" ? "orange" : "apple");

export function buildMetrics(fruits: MetricsFruit[], storedMatches: number): DashboardMetrics {
  // Use the seed flag, not "has no reply": an arrival has no reply until it finishes.
  const seeds = fruits.filter((f) => f.seed === true);
  const arrivals = fruits.filter((f) => f.seed !== true && f.reply);
  return {
    totals: {
      apples: fruits.filter((f) => f.type === "apple").length,
      oranges: fruits.filter((f) => f.type === "orange").length,
      seedFruits: seeds.length,
      arrivals: arrivals.length,
      storedMatches,
    },
    replay: replay(seeds),
    llm: llmStats(arrivals),
  };
}

// Each seed fruit "arrives" once, in id order, with running pick counts so ties break as they do live.
function replay(basket: MetricsFruit[]): DashboardMetrics["replay"] {
  const picked = new Map(basket.map((f) => [f.id, 0]));
  const runs = [...basket].sort((a, b) => a.id.localeCompare(b.id)).map((fruit) => {
    const candidates = basket
      .filter((c) => c.type !== fruit.type)
      .map((c) => ({ ...c, picks: picked.get(c.id) ?? 0 }));
    const top = pickTopMatches(rankCandidates(fruit, candidates), TOP_N);
    for (const m of top) picked.set(m.candidateId, (picked.get(m.candidateId) ?? 0) + 1);
    return { fruit, candidates, top, baseline: basketBaseline(fruit, candidates) };
  });

  // Compare ours and random on the same fruits.
  const matched = runs.filter((r) => r.top.length > 0 && r.baseline);
  const best = matched.map((r) => r.top[0]);
  const baselines = matched.map((r) => r.baseline!);
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

  const bestWishes = best.map((m) => [countWishes(m.newcomerSide.details), countWishes(m.candidateSide.details)]).flat();
  const happySides = best.map((m) => Number(isHappy(m.newcomerSide.details)) + Number(isHappy(m.candidateSide.details)));
  const share = (count: number) => (best.length === 0 ? 0 : count / best.length);

  const allPairs = runs.flatMap((r) =>
    r.candidates.map((c) =>
      mutualScore(
        scoreDirection(r.fruit.preferences, c.attributes, r.fruit.importance).score,
        scoreDirection(c.preferences, r.fruit.attributes, c.importance).score,
      )
    )
  );
  const histogram = (scores: number[]) => {
    const bins = Array<number>(BINS).fill(0);
    for (const s of scores) bins[Math.min(BINS - 1, Math.floor(s * BINS))] += 1;
    return bins.map((n) => (scores.length === 0 ? 0 : n / scores.length));
  };
  const oursBins = histogram(best.map((m) => m.mutual));
  const randomBins = histogram(allPairs);

  const counts = new Map(basket.map((f) => [f.id, 0]));
  for (const r of runs) for (const m of r.top) counts.set(m.candidateId, (counts.get(m.candidateId) ?? 0) + 1);
  const picks = basket
    .map((f) => ({ id: f.id, type: f.type, count: counts.get(f.id) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
  const slots = sum(picks.map((p) => p.count));
  const top10 = picks.slice(0, Math.ceil(picks.length / 10));

  return {
    fruits: basket.length,
    matched: matched.length,
    score: { ours: mean(best.map((m) => m.mutual)), random: mean(baselines.map((b) => b.mutual)) },
    wishes: {
      ours: { met: sum(bestWishes.map((w) => w.met)), total: sum(bestWishes.map((w) => w.total)) },
      random: { met: sum(baselines.map((b) => b.wishesMet)), total: sum(baselines.map((b) => b.wishesTotal)) },
    },
    balance: {
      ours: {
        bothHappy: share(happySides.filter((n) => n === 2).length),
        oneSided: share(happySides.filter((n) => n === 1).length),
        bothUnhappy: share(happySides.filter((n) => n === 0).length),
      },
      random: {
        bothHappy: mean(baselines.map((b) => b.bothHappy)),
        oneSided: mean(baselines.map((b) => b.oneSided)),
        bothUnhappy: mean(baselines.map((b) => b.bothUnhappy)),
      },
    },
    distribution: oursBins.map((ours, i) => ({ from: i / BINS, to: (i + 1) / BINS, ours, random: randomBins[i] })),
    popularity: {
      slots,
      top10Share: slots === 0 ? 0 : sum(top10.map((p) => p.count)) / slots,
      neverPicked: picks.filter((p) => p.count === 0).length,
      picks,
    },
    supply: supply(basket),
  };
}

// Per feature and side: how many fruits ask for it, and how much of the other basket can grant it.
function supply(basket: MetricsFruit[]): DashboardMetrics["replay"]["supply"] {
  return FEATURES.flatMap((feature) =>
    (["apple", "orange"] as FruitType[]).map((wisher) => {
      const side = basket.filter((f) => f.type === wisher);
      const others = basket.filter((f) => f.type === other(wisher));
      const wishers = side.filter(
        (f) => f.preferences[feature] !== undefined && f.importance?.[feature] !== "dontMind",
      );
      const grantable = wishers.length === 0 || others.length === 0 ? null : mean(
        wishers.map((f) =>
          others.filter((o) => scorePreference(feature, f.preferences[feature], o.attributes).score === 1).length /
          others.length
        ),
      );
      return { feature, wisher, wanted: side.length === 0 ? 0 : wishers.length / side.length, grantable };
    })
  );
}

function llmStats(arrivals: MetricsFruit[]): DashboardMetrics["llm"] {
  const stats = { arrivals: arrivals.length, firstTry: 0, retried: 0, llmFailed: 0, noMatches: 0, noApiKey: 0, untracked: 0 };
  for (const { reply } of arrivals) {
    if (!reply || reply.attempts === undefined) stats.untracked++;
    else if (reply.source === "llm") reply.attempts === 1 ? stats.firstTry++ : stats.retried++;
    else if (reply.fallback_reason === "no_matches") stats.noMatches++;
    else if (reply.fallback_reason === "no_api_key") stats.noApiKey++;
    else stats.llmFailed++;
  }
  return stats;
}

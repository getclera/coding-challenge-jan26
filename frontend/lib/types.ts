// Mirrors the types in supabase/functions/_shared (Next.js can't import the Deno files).
export type FruitType = "apple" | "orange";

export type Tier = "must" | "strong" | "normal" | "soft" | "dontMind";

export type PreferenceKey =
  | "size"
  | "weight"
  | "hasStem"
  | "hasLeaf"
  | "hasWorm"
  | "shineFactor"
  | "hasChemicals";

export interface FruitAttributes {
  size: number | null;
  weight: number | null;
  hasStem: boolean | null;
  hasLeaf: boolean | null;
  hasWorm: boolean | null;
  shineFactor: string | null;
  hasChemicals: boolean | null;
}

export interface PreferenceScore {
  preference: PreferenceKey;
  wanted: unknown;
  actual: unknown;
  score: number;
  tier: Tier;
}

export interface Side {
  score: number;
  details: PreferenceScore[];
}

export interface Match {
  candidateId: string;
  newcomerSide: Side;
  candidateSide: Side;
  mutual: number;
}

export interface Messages {
  toNewcomer: {
    intro: string;
    matches: { candidateId: string; mutualPercent: number; why: string }[];
  };
  toMatches: { candidateId: string; mutualPercent: number; message: string }[];
  source: "llm" | "fallback";
}

export interface Conversation {
  fruit: {
    id: string;
    type: FruitType;
    attributes: FruitAttributes;
    preferences: Partial<Record<PreferenceKey, unknown>>;
    said: { attributes: string; preferences: string };
    importance: Partial<Record<PreferenceKey, Tier>>;
  };
  candidatesConsidered?: number; // only on a live response
  topMatches: Match[];
  messages: Messages;
  createdAt?: string;
}

export interface BalanceShares {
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
    balance: { ours: BalanceShares; random: BalanceShares };
    distribution: { from: number; to: number; ours: number; random: number }[];
    popularity: {
      slots: number;
      top10Share: number;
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
    untracked: number;
  };
}

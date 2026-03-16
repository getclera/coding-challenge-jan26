/**
 * API response types for Supabase edge functions.
 */

export interface ScoreDistribution {
  low: number;
  medium: number;
  high: number;
  excellent: number;
}

export interface TopPair {
  id: string;
  appleId: string;
  orangeId: string;
  appleToOrangeScore: number;
  orangeToAppleScore: number;
  mutualScore: number;
  llmResponse?: string;
  createdAt: string;
}

export interface DashboardMetrics {
  totalApples: number;
  totalOranges: number;
  totalMatches: number;
  avgMutualScore: number;
  avgAppleToOrange: number;
  avgOrangeToApple: number;
  matchCoverage: number;
  scoreDistribution: ScoreDistribution;
  topPairs: TopPair[];
}

export interface ConversationListItem {
  id: string;
  fruit_type: "apple" | "orange";
  fruit_id?: string;
  status: "active" | "completed" | "error";
  created_at: string;
}

export interface ConversationThreadMessage {
  id: string;
  role: "system" | "fruit" | "matchmaker";
  content: string;
  is_matches?: boolean;
  top_matches?: Array<{
    candidateId: string;
    appleToOrangeScore: number;
    orangeToAppleScore: number;
    mutualScore: number;
  }>;
  created_at: string;
}

export interface RunResult {
  id: string;
  status: string;
}

export interface EdgeFunctionResponse {
  status: string;
  runId: string;
  fruit: {
    type: "apple" | "orange";
    attributes: Record<string, unknown>;
    preferences: Record<string, unknown>;
  };
  communication: {
    attributes: string;
    preferences: string;
  };
}

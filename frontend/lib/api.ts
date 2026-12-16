import type { Conversation, DashboardMetrics, FruitType } from "./types";
import { fetchJsonWithTimeout, runEffect } from "./utils";

const FUNCTIONS_URL = `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321"}/functions/v1`;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

const TIMEOUT_MS = 45_000; // two 20 s LLM attempts plus database work

export function startConversation(type: FruitType): Promise<Conversation> {
  return runEffect(
    fetchJsonWithTimeout<Conversation>(
      `${FUNCTIONS_URL}/get-incoming-${type}`,
      { method: "POST", headers: { Authorization: `Bearer ${ANON_KEY}` } },
      TIMEOUT_MS,
    ),
  );
}

// Returns the error instead of throwing, so the page can show it.
export async function loadMetrics(): Promise<{ metrics: DashboardMetrics | null; error?: string }> {
  try {
    const metrics = await runEffect(
      fetchJsonWithTimeout<DashboardMetrics>(
        `${FUNCTIONS_URL}/get-metrics`,
        { method: "POST", headers: { Authorization: `Bearer ${ANON_KEY}` }, cache: "no-store" },
        10_000,
      ),
    );
    return { metrics };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return {
      metrics: null,
      error: `Couldn't load the metrics from the get-metrics edge function (${reason}). Are the edge functions running?`,
    };
  }
}

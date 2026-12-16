// Setup type definitions for built-in Supabase Runtime APIs
import "@supabase/functions-js/edge-runtime.d.ts";
import { loadMetricsData } from "../_shared/db.ts";
import { json, preflight } from "../_shared/http.ts";
import { buildMetrics } from "../_shared/metrics.ts";

// Dashboard numbers. Runs next to the matcher so both use the same score.ts.

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return preflight();

  try {
    const { fruits, storedMatches } = await loadMetricsData();
    return json(buildMetrics(fruits, storedMatches), 200);
  } catch (error) {
    console.error("Error building the dashboard metrics:", error);
    return json(
      { error: "Failed to build the dashboard metrics", details: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
});

/**
 * Batch matching CLI
 *
 * Triggers the Trigger.dev batch-matchmaking task via REST API.
 *
 * Usage:
 *   deno run --allow-net --allow-env scripts/batch-match.ts
 *   deno run --allow-net --allow-env scripts/batch-match.ts --top-k=3 --chunk-size=200
 */
import "https://deno.land/std@0.208.0/dotenv/load.ts";

const TRIGGER_API_URL = Deno.env.get("TRIGGER_API_URL") ?? "https://api.trigger.dev";
const TRIGGER_SECRET_KEY = Deno.env.get("TRIGGER_SECRET_KEY") ?? "";

if (!TRIGGER_SECRET_KEY) {
  console.error("TRIGGER_SECRET_KEY is not set. Please configure it in your environment.");
  Deno.exit(1);
}

interface BatchMatchingPayload {
  topK?: number;
  chunkSize?: number;
  generateLlm?: boolean;
  llmTopN?: number;
}

function parseArgs(args: string[]): BatchMatchingPayload {
  const payload: BatchMatchingPayload = {};

  for (const arg of args) {
    if (arg.startsWith("--top-k=")) {
      payload.topK = Number(arg.split("=")[1] ?? "5");
    } else if (arg.startsWith("--chunk-size=")) {
      payload.chunkSize = Number(arg.split("=")[1] ?? "100");
    } else if (arg === "--llm") {
      payload.generateLlm = true;
    } else if (arg.startsWith("--llm-top-n=")) {
      payload.llmTopN = Number(arg.split("=")[1] ?? "10");
    }
  }

  return payload;
}

async function triggerBatchMatch(payload: BatchMatchingPayload) {
  const response = await fetch(
    `${TRIGGER_API_URL}/api/v1/tasks/batch-matchmaking/trigger`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${TRIGGER_SECRET_KEY}`,
      },
      body: JSON.stringify({ payload }),
    },
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Trigger.dev API error (${response.status}): ${errorText}`,
    );
  }

  return await response.json();
}

if (import.meta.main) {
  const payload = parseArgs(Deno.args);
  console.log("🚀 Triggering batch-matchmaking task with payload:", payload);

  try {
    const run = await triggerBatchMatch(payload);
    console.log("✅ Batch matchmaking started. Run handle:");
    console.log(JSON.stringify(run, null, 2));
  } catch (error) {
    console.error("❌ Failed to trigger batch matchmaking:", error);
    Deno.exit(1);
  }
}


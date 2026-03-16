/**
 * Trigger.dev REST API Client
 *
 * Triggers Trigger.dev tasks from Deno edge functions via the REST API.
 * The @trigger.dev/sdk is Node.js only, so we use the HTTP API directly.
 */

const TRIGGER_API_URL = Deno.env.get("TRIGGER_API_URL") ?? "https://api.trigger.dev";
const TRIGGER_SECRET_KEY = Deno.env.get("TRIGGER_SECRET_KEY") ?? "";

export interface TriggerRunHandle {
  id: string;
  status: string;
}

/**
 * Triggers the matchmaking task via the Trigger.dev REST API.
 *
 * @param taskId - The task identifier (e.g., "matchmaking")
 * @param payload - The payload to pass to the task
 * @returns The run handle with the run ID
 */
export async function triggerTask<T = unknown>(
  taskId: string,
  payload: T,
): Promise<TriggerRunHandle> {
  if (!TRIGGER_SECRET_KEY) {
    throw new Error(
      "TRIGGER_SECRET_KEY is not set. Please configure it in your environment.",
    );
  }

  const response = await fetch(
    `${TRIGGER_API_URL}/api/v1/tasks/${taskId}/trigger`,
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

  return (await response.json()) as TriggerRunHandle;
}

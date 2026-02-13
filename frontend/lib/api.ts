import { Effect } from "effect";
import { fetchJson } from "./utils";

const API_BASE =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321";
const ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";

function fnUrl(name: string) {
  return `${API_BASE}/functions/v1/${name}`;
}

const authHeaders = () => ({
  Authorization: `Bearer ${ANON_KEY}`,
});

export async function fetchFruits(type?: string) {
  const url = type
    ? `${fnUrl("get-fruits")}?type=${type}`
    : fnUrl("get-fruits");
  return Effect.runPromise(fetchJson(url, { headers: authHeaders() }));
}

export async function fetchConversation(id: string) {
  return Effect.runPromise(
    fetchJson(`${fnUrl("get-conversation")}?id=${id}`, {
      headers: authHeaders(),
    })
  );
}

export async function fetchAnalytics() {
  return Effect.runPromise(
    fetchJson(fnUrl("get-analytics"), { headers: authHeaders() })
  );
}

export interface SSECallbacks {
  onFruitCreated: (data: {
    fruit: { attributes: Record<string, unknown>; preferences: Record<string, unknown> };
    communication: { attributes: string; preferences: string };
  }) => void;
  onMatchesFound: (data: { seekerId: string; matches: unknown[] }) => void;
  onLlmToken: (data: { token: string }) => void;
  onDone: (data: { seekerId: string }) => void;
  onError: (data: { message: string }) => void;
}

export function startNewConversation(
  type: "apple" | "orange",
  callbacks: SSECallbacks
): () => void {
  const fn = type === "apple" ? "get-incoming-apple" : "get-incoming-orange";
  const controller = new AbortController();

  fetch(fnUrl(fn), {
    headers: authHeaders(),
    signal: controller.signal,
  })
    .then(async (response) => {
      if (!response.body) {
        callbacks.onError({ message: "No response body" });
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        let currentEvent = "";
        for (const line of lines) {
          if (line.startsWith("event: ")) {
            currentEvent = line.slice(7);
          } else if (line.startsWith("data: ") && currentEvent) {
            try {
              const data = JSON.parse(line.slice(6));
              switch (currentEvent) {
                case "fruit_created":
                  callbacks.onFruitCreated(data);
                  break;
                case "matches_found":
                  callbacks.onMatchesFound(data);
                  break;
                case "llm_token":
                  callbacks.onLlmToken(data);
                  break;
                case "done":
                  callbacks.onDone(data);
                  break;
                case "error":
                  callbacks.onError(data);
                  break;
                case "no_matches":
                  callbacks.onError({
                    message: "No candidates available yet",
                  });
                  break;
              }
            } catch {
              // skip malformed JSON
            }
            currentEvent = "";
          }
        }
      }
    })
    .catch((err) => {
      if (err.name !== "AbortError") {
        callbacks.onError({ message: err.message });
      }
    });

  return () => controller.abort();
}

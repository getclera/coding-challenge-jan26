import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";

type Handler = (req: Request) => Response | Promise<Response>;

async function loadHandler(): Promise<Handler> {
  let capturedHandler: Handler | null = null;
  const denoAny = Deno as unknown as { serve: (...args: unknown[]) => unknown };
  const originalServe = denoAny.serve;

  denoAny.serve = (
    ...args: unknown[]
  ) => {
    const maybeHandler = args.at(-1);
    if (typeof maybeHandler !== "function") {
      throw new Error("Expected Deno.serve to receive a handler function");
    }
    capturedHandler = maybeHandler as Handler;
    return {} as Deno.HttpServer;
  };

  try {
    await import(`./index.ts?test=${crypto.randomUUID()}`);
  } finally {
    denoAny.serve = originalServe;
  }

  if (!capturedHandler) {
    throw new Error("Failed to capture Deno.serve handler");
  }

  return capturedHandler;
}

Deno.test("get-conversation-thread: rejects non-GET methods", async () => {
  const handler = await loadHandler();
  const response = await handler(
    new Request("http://localhost/functions/v1/get-conversation-thread", { method: "POST" }),
  );

  assertEquals(response.status, 405);
  assertEquals(await response.text(), "Method not allowed");
});

Deno.test("get-conversation-thread: returns 400 when conversationId is missing", async () => {
  const handler = await loadHandler();
  const response = await handler(
    new Request("http://localhost/functions/v1/get-conversation-thread", { method: "GET" }),
  );

  assertEquals(response.status, 400);
  assertEquals(await response.json(), { error: "Missing conversationId query parameter" });
});

Deno.test("get-conversation-thread: returns messages for valid conversationId", async () => {
  const handler = await loadHandler();
  const originalFetch = globalThis.fetch;

  let capturedBody = "";
  globalThis.fetch = (async (_input: URL | RequestInfo, init?: RequestInit) => {
    capturedBody = String(init?.body ?? "");

    return new Response(
      JSON.stringify([
        { status: "OK", result: null },
        {
          status: "OK",
          result: [
            {
              id: "message:1",
              conversation_id: "conversation:abc",
              role: "matchmaker",
              content: "Hello fruit",
              created_at: "2026-03-16T00:00:00Z",
            },
          ],
        },
      ]),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  try {
    const response = await handler(
      new Request(
        "http://localhost/functions/v1/get-conversation-thread?conversationId=conversation:abc",
        { method: "GET" },
      ),
    );

    assertEquals(response.status, 200);
    assertEquals(capturedBody.includes("FROM conversation_message"), true);
    assertEquals(capturedBody.includes("WHERE conversation_id = $conversationId"), true);
    assertEquals(
      capturedBody.includes('LET $conversationId = "conversation:abc";'),
      true,
    );

    const rows = await response.json();
    assertEquals(Array.isArray(rows), true);
    assertEquals(rows.length, 1);
    assertEquals(rows[0].id, "message:1");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

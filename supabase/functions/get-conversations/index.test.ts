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

Deno.test("get-conversations: rejects non-GET methods", async () => {
  const handler = await loadHandler();
  const response = await handler(new Request("http://localhost/functions/v1/get-conversations", {
    method: "POST",
  }));

  assertEquals(response.status, 405);
  assertEquals(await response.text(), "Method not allowed");
});

Deno.test("get-conversations: returns rows for GET with limit/status filters", async () => {
  const handler = await loadHandler();
  const originalFetch = globalThis.fetch;

  let capturedBody = "";
  let capturedAuthHeader = "";
  globalThis.fetch = (async (_input: URL | RequestInfo, init?: RequestInit) => {
    capturedBody = String(init?.body ?? "");
    capturedAuthHeader = String((init?.headers as Record<string, string>)?.Authorization ?? "");

    return new Response(
      JSON.stringify([
        { status: "OK", result: null },
        { status: "OK", result: null },
        { status: "OK", result: null },
        {
          status: "OK",
          result: [
            {
              id: "conversation:123",
              fruit_type: "apple",
              status: "completed",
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
      new Request("http://localhost/functions/v1/get-conversations?limit=25&status=completed", {
        method: "GET",
      }),
    );

    assertEquals(response.status, 200);
    assertEquals(capturedAuthHeader.startsWith("Basic "), true);
    assertEquals(capturedBody.includes("FROM conversation"), true);
    assertEquals(capturedBody.includes("WHERE ($hasStatus = false OR status = $status)"), true);
    assertEquals(capturedBody.includes("LIMIT $limit"), true);
    assertEquals(capturedBody.includes('LET $status = "completed";'), true);
    assertEquals(capturedBody.includes("LET $hasStatus = true;"), true);
    assertEquals(capturedBody.includes("LET $limit = 25;"), true);

    const rows = await response.json();
    assertEquals(Array.isArray(rows), true);
    assertEquals(rows.length, 1);
    assertEquals(rows[0].id, "conversation:123");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test("get-conversations: falls back to safe default limit", async () => {
  const handler = await loadHandler();
  const originalFetch = globalThis.fetch;

  let capturedBody = "";
  globalThis.fetch = (async (_input: URL | RequestInfo, init?: RequestInit) => {
    capturedBody = String(init?.body ?? "");
    return new Response(
      JSON.stringify([
        { status: "OK", result: null },
        { status: "OK", result: null },
        { status: "OK", result: null },
        { status: "OK", result: [] },
      ]),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  try {
    const response = await handler(
      new Request("http://localhost/functions/v1/get-conversations?limit=9999", {
        method: "GET",
      }),
    );

    assertEquals(response.status, 200);
    assertEquals(capturedBody.includes("LET $hasStatus = false;"), true);
    assertEquals(capturedBody.includes("LET $limit = 50;"), true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

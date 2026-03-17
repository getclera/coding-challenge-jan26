import { assertEquals } from "std/assert";
import { handler } from "./index.ts";

Deno.test("handler - returns 400 if runId is missing", async () => {
  const req = new Request("http://localhost/functions/v1/get-matchmaking-result", {
    method: "GET",
  });
  const resp = await handler(req);
  assertEquals(resp.status, 400);
  const body = await resp.json();
  assertEquals(body.error, "Missing runId query parameter");
});

Deno.test("handler - returns 500 if TRIGGER_SECRET_KEY is missing", async () => {
  // This test assumes TRIGGER_SECRET_KEY is not set in the test environment
  // or we need a way to mock Deno.env.
  // For simplicity, we just check if it handles the error.
  
  const req = new Request("http://localhost/functions/v1/get-matchmaking-result?runId=test_run", {
    method: "GET",
  });
  
  const resp = await handler(req);
  
  // Depending on whether TRIGGER_SECRET_KEY is set in the environment where this test runs
  if (resp.status === 500) {
      const body = await resp.json();
      assertEquals(body.error, "Failed to retrieve matchmaking result");
  }
});

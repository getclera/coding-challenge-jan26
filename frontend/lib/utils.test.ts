import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Effect, Exit } from "effect";
import {
  errorToUiMessage,
  FetchError,
  ApiError,
  fetchJson,
  fetchJsonWithRetry,
  fetchJsonWithTimeout,
  runEffect,
  runEffectOr,
} from "./utils";

/** Run effect and return Exit so tests can assert on failure value. */
function runEffectExit<T, E>(effect: Effect.Effect<T, E>): Promise<Exit.Exit<T, E>> {
  return Effect.runPromise(Effect.exit(effect));
}

/** Extract the first failure from an Exit failure cause (Effect Cause.Fail). */
function getFailure<E>(exit: Exit.Exit<unknown, E>): E | undefined {
  if (!Exit.isFailure(exit)) return undefined;
  const cause = exit.cause as { _tag: string; error?: E };
  return cause.error;
}

describe("errorToUiMessage", () => {
  it("maps FetchError to user message", () => {
    expect(errorToUiMessage(new FetchError("https://x.com", "Network error"))).toBe(
      "Network error"
    );
    expect(errorToUiMessage(new FetchError("https://x.com", ""))).toBe(
      "Network error. Please retry."
    );
  });

  it("maps ApiError 5xx to server error message", () => {
    expect(errorToUiMessage(new ApiError(500, "Internal Server Error"))).toBe(
      "Server error. Please try again later."
    );
    expect(errorToUiMessage(new ApiError(503, "Unavailable"))).toBe(
      "Server error. Please try again later."
    );
  });

  it("maps ApiError 404 to not found", () => {
    expect(errorToUiMessage(new ApiError(404, "Not Found"))).toBe("Not found.");
  });

  it("maps other ApiError to status message", () => {
    expect(errorToUiMessage(new ApiError(400, "Bad Request"))).toBe("Bad Request");
    expect(errorToUiMessage(new ApiError(403, ""))).toBe(
      "Request failed (403)."
    );
  });
});

describe("fetchJson", () => {
  const baseUrl = "https://api.example.com/data";

  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, _options?: RequestInit) => {
        if (url === baseUrl) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ foo: "bar" }),
          } as Response);
        }
        return Promise.reject(new Error("unexpected url"));
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns parsed JSON on 2xx", async () => {
    const result = await runEffect(fetchJson<{ foo: string }>(baseUrl));
    expect(result).toEqual({ foo: "bar" });
  });

  it("fails with ApiError on non-2xx", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 404,
      statusText: "Not Found",
    } as Response);

    const exit = await runEffectExit(fetchJson<unknown>(baseUrl));
    const failure = getFailure(exit);
    expect(failure).toBeDefined();
    expect(failure).toMatchObject({
      _tag: "ApiError",
      status: 404,
      message: "Not Found",
    });
  });

  it("fails with FetchError on network failure", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error("Network failure"));

    const exit = await runEffectExit(fetchJson<unknown>(baseUrl));
    const failure = getFailure(exit);
    expect(failure).toBeDefined();
    expect(failure).toMatchObject({
      _tag: "FetchError",
      message: "Network failure",
    });
  });

  it("fails with FetchError when response.json() throws", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.reject(new Error("Invalid JSON")),
    } as unknown as Response);

    const exit = await runEffectExit(fetchJson<unknown>(baseUrl));
    const failure = getFailure(exit);
    expect(failure).toBeDefined();
    expect(failure).toMatchObject({
      _tag: "FetchError",
      message: "Failed to parse JSON",
    });
  });
});

describe("runEffectOr", () => {
  it("returns value on success", async () => {
    const result = await runEffectOr(Effect.succeed(42), 0);
    expect(result).toBe(42);
  });

  it("returns fallback on failure", async () => {
    const result = await runEffectOr(
      Effect.fail(new ApiError(500, "error")),
      { empty: true }
    );
    expect(result).toEqual({ empty: true });
  });
});

describe("fetchJsonWithTimeout", () => {
  it("fails with FetchError on timeout", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})) // never resolves
    );

    const exit = await runEffectExit(
      fetchJsonWithTimeout<unknown>("https://slow.example.com", undefined, 50)
    );
    const failure = getFailure(exit);
    expect(failure).toBeDefined();
    expect(failure).toMatchObject({
      _tag: "FetchError",
      message: "Request timed out",
    });

    vi.unstubAllGlobals();
  });
});

describe("fetchJsonWithRetry", () => {
  const url = "https://api.example.com/flaky";

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("succeeds on first try when response is ok", async () => {
    let calls = 0;
    vi.stubGlobal("fetch", vi.fn(() => {
      calls++;
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ data: 1 }),
      } as Response);
    }));

    const result = await runEffect(fetchJsonWithRetry<{ data: number }>(url, undefined, 2));
    expect(result).toEqual({ data: 1 });
    expect(calls).toBe(1);
  });

  it("retries on failure then succeeds", async () => {
    let calls = 0;
    vi.stubGlobal("fetch", vi.fn(() => {
      calls++;
      if (calls < 2) {
        return Promise.resolve({ ok: false, status: 503, statusText: "Unavailable" } as Response);
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ data: 1 }),
      } as Response);
    }));

    const result = await runEffect(fetchJsonWithRetry<{ data: number }>(url, undefined, 3));
    expect(result).toEqual({ data: 1 });
    expect(calls).toBe(2);
  });

  it("fails after max retries", async () => {
    let calls = 0;
    vi.stubGlobal("fetch", vi.fn(() => {
      calls++;
      return Promise.resolve({
        ok: false,
        status: 500,
        statusText: "Server Error",
      } as Response);
    }));

    const exit = await runEffectExit(fetchJsonWithRetry<unknown>(url, undefined, 2));
    const failure = getFailure(exit);
    expect(failure).toBeDefined();
    expect(failure).toMatchObject({
      _tag: "ApiError",
      status: 500,
    });
    expect(calls).toBeGreaterThanOrEqual(2);
  });
});

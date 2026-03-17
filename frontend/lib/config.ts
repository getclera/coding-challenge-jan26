/**
 * Lightweight config for the frontend. Centralizes API base URL and defaults.
 * A full Effect Layer can be introduced later if the app gains more services or env needs.
 */

export function getApiBaseUrl(): string {
  return (
    process.env.SUPABASE_URL ??
    process.env.NEXT_PUBLIC_SUPABASE_URL ??
    "http://localhost:54321"
  );
}

export const DEFAULT_FETCH_TIMEOUT_MS = 10_000;
export const POLL_RESULT_TIMEOUT_MS = 5_000;

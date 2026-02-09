/**
 * Shared Configuration
 *
 * Single source of truth for config types, defaults, and constants
 * used by both the backend (Deno edge functions) and frontend (Next.js).
 *
 * ⚠️  Keep this file free of runtime-specific APIs (no Deno.*, no Node.js imports)
 *     so it can be imported from both environments.
 */

// =============================================================================
// Types
// =============================================================================

/** Matching algorithm parameters */
export interface MatchingConfig {
  /** Maximum number of matches to return */
  limit: number;
  /** Minimum mutual score % to include a match */
  minScore: number;
  /** Minimum confidence % to include a match */
  minConfidence: number;
}

/** LLM parameters */
export interface LLMConfig {
  /** LLM temperature (0 = precise, 1 = creative) */
  llmTemperature: number;
  /** LLM model ID on Groq */
  llmModel: string;
}

/** Combined admin config — the full set of tunable parameters sent from frontend */
export type AdminConfig = MatchingConfig & LLMConfig;

// =============================================================================
// Constants
// =============================================================================

/** Models available on Groq (IDs must match https://console.groq.com/docs/models) */
export const LLM_MODELS = [
  // Production models
  { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B", provider: "Meta", tier: "production" },
  { id: "llama-3.1-8b-instant", label: "Llama 3.1 8B", provider: "Meta", tier: "production" },
  { id: "openai/gpt-oss-120b", label: "GPT OSS 120B", provider: "OpenAI", tier: "production" },
  { id: "openai/gpt-oss-20b", label: "GPT OSS 20B", provider: "OpenAI", tier: "production" },
  // Production systems
  { id: "groq/compound", label: "Compound", provider: "Groq", tier: "production" },
  // Preview models
  { id: "meta-llama/llama-4-maverick-17b-128e-instruct", label: "Llama 4 Maverick 17B", provider: "Meta", tier: "preview" },
  { id: "meta-llama/llama-4-scout-17b-16e-instruct", label: "Llama 4 Scout 17B", provider: "Meta", tier: "preview" },
  { id: "qwen/qwen3-32b", label: "Qwen3 32B", provider: "Alibaba", tier: "preview" },
  { id: "moonshotai/kimi-k2-instruct-0905", label: "Kimi K2", provider: "Moonshot AI", tier: "preview" },
] as const;

// =============================================================================
// Defaults
// =============================================================================
                                      
export const DEFAULT_MATCHING_CONFIG: MatchingConfig = {
  limit: 5,
  minScore: 70,
  minConfidence: 0,
};

export const DEFAULT_LLM_CONFIG: LLMConfig = {
  llmTemperature: 0.7,
  llmModel: "llama-3.3-70b-versatile",
};

export const DEFAULT_ADMIN_CONFIG: AdminConfig = {
  ...DEFAULT_MATCHING_CONFIG,
  ...DEFAULT_LLM_CONFIG,
};

// =============================================================================
// LLM Constants
// =============================================================================

/** Maximum tokens for LLM-generated match summaries */
export const LLM_MAX_TOKENS = 500;

// =============================================================================
// Validation
// =============================================================================

/** Safe bounds for each admin config value */
export const CONFIG_BOUNDS = {
  limit: { min: 1, max: 50 },
  minScore: { min: 0, max: 100 },
  minConfidence: { min: 0, max: 100 },
  llmTemperature: { min: 0, max: 2 },
} as const;

/**
 * Validate and clamp admin config values to safe ranges.
 *
 * Accepts an untyped object (e.g. parsed from JSON) and returns
 * only the fields that pass type checks, clamped within bounds.
 * Invalid or missing fields are silently dropped so defaults apply.
 */
export function validateConfig(raw: Record<string, unknown>): Partial<AdminConfig> {
  const validated: Partial<AdminConfig> = {};

  if (typeof raw.limit === "number" && Number.isFinite(raw.limit)) {
    validated.limit = Math.max(
      CONFIG_BOUNDS.limit.min,
      Math.min(CONFIG_BOUNDS.limit.max, Math.round(raw.limit)),
    );
  }
  if (typeof raw.minScore === "number" && Number.isFinite(raw.minScore)) {
    validated.minScore = Math.max(
      CONFIG_BOUNDS.minScore.min,
      Math.min(CONFIG_BOUNDS.minScore.max, raw.minScore),
    );
  }
  if (typeof raw.minConfidence === "number" && Number.isFinite(raw.minConfidence)) {
    validated.minConfidence = Math.max(
      CONFIG_BOUNDS.minConfidence.min,
      Math.min(CONFIG_BOUNDS.minConfidence.max, raw.minConfidence),
    );
  }
  if (typeof raw.llmTemperature === "number" && Number.isFinite(raw.llmTemperature)) {
    validated.llmTemperature = Math.max(
      CONFIG_BOUNDS.llmTemperature.min,
      Math.min(CONFIG_BOUNDS.llmTemperature.max, raw.llmTemperature),
    );
  }
  if (typeof raw.llmModel === "string" && raw.llmModel.length > 0) {
    validated.llmModel = raw.llmModel;
  }

  return validated;
}

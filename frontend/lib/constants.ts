/**
 * Frontend Constants
 *
 * Single source of truth for magic numbers, thresholds, and configuration
 * values used across the frontend. Keeps chart components, panels, and
 * utilities free of unexplained literal values.
 */

// =============================================================================
// Score & Quality Thresholds
// =============================================================================

/** Thresholds for color-coding match scores (mutual, individual) */
export const SCORE_THRESHOLDS = {
  /** Scores >= these are considered "high" (green) */
  HIGH: 80,
  /** Scores >= these are considered "medium" (yellow); below is "low" (red) */
  MEDIUM: 50,
} as const;

/** Thresholds for color-coding confidence values */
export const CONFIDENCE_THRESHOLDS = {
  /** Confidence >= this is considered "high" (green) */
  HIGH: 75,
  /** Confidence >= this is considered "medium" (yellow); below is "low" (red) */
  MEDIUM: 50,
} as const;

/** Thresholds for determining score balance between apples and oranges */
export const BALANCE_THRESHOLDS = {
  /** Imbalance <= this is "well balanced" */
  BALANCED: 5,
  /** Imbalance <= this is "slightly imbalanced"; above is "imbalanced" */
  SLIGHTLY_IMBALANCED: 15,
} as const;

// =============================================================================
// Unmatched Fruit Analysis
// =============================================================================

/** Thresholds for identifying "difficult to match" traits */
export const UNMATCHED_ANALYSIS = {
  /** Size below this is considered unusual */
  UNUSUAL_SIZE_MIN: 4,
  /** Size above this is considered unusual */
  UNUSUAL_SIZE_MAX: 10,
  /** Weight below this (grams) is considered unusual */
  UNUSUAL_WEIGHT_MIN: 100,
  /** Weight above this (grams) is considered unusual */
  UNUSUAL_WEIGHT_MAX: 280,
  /** Fruits with this many or more preferences are "very picky" */
  PICKY_PREFERENCE_COUNT: 5,
  /** Size preference range narrower than this is considered "narrow" */
  NARROW_SIZE_RANGE: 3,
  /** Weight preference range narrower than this is considered "narrow" */
  NARROW_WEIGHT_RANGE: 50,
} as const;

// =============================================================================
// API & Network
// =============================================================================

/** Network and retry configuration */
export const API_CONFIG = {
  /** Timeout for conversation requests (seconds) */
  CONVERSATION_TIMEOUT_SECONDS: 30,
  /** Default number of retries for flaky requests */
  DEFAULT_MAX_RETRIES: 3,
  /** Default timeout for general API requests (milliseconds) */
  DEFAULT_TIMEOUT_MS: 5000,
  /** Base interval for exponential retry backoff */
  RETRY_BASE_INTERVAL: "100 millis" as const,
  /** Number of recent matches to fetch for the dashboard */
  RECENT_MATCHES_LIMIT: 10,
  /** Cache TTL for Groq model list (seconds) */
  MODELS_CACHE_TTL_SECONDS: 3600,
} as const;

"use server";

import { LLM_MODELS } from "@shared/config";
import { API_CONFIG } from "@/lib/constants";

/**
 * Groq model entry from their /models API
 */
interface GroqModel {
  id: string;
  object: string;
  created: number;
  owned_by: string;
  active: boolean;
  context_window?: number;
}

export interface ModelOption {
  id: string;
  label: string;
  provider: string;
}

/**
 * Model IDs to exclude (not useful for text generation)
 */
const EXCLUDED_PATTERNS = [
  "whisper",       // speech-to-text
  "guard",         // content moderation
  "safeguard",     // content moderation
  "prompt-guard",  // prompt injection detection
  "orpheus",       // text-to-speech
];

/**
 * Format a model ID into a human-readable label
 * e.g. "meta-llama/llama-4-maverick-17b-128e-instruct" → "Llama 4 Maverick 17B 128E Instruct"
 */
function formatModelLabel(id: string): string {
  // Take the part after the slash (or the full ID if no slash)
  const name = id.includes("/") ? id.split("/").pop()! : id;
  return name
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\b(\d+[bBmM])\b/g, (m) => m.toUpperCase()); // Capitalize size markers like 70b → 70B
}

/**
 * Extract provider from owned_by or model ID prefix
 */
function formatProvider(ownedBy: string, id: string): string {
  // Use the prefix before / if present
  if (id.includes("/")) {
    const prefix = id.split("/")[0];
    const providerMap: Record<string, string> = {
      "meta-llama": "Meta",
      "openai": "OpenAI",
      "groq": "Groq",
      "qwen": "Alibaba",
      "moonshotai": "Moonshot AI",
      "canopylabs": "Canopy Labs",
    };
    return providerMap[prefix] ?? prefix;
  }
  // Fall back to owned_by
  const ownerMap: Record<string, string> = {
    "Meta": "Meta",
    "OpenAI": "OpenAI",
    "Groq": "Groq",
  };
  return ownerMap[ownedBy] ?? ownedBy;
}

/**
 * Fetch available models from Groq's API.
 * Falls back to the hardcoded list if the API call fails.
 */
export async function fetchGroqModels(): Promise<ModelOption[]> {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    console.warn("GROQ_API_KEY not set — using hardcoded model list");
    return LLM_MODELS.map((m) => ({ id: m.id, label: m.label, provider: m.provider }));
  }

  try {
    const response = await fetch("https://api.groq.com/openai/v1/models", {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      // Cache for 1 hour — model list rarely changes
      next: { revalidate: API_CONFIG.MODELS_CACHE_TTL_SECONDS },
    });

    if (!response.ok) {
      throw new Error(`Groq API error: ${response.status}`);
    }

    const data = await response.json();
    const models: GroqModel[] = data.data ?? [];

    // Filter to active text-generation models only
    const filtered = models
      .filter((m) => m.active !== false)
      .filter((m) => !EXCLUDED_PATTERNS.some((p) => m.id.toLowerCase().includes(p)))
      .map((m) => ({
        id: m.id,
        label: formatModelLabel(m.id),
        provider: formatProvider(m.owned_by, m.id),
      }))
      .sort((a, b) => a.label.localeCompare(b.label));

    return filtered.length > 0
      ? filtered
      : LLM_MODELS.map((m) => ({ id: m.id, label: m.label, provider: m.provider }));
  } catch (error) {
    console.error("Failed to fetch Groq models, using fallback:", error);
    return LLM_MODELS.map((m) => ({ id: m.id, label: m.label, provider: m.provider }));
  }
}

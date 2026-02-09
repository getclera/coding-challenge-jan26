/**
 * LLM Integration via AI SDK (Groq Provider)
 *
 * Generates natural language match summaries using Vercel's AI SDK
 * with the Groq provider for fast inference.
 */

import type { FruitAttributes, FruitPreferences } from "./generateFruit.ts";
import type { MatchScore } from "./matching.ts";
import { DEFAULT_LLM_CONFIG, LLM_MAX_TOKENS } from "./config.ts";
import { generateText } from "ai";
import { createGroq } from "@ai-sdk/groq";

/**
 * Get a required environment variable or throw a descriptive error.
 */
function getRequiredEnv(key: string): string {
  const value = Deno.env.get(key);
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${key}. ` +
      `Ensure your .env file is loaded (see .env.example).`,
    );
  }
  return value;
}

// Create a Groq provider instance
const groq = createGroq({
  apiKey: getRequiredEnv("GROQ_API_KEY"),
});

/**
 * Format fruit attributes for the LLM prompt
 */
function formatAttributes(attrs: FruitAttributes): string {
  const lines: string[] = [];
  if (attrs.size !== null) lines.push(`Size: ${attrs.size}`);
  if (attrs.weight !== null) lines.push(`Weight: ${attrs.weight}g`);
  if (attrs.hasStem !== null) lines.push(`Has stem: ${attrs.hasStem ? "yes" : "no"}`);
  if (attrs.hasLeaf !== null) lines.push(`Has leaf: ${attrs.hasLeaf ? "yes" : "no"}`);
  if (attrs.hasWorm !== null) lines.push(`Has worm: ${attrs.hasWorm ? "yes" : "no"}`);
  if (attrs.shineFactor !== null) lines.push(`Shine: ${attrs.shineFactor}`);
  if (attrs.hasChemicals !== null) lines.push(`Chemical treatment: ${attrs.hasChemicals ? "yes" : "no"}`);
  return lines.join(", ");
}

/**
 * Format preferences for the LLM prompt
 */
function formatPreferences(prefs: FruitPreferences): string {
  const lines: string[] = [];
  if (prefs.size) {
    const parts: string[] = [];
    if (prefs.size.min !== undefined) parts.push(`min ${prefs.size.min}`);
    if (prefs.size.max !== undefined) parts.push(`max ${prefs.size.max}`);
    lines.push(`Size: ${parts.join(", ")}`);
  }
  if (prefs.weight) {
    const parts: string[] = [];
    if (prefs.weight.min !== undefined) parts.push(`min ${prefs.weight.min}g`);
    if (prefs.weight.max !== undefined) parts.push(`max ${prefs.weight.max}g`);
    lines.push(`Weight: ${parts.join(", ")}`);
  }
  if (prefs.hasStem !== undefined) lines.push(`Wants stem: ${prefs.hasStem ? "yes" : "no"}`);
  if (prefs.hasLeaf !== undefined) lines.push(`Wants leaf: ${prefs.hasLeaf ? "yes" : "no"}`);
  if (prefs.hasWorm !== undefined) lines.push(`Wants worm: ${prefs.hasWorm ? "yes" : "no"}`);
  if (prefs.shineFactor !== undefined) {
    const shine = Array.isArray(prefs.shineFactor) ? prefs.shineFactor.join(" or ") : prefs.shineFactor;
    lines.push(`Shine preference: ${shine}`);
  }
  if (prefs.hasChemicals !== undefined) lines.push(`Wants chemicals: ${prefs.hasChemicals ? "yes" : "no"}`);

  return lines.length > 0 ? lines.join(", ") : "No specific preferences";
}

/**
 * Generate a natural language summary of the match results
 */
export async function generateMatchSummary(
  searcherType: "apple" | "orange",
  searcherAttrs: FruitAttributes,
  searcherPrefs: FruitPreferences,
  matches: MatchScore[],
  temperature = DEFAULT_LLM_CONFIG.llmTemperature,
  model = DEFAULT_LLM_CONFIG.llmModel,
): Promise<string> {
  const otherType = searcherType === "apple" ? "orange" : "apple";

  // Build match descriptions
  const matchDescriptions = matches.map((m, i) => {
    return `Match #${i + 1} (${m.fruit.id}):
  - Attributes: ${formatAttributes(m.fruit.attributes)}
  - Mutual compatibility: ${m.mutualScore}%
  - How well they meet the ${searcherType}'s preferences: ${m.searcherToCandidate.score}%
  - How well the ${searcherType} meets their preferences: ${m.candidateToSearcher.score}%`;
  }).join("\n\n");

  const systemPrompt = `You are a friendly and witty matchmaker for fruits. Your job is to announce match results in an engaging, warm way. Keep it concise but informative. Use a conversational tone. Don't use headers or bullet points — write in flowing paragraphs. Keep the response to 2-3 short paragraphs.`;

  const userPrompt = matches.length > 0
    ? `A new ${searcherType} just arrived looking for a match!

The ${searcherType}'s attributes: ${formatAttributes(searcherAttrs)}
The ${searcherType}'s preferences: ${formatPreferences(searcherPrefs)}

We found ${matches.length} compatible ${otherType}(s) out of the pool. Here are the matches:

${matchDescriptions}

Please announce these match results to the ${searcherType}. Explain why the top match is a good fit based on how their attributes align with each other's preferences. Be encouraging and fun!`
    : `A new ${searcherType} just arrived looking for a match!

The ${searcherType}'s attributes: ${formatAttributes(searcherAttrs)}
The ${searcherType}'s preferences: ${formatPreferences(searcherPrefs)}

Unfortunately, we couldn't find any ${otherType}s that met the compatibility threshold.

Please gently break this news to the ${searcherType}. Be kind and encouraging — suggest they keep looking or that new ${otherType}s arrive all the time.`;

  const { text } = await generateText({
    model: groq(model),
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature,
    maxTokens: LLM_MAX_TOKENS,
  });

  return text || "No response generated.";
}

// =============================================================================
// Match Notifications (messages addressed to the matched fruits)
// =============================================================================

export interface MatchNotification {
  /** The ID of the matched fruit receiving the notification */
  fruitId: string;
  /** The LLM-generated notification message */
  message: string;
}

/**
 * Generate personalized notifications for each matched fruit, telling them
 * that a new fruit has arrived and matched with them.
 *
 * Uses a single LLM call that produces one short blurb per match in JSON,
 * which we then parse into individual notifications.
 */
export async function generateMatchNotifications(
  searcherType: "apple" | "orange",
  searcherAttrs: FruitAttributes,
  matches: MatchScore[],
  temperature = DEFAULT_LLM_CONFIG.llmTemperature,
  model = DEFAULT_LLM_CONFIG.llmModel,
): Promise<MatchNotification[]> {
  if (matches.length === 0) return [];

  const otherType = searcherType === "apple" ? "orange" : "apple";

  const matchList = matches.map((m) => {
    return `- ${m.fruit.id}: mutual score ${m.mutualScore}%, ` +
      `how well the new ${searcherType} meets their preferences: ${m.candidateToSearcher.score}%`;
  }).join("\n");

  const systemPrompt = `You are a friendly matchmaker for fruits. Your task is to write short, personalized notification messages for ${otherType}s who just got matched with a new ${searcherType}. Each message should be 2-3 sentences, warm and encouraging. Address the ${otherType} directly. Mention what makes the new ${searcherType} a good fit for them specifically. Return ONLY a valid JSON array of objects with "fruitId" and "message" fields. No markdown, no code fences, just the JSON array.`;

  const userPrompt = `A new ${searcherType} just arrived with these attributes: ${formatAttributes(searcherAttrs)}

The following ${otherType}s matched with this new ${searcherType}:
${matchList}

Write a short personalized notification for each ${otherType} listed above, letting them know they've been matched. Return a JSON array like: [{"fruitId": "...", "message": "..."}]`;

  const { text } = await generateText({
    model: groq(model),
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature,
    maxTokens: LLM_MAX_TOKENS * 2, // more tokens since we're generating for multiple fruits
  });

  // Parse the JSON response
  try {
    const parsed = JSON.parse(text || "[]");
    if (Array.isArray(parsed)) {
      return parsed
        .filter((item: unknown): item is { fruitId: string; message: string } =>
          typeof item === "object" && item !== null &&
          typeof (item as Record<string, unknown>).fruitId === "string" &&
          typeof (item as Record<string, unknown>).message === "string"
        )
        .map((item) => ({ fruitId: item.fruitId, message: item.message }));
    }
  } catch {
    // If JSON parsing fails, return a fallback notification for each match
    console.warn("Failed to parse match notifications JSON, using fallback");
  }

  // Fallback: generate a generic notification for each match
  return matches.map((m) => ({
    fruitId: m.fruit.id,
    message: `Great news! A new ${searcherType} just arrived and you're a match with a ${m.mutualScore}% mutual compatibility score. Check it out!`,
  }));
}

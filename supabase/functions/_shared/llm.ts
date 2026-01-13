/**
 * LLM Integration
 *
 * Provides Claude integration for:
 * 1. Parsing natural language fruit communications into structured data
 * 2. Generating romantic matchmaker consultant responses
 */

import Anthropic from "@anthropic-ai/sdk";
import type {FruitAttributes, FruitPreferences, ShineFactor,} from "./surrealdb.ts";
import type {MutualMatchResult} from "./matching.ts";

// =============================================================================
// Configuration
// =============================================================================

const MODEL = "claude-sonnet-4-20250514";

/**
 * Get Anthropic client
 */
function getAnthropicClient(): Anthropic {
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY environment variable is required");
  }
  return new Anthropic({apiKey});
}

// =============================================================================
// Types
// =============================================================================

export interface ParsedFruitData {
  attributes: FruitAttributes;
  preferences: FruitPreferences;
}

// =============================================================================
// Parsing System Prompt
// =============================================================================

const PARSING_SYSTEM_PROMPT = `You are parsing a fruit's dating profile into structured data.

ATTRIBUTE SCHEMA (extract from their self-description):
- size: number [2-14], typical range 5-9
- weight: number in grams [50-350], typical range 120-240
- hasStem: boolean
- hasLeaf: boolean
- hasWorm: boolean
- shineFactor: one of ["dull", "neutral", "shiny", "extraShiny"]
- hasChemicals: boolean

PREFERENCE SCHEMA (extract from what they're looking for):
- size: { min?: number, max?: number }
- weight: { min?: number, max?: number }
- hasStem, hasLeaf, hasWorm, hasChemicals: boolean
- shineFactor: single value OR array of acceptable values

INTERPRETATION GUIDELINES:
- "big/large/sizeable" → size.min around 7-8
- "small/petite/compact" → size.max around 5-6
- "average/medium" → size: { min: 5, max: 8 }
- "heavy/hefty" → weight.min around 200
- "light/lightweight" → weight.max around 150
- "shiny" → shineFactor: "shiny"
- "really shines/gleams/sparkles" → shineFactor: "extraShiny"
- "shiny or extra shiny" → shineFactor: ["shiny", "extraShiny"]
- "no worms/worm-free" → hasWorm: false (as preference)
- "dealbreaker" language indicates strong preference
- If an attribute is not mentioned, set it to null
- If a preference is not mentioned, omit it from the preferences object

Return JSON only, no explanation:
{
  "attributes": { ... },
  "preferences": { ... }
}`;

// =============================================================================
// Consultant System Prompt
// =============================================================================

const CONSULTANT_SYSTEM_PROMPT = `You are a warm, friendly matchmaking consultant helping fruits find their perfect match.

Given:
- The incoming fruit's profile (what they said about themselves and what they want)
- A list of potential matches with compatibility scores and any conflicts

Generate a helpful response that:
1. Acknowledges their preferences
2. Presents the matches naturally (best first)
3. Explains why the top match is good (specific compatibility points)
4. If matches are poor, gently suggest relaxing preferences
5. Keep it conversational, overly romantic, and humorous

Tone: Overly romantic, humorous, poetic, and dramatic. Like a romance novelist or an overly enthusiastic cupid finding "true love".

Format your response as flowing prose, not bullet points. Use emojis sparingly but effectively.
Keep responses between 150-300 words.`;

// =============================================================================
// Parsing Function
// =============================================================================

/**
 * Parse natural language fruit communication into structured data
 */
export async function parseFruitCommunication(
    attributesText: string,
    preferencesText: string
): Promise<ParsedFruitData> {
  const client = getAnthropicClient();

  const userMessage = `SELF-DESCRIPTION:
${attributesText}

WHAT THEY'RE LOOKING FOR:
${preferencesText}`;

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    system: PARSING_SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: userMessage,
      },
    ],
  });

  // Extract text content
  const textContent = response.content.find((c) => c.type === "text");
  if (!textContent || textContent.type !== "text") {
    throw new Error("No text response from LLM");
  }

  // Parse JSON response
  try {
    const parsed = JSON.parse(textContent.text);
    return validateParsedData(parsed);
  } catch (error) {
    console.error("Failed to parse LLM response:", textContent.text);
    throw new Error(`Failed to parse LLM response: ${error}`);
  }
}

/**
 * Validate and clean parsed data
 */
function validateParsedData(data: unknown): ParsedFruitData {
  if (!data || typeof data !== "object") {
    throw new Error("Invalid parsed data: not an object");
  }

  const obj = data as Record<string, unknown>;

  // Validate attributes
  const attributes = obj.attributes as Record<string, unknown> | undefined;
  if (!attributes || typeof attributes !== "object") {
    throw new Error("Invalid parsed data: missing attributes");
  }

  // Validate preferences
  const preferences = obj.preferences as Record<string, unknown> | undefined;
  if (!preferences || typeof preferences !== "object") {
    throw new Error("Invalid parsed data: missing preferences");
  }

  // Clean and validate attributes
  const cleanedAttributes: FruitAttributes = {
    size: typeof attributes.size === "number" ? attributes.size : null,
    weight: typeof attributes.weight === "number" ? attributes.weight : null,
    hasStem: typeof attributes.hasStem === "boolean" ? attributes.hasStem : null,
    hasLeaf: typeof attributes.hasLeaf === "boolean" ? attributes.hasLeaf : null,
    hasWorm: typeof attributes.hasWorm === "boolean" ? attributes.hasWorm : null,
    shineFactor: isValidShineFactor(attributes.shineFactor)
        ? (attributes.shineFactor as ShineFactor)
        : null,
    hasChemicals:
        typeof attributes.hasChemicals === "boolean"
            ? attributes.hasChemicals
            : null,
  };

  // Clean and validate preferences
  const cleanedPreferences: FruitPreferences = {};

  if (preferences.size && typeof preferences.size === "object") {
    const sizeObj = preferences.size as Record<string, unknown>;
    cleanedPreferences.size = {};
    if (typeof sizeObj.min === "number") {
      cleanedPreferences.size.min = sizeObj.min;
    }
    if (typeof sizeObj.max === "number") {
      cleanedPreferences.size.max = sizeObj.max;
    }
    if (Object.keys(cleanedPreferences.size).length === 0) {
      delete cleanedPreferences.size;
    }
  }

  if (preferences.weight && typeof preferences.weight === "object") {
    const weightObj = preferences.weight as Record<string, unknown>;
    cleanedPreferences.weight = {};
    if (typeof weightObj.min === "number") {
      cleanedPreferences.weight.min = weightObj.min;
    }
    if (typeof weightObj.max === "number") {
      cleanedPreferences.weight.max = weightObj.max;
    }
    if (Object.keys(cleanedPreferences.weight).length === 0) {
      delete cleanedPreferences.weight;
    }
  }

  if (typeof preferences.hasStem === "boolean") {
    cleanedPreferences.hasStem = preferences.hasStem;
  }
  if (typeof preferences.hasLeaf === "boolean") {
    cleanedPreferences.hasLeaf = preferences.hasLeaf;
  }
  if (typeof preferences.hasWorm === "boolean") {
    cleanedPreferences.hasWorm = preferences.hasWorm;
  }
  if (typeof preferences.hasChemicals === "boolean") {
    cleanedPreferences.hasChemicals = preferences.hasChemicals;
  }

  // Handle shineFactor preference (can be single value or array)
  if (preferences.shineFactor) {
    if (Array.isArray(preferences.shineFactor)) {
      const validFactors = preferences.shineFactor.filter(isValidShineFactor);
      if (validFactors.length > 0) {
        cleanedPreferences.shineFactor = validFactors as ShineFactor[];
      }
    } else if (isValidShineFactor(preferences.shineFactor)) {
      cleanedPreferences.shineFactor = preferences.shineFactor as ShineFactor;
    }
  }

  return {
    attributes: cleanedAttributes,
    preferences: cleanedPreferences,
  };
}

/**
 * Check if a value is a valid shine factor
 */
function isValidShineFactor(value: unknown): boolean {
  return (
      typeof value === "string" &&
      ["dull", "neutral", "shiny", "extraShiny"].includes(value)
  );
}

// =============================================================================
// Consultant Response Function
// =============================================================================

/**
 * Generate a romantic matchmaker consultant response
 */
export async function generateConsultantResponse(
    fruitType: "apple" | "orange",
    attributesText: string,
    preferencesText: string,
    matches: MutualMatchResult[]
): Promise<string> {
  const client = getAnthropicClient();

  const oppositeType = fruitType === "apple" ? "orange" : "apple";

  // Format matches for the prompt
  const matchesDescription = formatMatchesForPrompt(matches);

  const userMessage = buildConsultantUserMessage(fruitType, oppositeType, attributesText,
      preferencesText, matchesDescription);

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    system: CONSULTANT_SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: userMessage,
      },
    ],
  });

  // Extract text content
  const textContent = response.content.find((c) => c.type === "text");
  if (!textContent || textContent.type !== "text") {
    throw new Error("No text response from LLM");
  }

  return textContent.text;
}

/**
 * Format matches for the consultant prompt
 */
function formatMatchesForPrompt(matches: MutualMatchResult[]): string {
  return matches
  .map((match, index) => {
    const scorePercent = (match.mutualScore * 100).toFixed(1);
    const attrs = match.candidate.attributes;

    let description = `Match #${index + 1} (${scorePercent}% compatibility):\n`;
    description += `  - Size: ${attrs.size ?? "unknown"}\n`;
    description += `  - Weight: ${attrs.weight ?? "unknown"}g\n`;
    description += `  - Shine: ${attrs.shineFactor ?? "unknown"}\n`;
    description += `  - Has stem: ${attrs.hasStem ?? "unknown"}\n`;
    description += `  - Has leaf: ${attrs.hasLeaf ?? "unknown"}\n`;
    description += `  - Has worm: ${attrs.hasWorm ?? "unknown"}\n`;
    description += `  - Has chemicals: ${attrs.hasChemicals ?? "unknown"}\n`;
    description += `  - Violations: ${match.totalViolations}`;

    return description;
  })
  .join("\n\n");
}

/**
 * Build the user message for consultant response
 */
function buildConsultantUserMessage(
    fruitType: string,
    oppositeType: string,
    attributesText: string,
    preferencesText: string,
    matchesDescription: string
): string {
  return `A new ${fruitType} has arrived seeking their perfect ${oppositeType} match!

THEIR SELF-DESCRIPTION:
${attributesText}

WHAT THEY'RE LOOKING FOR:
${preferencesText}

POTENTIAL MATCHES FOUND:
${matchesDescription}

Please provide a romantic, dramatic matchmaker response presenting these matches to the ${fruitType}.`;
}

/**
 * Generate a romantic matchmaker consultant response with streaming
 * Returns an async generator that yields text chunks
 */
export async function* generateConsultantResponseStreaming(
    fruitType: "apple" | "orange",
    attributesText: string,
    preferencesText: string,
    matches: MutualMatchResult[]
): AsyncGenerator<string, void, unknown> {
  const client = getAnthropicClient();

  const oppositeType = fruitType === "apple" ? "orange" : "apple";

  // Format matches for the prompt
  const matchesDescription = formatMatchesForPrompt(matches);

  const userMessage = buildConsultantUserMessage(fruitType, oppositeType, attributesText,
      preferencesText, matchesDescription);

  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: 1024,
    system: CONSULTANT_SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: userMessage,
      },
    ],
  });

  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      yield event.delta.text;
    }
  }
}

// =============================================================================
// Fallback Response (for when LLM is unavailable)
// =============================================================================

/**
 * Generate a simple fallback response without LLM
 */
export function generateFallbackResponse(
    fruitType: "apple" | "orange",
    matches: MutualMatchResult[]
): string {
  const oppositeType = fruitType === "apple" ? "orange" : "apple";

  if (matches.length === 0) {
    return `Alas, dear ${fruitType}, the ${oppositeType} grove is empty! No matches could be found at this time. Perhaps try again later when more ${oppositeType}s have arrived? 🍊`;
  }

  const topMatch = matches[0];
  const scorePercent = (topMatch.mutualScore * 100).toFixed(1);

  let response = `✨ Oh, what joy! I have found ${matches.length} potential ${oppositeType} match${matches.length
  > 1 ? "es" : ""} for you!\n\n`;

  response += `💕 Your top match has a ${scorePercent}% compatibility score! `;

  if (topMatch.totalViolations === 0) {
    response += `A perfect harmony with no conflicts whatsoever!\n`;
  } else {
    response += `There ${topMatch.totalViolations === 1 ? "is"
        : "are"} ${topMatch.totalViolations} minor preference conflict${topMatch.totalViolations > 1
        ? "s" : ""}, but love conquers all!\n`;
  }

  const attrs = topMatch.candidate.attributes;
  response += `\nThis lovely ${oppositeType} is size ${attrs.size?.toFixed(1)
  ?? "unknown"}, weighs ${attrs.weight ?? "unknown"}g, and has a ${attrs.shineFactor
  ?? "mysterious"} shine. `;

  if (attrs.hasStem) {
    response += `They proudly sport a stem. `;
  }
  if (attrs.hasLeaf) {
    response += `A beautiful leaf adorns them. `;
  }
  if (!attrs.hasWorm) {
    response += `Completely worm-free! `;
  }
  if (!attrs.hasChemicals) {
    response += `All natural, no chemicals! `;
  }

  response += `\n\n🎯 May your fruity love story begin!`;

  return response;
}

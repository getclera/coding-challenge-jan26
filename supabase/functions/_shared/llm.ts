/**
 * LLM Integration for Match Announcements
 *
 * Uses Ollama (local LLM) to generate natural language match announcements
 * that highlight compatibility, neutral areas, and differences.
 */

import type { MatchScore } from "./matching.ts";
import type { StoredFruit } from "./db.ts";
import type { MatchDecision } from "./decision-matrix.ts";

// Ollama API configuration
const OLLAMA_URL = Deno.env.get("OLLAMA_URL") || "http://localhost:11434";
const OLLAMA_MODEL = Deno.env.get("OLLAMA_MODEL") || "llama3.2:3b";

// ============================================================================
// Types
// ============================================================================

export interface MatchAnnouncementInput {
  apple: StoredFruit;
  orange: StoredFruit;
  score: MatchScore;
  decision?: MatchDecision;  // Optional: enhances prompt with decision context
}

// ============================================================================
// Ollama API Client
// ============================================================================

/**
 * Call Ollama API to generate text
 */
async function callOllama(prompt: string): Promise<string> {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        prompt: prompt,
        stream: false,
        options: {
          temperature: 0.7,
          top_p: 0.9,
          max_tokens: 500,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.response.trim();
  } catch (error) {
    console.error("Failed to call Ollama:", error);
    throw new Error(`LLM generation failed: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

// ============================================================================
// Prompt Generation
// ============================================================================

/**
 * Get decision-specific guidance for LLM prompt
 */
function getDecisionGuidance(decision?: MatchDecision): string {
  if (!decision) {
    return "Provide a balanced assessment based on the scores.";
  }

  const actionGuidance: Record<string, string> = {
    STRONG_RECOMMEND: `This is an EXCELLENT match - emphasize confidence and enthusiasm!
- Use positive, excited tone
- Highlight that data is complete and score is high
- Focus on specific compatible areas
- This is a strong recommendation`,

    RECOMMEND: `This is a GOOD match with some data gaps:
- Use positive but measured tone
- Acknowledge the good score
- Mention some data is missing but available info is solid
- Recommend proceeding with moderate confidence`,

    CAUTIOUS_RECOMMEND: `This looks PROMISING but data is LIMITED:
- Use hopeful but careful tone
- Emphasize the high score based on known data
- Be honest about data limitations: ${decision.dataRequest?.missingFields.candidateAttributes.join(", ") || "some fields"}
- Suggest completing profile to confirm: "${decision.dataRequest?.promptTemplate || "More data would help confirm this match"}"
- Frame as "potential great match pending confirmation"`,

    MODERATE_MATCH: `This is an ACCEPTABLE match, not ideal:
- Use neutral, balanced tone
- Acknowledge it's not perfect but could work
- Mention specific areas that don't align as well
- Frame as "worth considering" rather than "strong match"`,

    TENTATIVE: `This is an UNCERTAIN match:
- Use cautious, exploratory tone
- Emphasize uncertainty due to mixed signals
- Suggest exploring cautiously
- Note this could go either way`,

    REQUEST_DATA: `We need MORE DATA to assess properly:
- Use helpful, informative tone
- Explain what's preventing proper assessment
- List specific missing fields: ${decision.dataRequest?.missingFields.candidateAttributes.join(", ") || "various attributes"}
- Emphasize "${decision.dataRequest?.promptTemplate || "More information would help evaluate compatibility"}"
- Focus on the data request rather than making a recommendation`,
  };

  return actionGuidance[decision.action] || "Provide a balanced assessment.";
}

/**
 * Generate a detailed prompt for match announcement
 */
function generateMatchPrompt(input: MatchAnnouncementInput): string {
  const { apple, orange, score, decision } = input;

  // Extract communication strings
  const appleAttrs = apple.communication?.attributes || "No description available.";
  const applePrefs = apple.communication?.preferences || "No preferences specified.";
  const orangeAttrs = orange.communication?.attributes || "No description available.";
  const orangePrefs = orange.communication?.preferences || "No preferences specified.";

  // Get decision-specific guidance
  const decisionGuidance = getDecisionGuidance(decision);

  // Build the prompt
  return `You are a friendly matchmaker announcing a match between an apple and an orange. Write a warm, conversational announcement (2-3 paragraphs, ~150-200 words) that explains their compatibility.

**APPLE'S PROFILE:**
${appleAttrs}

${applePrefs}

**ORANGE'S PROFILE:**
${orangeAttrs}

${orangePrefs}

**MATCH SCORES:**
- Combined Score: ${score.combined.score}%
- Combined Completeness: ${score.combined.completeness}%
- Apple → Orange: ${score.appleToOrange.score}% (${score.appleToOrange.completeness}% complete)
- Orange → Apple: ${score.orangeToApple.score}% (${score.orangeToApple.completeness}% complete)

**MATCH TYPE:** ${decision?.action || "STANDARD_MATCH"}

**GUIDANCE:**
${decisionGuidance}

**REQUIREMENTS:**
Write a natural, warm announcement in 3 sections:

1. **Opening (1-2 sentences):** Greet and announce the match with enthusiasm appropriate to the match type

2. **What Makes Them Compatible (or Not):**
   - ✅ **Compatible Areas:** Explicitly mention which preferences align well
   - 🟡 **Neutral/Unknown:** Note any areas where data is missing
   - ⚠️ **Differences:** Mention mismatches honestly but positively
   ${decision?.action === "CAUTIOUS_RECOMMEND" || decision?.action === "REQUEST_DATA" ?
     `- 📋 **Data Needed:** Explain which fields would help: ${decision.dataRequest?.missingFields.candidateAttributes.join(", ") || ""}` : ""}

3. **Closing (1-2 sentences):** Assess match quality based on the scores and match type. Follow the guidance above for tone.

Keep it conversational and natural. Use actual attribute details - don't be generic!

MATCH ANNOUNCEMENT:`;
}

// ============================================================================
// Main Export
// ============================================================================

/**
 * Generate a match announcement using LLM
 *
 * @param input - Match data including apple, orange, and scores
 * @returns Natural language announcement describing the match
 */
export async function generateMatchAnnouncement(
  input: MatchAnnouncementInput
): Promise<string> {
  const prompt = generateMatchPrompt(input);
  const announcement = await callOllama(prompt);
  return announcement;
}

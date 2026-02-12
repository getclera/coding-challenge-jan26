import OpenAI from "npm:openai@^4.73.0";
import type { Fruit } from "./generateFruit.ts";
import type { MatchResult } from "./matching.ts";

const openai = new OpenAI({
  apiKey: Deno.env.get("OPENAI_API_KEY"),
});

export async function generateMatchNarrative(
  newFruit: Fruit & { id: string },
  newFruitComm: { attributes: string; preferences: string },
  topMatch: MatchResult | null
): Promise<string> {
  try {
    if (!topMatch) {
      const prompt = `You're a friendly matchmaker. A ${newFruit.type} just joined the matchmaking system.

**Their profile:**
${newFruitComm.attributes}

${newFruitComm.preferences}

Unfortunately, there are no compatible matches in the system right now. Write a warm, encouraging message (2-3 sentences) letting them know we'll keep looking for their perfect match.`;

      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 256,
        temperature: 0.8,
      });

      return completion.choices[0]?.message?.content ||
        "Welcome! We're still looking for your perfect match. Check back soon!";
    }

    const candidate = topMatch.candidate;
    const prompt = `You're a friendly, enthusiastic matchmaker. A ${newFruit.type} just entered the system, and we found a great match!

**New ${newFruit.type}'s profile:**
${newFruitComm.attributes}

${newFruitComm.preferences}

**Top match (a ${candidate.type}):**
- Type: ${candidate.type}
- Size: ${candidate.attributes.size ?? 'unknown'}
- Weight: ${candidate.attributes.weight ?? 'unknown'}
- Has stem: ${candidate.attributes.hasStem ?? 'unknown'}
- Has leaf: ${candidate.attributes.hasLeaf ?? 'unknown'}
- Has worm: ${candidate.attributes.hasWorm ?? 'unknown'}
- Shine factor: ${candidate.attributes.shineFactor ?? 'unknown'}
- Has chemicals: ${candidate.attributes.hasChemicals ?? 'unknown'}

**Compatibility scores:**
- ${newFruit.type} → ${candidate.type}: ${topMatch.newToMatchedScore.score}%
- ${candidate.type} → ${newFruit.type}: ${topMatch.matchedToNewScore.score}%
- Mutual compatibility: ${topMatch.mutualScore}%

Write a warm, personalized message (3-4 sentences) announcing this match. Highlight why they're compatible based on the scores and what makes this pairing special. Keep it upbeat, fun, and natural - like a real matchmaker would talk!`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 512,
      temperature: 0.8,
    });

    return completion.choices[0]?.message?.content ||
      `Great news! We found a ${topMatch.mutualScore}% compatible match with a ${candidate.type}!`;

  } catch (error) {
    console.error("LLM error:", error);

    if (!topMatch) {
      return "Welcome to the matchmaking system! We're searching for your perfect match.";
    }

    return `Exciting news! We found a ${topMatch.mutualScore}% compatible match with a ${topMatch.candidate.type}. This looks like a great pairing!`;
  }
}

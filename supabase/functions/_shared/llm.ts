// LLM call for the match messages. Prompt, checks and the template fallback are in messages.ts.
import { generateText, Output } from "npm:ai@7.1.5";
import { createAnthropic } from "npm:@ai-sdk/anthropic@4.0.120";
import { z } from "npm:zod@4.6.7";
import {
  buildPrompt,
  checkFaithful,
  type FallbackReason,
  fallbackMessages,
  type MessageInput,
  type WrittenMessages,
} from "./messages.ts";

const MODEL = Deno.env.get("ANTHROPIC_MODEL") ?? "claude-sonnet-5-5";
const ATTEMPTS = 2;
const TIMEOUT_MS = 20_000; // per attempt

const schema = z.object({
  toNewcomer: z.object({
    intro: z.string(),
    matches: z.array(z.object({ candidateId: z.string(), mutualPercent: z.number(), why: z.string() })),
  }),
  toMatches: z.array(z.object({ candidateId: z.string(), mutualPercent: z.number(), message: z.string() })),
});

export async function writeMessages(input: MessageInput): Promise<WrittenMessages> {
  const fallback = (attempts: number, fallbackReason: FallbackReason): WrittenMessages => ({
    ...fallbackMessages(input),
    source: "fallback",
    attempts,
    fallbackReason,
  });

  if (input.matches.length === 0) return fallback(0, "no_matches");
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) return fallback(0, "no_api_key");

  const anthropic = createAnthropic({ apiKey });
  const { system, prompt } = buildPrompt(input);

  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const { output } = await generateText({
        model: anthropic(MODEL),
        system,
        prompt,
        output: Output.object({ schema }),
        maxRetries: 0, // the loop retries, including after a failed check
        abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const problems = checkFaithful(output, input.matches);
      if (problems.length === 0) return { ...output, source: "llm", attempts: attempt };
      console.warn(`LLM attempt ${attempt} failed the faithfulness check:`, problems);
    } catch (error) {
      console.warn(`LLM attempt ${attempt} failed:`, error instanceof Error ? error.message : error);
    }
  }
  return fallback(ATTEMPTS, "llm_failed");
}

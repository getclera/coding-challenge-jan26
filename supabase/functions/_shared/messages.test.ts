// The answer check catches each kind of wrong answer; the template always passes. Run with: pnpm test
import { test } from "node:test";
import { deepEqual, equal, ok } from "node:assert/strict";
import type { FruitAttributes } from "./generateFruit.ts";
import { rankCandidates } from "./score.ts";
import {
  buildPrompt,
  checkFaithful,
  fallbackMessages,
  type MatchMessages,
  type MessageInput,
  toPercent,
} from "./messages.ts";

const fruit = (overrides: Partial<FruitAttributes> = {}): FruitAttributes => ({
  size: 7,
  weight: 180,
  hasStem: true,
  hasLeaf: false,
  hasWorm: false,
  shineFactor: "shiny",
  hasChemicals: false,
  ...overrides,
});

// A new apple and three oranges with different fits (scores 100%, 80%, 0%).
const apple = { attributes: fruit(), preferences: { hasWorm: false, size: { min: 6 } }, importance: { hasWorm: "must" as const } };
const oranges = [
  { id: "fruit:a", attributes: fruit(), preferences: { hasStem: true } },
  { id: "fruit:b", attributes: fruit({ size: 5 }), preferences: { hasLeaf: true } },
  { id: "fruit:c", attributes: fruit({ size: 4 }), preferences: {} },
];
const matches = rankCandidates(apple, oranges);
const input: MessageInput = {
  newcomer: {
    type: "apple",
    attributes: apple.attributes,
    said: { attributes: "So I'm an apple.", preferences: "Worm-free is a must for me." },
  },
  matches,
  candidateAttributes: Object.fromEntries(oranges.map((o) => [o.id, o.attributes])),
};

const faithful = (): MatchMessages => ({
  toNewcomer: {
    intro: `Three oranges for you, the best at ${toPercent(matches[0].mutual)}%!`,
    matches: matches.map((m) => ({
      candidateId: m.candidateId,
      mutualPercent: toPercent(m.mutual),
      why: "Worm-free, like you asked.",
    })),
  },
  toMatches: matches.map((m) => ({
    candidateId: m.candidateId,
    mutualPercent: toPercent(m.mutual),
    message: `A new apple likes you: ${toPercent(m.mutual)}% match.`,
  })),
});

test("a faithful answer passes", () => {
  deepEqual(checkFaithful(faithful(), matches), []);
});

test("catches a wrong score", () => {
  const m = faithful();
  m.toNewcomer.matches[0].mutualPercent += 1;
  equal(checkFaithful(m, matches).length, 1);
});

test("catches an invented fruit and a missing one", () => {
  const m = faithful();
  m.toMatches[0].candidateId = "fruit:made-up";
  const problems = checkFaithful(m, matches);
  ok(problems.some((p) => p.includes("unknown fruit fruit:made-up")));
  ok(problems.some((p) => p.includes(`missing ${matches[0].candidateId}`)));
});

test("catches a stray percentage in the words", () => {
  const m = faithful();
  m.toNewcomer.matches[1].why = "You two are a 99% match!";
  m.toNewcomer.intro = "Your best match is 42 percent!";
  equal(checkFaithful(m, matches).length, 2);
});

test("the template fallback always passes the check, even with no matches", () => {
  deepEqual(checkFaithful(fallbackMessages(input), matches), []);
  const empty = fallbackMessages({ ...input, matches: [] });
  ok(empty.toNewcomer.intro.includes("No good orange matches yet"));
  equal(empty.toMatches.length, 0);
});

test("the prompt holds the real ids and percentages, not raw sub-scores", () => {
  const { prompt } = buildPrompt(input);
  for (const m of matches) {
    ok(prompt.includes(m.candidateId));
    ok(prompt.includes(`"mutualPercent": ${toPercent(m.mutual)}`));
  }
  ok(!prompt.includes('"score"'));
});

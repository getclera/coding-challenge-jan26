# Submission notes

Apples and oranges arrive one at a time, get matched against the other basket in SurrealDB, and an LLM tells both sides about the match. A dashboard shows how good the matching is compared with picking at random. Setup is in the [README](README.md).

## How an arrival works

`get-incoming-apple` and `get-incoming-orange` share one flow (`supabase/functions/_shared/arrival.ts`):

1. Generate the fruit and its text (template code).
2. Read how much each preference matters from the fruit's wording.
3. Save the fruit and load the other basket in one query.
4. Score every candidate and keep the top 3.
5. Write messages to the new fruit and to each match, then save the matches as graph edges.

## Matching (`score.ts`, `importance.ts`)

- Each preference scores 0 to 1. Size and weight get partial credit outside the range, reaching 0 one standard deviation past the edge (2 for size, 50 g for weight). Shine loses half per step away. Yes/no preferences are exact. A missing attribute gets 0.5.
- Fruits word their preferences with different strength ("a stem is important to me" vs "it would be nice if..."). The generator uses a fixed set of 61 phrases, so a lookup table maps each one to a tier: must, strong, normal, soft or doesn't mind.
- "Must" is a dealbreaker in both directions. The other tiers weight the average: strong 2, normal 1, soft 0.5, doesn't mind 0.
- A fruit's side score is that weighted average. The match score is the harmonic mean of both sides, so a match only scores high if both fruits are happy.
- Ties go to the pair whose less happy side is happier, then to the fruit in fewer top-3 lists, then by id. A pair scoring 0 is not a match.

## LLM messages (`llm.ts`, `messages.ts`)

- Claude Sonnet, via the AI SDK, returns structured JSON: an intro and a "why" per match for the new fruit, plus a note to each match.
- The prompt gets both fruits' attributes, the new fruit's words, which preferences were met, their tiers and the match percentage. No raw sub-scores, so the only numbers it can use are the real percentages.
- The answer is checked: every match appears once with its real id and percentage, and no other percentage appears. If the check fails it retries once, then falls back to a template built from the scores. Without an API key the template is used.

## Data model (`surrealdb/schema.surql`)

- One `fruit` table with a `type` field. Matches are graph edges, always `apple -> match -> orange`, storing both side scores, the match score, rank, the per-preference breakdown and both messages.
- The 40 seed fruits get fixed ids (`apple_01` ... `orange_20`) and pre-generated text (`data/seed_said.json`), so re-seeding gives the same results.

## Dashboard

The `get-metrics` edge function replays the 40 seed fruits through the real scoring code and compares each fruit's top match with a random pick (the average over the whole basket, dealbreakers included). The LLM numbers come from real arrivals.

| Metric | Ours | Random |
|---|---|---|
| Match score (harmonic mean of the top match) | 95% | 53% |
| Wishes granted (only full credit counts) | 94% | 52% |
| Both sides get at least 75% of their wishes | 85% | 16% |

- Match score is what the matcher maximises, so on its own it grades its own homework. Wishes granted is a separate yes/no count, which is why the two sit side by side.
- 93% of top matches score 80% or more, against 31% of all pairs.
- The top 4 fruits fill 33% of the top-3 slots, and 7 of 40 are never picked.
  - Mostly apples: 3 apples hold 55% of the apple slots.
  - Oranges mostly want the same traits: no worm, no chemicals, a stem.
  - Only a few apples have those and are easy to please (the harmonic mean rewards both).
  - Nothing limits how many top-3 lists one fruit can be in.
  - The tie-break helped little (36.7% to 32.5%): these apples win on score, not on ties.
- Some wishes can't be granted: 25% of apples want a stem and no orange has one.
- In my test runs, every arrival passed the LLM check on the first try.

## Stack choices

- **Trigger.dev:** not used. An arrival finishes in one request (about 10 seconds), so there was no background job. It's where batch work like periodic re-matching would go.
- **Effect:** used through the template's fetch helpers (typed errors and timeouts). The edge functions are a short linear flow, so plain async/await reads better there.
- **Data access:** metrics run in an edge function so they share `score.ts` with the matcher. Conversation history is a plain read, so the Next.js server reads it from SurrealDB directly.

## Tests

`pnpm test` runs 39 tests: scoring and ranking (22), tier lookup (5), the LLM answer check and template (6), and dashboard numbers on a basket small enough to check by hand (6).

## Limitations and next steps

**Matching**
- Matches are fixed at arrival, so earlier fruits aren't re-ranked when better partners arrive. Next: periodic stable matching (Gale-Shapley).
- Popular fruits pile up in top-3 lists. Next: cap matches per fruit.
- Tier weights and scoring constants (0.5 for unknown, the decay widths) are hand-picked, not learned. Next: tune them on real accept/reject data.
- A reworded preference falls back to "normal", so a paraphrased dealbreaker stops being one. It's logged. Next: an LLM tier classifier, checked against the lookup table.
- Each arrival scores the whole other basket. Fine at this size. Next: pre-filter with indexes.

**LLM**
- The fruit's own words go into the prompt as-is, so text written like instructions could steer the message. Next: delimit it and tell the model it's content, not instructions.
- The check covers ids and percentages, not claims in words ("you both have a stem"). Next: check named features against the breakdown.

**Data and infrastructure**
- If saving the edges fails, the fruit is saved without matches and the request returns 500. Next: save the whole arrival in one transaction.
- Two arrivals at the same moment can write the same pair twice. Next: a unique index on the pair.
- Local only: in-memory database, open CORS, no auth.

**Evaluation**
- No real outcomes: the comparison is against random, not against whether fruits would accept each other. Next: if fruit engagement data were available, use it to build simulated conversations and evaluate matches against them.
- The numbers come from 40 replayed seed fruits and assume every fruit can have its top pick (matches aren't exclusive).

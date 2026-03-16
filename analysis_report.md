# Clera Matchmaking Engine — Analysis Report

---

## 1. Common Matching Approaches in HR / Recruitment

The challenge maps **apples → candidates** and **oranges → job roles** (or vice-versa). Below are the established algorithms used in real HR matching engines, ordered from simplest to most sophisticated.

### 1.1 Rule-Based / Boolean Filtering
- **How it works:** Hard filters (yes/no) screen out candidates who don't meet minimum requirements (e.g., `hasWorm === false` is a dealbreaker).
- **HR analogy:** "Must have 5+ years experience" or "Must have a valid work permit."
- **When to use it:** First pass to eliminate clearly incompatible matches before scoring.

### 1.2 Weighted Scoring / Multi-Criteria Decision Analysis
- **How it works:** Each preference dimension gets a weight. A candidate's attribute is compared to the preference, producing a 0–1 score per dimension. The final score is the weighted sum.
- **HR analogy:** "Technical skills count 40%, culture fit 30%, location preference 20%, salary expectations 10%."
- **Relevance to this challenge:** This is the **most directly applicable** approach, since each fruit has ~7 preference dimensions with varying importance.

### 1.3 Two-Sided Matching (Gale-Shapley / Stable Matching)
- **How it works:** Both sides rank each other. The Gale-Shapley algorithm finds a *stable* assignment where no pair would both prefer each other over their current match.
- **HR analogy:** Medical residency matching (NRMP), university admissions.
- **Relevance:** The challenge explicitly has *two-sided preferences* (apples prefer certain oranges AND oranges prefer certain apples). A **mutual/bilateral scoring** approach is mentioned in the `MatchResult` type (`appleToOrangeScore` + `orangeToAppleScore` + `mutualScore`).

### 1.4 Cosine Similarity / Vector-Based Matching
- **How it works:** Encode attributes as vectors, compute cosine similarity between candidate vectors and job requirement vectors.
- **HR analogy:** Skill-vector matching in platforms like LinkedIn Recruiter.
- **Relevance:** Could work here if you normalize all 7 attributes into a numerical vector space, but the mix of boolean/enum/range types makes weighted scoring more natural.

### 1.5 ML / Embedding-Based Matching
- **How it works:** Train a model on historical match outcomes; use embeddings to find similar candidate-job pairs.
- **HR analogy:** AI-powered ATS systems (Eightfold, HireVue).
- **Relevance:** Overkill for 40 seed fruits with no historical match data. Not recommended here.

### 1.6 Recommendation for This Challenge

> **Use a hybrid approach: Boolean Filtering → Weighted Scoring → Mutual Ranking**

1. **Boolean hard-filters** eliminate clearly incompatible matches (e.g., apple wants `hasWorm: false` but orange `hasWorm: true`)
2. **Weighted multi-criteria scoring** computes directional scores (`appleToOrangeScore`, `orangeToAppleScore`)
3. **Mutual score** = harmonic mean or geometric mean of both directional scores
4. **Rank** by mutual score, return top-K matches

This maps perfectly to the provided `MatchResult` interface and is the standard approach in two-sided HR marketplaces.

---

## 2. Technology Stack Analysis

### 2.1 SurrealDB

| Aspect | Details |
|--------|---------|
| **What it is** | Multi-model database (document, graph, relational) with SQL-like query language (SurrealQL) |
| **Key features** | Schema-optional, graph relations, record links, built-in auth, real-time subscriptions, WebSocket + HTTP APIs |
| **Why it's in the stack** | **Required** — the challenge mandates data must be stored in and queried from SurrealDB |
| **Relevant capabilities** | `RELATE` for apple↔orange match edges, `SELECT ... WHERE` for filtering candidates by preferences, built-in math functions for scoring |
| **How to run locally** | `docker run --rm -p 8000:8000 surrealdb/surrealdb:latest start --user root --pass root memory` |
| **Client library** | `surrealdb` npm/deno package — use HTTP or WebSocket transport |

> [!IMPORTANT]
> SurrealDB's graph `RELATE` feature is ideal for storing match relationships as first-class edges with score metadata, rather than using a flat join table.

**Recommended SurrealDB Schema Design (implemented):**

```sql
-- Define tables
DEFINE TABLE apple SCHEMAFULL;
DEFINE FIELD type ON apple TYPE string;
DEFINE FIELD attributes ON apple FLEXIBLE TYPE object;
DEFINE FIELD preferences ON apple FLEXIBLE TYPE object;
DEFINE FIELD communication ON apple FLEXIBLE TYPE option<object>;
DEFINE FIELD created_at ON apple TYPE datetime DEFAULT time::now();

DEFINE TABLE orange SCHEMAFULL;
DEFINE FIELD type ON orange TYPE string;
DEFINE FIELD attributes ON orange FLEXIBLE TYPE object;
DEFINE FIELD preferences ON orange FLEXIBLE TYPE object;
DEFINE FIELD communication ON orange FLEXIBLE TYPE option<object>;
DEFINE FIELD created_at ON orange TYPE datetime DEFAULT time::now();

-- Boolean filter indexes for scalable matching
DEFINE INDEX idx_apple_hasWorm  ON apple  FIELDS attributes.hasWorm;
DEFINE INDEX idx_apple_hasChem  ON apple  FIELDS attributes.hasChemicals;
DEFINE INDEX idx_apple_hasStem  ON apple  FIELDS attributes.hasStem;
DEFINE INDEX idx_apple_hasLeaf  ON apple  FIELDS attributes.hasLeaf;

DEFINE INDEX idx_orange_hasWorm ON orange FIELDS attributes.hasWorm;
DEFINE INDEX idx_orange_hasChem ON orange FIELDS attributes.hasChemicals;
DEFINE INDEX idx_orange_hasStem ON orange FIELDS attributes.hasStem;
DEFINE INDEX idx_orange_hasLeaf ON orange FIELDS attributes.hasLeaf;

-- Match relationship as a graph edge
DEFINE TABLE matched TYPE RELATION SCHEMAFULL;
DEFINE FIELD in ON matched TYPE record;
DEFINE FIELD out ON matched TYPE record;
DEFINE FIELD apple_to_orange_score ON matched TYPE float;
DEFINE FIELD orange_to_apple_score ON matched TYPE float;
DEFINE FIELD mutual_score ON matched TYPE float;
DEFINE FIELD llm_response ON matched TYPE option<string>;
DEFINE FIELD created_at ON matched TYPE datetime DEFAULT time::now();

-- Usage: RELATE apple:id -> matched -> orange:id SET ...
```

### 2.2 Supabase Edge Functions

| Aspect | Details |
|--------|---------|
| **What it is** | Deno-based serverless functions hosted on Supabase infrastructure |
| **Runtime** | Deno 2 (as configured in [config.toml](file:///Users/reza/Workspace/clera/supabase/config.toml)) |
| **Key features** | TypeScript native, Web standard APIs (fetch, Request/Response), hot-reload in dev, CORS handling |
| **Role in this project** | **Thin request receivers.** They generate a fruit, capture its communication, then immediately trigger a Trigger.dev task and return a fast response to the frontend |
| **Local dev** | `npx supabase functions serve --no-verify-jwt` |
| **Timeout constraint** | Edge functions have strict timeout limits (~25s on Supabase). LLM calls alone can take 5–10s, making it risky to run the full pipeline synchronously |

> [!WARNING]
> Do **not** run the entire matching + LLM pipeline inside an edge function. Edge functions should only handle Steps 1–2 (generate + communicate), then delegate the heavy work to Trigger.dev. This avoids timeout failures and enables real-time progress updates to the frontend.

**What's already implemented:**
- Steps 1–2 (generate fruit + communicate) ✅
- Steps 3–5 (store, match, LLM response) 🔲 TODO → **will be moved to Trigger.dev tasks**

### 2.3 Trigger.dev

| Aspect | Details |
|--------|---------|
| **What it is** | Background job orchestration platform for TypeScript (think Celery/Sidekiq for JS) |
| **Key features** | Durable workflows, retry/backoff, scheduled jobs, fan-out, long-running tasks, real-time logs, WebSocket-based status updates |
| **Why it's essential** | Edge functions have strict timeout limits. An LLM call can take 5–10s, SurrealDB queries add more time, and the full pipeline could easily exceed edge function limits |
| **Role in this project** | **Core orchestration engine.** The edge function receives the request and immediately triggers a Trigger.dev task, then returns a fast "Matchmaking started" response. The Trigger.dev task handles all heavy lifting |
| **Setup** | Requires a Trigger.dev project + API key. Use `@trigger.dev/sdk` in the Trigger.dev task runner, and trigger from edge functions via the Trigger.dev REST API or SDK |

> [!IMPORTANT]
> **The Async Pattern:**
> 1. Edge Function receives request → generates fruit → triggers Trigger.dev task → returns `{ status: "started", taskId }` immediately
> 2. Trigger.dev task runs in the background: stores fruit in SurrealDB → queries candidates → runs matching algorithm → calls AI SDK for LLM response → stores results
> 3. Frontend polls for task completion or listens via WebSocket/Realtime to get the final result
>
> This pattern ensures the user gets instant feedback ("Matchmaking started!") while the heavy computation runs reliably in the background with built-in retry/error handling.

### 2.4 AI SDK (Vercel AI SDK)

| Aspect | Details |
|--------|---------|
| **What it is** | Vercel's unified SDK for calling LLM providers (OpenAI, Anthropic, etc.) with streaming, tool-calling, and structured output |
| **Key features** | `generateText()`, `streamText()`, `generateObject()` with Zod schema validation, provider-agnostic |
| **Role in this project** | **Required** — "You must communicate the matchmaking results through an LLM" |
| **Where to use** | Step 5 of the edge function flow — take match results + fruit communications and generate a natural language match report |
| **Deno compatibility** | Works in Deno via `npm:ai` or `npm:@ai-sdk/openai` imports |

### 2.5 Effect (TypeScript Library)

| Aspect | Details |
|--------|---------|
| **What it is** | Functional effect system for TypeScript (typed errors, dependency injection, concurrency) |
| **Already used in** | [frontend/lib/utils.ts](file:///Users/reza/Workspace/clera/frontend/lib/utils.ts) — typed fetch wrappers with retry, timeout, and error handling |
| **Recommendation** | Use Effect's `pipe`, `Effect.tryPromise`, and retry utilities for all API calls from the frontend. Makes error handling explicit and composable |

### 2.6 Tool Recommendation Summary

| Tool | Priority | Use For |
|------|----------|---------|
| **SurrealDB** | 🔴 Required | All data storage, queries, match edge relations |
| **Supabase Edge Functions** | 🔴 Required | Thin entry points — receive requests, generate fruit, trigger background tasks |
| **Trigger.dev** | 🔴 Required | Background orchestration — SurrealDB queries, matching algorithm, LLM calls |
| **AI SDK** | 🔴 Required | LLM-powered match result communication (called from within Trigger.dev tasks) |
| **Effect** | 🟡 Recommended | Frontend API calls, error handling |
| **Zustand** | 🟡 Recommended | Frontend client state (conversations, UI state) |

---

## 3. Recommended Architecture & Workflow

### 3.1 System Architecture

```mermaid
flowchart TB
    subgraph shared_lib ["lib/ (pure TypeScript, runtime-agnostic)"]
        Types["types.ts"]
        Matching["matching.ts\n+ buildFilterQuery()"]
    end

    subgraph Frontend["Frontend (Next.js)"]
        A[Dashboard Page] --> B[Conversation View]
        A --> C[Metrics & Analytics]
        B --> D["'New Conversation' Button"]
    end

    subgraph EdgeFunctions["Supabase Edge Functions (Deno)"]
        E["get-incoming-apple\n(thin receiver)"]
        F["get-incoming-orange\n(thin receiver)"]
        H[get-metrics]
    end

    subgraph TriggerDev["Trigger.dev (Background Tasks)"]
        T1["matchmaking-task\n(real-time, single fruit)"]
        T2["match-fruit-task\n(child: filter + score)"]
        T3["batch-matchmaking-task\n(parent: paginate + fan-out)"]
        T3 -->|"batchTrigger\n(per fruit)"| T2
    end

    subgraph Database["SurrealDB (indexed)"]
        I[(apple table)]
        J[(orange table)]
        K[(matched edges)]
    end

    subgraph LLM["AI SDK + LLM Provider"]
        L[Match Result Generator]
    end

    T1 -->|"import"| Matching
    T2 -->|"import"| Matching
    Matching -->|"import"| Types

    D -->|"POST"| E
    D -->|"POST"| F
    E -->|"trigger matchmaking"| T1
    F -->|"trigger matchmaking"| T1
    E -->|"return {status: started}"| D

    T1 -->|"1. Store fruit"| I
    T1 -->|"2. Filtered query\n(via buildFilterQuery)"| J
    T1 -->|"3. Score & rank"| K
    T1 -->|"4. Generate response"| L
    T1 -.->|"push result via\npolling"| B

    C -->|"GET"| H
    H -->|"Aggregate queries"| K

    %% Offline / batch path
    T3 -->|"paginate all fruits"| I
    T3 -->|"paginate all fruits"| J
    T2 -->|"RELATE edges"| K
```

### 3.2 Matching Algorithm — Detailed Design

#### Step A: Boolean Hard Filtering
```
For each candidate orange, check all apple's boolean preferences:
  - If apple.preferences.hasWorm === false && orange.attributes.hasWorm === true → REJECT
  - If apple.preferences.hasChemicals === false && orange.attributes.hasChemicals === true → REJECT
  - If apple.preferences.hasStem is defined && orange.attributes.hasStem !== apple.preferences.hasStem → REJECT
  (handle null attributes gracefully — null = unknown = give benefit of doubt)
```

#### Step B: Per-Dimension Scoring (0.0 – 1.0)

| Dimension | Scoring Logic |
|-----------|---------------|
| **size** (range) | 1.0 if within range; linear decay based on distance outside range (0.0 at 2x margin) |
| **weight** (range) | Same as size |
| **shineFactor** (enum/array) | 1.0 if exact match to any preferred value; 0.5 if "adjacent" shine level; 0.0 otherwise |
| **hasStem** (boolean) | 1.0 if matches preference; 0.0 if doesn't |
| **hasLeaf** (boolean) | Same logic |
| **hasWorm** (boolean) | 1.0 if matches; 0.0 if doesn't (usually filtered in Step A) |
| **hasChemicals** (boolean) | Same logic |
| **No preference stated** | Score = 1.0 (neutral, doesn't hurt or help) |

#### Step C: Weighted Aggregation
```ts
const WEIGHTS = {
  size: 0.20,
  weight: 0.15,
  shineFactor: 0.15,
  hasWorm: 0.20,       // dealbreaker-level importance
  hasChemicals: 0.15,
  hasStem: 0.08,
  hasLeaf: 0.07,
};

appleToOrangeScore = Σ (weight_i × score_i)  // how well orange matches apple's preferences
orangeToAppleScore = Σ (weight_i × score_i)  // how well apple matches orange's preferences
mutualScore = 2 × (a2o × o2a) / (a2o + o2a)  // harmonic mean
```

#### Step D: Rank & Return Top-K
Return the top 3–5 matches sorted by `mutualScore`.

### 3.3 Complete Request Flow (Edge Function → Trigger.dev, real-time)

```
User clicks "New Conversation"
  │
  ├→ POST /functions/v1/get-incoming-apple (or orange)
  │  ┌──────────────────────────────────────────────────┐
  │  │  EDGE FUNCTION (fast, <2s)                       │
  │  │  1. generateFruit("apple") → fruit object        │
  │  │  2. communicateAttributes(fruit)                  │
  │  │     communicatePreferences(fruit)                 │
  │  │  3. Trigger Trigger.dev task with fruit data      │
  │  │  4. Return { status: "started", taskId, fruit }   │
  │  └──────────────────────────────────────────────────┘
  │
  │  ┌──────────────────────────────────────────────────┐
  │  │  TRIGGER.DEV TASK (background, no timeout worry) │
  │  │  1. INSERT fruit INTO SurrealDB                  │
  │  │  2. Build SurrealQL WHERE via buildFilterQuery() │
  │  │     → SELECT * FROM opposite type WHERE ...      │
  │  │  3. For each candidate:                          │
  │  │     → computeDirectionalScore (both directions)  │
  │  │     → mutualScore = harmonicMean(a2o, o2a)       │
  │  │  4. Sort by mutualScore DESC → top 5             │
  │  │  5. For each top match:                          │
  │  │     → RELATE fruit:id -> matched -> candidate:id │
  │  │  6. AI SDK generateText():                       │
  │  │     → Natural language match report              │
  │  │  7. Store final result in SurrealDB              │
  │  │  8. Push result to frontend (polling)            │
  │  └──────────────────────────────────────────────────┘
  │
  └→ Frontend receives result asynchronously
```

### 3.3.1 Batch Matching Flow (Trigger.dev only, used after seeding)

For precomputing matches over the entire dataset (e.g., 40-seed fruits or much larger N,M), a separate batch pipeline runs entirely in Trigger.dev:

```
Developer runs:
  deno run --allow-net --allow-read --allow-env scripts/seed.ts --match
    │
    ├→ seed.ts
    │   1. initSchema() (tables + indexes)
    │   2. DELETE existing data
    │   3. INSERT all fruits from raw_apples_and_oranges.json
    │   4. (if --match) trigger Trigger.dev task "batch-matchmaking"
    │
    └→ Trigger.dev "batch-matchmaking" task
        1. For type in {apple, orange}:
           - Paginate fruits with:
             SELECT * FROM type ORDER BY created_at LIMIT chunkSize START offset;
           - For each fruit:
             → call match-fruit-task with { fruit, topK }
        2. match-fruit-task:
           - Build filtered SurrealQL via buildFilterQuery(preferences, oppositeType)
           - SELECT only compatible candidates
           - Score & rank in-memory using computeDirectionalScore + harmonicMean
           - (Optionally RELATE edges or return scores)
        3. Aggregate summary stats (totalProcessed, etc.)
```

### 3.4 Frontend Architecture

| Page/Component | Purpose |
|----------------|---------|
| **Dashboard** (`/dashboard`) | Overview metrics, recent matches, analytics charts |
| **Conversation View** | Chat-like UI showing fruit's self-intro → progress indicator → match results → LLM commentary |
| **Metrics Panel** | Total apples/oranges, matches count, avg mutual score, score distribution chart |
| **"New Conversation" Button** | Triggers edge function, shows immediate feedback, then polls/subscribes for results |

**Data Flow (Async Pattern):**
1. User clicks "New Conversation" → Zustand sets `isLoading: true`
2. Effect-based [fetchJson](file:///Users/reza/Workspace/clera/frontend/lib/utils.ts#84-115) calls edge function → gets `{ status: "started", taskId, fruit }`
3. Immediately show fruit's self-introduction in the conversation view (chat bubble)
4. Show a "Finding matches..." progress indicator
5. Poll Trigger.dev task status or listen via WebSocket for completion
6. On completion: result streams into Zustand store → [addConversation()](file:///Users/reza/Workspace/clera/frontend/lib/store.ts#128-132), [addMatch()](file:///Users/reza/Workspace/clera/frontend/lib/store.ts#121-125)
7. Conversation view renders match results + LLM commentary as additional chat bubbles
8. Dashboard metrics auto-update from store

### 3.5 Seed Data Loading & Batch Matching Strategy

We use a Deno script plus a Trigger.dev batch task instead of an edge function:

```
scripts/seed.ts
1. initSchema() – define apple, orange, matched tables + boolean indexes
2. DELETE apple; DELETE orange; DELETE matched;
3. Read data/raw_apples_and_oranges.json (40 fruits) into memory
4. For each fruit:
   - Generate communication text via communicateAttributes / communicatePreferences
   - INSERT into SurrealDB (apple/orange) with attributes, preferences, communication
5. If run with --match flag:
   - Trigger Trigger.dev "batch-matchmaking" task via REST API
     (uses DB-pushed filters + match-fruit-task to precompute matches)
```

---

## 4. Metrics & Analytics — What to Track

The README says: *"Include an admin dashboard with metrics that help convince me the system is performing well."*

### Recommended Metrics

| Metric | What It Shows | How to Compute |
|--------|---------------|----------------|
| **Avg Mutual Score** | Overall match quality | `SELECT math::mean(mutual_score) FROM matched` |
| **Score Distribution** | Are matches clustered high or spread out? | Histogram of `mutual_score` values |
| **Match Coverage** | % of fruits that received at least one match | Count of distinct matched fruits / total fruits |
| **Preference Satisfaction Rate** | How often each preference dimension is fulfilled | Per-dimension breakdown of scores |
| **Top Pears** 🍐 | Showcase the best matches | Top 5 by `mutual_score` with details |
| **Unmatched Fruits** | Fruits that couldn't find a good match | Fruits with 0 matches or all scores < threshold |
| **Bilateral Balance** | Is matching fair to both sides? | Compare avg `appleToOrangeScore` vs `orangeToAppleScore` |

---

## 5. Key Design Decisions to Consider

### 5.1 SurrealDB Connection from Edge Functions
- Use the **HTTP REST API** (`POST /sql`) from Deno edge functions — simplest and most reliable
- Connection via WebSocket is possible but adds complexity in a serverless context
- Use environment variables for SurrealDB credentials: `SURREAL_URL`, `SURREAL_USER`, `SURREAL_PASS`, `SURREAL_NS`, `SURREAL_DB`

### 5.2 LLM Provider Choice
- **OpenAI GPT-4o-mini** is the most cost-effective for this kind of structured summarization
- Use AI SDK's `generateText()` with a detailed system prompt
- The system prompt should instruct the LLM to explain WHY the match is good, referencing specific attribute alignments

### 5.3 Handling Null Attributes
- Nulls mean "unknown" — give benefit of the doubt during scoring
- If a preference dimension refers to a null attribute, assign a neutral score (e.g., 0.5) rather than 0 or 1
- This prevents penalizing fruits for incomplete data

### 5.4 Visualization Medium
The README says "you may choose the medium." Best options:
- **Chat/Conversation UI** — most natural fit since the system already generates conversational text
- Show a chat bubble timeline: Fruit introduces itself → System finds matches → LLM announces results
- Add visual match cards showing both fruits' attributes side-by-side with compatibility indicators

---

## 6. Implementation Roadmap

> [!TIP]
> Suggested order of implementation to be most productive:

| Phase | Tasks | Priority |
|-------|-------|----------|
| **Phase 1: Infrastructure** | Set up `docker-compose.yml` with SurrealDB, define schema, configure Trigger.dev project | 🔴 |
| **Phase 2: Data Layer** | Create seed-data loading script, verify data is queryable from SurrealDB | 🔴 |
| **Phase 3: Matching Engine** | Implement `matchFruit()` — boolean filters + weighted scoring + mutual score | 🔴 |
| **Phase 4: Trigger.dev Tasks** | Create matchmaking task that runs SurrealDB queries + matching + AI SDK LLM call | 🔴 |
| **Phase 5: Edge Function Integration** | Wire up edge functions as thin receivers: generate fruit → trigger Trigger.dev task → return fast | 🔴 |
| **Phase 6: Frontend — Conversation View** | Chat-like visualization with async polling/WebSocket for results | 🔴 |
| **Phase 7: Frontend — Dashboard Metrics** | Connect to SurrealDB/edge functions, display analytics | 🟡 |
| **Phase 8: Polish** | Animations, error handling, edge cases, code cleanup | 🟢 |

---

## 7. File Changes Summary

| File | Action | Purpose |
|------|--------|---------|
| `docker-compose.yml` | **NEW** | SurrealDB local setup with persistent volume |
| `supabase/functions/_shared/surrealdb.ts` | **NEW / MODIFY** | SurrealDB client helper (HTTP REST) + schema + boolean indexes |
| `supabase/functions/_shared/generateFruit.ts` | **NEW / MODIFY** | Random fruit generator + human-readable communications (used by edge functions & seed) |
| [supabase/functions/get-incoming-apple/index.ts](file:///Users/reza/Workspace/clera/supabase/functions/get-incoming-apple/index.ts) | **MODIFY** | Thin receiver: generate apple → trigger Trigger.dev `matchmaking` task → return fast |
| [supabase/functions/get-incoming-orange/index.ts](file:///Users/reza/Workspace/clera/supabase/functions/get-incoming-orange/index.ts) | **MODIFY** | Mirror of apple function for oranges |
| `supabase/functions/get-matchmaking-result/index.ts` | **NEW** | Safe proxy to Trigger.dev run API for frontend polling |
| `scripts/seed.ts` | **NEW / MODIFY** | Seed script: init schema + insert seed fruits + optional `--match` flag to trigger batch matching |
| `scripts/batch-match.ts` | **NEW** | CLI to trigger `batch-matchmaking` Trigger.dev task manually |
| `lib/types.ts` | **NEW** | Shared domain and matching types (Fruit, preferences, MatchResult, etc.) |
| `lib/matching.ts` | **NEW** | Shared matching engine: scoring functions + `buildFilterQuery` for DB-pushed filtering |
| `trigger/lib/surrealdb.ts` | **NEW** | Node.js SurrealDB client for Trigger.dev runtime |
| `trigger/matchmaking-task.ts` | **NEW / MODIFY** | Real-time single-fruit task: insert fruit → filtered query → match → RELATE edges → LLM commentary |
| `trigger/match-fruit-task.ts` | **NEW** | Child task: DB-filter + score + rank for a single fruit (used by batch pipeline) |
| `trigger/batch-matchmaking-task.ts` | **NEW** | Parent task: paginate apples/oranges, fan-out to `match-fruit` to batch precompute matches |
| `trigger/trigger.config.ts` | **NEW** | Trigger.dev project configuration (project id, runtime, dirs) |
| [frontend/app/dashboard/page.tsx](file:///Users/reza/Workspace/clera/frontend/app/dashboard/page.tsx) | **MODIFY** | Real metrics + conversation visualization |
| [frontend/app/dashboard/loader.ts](file:///Users/reza/Workspace/clera/frontend/app/dashboard/loader.ts) | **MODIFY** | Real data fetching from edge functions |
| [frontend/app/dashboard/ConversationPanel.tsx](file:///Users/reza/Workspace/clera/frontend/app/dashboard/ConversationPanel.tsx) | **NEW / MODIFY** | Chat-style UI driving edge functions + polling for Trigger.dev run results |
| [frontend/lib/store.ts](file:///Users/reza/Workspace/clera/frontend/lib/store.ts) | **MODIFY** | Refined types + async task status tracking |

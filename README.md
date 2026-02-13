# Coding Challenge - Matchmaking System

## Introduction

A fullstack matchmaking application that connects apples to oranges based on their preferences. Each fruit has attributes and preferences — the system finds optimal matches using a bidirectional scoring algorithm and communicates results via LLM.

## Tech Stack

### Frontend
- React, Next.js, Tailwind CSS, Zustand, Effect

### Backend
- Supabase Edge Functions, SurrealDB

### Agentic Components
- AI SDK (GPT-4o-mini via `@ai-sdk/openai`)

## Architecture

### Data Model (SurrealDB)
- **Tables**: `apple` and `orange` (document-based)
- **Graph Edges**: `RELATE apple:x->matched_with->orange:y` for matches
- **Messages**: Embedded `messages` array on each fruit document (chat history)
- Namespace/Database: `matchmaking`

### Scoring Algorithm
- **7 dimensions**: size, weight, hasStem, hasLeaf, hasWorm (2x weight), shineFactor, hasChemicals
- **Bidirectional**: scores both seeker→candidate and candidate→seeker
- **Mutual score**: geometric mean (penalizes one-sided matches)
- **Top 3** matches returned per fruit

### Edge Functions
| Function | Purpose |
|---|---|
| `get-incoming-apple` | Generate new apple, match, stream results via SSE |
| `get-incoming-orange` | Generate new orange, match, stream results via SSE |
| `get-fruits` | List fruits with preview (filterable by type) |
| `get-conversation` | Full conversation history for a fruit |
| `get-analytics` | Aggregated analytics (scores, distribution, fulfillment) |

### SSE Event Flow
1. `fruit_created` — New fruit generated with communication texts
2. `matches_found` — Top-3 matches with scores
3. `llm_token` — Streaming LLM response token-by-token
4. `done` — Stream complete
5. Passive notifications sent to matched fruits in background (parallel)

### Frontend
- **Chat View**: Sidebar with fruit list, main chat area with message bubbles, real-time LLM streaming
- **Analytics View**: Avg mutual score, match score distribution histogram, bidirectional satisfaction scatterplot, preference fulfillment by criterion

## Setup & Running

### Prerequisites
- Docker
- Node.js >= 20
- Supabase CLI (`npx supabase`)

### 1. Start SurrealDB

```bash
docker compose up -d
```

### 2. Start Supabase

```bash
npx supabase start
```

### 3. Configure Environment

Create `supabase/.env.local`:
```
OPENAI_API_KEY=sk-...
SURREALDB_URL=http://host.docker.internal:8000
```

### 4. Seed the Database

```bash
npm install
npx tsx scripts/seed.ts
```

### 5. Serve Edge Functions

```bash
npx supabase functions serve --no-verify-jwt --env-file supabase/.env.local
```

### 6. Start Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000

## File Structure

```
Root
├── frontend/                          # Next.js application
│   ├── app/
│   │   ├── dashboard/page.tsx         # Chat + Analytics dashboard
│   │   ├── globals.css                # Theme & component styles
│   │   └── layout.tsx                 # Root layout with fonts
│   ├── components/
│   │   └── AnalyticsView.tsx          # Recharts analytics dashboard
│   └── lib/
│       ├── api.ts                     # API helpers + SSE client
│       ├── store.ts                   # Zustand state management
│       └── utils.ts                   # Effect-based fetch utilities
│
├── supabase/
│   ├── config.toml                    # Supabase configuration
│   └── functions/
│       ├── _shared/
│       │   ├── db.ts                  # SurrealDB HTTP client
│       │   ├── generateFruit.ts       # Fruit generation & communication
│       │   ├── handleIncomingFruit.ts # SSE handler + passive notifications
│       │   └── scoring.ts            # Bidirectional scoring algorithm
│       ├── get-incoming-apple/        # New apple SSE endpoint
│       ├── get-incoming-orange/       # New orange SSE endpoint
│       ├── get-fruits/                # Fruit list API
│       ├── get-conversation/          # Conversation detail API
│       └── get-analytics/             # Analytics aggregation API
│
├── scripts/
│   └── seed.ts                        # Database seeder
├── data/
│   └── raw_apples_and_oranges.json    # Seed data (40 fruits)
├── docker-compose.yml                 # SurrealDB container
└── README.md
```

## Design Decisions

### Trigger.dev: Consciously Omitted
At this scale (40 seed fruits, ~3 matches per conversation), background job infrastructure adds complexity without benefit. At 1M+ entries, I would use it for precomputed compatibility scores and analytics aggregation.

### Scoring: Geometric Mean for Mutual Score
Arithmetic mean would allow a 100%/0% match to score 50%. Geometric mean ensures both parties must be reasonably satisfied — `sqrt(1.0 * 0.0) = 0`.

### SSE over WebSockets
Unidirectional streaming fits our use case perfectly. The client only receives — no need for bidirectional communication. SSE is simpler, works with standard HTTP, and auto-reconnects.

### Passive Match Notifications
After the seeker's stream completes, matched fruits receive LLM-generated notifications in parallel (`Promise.all`). These are fire-and-forget — the seeker doesn't wait for them.

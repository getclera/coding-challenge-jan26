# Matchmaking System - Apples & Oranges

A full-stack matchmaking application that connects apples to oranges based on their preferences, creating perfect "pears" one match at a time.

## Overview

This system generates fruit instances (apples and oranges), matches them based on mutual compatibility, and communicates results through natural language using AI. The dashboard provides real-time metrics and detailed match breakdowns.

## Tech Stack

### Frontend
- Next.js 16 (App Router)
- React 19
- TypeScript
- Tailwind CSS
- Zustand (state management)

### Backend
- Supabase Edge Functions (Deno runtime)
- SurrealDB (in-memory database)
- Docker (for SurrealDB)

### AI/LLM
- OpenAI GPT-4o-mini (match narratives)

## Features

### Core Matchmaking
- **Fruit Generation**: Random generation of apples and oranges with attributes and preferences
- **Compatibility Scoring**: Bidirectional matching algorithm using harmonic mean
- **LLM Integration**: Natural language match announcements via OpenAI
- **Real-time Updates**: Dashboard polls every second for new matches

### Dashboard
- **Live Metrics**: Total apples, oranges, matches, and average compatibility score
- **Recent Matches**: Card-based display with fruit types, emojis, and compatibility scores
- **Analytics**: Compatibility distribution charts and top 5 matches
- **Match Details Modal**: Click any match to see detailed breakdown of preferences and why they matched

### Match Details
- Side-by-side fruit attributes comparison
- Preference-by-preference compatibility breakdown
- Visual indicators (✓/✗) for matched/mismatched preferences
- Score calculation explanation (harmonic mean formula)
- Individual and mutual compatibility percentages

## Getting Started

### Prerequisites
- Node.js 18+
- Docker
- pnpm (or npm)
- OpenAI API key

### 1. Start SurrealDB

```bash
docker-compose up -d
```

This starts SurrealDB on `localhost:8000` with in-memory storage.

### 2. Start Supabase Edge Functions

Create `supabase/.env.local`:
```bash
OPENAI_API_KEY=sk-proj-your-key-here
```

Then start the functions:
```bash
npx supabase functions serve --env-file supabase/.env.local --no-verify-jwt
```

### 3. Seed the Database

```bash
curl -X POST http://127.0.0.1:54321/functions/v1/seed-data
```

This loads 40 fruits from `data/raw_apples_and_oranges.json`.

### 4. Start the Frontend

```bash
cd frontend
pnpm install
pnpm dev
```

Visit `http://localhost:3000/dashboard`

## API Endpoints

### Edge Functions

- `POST /functions/v1/get-incoming-apple` - Generate and match new apple
- `POST /functions/v1/get-incoming-orange` - Generate and match new orange
- `GET /functions/v1/analytics` - Get dashboard metrics
- `GET /functions/v1/get-fruit?id=<fruit-id>` - Get individual fruit details
- `POST /functions/v1/seed-data` - Load seed data into database

## Matching Algorithm

### Compatibility Scoring

Each fruit's preferences are compared against potential matches' attributes:

1. **Range checks**: Size and weight must fall within preferred ranges
2. **Boolean matches**: Stem, leaf, worm, chemicals must match exactly
3. **Shine factor**: Must be in the list of acceptable shine levels

Score = (matched preferences / total preferences) × 100

### Mutual Score (Harmonic Mean)

```
mutual_score = 2 × score_A × score_B / (score_A + score_B)
```

This ensures both fruits must be compatible with each other. If one score is very low, the mutual score will also be low.

## Project Structure

```
.
├── docker-compose.yml              # SurrealDB container
├── supabase/
│   └── functions/
│       ├── _shared/
│       │   ├── db.ts              # Database connection
│       │   ├── generateFruit.ts   # Fruit generation
│       │   ├── matching.ts        # Compatibility algorithm
│       │   └── llm.ts            # OpenAI integration
│       ├── analytics/            # Dashboard metrics
│       ├── get-fruit/           # Individual fruit details
│       ├── get-incoming-apple/  # Apple matching
│       ├── get-incoming-orange/ # Orange matching
│       └── seed-data/          # Database seeding
│
├── frontend/
│   └── app/
│       ├── dashboard/
│       │   ├── page.tsx        # Main dashboard
│       │   └── loader.ts       # Server data loading
│       └── components/
│           ├── DashboardContent.tsx     # Auto-updating metrics
│           ├── RecentMatchesTable.tsx   # Match cards
│           ├── MatchDetailsModal.tsx    # Detailed breakdown
│           ├── ConversationSection.tsx  # Live conversations
│           └── ConversationViewer.tsx   # Chat display
│
└── data/
    └── raw_apples_and_oranges.json  # Seed data (40 fruits)
```

## Implementation Notes

### Database
- SurrealDB runs in-memory mode (data resets on restart)
- Two tables: `fruits` and `matches`
- Record IDs are converted to strings for JavaScript compatibility

### Frontend Updates
- Dashboard polls analytics endpoint every 1 second
- Click any match to see detailed compatibility breakdown
- Fruit types shown with emojis (🍎 🍊)
- Color-coded compatibility scores (green/yellow/orange/red)

### LLM Prompts
- "No match" scenario: Encouraging 2-3 sentence message
- "Match found" scenario: Warm 3-4 sentence announcement with compatibility details
- Uses GPT-4o-mini for cost-effective generation

## Development

### Running Tests
```bash
cd supabase/functions/_shared
deno test
```

### Testing Endpoints
```bash
# Create new apple match
curl -X POST http://127.0.0.1:54321/functions/v1/get-incoming-apple

# Create new orange match
curl -X POST http://127.0.0.1:54321/functions/v1/get-incoming-orange

# Get analytics
curl http://127.0.0.1:54321/functions/v1/analytics

# Get specific fruit
curl "http://127.0.0.1:54321/functions/v1/get-fruit?id=fruits:xxxxx"
```

## License

This is a coding challenge project.

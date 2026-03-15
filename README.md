# Apple & Orange Matchmaking System

> AI-powered two-sided matchmaking with decision matrix and LLM-generated announcements

A sophisticated matchmaking system that pairs apples with oranges based on bidirectional preference matching, must-have requirements, and intelligent decision-making.

---

## Quick Start

**Prerequisites:**
- Podman
- Deno (for running scripts manually, optional)

**First time setup:**
```bash
./setup.sh    # Install dependencies & build images (3-5 min)
```

**Start the system:**
```bash
./start.sh    # Start all services (30 sec)
```

**Stop the system:**
```bash
./stop.sh
```

**Other commands:**
```bash
./reset_db.sh     # Reset database to initial 40 fruits
./rebuild.sh      # Rebuild images after code changes
podman-compose logs -f    # View logs
```

**Access the application:**
- Frontend Dashboard: http://localhost:3000
- Backend API: http://localhost:54321
- SurrealDB: http://localhost:8000
- Ollama: http://localhost:11434

---

## What This System Does

### Core Functionality

1. **Generate Fruits**: Creates apples and oranges with randomized attributes and preferences
2. **Match Fruits**: Finds compatible matches using sophisticated bidirectional scoring
3. **Make Decisions**: Uses a decision matrix (score × completeness) to determine match quality
4. **Announce Matches**: Generates natural language announcements via LLM (Ollama)
5. **Visualize**: Shows the matchmaking "conversation" in a real-time dashboard

### Key Features

- **Must-Haves vs Nice-to-Haves**: Separates deal-breaker requirements from flexible preferences
- **Decision Matrix**: 8 decision types with star ratings (5-star to 0-star) based on match quality
- **Orthogonal Data Flags**: "Needs Data" badge appears on any match with <100% completeness
- **Complete Observability**: All matches stored regardless of score (even 0% matches)
- **Smart Announcements**: LLM announcements only generated for viable matches (score > 0)
- **Pagination**: 15 matches per page with smart navigation controls
- **Background Scheduler**: Automatically generates new matches every 60 seconds
- **Real-Time Metrics**: Track total fruits, matches, and system performance
- **Fully Containerized**: One-command deployment with podman-compose

---

## Architecture

### System Components

```
┌─────────────────────────────────────────────────┐
│                  Frontend                       │
│              (Next.js + React)                  │
│         http://localhost:3000                   │
└─────────────────┬───────────────────────────────┘
                  │
         ┌────────▼────────┐
         │     Backend     │ http://localhost:54321
         │  (Deno Edge     │
         │   Functions)    │
         └─┬──────┬───────┬┘
           │      │       │
      ┌────▼─┐ ┌─▼────┐ ┌▼──────┐
      │ DB   │ │ LLM  │ │ Init  │
      │      │ │      │ │       │
      └──────┘ └──────┘ └───────┘
           ▲
           │
    ┌──────┴────────┐
    │  Scheduler    │ (Background)
    │  (60s cycle)  │
    └───────────────┘
```

### Services

| Service | Port | Purpose |
|---------|------|---------|
| Frontend | 3000 | Next.js dashboard |
| Backend | 54321 | Deno edge functions |
| SurrealDB | 8000 | Database |
| Ollama | 11434 | LLM (llama3.2:3b) |
| Scheduler | - | Background matching |
| Init | - | Database setup (runs once) |

---

## Configuration

### Environment Variables

All services are pre-configured with defaults. Optionally customize via `.env`:

```bash
# Database
SURREALDB_URL=http://surrealdb:8000/rpc
SURREALDB_USER=root
SURREALDB_PASS=root

# LLM
OLLAMA_URL=http://ollama:11434
OLLAMA_MODEL=llama3.2:3b
OLLAMA_NUM_PARALLEL=1        # Number of parallel requests
OLLAMA_COMPUTE=cpu           # cpu or gpu

# Scheduler
SCHEDULE_INTERVAL=60000      # Milliseconds between matches

# Matchmaking
MAX_MATCHES_TO_STORE=20      # Max matches per fruit (all stored regardless of score)
```

### Ollama GPU Support

**To use GPU acceleration:**
```yaml
# In podman-compose.yml, uncomment GPU device mapping
devices:
  - /dev/kfd:/dev/kfd
  - /dev/dri:/dev/dri
environment:
  - OLLAMA_COMPUTE=gpu
  - OLLAMA_NUM_PARALLEL=4
```

---

## Tech Stack

### Frontend
- **React 19** - UI library
- **Next.js 16** - Full-stack framework (App Router)
- **Tailwind CSS 4** - Utility-first styling
- **Zustand** - State management
- **Effect** - Functional programming utilities

### Backend
- **Deno** - TypeScript runtime for edge functions
- **SurrealDB 2.2.1** - Multi-model database
- **Ollama** - Local LLM inference (llama3.2:3b)

### Infrastructure
- **Podman/Docker** - Containerization
- **Podman Compose** - Service orchestration

---

## Project Structure

```
coding-challenge-jan26/
├── frontend/                          # Next.js application
│   ├── app/
│   │   ├── dashboard/                 # Unified dashboard
│   │   │   ├── page.tsx              # Main dashboard with expandable table
│   │   │   ├── inspect/page.tsx      # Redirects to main dashboard
│   │   │   └── loader.ts             # Server-side data
│   │   └── layout.tsx                # Root layout
│   ├── components/                    # React components
│   │   ├── expandable-match-table.tsx    # NEW: Table with expandable rows
│   │   ├── decision-metrics-header.tsx   # NEW: Decision counts + completeness
│   │   ├── fruit-selection-modal.tsx     # NEW: Modal for fruit filtering
│   │   ├── match-comparison-card.tsx     # Detailed match view
│   │   ├── conversation-visualizer.tsx   # (Legacy - kept for reference)
│   │   ├── match-card.tsx               # (Legacy - kept for reference)
│   │   └── metrics-dashboard.tsx        # (Legacy - kept for reference)
│   └── lib/                          # Frontend utilities
│       ├── api.ts                    # API client
│       ├── store.ts                  # Zustand store
│       └── utils.ts
│
├── supabase/functions/               # Backend edge functions
│   ├── _shared/                      # Shared modules
│   │   ├── db.ts                    # Database layer
│   │   ├── matching.ts              # Matching algorithm
│   │   ├── decision-matrix.ts       # Decision logic
│   │   ├── llm.ts                   # LLM integration
│   │   ├── generateFruit.ts         # Fruit generation
│   │   └── *.test.ts                # Unit tests
│   ├── get-incoming-apple/
│   │   └── index.ts                 # Apple endpoint
│   └── get-incoming-orange/
│       └── index.ts                 # Orange endpoint
│
├── scripts/                          # Utility scripts
│   ├── setup-database.ts            # DB initialization
│   ├── verify-database.ts           # DB verification
│   └── test-*.ts                    # Integration tests
│
├── data/                            # Seed data
│   ├── dataset-modified.json        # 40 fruits (must-haves format)
│   └── README.md                    # Data schema docs
│
├── server/
│   └── serve-functions.ts           # Local dev server
│
├── podman-compose.yml               # Service orchestration
├── docker-compose.yml               # Docker compatibility
│
├── tests/                           # Integration tests
│   ├── test-integration.ts         # Full stack tests
│   ├── test-llm-integration.ts     # LLM tests
│   ├── test-must-haves.ts          # Must-haves tests
│   ├── test-decision-matrix-integration.ts
│   ├── test-edge-functions.ts      # Edge function tests
│   └── verify-database.ts          # DB verification
│
├── docs/                            # Documentation
│   ├── CODE_CHALLENGE_INSTRUCTIONS.md  # Original challenge
│   ├── REQUIREMENTS.md              # Requirements checklist
│   ├── IMPLEMENTATION_STATUS.md     # Status tracking
│   ├── DEVIATIONS.md                # Design changes
│   ├── TECHNICAL_MANUAL.md          # Complete technical guide
│   ├── MATCHING_ALGORITHM.md        # Scoring algorithm
│   ├── DECISION_MATRIX_DESIGN.md    # Decision matrix
│   ├── MUST_HAVES_DESIGN.md         # Must-haves separation
│   ├── LLM_INTEGRATION.md           # LLM integration
│   ├── DOCKER_SETUP.md              # Container setup guide
│   ├── FILES_TO_DELETE.md           # Cleanup proposal
│   ├── REFACTORING_OPPORTUNITIES.md # Code improvements
│   └── reference/
│       └── matching-protocol.md     # Theoretical framework
│
├── setup.sh                         # 🔨 One-time setup & build
├── start.sh                         # 🚀 Start services
├── stop.sh                          # 🛑 Stop services
├── rebuild.sh                       # 🔄 Rebuild after code changes
├── reset_db.sh                      # 🗑️ Reset database
├── podman-compose.yml               # Service orchestration
└── README.md                        # This file
```

---

## Usage

### Viewing the Dashboard

1. First time: `./setup.sh` (install & build)
2. Start the system: `./start.sh`
3. Open http://localhost:3000
4. View the unified dashboard with:
   - **Decision metrics** showing match quality distribution and mean completeness
   - **All matches** in an expandable table (click any row to see details)
   - **Fruit filter** - click "Select Fruit" to filter matches by specific fruit
5. Click "New Apple" or "New Orange" to generate new fruits and find matches
6. Metrics auto-refresh every 5 seconds
7. Stop when done: `./stop.sh`

### API Endpoints

**Generate new apple:**
```bash
curl -X POST http://localhost:54321/functions/v1/get-incoming-apple \
  -H "Content-Type: application/json" \
  -d '{}'
```

**Generate new orange:**
```bash
curl -X POST http://localhost:54321/functions/v1/get-incoming-orange \
  -H "Content-Type: application/json" \
  -d '{}'
```

**Check backend health:**
```bash
curl http://localhost:54321/health
```

### Populating the Database

The database is automatically initialized with 40 verified fruits on startup.

**To re-initialize manually:**
```bash
~/.deno/bin/deno run --allow-net --allow-read --allow-env scripts/setup-database.ts
```

---

## Development

### Running Services Locally (Without Containers)

**1. Start SurrealDB:**
```bash
surreal start --bind 0.0.0.0:8000 --user root --pass root memory
```

**2. Start Ollama:**
```bash
ollama serve
ollama pull llama3.2:3b
```

**3. Initialize Database:**
```bash
~/.deno/bin/deno run --allow-net --allow-read --allow-env scripts/setup-database.ts
```

**4. Start Backend:**
```bash
~/.deno/bin/deno run --allow-net --allow-env --allow-read server/serve-functions.ts
```

**5. Start Frontend:**
```bash
cd frontend
pnpm install
pnpm dev
```

### Running Tests

**Unit tests:**
```bash
~/.deno/bin/deno test supabase/functions/_shared/
```

**Integration tests:**
```bash
~/.deno/bin/deno run --allow-net --allow-env tests/test-integration.ts
~/.deno/bin/deno run --allow-net --allow-env tests/test-llm-integration.ts
~/.deno/bin/deno run --allow-net --allow-env tests/test-must-haves.ts
```

---

## Key Algorithms

### 1. Matching Algorithm

**Bidirectional Scoring:**
- `appleToOrangeScore`: How well orange satisfies apple's preferences
- `orangeToAppleScore`: How well apple satisfies orange's preferences
- `mutualScore`: Harmonic mean (penalizes one-sided matches)

**Must-Haves vs Nice-to-Haves:**
- Must-haves are gates (fail → score 0, don't even check nice-to-haves)
- Nice-to-haves are scored (each contributes to final score)
- Missing data on must-have → immediate rejection

**Completeness:**
- Match-specific: % of needed attributes available (not all attributes)
- Directional: Separate for apple→orange and orange→apple

See: `MATCHING_ALGORITHM.md` for full details

### 2. Decision Matrix

**Score × Completeness Grid:**

| Score↓ / Complete→ | HIGH (≥80%) | MEDIUM (50-80%) | LOW (<50%) |
|-------------------|-------------|-----------------|------------|
| **HIGH (≥70%)** | ⭐⭐⭐⭐⭐ STRONG | ⭐⭐⭐⭐ RECOMMEND | ⭐⭐⭐ CAUTIOUS |
| **MEDIUM (40-70%)** | ⭐⭐⭐ MODERATE | ⭐⭐ TENTATIVE | ⭐⭐ TENTATIVE |
| **LOW (1-39%)** | ⭐ SOFT REJECT | ⭐ SOFT REJECT | ⏸️ HOLD |
| **ZERO (0%)** | ⛔ REJECT | ⛔ REJECT | ⛔ REJECT |

**Data Flag:**
- 📋 "Needs Data" badge appears on any match with <100% completeness
- Orthogonal to star rating - not a decision type

See: `DECISION_MATRIX_DESIGN.md` for details

### 3. LLM Announcements

**Structured Prompts:**
- Include match scores, confidence, and decision
- Emphasize compatible areas
- Note neutral areas (missing data)
- Address differences honestly but positively

**Example Output:**
```
I'm thrilled to introduce our newest match! With a 92% mutual
compatibility score, this is looking excellent.

What makes them great together? Apple wanted no worms, and Orange
is worm-free! Apple prefers larger sizes, and Orange meets that
requirement perfectly.

Overall, these two are a strong match worth pursuing!
```

See: `LLM_INTEGRATION.md` for full details

---

## Documentation

All documentation is in the `docs/` directory:

- **[CODE_CHALLENGE_INSTRUCTIONS.md](docs/CODE_CHALLENGE_INSTRUCTIONS.md)** - Original challenge specification
- **[REQUIREMENTS.md](docs/REQUIREMENTS.md)** - Extracted requirements checklist
- **[IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md)** - Implementation vs requirements
- **[DEVIATIONS.md](docs/DEVIATIONS.md)** - Design changes and rationale
- **[TECHNICAL_MANUAL.md](docs/TECHNICAL_MANUAL.md)** - Complete technical reference
- **[MATCHING_ALGORITHM.md](docs/MATCHING_ALGORITHM.md)** - Matching algorithm details
- **[DECISION_MATRIX_DESIGN.md](docs/DECISION_MATRIX_DESIGN.md)** - Decision matrix design
- **[MUST_HAVES_DESIGN.md](docs/MUST_HAVES_DESIGN.md)** - Must-haves vs nice-to-haves
- **[LLM_INTEGRATION.md](docs/LLM_INTEGRATION.md)** - LLM integration guide
- **[DOCKER_SETUP.md](docs/DOCKER_SETUP.md)** - Container setup and troubleshooting
- **[FILES_TO_DELETE.md](docs/FILES_TO_DELETE.md)** - Cleanup recommendations
- **[REFACTORING_OPPORTUNITIES.md](docs/REFACTORING_OPPORTUNITIES.md)** - Code improvement proposals

---

## Troubleshooting

### Services won't start
```bash
# Check logs
podman-compose logs

# Check individual service
podman-compose logs backend
podman-compose logs surrealdb
podman-compose logs ollama
```

### Frontend shows connection error
```bash
# Verify backend is running
curl http://localhost:54321/health

# Check backend logs
podman-compose logs backend
```

### Database is empty
```bash
# Re-run init container
podman-compose up init

# Or manually initialize
~/.deno/bin/deno run --allow-net --allow-read --allow-env scripts/setup-database.ts
```

### Ollama model not loading
```bash
# Check Ollama logs
podman-compose logs ollama

# Manually pull model
podman-compose exec ollama ollama pull llama3.2:3b
```

### Port conflicts
```bash
# Check what's using ports
lsof -i :3000    # Frontend
lsof -i :54321   # Backend
lsof -i :8000    # SurrealDB
lsof -i :11434   # Ollama

# Stop conflicting services or change ports in podman-compose.yml
```

See `DOCKER_SETUP.md` for comprehensive troubleshooting guide.

---

## License

This is a code challenge project. No license specified.

---

## Recent Updates

### Version 2.1 (2026-03-15)

**Decision Matrix Restructure:**
- "Needs Data" now orthogonal to star ratings (flag, not decision type)
- 0% matches → REJECT (hard reject)
- Added TENTATIVE (2 stars) for medium matches
- SOFT_REJECT now 1 star (differentiates from hard REJECT)
- All matches stored regardless of score (full observability)
- Announcements only for score > 0 (cost optimization)

**UI Updates:**
- Default sort: highest score first
- Pagination: 15 items per page
- "Needs Data" badge shown alongside stars when completeness < 100%
- Compact filter controls

### Version 2.0 (2026-03-15)

**Unified Dashboard:**
- Merged dashboard/inspect into single view
- Expandable table rows with full match details
- Decision metrics header
- Name/decision/sort filters
- Auto-refresh every 5s

**Components:**
- `ExpandableMatchTable`, `DecisionMetricsHeader`, `MatchFilters`

**API:**
- `/api/matches` - enriched matches with decisions

---

## Contact

This project was created as a code challenge for Clera.

For questions or issues, please refer to the documentation files or review the code comments.

# Requirements

## Hard Requirements

| Category | Requirement | Status |
|----------|-------------|--------|
| **Data** | Load into SurrealDB | ✅ |
| | Query from SurrealDB | ✅ |
| | Use seed data | ✅ |
| **Visualization** | Show fruit↔system communication | ✅ |
| **LLM** | Generate match announcements | ✅ |

## Core System

| Component | Requirements | Status |
|-----------|-------------|--------|
| **Edge Functions** | Generate fruit → Store → Match → Announce via LLM | ✅ |
| **Dashboard** | Metrics, conversation view | ✅ |
| **Database** | SurrealDB with seed data | ✅ |

## Tech Stack

| Layer | Required | Used |
|-------|----------|------|
| Frontend | React, Next.js, Tailwind, Zustand, Effect | ✅ React 19, Next 16, Tailwind 4, Zustand, Effect |
| Backend | Edge Functions, SurrealDB, LLM | ✅ Deno, SurrealDB 2.2.1, Ollama |
| Deployment | Local/deployable | ✅ Podman/Docker |

## Bonus Features (Not Required)

- ✅ Must-haves/nice-to-haves separation
- ✅ Decision matrix (9 action types)
- ✅ Background scheduler
- ✅ Full containerization
- ✅ Comprehensive test suite
- ✅ Multiple dashboard views

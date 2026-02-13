# Matchmaking Dashboard - Frontend

Chat-based UI for the Apple & Orange Matchmaking System with real-time LLM streaming and analytics.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — redirects to the dashboard.

Requires Node.js >= 20 and the backend (Supabase Edge Functions + SurrealDB) running. See the root README for full setup.

## Tech Stack

- **React 19** + **Next.js 16** — App Router, client components for interactive UI
- **Tailwind CSS 4** — Utility-first styling with CSS variables for theming
- **Zustand** — Lightweight state management (fruits, conversations, streaming)
- **Effect** — Typed error handling for API calls (`fetchJson`, `fetchJsonWithRetry`)
- **Recharts** — Analytics charts (histogram, scatterplot, bar charts)

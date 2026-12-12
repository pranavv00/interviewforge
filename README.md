# Interview Forge

Free, no-login tech interview prep: structured lessons, recognition drills, AI practice partners, and spaced repetition.

## What's inside

| Area | Routes | Notes |
|---|---|---|
| Lessons | `/dsa`, `/system-design`, `/ai-engineering`, `/languages`, `/roadmaps` | Markdown in the repo-root folders. Each section's `README.md` defines the curriculum order (`##` category, `###` subgroup, `- [Title](path)` topics). |
| Practice | `/patterns`, `/debug`, `/arena`, `/review` | Fully offline. Datasets in `src/data/`. |
| AI | `/mock`, `/code-review`, `/stories`, tutor panel on every lesson | Server routes in `src/app/api/ai/*`, prompts in `src/lib/ai/prompts.ts`. |
| Home base | `/dashboard` | Plan, streak heatmap, due reviews, export/import of progress. |

Progress is stored in `localStorage` (`forge-progress-v2`, auto-migrated from the old `interview-forge-progress` key). There are no accounts.

## Run it

```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY to enable AI features
npm run dev
```

Without an API key everything except the AI features works, and AI panels explain they're not switched on.

## AI features

- Model: `claude-opus-5-5` with server-side refusal fallbacks (`src/lib/ai/server.ts`).
- Chat features stream plain text. Scorecards, code reviews and story coaching use structured JSON output.
- The lesson tutor reads the lesson from disk on the server, so clients cannot inject arbitrary context.
- Abuse guard: same-origin check plus a per-visitor daily limit (`AI_DAILY_LIMIT`, default 40). The limiter is in-memory per server instance. For a high-traffic deployment, back it with Redis or Vercel KV.
- Prompts are written against the biggest complaint about AI prep tools: sycophantic, generic feedback. Scores must cite transcript evidence, bugs must come with a failing input, hints come one rung at a time, and the story coach never invents facts.

## Design system

Tokens live in `src/app/globals.css` (dark and light themes, one ember accent). Primitives live in `src/components/ui`. Shell components (top nav, ⌘K palette, theme) live in `src/components/shell`. Navigation comes from a single source, `src/lib/nav.ts`.

Research behind the product decisions: [`docs/RESEARCH.md`](docs/RESEARCH.md).

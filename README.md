# Interview Forge

**Interview prep that sticks.** Free, no-login prep for software engineering interviews: in-depth lessons, drills that train recognition, AI practice partners that push back instead of flattering you, and spaced repetition so you still know it on interview day.

Features that other prep tools charge for are free here: AI mock interviews, code review, study plans, spaced repetition and debugging drills. Progress lives in your browser and exports in one click.

---

## Contents

- [What's inside](#whats-inside)
- [Quick start](#quick-start)
- [Run the checks](#run-the-checks)
- [Configuration](#configuration)
- [Deploying to Vercel](#deploying-to-vercel)
- [Project structure](#project-structure)
- [Writing content](#writing-content)
- [How the AI features work](#how-the-ai-features-work)
- [Design system](#design-system)
- [Scripts](#scripts)
- [Further reading](#further-reading)

## What's inside

### Learn

| Section | Route | Lessons | Notes |
|---|---|---|---|
| Start here | `/start` | – | Step-by-step paths for beginners, mid-level and senior candidates, plus a 73-term glossary |
| DSA | `/dsa` | 53 | Patterns from arrays to DP, with brute-force and optimal solutions in Python and Java |
| System Design | `/system-design` | 50 | Building blocks, trade-offs and five full 45-minute interview walkthroughs with capacity math |
| AI Engineering | `/ai-engineering` | 21 | LLMs, RAG, agents, evals, guardrails and AI-assisted coding rounds |
| Languages | `/languages` | 66 | Java, Python, SQL and C++ internals that interviewers ask about |
| Roadmaps | `/roadmaps` | 5 | Role-based paths with projects and resources |
| Reading list | `/reading` | 25 | Classic papers and engineering posts, plus a live, filtered Hacker News feed |

Every lesson follows one structure:
1. plain-English intro
2. how it works
3. worked example traced step by step
4. code
5. complexity or trade-offs
6. common mistakes
7. *Go deeper* for senior engineers
8. interview questions with model answers
9. practice links

Each lesson is tagged `beginner`, `intermediate` or `advanced`.

### Practice (works offline)

| Tool | Route | What it does |
|---|---|---|
| Dashboard | `/dashboard` | Today's plan, interview countdown, activity heatmap, progress, export/import |
| Review queue | `/review` | Spaced repetition (SM-2) on lessons **and patterns**, not memorized solutions |
| Pattern trainer | `/patterns` | 80 original problems. Spot the right pattern from 27 in 30 seconds |
| Debug drills | `/debug` | 30 find-the-bug drills, including bugs in AI-written code |
| Design canvas | `/design` | Drag-and-drop system design with a traffic simulator that shows what breaks first |
| Arena | `/arena` | Timed rapid-fire quiz, 150 questions |

Drills run in the browser after the page loads. Opening or reloading a page requires a connection.

### AI practice partners (free, rate-limited)

| Feature | Where | What it does |
|---|---|---|
| Mock interviewer | `/mock` | Coding, system design, behavioral and the new AI-assisted round. Ends with a calibrated scorecard that quotes your answers. Optional voice |
| Job plan | `/plan` | Paste a job post (and optionally your resume) for likely rounds, ranked skills, questions and a weekly plan |
| Code review | `/code-review` | Bugs reported only with a concrete failing input, plus real vs claimed complexity and follow-ups |
| Story coach | `/stories` | Bar-raiser STAR feedback that never invents facts, plus a story bank and coverage map |
| Lesson tutor | every lesson | Explain like I'm new, explain it back, quiz me, twist, interview follow-ups, go deeper |
| Approach check | DSA lessons | Practice mode hides the code until you explain your approach |
| Design critique | `/design` | Staff-engineer review of your design; issues highlight the affected components |
| Review twists | `/review` | A changed-constraint question on a topic you've already learned |

Every AI prompt is written against the biggest complaint about AI prep tools: sycophantic, generic feedback. Scores must cite evidence, bugs must come with failing inputs, and hints come one step at a time.

## Quick start

Requirements: Node.js 20+.

```bash
git clone https://github.com/pranavv00/interviewforge.git
cd interviewforge
npm install
cp .env.example .env.local     # optional: add ANTHROPIC_API_KEY for AI features
npm run dev                    # http://localhost:3000
```

Lessons and all offline practice work with no configuration. Without an API key, AI panels explain that AI isn't switched on. Visitors can still use their own Anthropic key via **AI settings**.

## Run the checks

Use Node.js 24 and install dependencies with `npm ci`. Run the checks against a fresh production build.

```bash
npx playwright install chromium
npm run lint
npm run typecheck
npm run build
npm test
```

Playwright starts the local production server on port 3290. The AI tests use simulated provider responses and require no API key.

## Configuration

All variables are optional; see [`.env.example`](.env.example) for comments.

| Variable | Purpose | Default |
|---|---|---|
| `ANTHROPIC_API_KEY` | Shared key for AI features | – |
| `AI_DAILY_LIMIT` | AI units per visitor per day (session and IP) | `40` |
| `AI_GLOBAL_DAILY_UNITS` | Site-wide AI units per day | `2000` |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Shared quotas across instances (otherwise in-memory per instance) | – |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `AI_SESSION_SECRET` | Cloudflare Turnstile bot protection on AI routes | off |
| `TURNSTILE_ALLOWED_HOSTNAMES` | Hostnames accepted at verification | request host |
| `AI_MODEL_INTERACTIVE`, `AI_MODEL_GRADER` | Model for chat-style vs grading features (`claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`) | `claude-opus-5-5` |
| `TRUST_PROXY_HEADERS` | Trust `x-forwarded-for` off Vercel (only if your proxy overwrites it) | `0` |
| `NEXT_PUBLIC_SITE_URL` | Canonical origin for sitemap, canonical URLs and OG tags | `https://interviewforge.com` |

## Deploying to Vercel

1. Import the repo in Vercel (framework: Next.js, no build settings needed).
2. Add environment variables. For a public launch, set at least:
   - `ANTHROPIC_API_KEY`
   - `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`: without these, the daily budget is per instance and not a real cap
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` and `AI_SESSION_SECRET` (`openssl rand -hex 32`): bot protection
   - `NEXT_PUBLIC_SITE_URL`
3. Deploy. Lesson markdown is bundled with the AI routes via `outputFileTracingIncludes` in `next.config.ts`.

If a deployment is blocked with *"Git author must have access to the project"*, connect the committing GitHub account to your Vercel account (**Account Settings → Authentication**) or add it to the project's team.

## Project structure

```text
.
├── dsa/ system-design/ ai-engineering/ languages/   # lesson markdown, one folder per section
├── roadmaps/ blogs/                                 # roadmap and blog markdown
├── docs/                                            # research and AI operations notes
└── src/
    ├── app/                  # Next.js App Router pages and API routes
    │   └── api/ai/           # tutor, mock, scorecard, code-review, story, plan,
    │                         # approach, twist, design-review, verify, status
    ├── components/
    │   ├── ui/               # design-system primitives (Button, Card, Badge, ...)
    │   ├── shell/            # top nav, ⌘K command palette, theme toggle
    │   ├── content/          # lesson reader, docs layout, curriculum, outline
    │   ├── ai/               # AI UIs (mock, code review, stories, tutor, settings)
    │   ├── design/           # system design canvas and simulator
    │   ├── practice/ plan/ reading/ start/ roadmap/
    ├── data/                 # patterns, drills, questions, glossary, reading list
    └── lib/
        ├── ai/               # server guard, quotas, sessions, models, prompts, validation
        ├── content.ts        # markdown loading and curriculum parsing
        ├── progress.ts       # local progress store (streaks, SM-2 reviews, plan)
        └── nav.ts            # single source of truth for navigation
```

## Writing content

Lessons are plain markdown files. To add one:

1. Create `dsa/<topic>/<slug>.md` (or the matching section folder) with frontmatter:

   ```yaml
   ---
   title: "Sliding Window"
   description: "One sentence shown in listings."
   difficulty: intermediate   # beginner | intermediate | advanced
   ---
   ```

2. Add it to the section's `README.md` curriculum in order. `##` is a category, `###` a subgroup, and topics are `- [Title](folder/slug)`.
3. Write the body without a top-level `#` heading; the page renders the title. Use `##` sections.

Supported formatting:
- GitHub-flavored markdown, tables, and fenced code with a language tag
- callouts (`> [!TIP]`, `> [!NOTE]`, `> [!WARNING]`)
- ASCII diagrams in ```` ```text ```` blocks (Mermaid isn't supported)
- YouTube links on their own line become embeds
- internal links use site paths such as `[Prefix Sum](/dsa/arrays/prefix-sum)`

The reader generates the table of contents, reading time, previous/next links, search index and sitemap entries automatically.

## How the AI features work

- **Model:** Claude via the official `@anthropic-ai/sdk`, defaulting to `claude-opus-5-5` with server-side refusal fallbacks. Chat features stream text. Graders return structured JSON that is validated at runtime before it reaches the UI.
- **Grounding:** the tutor, approach check and twists read the lesson from disk on the server, so clients can't inject context. Job-plan links are validated against the site's real routes.
- **Abuse and cost controls:**
  - same-origin checks and request size limits
  - per-visitor (session + IP) and global daily budgets, enforced atomically via Upstash. If Upstash is configured but unreachable, shared AI fails closed instead of overspending.
  - optional Turnstile verification
- **Privacy:** no accounts. Job posts and resumes have contact details redacted before reaching the model. Personal API keys stay in the browser tab by default and are never stored or logged by the server.

Full operational details (quota units, IP trust, Turnstile, personal keys, privacy) are in [`docs/AI-OPERATIONS.md`](docs/AI-OPERATIONS.md).

## Design system

- **Tokens:** `src/app/globals.css` holds dark and light themes, ink and paper neutrals, hairline borders and a single ember accent. Components use token utilities only (`bg-surface`, `text-fg-muted`, `border-line`, `text-accent`, ...), never raw colors.
- **Type:** Geist Sans and Geist Mono, with Instrument Serif for occasional display accents.
- **Primitives:** `src/components/ui`. The navigation config in `src/lib/nav.ts` drives the top nav, mobile menu, footer and ⌘K palette.
- **Accessibility:** semantic landmarks, visible focus, labelled controls, keyboard shortcuts that never fire while typing, and `prefers-reduced-motion` support.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build (static generation of every lesson page) |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Type-check |

## Further reading

- [`docs/RESEARCH.md`](docs/RESEARCH.md): the market and user research behind the product decisions
- [`docs/AI-OPERATIONS.md`](docs/AI-OPERATIONS.md): running the AI features safely in production

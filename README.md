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
cp .env.example .env.local
npm run dev
```

Lessons and offline practice work immediately. For shared AI practice, set `ANTHROPIC_API_KEY` or `ANTHROPIC_AUTH_TOKEN` on the server. Visitors can also supply their own key through AI settings.

## Deploying (Vercel)

Launch checklist, set in Project → Settings → Environment Variables:

| Variable | Needed for |
|---|---|
| `ANTHROPIC_API_KEY` | Shared AI features (without it, visitors can still use their own key) |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | A real global daily AI budget across all instances |
| `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `AI_SESSION_SECRET` | Bot protection on AI routes (strongly recommended for a public launch) |
| `NEXT_PUBLIC_SITE_URL` | Canonical URLs, sitemap and OG tags |

If a deployment is blocked with "Git author must have access to the project", connect the committing GitHub account to your Vercel account (Account Settings → Authentication) or add it to the project's team.

## AI features

AI practice is free, no login. The tutor and mock interviewer stream replies. The server validates structured results for job plans, scorecards, code reviews, story coaching, approach checks, review twists and design critiques.

**Before public launch, we strongly recommend enabling Turnstile and configuring Upstash.** Confirm that your ingress overwrites the trusted IP header, restrict access to the origin and exclude request bodies, cookies and authentication headers (including `x-forge-byok`) from proxy and monitoring logs.

### Human verification

Turnstile is optional. Leave both Turnstile keys empty to disable it. To enable it, set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` at build time, `TURNSTILE_SECRET_KEY` on the server and a separate random `AI_SESSION_SECRET` on all instances. Generate the latter with `openssl rand -hex 32`. With both Turnstile keys present, a missing signing secret blocks requests and produces a server error log.

Set `TURNSTILE_ALLOWED_HOSTNAMES` to a comma-separated list of exact hostnames without schemes or ports. Otherwise verification uses the request Host without the port. The server checks the `forge-ai` action and hostname, then reserves the token digest for five minutes before issuing a signed, HttpOnly `forge_ai` cookie for 12 hours. New checks need a working replay store when Redis is configured. The browser retries the original request once, provided the selected credential is unchanged.

### Limits and deployment

- The daily shared allowance defaults to 40 units per signed session and per IP (`AI_DAILY_LIMIT`), with a 2,000-unit site budget (`AI_GLOBAL_DAILY_UNITS`). Both reset at midnight UTC. The IP cap applies even when there is no verification cookie. Requests without a valid trusted IP share one bucket with half the usual cap, rounded up.
- On Vercel we read only `x-vercel-forwarded-for`. Elsewhere the ingress must overwrite or strip `x-real-ip`. If that header is absent, set `TRUST_PROXY_HEADERS=1` only when your proxy overwrites the first `x-forwarded-for` address. Untrusted addresses are omitted from verification.
- Set both `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` with write access for atomic reservations and replay protection. A partial configuration or an outage blocks shared requests with HTTP 503 after one quick retry. Personal keys use local request limits if the quota store is unavailable.
- With both Redis settings blank, quotas and replay checks run in memory per process. This suits development and small single-instance deployments. Restarts reset counters and multiple instances each have a separate budget. Production logs a warning once per process.
- Units are reserved after validation, immediately before the model call. Upstream failures can still count. The estimate adds one unit per 4,000 serialized request characters and one per 2,000 allowed output tokens, applies a model weight and rounds up to at least one unit. Job plans allow up to 8,000 output tokens. This budget estimates usage and cannot guarantee a fixed spend.
- `AI_MODEL_INTERACTIVE` selects the chat, approach and twist model. `AI_MODEL_GRADER` selects the planning and review model. Each accepts `claude-opus-5-5` (default, weight 1), `claude-sonnet-5-5` (0.75) or `claude-haiku-5-5` (0.5). Invalid values warn and use the default. Opus and Sonnet enable server-side fallbacks.

### Personal keys and plan privacy

AI settings stores a personal key in this tab’s `sessionStorage` by default. **Remember on this device** opts into `localStorage` across tabs and restarts. Keys saved by older versions without consent are ignored and cleared when AI settings initialize. Visitors can replace or remove their key. The server forwards the captured key only to Anthropic and never saves or logs it. Anthropic bills its owner. Personal keys have a separate 200-request daily limit per session and IP, with the same unknown-IP reduction and verification rules.

Remove sensitive details before submitting a job post or resume. The server filters common email addresses, phone numbers, street addresses, URLs and handles before contacting the model and again in returned plan text. Pattern matching can miss details. The browser saves the generated plan, including job quotes and gap notes. Matching mocks transfer the role and focus through a one-time tab storage entry. Only track and level appear in the URL.

## Design system

Tokens live in `src/app/globals.css` (dark and light themes, one ember accent). Primitives live in `src/components/ui`. Shell components (top nav, ⌘K palette, theme) live in `src/components/shell`. Navigation comes from a single source, `src/lib/nav.ts`.

Research behind the product decisions: [`docs/RESEARCH.md`](docs/RESEARCH.md).

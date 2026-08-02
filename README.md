# DotaCoach

Honest, **post-match** AI coaching for Dota 2: a lesson when the data carries
one — «урок або мовчання», never generic advice. No live in-match assistance,
ever — see the fair-play invariant in `CLAUDE.md`.

**Status (2026-08-02):** pre-beta, deploy deliberately parked (founder call —
report quality + hosting cost). The core loop ships end-to-end on `develop`:
Steam OpenID sign-in → ranked matches → coach report (bilingual uk/en,
stored as structure and rendered in the viewer's locale — SPEC-0031) → focus
→ progress. The tier-3 pivot (ADR-0013) delivered positional coaching without
a replay parser: weekly playback capture feeds dead-map deaths (SPEC-0028),
rotation deaths (SPEC-0029), space-creation strengths (SPEC-0030) and decision
freeze-frames (SPEC-0021). Current quality floor: coaching-rate 23.4% of
corpus reports (`pnpm report:candidates`). See `docs/ROADMAP.md` § "Where we
are".

## Quickstart

```bash
pnpm install
cp .env.example .env.local  # fill in STRATZ_API_TOKEN (data routes 503 without it),
                            # DATABASE_URL=postgres://dotacoach:dotacoach@127.0.0.1:5433/dotacoach
                            # and STEAM_OPENID_REALM (sign-in routes are not
                            # registered without it); OPERATOR_TOKEN unlocks #admin
docker compose up -d        # Postgres vendor cache on host port 5433 (5432 is
                            # often taken by other local Postgres instances)
pnpm db:migrate             # apply schema
pnpm dev                    # api on :3001, web on :5173 (proxies /api)
```

The api loads `.env.local` / `.env` from the app dir or repo root at boot;
real environment variables always win.

Open http://localhost:5173 and sign in through Steam (the only way in since
SPEC-0014). Operator lookup without Steam lives behind `OPERATOR_TOKEN` at
`#admin`.

## Commands

```bash
pnpm dev            # run web + api in watch mode (turbo)
pnpm build          # build all packages
pnpm test           # unit tests (vitest)
pnpm lint           # eslint + typecheck across the workspace
pnpm eval           # golden-set eval harness (run after any report/prompt change)
pnpm db:migrate     # drizzle migrations (apps/api)
pnpm db:studio      # drizzle studio
pnpm db:backup      # gzip pg_dump of the dev DB into backups/ (never `docker compose down -v`!)

# Operator CLIs (full guide: docs/RUNBOOK.md, uk)
pnpm corpus:ingest      # dev-corpus ingest (budgeted, sequential, resumable)
pnpm corpus:stats       # corpus size + vendor-call usage + playback coverage
pnpm playback:capture   # tier-3 playback capture — WEEKLY; the vendor window
                        # is ~2 months and backfill is impossible (ADR-0013)
pnpm report:candidates  # coaching-rate floor + detector fire rates, 0 calls
pnpm beta:stats         # closed-beta funnel (events table only)
pnpm gdpr:export        # right to portability · pnpm gdpr:delete — erasure
```

## Layout

```
apps/web        React + Vite SPA — talks only to apps/api
apps/api        Fastify + TS — vendor keys, caching, auth, business endpoints
packages/core   Pure TS domain logic (no Node/DOM/React) — the portability seam
packages/dota-client  STRATZ/OpenDota clients (server-side only)
packages/ui     Shared presentational components (consumers need a Tailwind
                `@source` line — see its CLAUDE.md)
packages/config Shared tsconfig / eslint presets
eval/           Frozen golden cases + `pnpm eval` harness
```

## Where to read

Docs are the single source of truth (`.claude/rules/documentation.md`):

- `CLAUDE.md` — always-loaded project rules (fair play, workflow, commands)
- `docs/ROADMAP.md` — phase plan + current status · `docs/BACKLOG.md` — what's
  next (sessions pick from here)
- `docs/ARCHITECTURE.md` — stack + portability seams
- `docs/WORKFLOW.md` — how we work · `docs/RUNBOOK.md` — operator manual (uk)
- `docs/adr/` — decision log · `docs/specs/` — feature specs
- `docs/SKILL-CATALOG.md` — what we coach, with which data
- `docs/PRIVACY.md` — what we store and why (uk + en)
- `docs/business/GO-TO-MARKET.md` — market, monetization, channels

Claude Code config lives in `.claude/` (rules, skills, subagents, hooks) — see
the design notes there before changing workflow behaviour.

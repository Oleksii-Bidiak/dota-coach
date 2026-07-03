# DotaCoach

Honest, **post-match** AI coaching for Dota 2: every match becomes a specific
lesson and a measurable next step. No live in-match assistance, ever — see the
fair-play invariant in `CLAUDE.md`.

**Status:** Phase 0 (foundation) — monorepo skeleton with a working web ⇄ api
round-trip. See `docs/ROADMAP.md` for what lands next.

## Quickstart

```bash
pnpm install
cp .env.example .env        # fill in STRATZ_API_TOKEN when slice 1 lands
docker compose up -d        # Postgres (not required for the Phase 0 skeleton)
pnpm dev                    # api on :3001, web on :5173 (proxies /api)
```

Open http://localhost:5173 — the page shows the API health round-trip.

## Commands

```bash
pnpm dev          # run web + api in watch mode (turbo)
pnpm build        # build all packages
pnpm test         # unit tests (vitest)
pnpm lint         # eslint + typecheck across the workspace
pnpm db:migrate   # drizzle migrations (apps/api)
pnpm db:studio    # drizzle studio
```

## Layout

```
apps/web        React + Vite SPA — talks only to apps/api
apps/api        Fastify + TS — vendor keys, caching, auth, business endpoints
packages/core   Pure TS domain logic (no Node/DOM/React) — the portability seam
packages/dota-client  STRATZ/OpenDota clients (server-side only)
packages/config Shared tsconfig / eslint presets
```

## Where to read

Docs are the single source of truth (`.claude/rules/documentation.md`):

- `CLAUDE.md` — always-loaded project rules (fair play, workflow, commands)
- `docs/ARCHITECTURE.md` — stack + portability seams
- `docs/ROADMAP.md` — phase-gated plan · `docs/WORKFLOW.md` — how we work
- `docs/adr/` — decision log · `docs/specs/` — feature specs
- `docs/business/GO-TO-MARKET.md` — market, monetization, channels

Claude Code config lives in `.claude/` (rules, skills, subagents, hooks) — see
the design notes there before changing workflow behaviour.

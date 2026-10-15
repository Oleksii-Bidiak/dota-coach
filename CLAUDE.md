# DotaCoach — AI coaching platform for Dota 2

Post-match statistics and an AI coach that help solo players and parties
improve. Web-first, built to extend to desktop and mobile without a rewrite.

> Always loaded. Keep under ~120 lines. Reset 2026-10-15 (ADR-0031): history
> before it is at git tag `pre-reset-2026-10-15` and is not cited as guidance.

---

## ⛔ FAIR PLAY — product invariant (non-negotiable)

1. **No in-match advantage.** Nothing we ship may give a player information or
   automation during a live match. Coaching is **post-match only**.
2. **The only exception is our own Dota custom game** — local, sanctioned.
3. **Never** read game memory, inject into the game process, automate input,
   or modify game files. Read-only official GSI only, for post-match capture.
4. If a task drifts toward live assistance, **stop and surface it**.

The founder's test for post-match data: _could any player obtain this
themselves, from the replay or from Valve's own API?_ If yes, post-match use is
green — fog and vision included. The live form of the same data stays red.
Detail: `.claude/rules/fair-play.md`, subagent `fair-play-reviewer`, PreToolUse hook.

---

## What the product is

> «Витягати із ігор максимум знань — що ти зробив правильно, що ні, що можна
> було б зробити і які з цього були б наслідки … про союзників/ворогів, окремих
> пар гравців і команд в цілому.» — «Кінцева ціль — ШІ-коучинг, а не дороге
> генерування типових речень.» _(founder, 2026-08-21 / 2026-10-15)_

Two layers (`docs/PRODUCT.md`):

- **Base** — match statistics at Dota Plus / Dotabuff Plus level. Paid. Numbers
  shown as numbers.
- **Coach** — the **model makes the judgement; metrics are evidence**
  (`docs/COACH.md`). Computation (parser → state → metrics → referees) returns
  numbers with ids; it never decides what to say. Every coach claim cites its
  evidence and a verifier checks it. Rules: `.claude/rules/coach-quality.md`.

## How we work here

- **Build, then show the founder.** A phase ends with his verdict on his own
  matches (Doom 8978267656, Jakiro 8978000115, WK 8879735392), not with a gate
  count. Compute something and look at it; do not write a document about
  whether it is allowed.
- **Think before coding.** State assumptions; if a request has two readings,
  ask. Give a recommendation, not a menu.
- **Simplicity first, surgical changes.** Every changed line traces to the request.
- **No journals.** No per-phase CONTEXT/RESEARCH/PLAN/SUMMARY files. Decisions
  go in commit messages, contracts in `docs/`, measurements in
  `docs/generated/` (`.claude/rules/documentation.md`).
- **Do not bring the founder UI/UX checks** — the UI is a working draft;
  appearance changes batch in `docs/BACKLOG.md` § UI-rework queue.
- **Speak Ukrainian** to the founder. Code, commands, tool output and agent
  docs stay English.

## Quality bar

Clean, reusable code per `.claude/rules/code-quality.md`. Logic in
`packages/core`, shared UI in `packages/ui` — apps compose. Run the
`code-reviewer` subagent on non-trivial changes; `data-reviewer` before a number
changes a decision. Always run `pnpm lint` and `pnpm test` before declaring a
task done (DB-backed api tests need `docker compose up -d postgres`).

## Workflow

Solo and **`develop`-only** — no feature branches, no PRs; `main` is reserved
for the first beta. Conventional Commits, one per logical step.

## Commands

```bash
pnpm install / dev / build / test / lint / typecheck
pnpm db:migrate | db:studio | db:backup
pnpm replay:acquire -- --match <id[,id...]>   # weekly; replays die in <57 days
pnpm replay:reparse-local                     # re-parse .dem on disk, 0 vendor calls
pnpm replay:streams -- --match <id>           # what is banked for one match
pnpm playback:capture -- --account <steam32>  # weekly; STRATZ window ~2 months
```

Operator procedures, budgets and hazards: **`docs/RUNBOOK.md`** (Ukrainian).
**Field questions are `grep`, never recall:**
`docs/generated/replay-inventory-{combatlog,entities}.json` says whether a name
is declared, observed, or neither.

## Repo map

```
apps/web/          React + Vite SPA. Talks ONLY to apps/api over HTTP.
apps/api/          Fastify + TS. Owns vendor and LLM keys, caching, auth, endpoints.
packages/core/     Pure TS domain logic: state, metrics, dossier, verifier, LlmCoach port.
packages/dota-client/  Typed STRATZ / OpenDota / Valve datafeed clients. Server-side only.
packages/ui/       Shared presentational components.
services/replay-parser/  Go + dotabuff/manta for local .dem parsing.
```

Path-scoped conventions live in `.claude/rules/*.md` and subdirectory
`CLAUDE.md` files; they load when a matching file is READ.

## Where to look

- Phases → `.planning/ROADMAP.md` · Now → `.planning/STATE.md` · Unphased → `docs/BACKLOG.md`
- Product → `docs/PRODUCT.md` · Coach design → `docs/COACH.md` · System → `docs/ARCHITECTURE.md`
- Decisions → `docs/adr/` · Replay contents → `docs/REPLAY-INVENTORY.md` + `docs/generated/`
- Skills: `analysis-design` (design a metric / referee / coach tool),
  `replay-analysis` (interrogate the corpus), `dota-domain`, `stratz-graphql`,
  `draft-trainer`. Subagents: `code-reviewer`, `data-reviewer`,
  `fair-play-reviewer`, `replay-analyst`, `stratz-schema-explorer`.

## Tooling and context

- `pnpm`, never npm/yarn. `gh` for GitHub. Drizzle. New runtime dependency? Justify it first.
- Keep raw STRATZ/OpenDota JSON and `.dem` contents out of the main context —
  route them through `dota-client` or a subagent.

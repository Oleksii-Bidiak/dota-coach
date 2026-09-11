# DotaCoach — AI coaching platform for Dota 2

Post-match coaching and analytics that help solo players and teams improve
macro strategy, micro mechanics, drafting and tactics. Web-first, built to
extend to desktop and mobile later without a rewrite.

> Always loaded. Keep under ~140 lines. Procedures go in `.claude/skills/`,
> path-scoped conventions in `.claude/rules/`, zero-exception rules in
> `.claude/hooks/`. Measurements go in `docs/generated/`, never here.

---

## ⛔ FAIR PLAY — product invariant (non-negotiable)

The single rule the whole product is built around. Every feature, every commit.

1. **No in-match advantage.** Nothing we ship may give a player information or
   automation during a live match that they could not get themselves by
   playing. Coaching is **post-match only**.
2. **The only exception is our own Dota custom game** — local, sanctioned.
3. **Never** read game memory, inject into the game process, automate input,
   or modify game files. Read-only official GSI only, used for post-match
   capture / customs, never for live edge.
4. If a task drifts toward live assistance, **stop and surface it**.

The founder's own test for post-match data: _could any player obtain this
themselves, from the replay or from Valve's own API?_ If yes, using it
post-match is green — including fog and vision fields, which any player can
toggle in a replay. The live form of the same data stays red.

Detail: `.claude/rules/fair-play.md`, subagent `fair-play-reviewer`, and a
PreToolUse hook.

---

## What the product is for

> «Витягати із ігор максимум знань» — що зроблено правильно, що неправильно,
> **що можна було б зробити і які були б наслідки**. І **не лише про себе**:
> союзники, вороги, пари гравців, команди. _(founder, 2026-08-21)_

Post-match statistics, drafts and meta — the Dota Plus-equivalent surface — are
the BASE and we ship them. They are table stakes, not the product. The product
is the judgement layer on top. See `.claude/rules/analysis-quality.md`.

## How we work here

- **Think before coding.** State your interpretation and assumptions. If a
  request has more than one reading, list them and ask.
- **Simplicity first.** Write the minimum that solves the stated problem.
- **Surgical changes.** Every changed line traces to the request.
- **Build, then measure.** A direction is explored by computing something and
  looking at the result — not by writing a document about whether it is
  allowed. Coverage is measured per match and the output degrades; it is never
  a global prohibition.
- **Orient on the READ and the COMPUTATION, never on the presentation**
  (founder, 2026-09-11: «треба орієнтуватись не на те, що ми показуємо зараз,
  а як виймаємо інформацію з реплею… як ми нею оперуємо зараз. наразі ui —
  непоганий робочий варіант, який, звісно, обов'язково буде дороблятись»).
  The UI is a working draft by design; a phase is chosen by what it lets the
  product COMPUTE, not by what it puts on a screen. **Do not bring him
  UI/UX checks** — a look at a screen is not a gate, and asking for one is
  what «дуже втомлює». Appearance changes still batch through the canvas
  (`docs/BACKLOG.md` § UI-rework queue); they are simply never the driver.
- **Speak Ukrainian** to the founder. Code, commands and tool output stay as
  they are; docs written for agents stay English.

## Documentation

Contracts are hand-written and small; journals are generated. A spec is needed
only when there is a contract someone must implement against, and it carries a
**Premise** and a **Verify** command. `docs/archive/` is HISTORICAL and may
never be cited to justify or refuse work.

**A sentence that blocks work carries the command that re-checks it, or it does
not block.** This applies to `.planning/phases/**` too — those journals were
not quarantined, so they are the last place an expired premise can still govern
today. When you check one, stamp the outcome in place with its date. Full rule:
`.claude/rules/documentation.md`.

## Quality bar

Clean, reusable code per `.claude/rules/code-quality.md`. Logic lives in
`packages/core`, shared UI in `packages/ui` — apps compose, they don't
re-implement. Run the `code-reviewer` subagent on non-trivial changes.

Always run `pnpm lint` and `pnpm test` before declaring a task done.

## Workflow

MVP is solo and **`develop`-only** — no feature branches, no PRs. `main` is
reserved for the first beta. Conventional Commits, one per logical step.
Details: `docs/WORKFLOW.md`.

## Commands

```bash
pnpm install / dev / build / test / lint / typecheck
pnpm db:migrate | db:studio | db:backup
```

Operator CLIs (corpus ingest, replay acquisition, probes, reports, GDPR) are
documented with their flags, budgets and hazards in **`docs/RUNBOOK.md`**
(Ukrainian, operator-facing). The ones reached for most often:

```bash
pnpm corpus:ingest -- --account <steam32>     # dev-corpus ingest, budgeted
pnpm replay:acquire -- --match <id[,id...]>   # weekly; replays die in <57 days
pnpm replay:reparse-local                     # re-parse .dem already on disk, 0 vendor calls
pnpm replay:inventory                         # regenerate the field inventory
pnpm replay:streams -- --match <id>           # what is banked for one match
pnpm report:candidates                        # composeReport over the corpus, offline
pnpm docs:field-audit                         # every replay-field claim in docs/ vs the inventory
```

**Field questions are `grep`, never recall.** `docs/generated/replay-inventory-{combatlog,entities}.json`
says whether a name is _declared_, _observed_, or neither. Declared-only is
never claimed as available. Measured 2026-09-03: the combat log declares 45
types, **20 ever appear in a real replay, and the parser reads all 20**; the
gap that remains is on the entity side (34 properties read of ~272 on a hero).

## Repo map

```
apps/web/          React + Vite SPA. Talks ONLY to apps/api over HTTP.
apps/api/          Fastify + TS. Owns vendor keys, caching, auth, endpoints.
packages/core/     Framework-agnostic domain logic (pure TS — no Node/DOM/React).
packages/dota-client/  Typed STRATZ + OpenDota clients. Server-side only.
packages/ui/       Shared presentational components.
packages/config/   Shared eslint / tsconfig / tailwind presets.
services/replay-parser/  Go + dotabuff/manta for local .dem parsing.
```

Path-scoped conventions live in `.claude/rules/*.md` and subdirectory
`CLAUDE.md` files. Note: path-scoped rules load when a matching file is READ,
not when one is created — creation-critical rules stay in this file.

## Tooling

- `pnpm`, never npm/yarn. `gh` CLI for GitHub. Drizzle over a SQL-hiding ORM.
- New runtime dependency? Justify it first.

## Where to look

- Task queue → `docs/BACKLOG.md` · Phases → `.planning/ROADMAP.md` (the ONLY roadmap)
- Who it's for → `docs/PRODUCT.md` · Architecture → `docs/ARCHITECTURE.md`
- Running things by hand → `docs/RUNBOOK.md` (uk)
- What a `.dem` holds → `docs/REPLAY-INVENTORY.md` + `docs/generated/`
- Decisions → `docs/adr/` · Specs → `docs/specs/` · History → `docs/archive/`
- Skills: `replay-analysis` (interrogate the corpus), `analysis-design`
  (design the computation), `dota-domain`, `coach-report`, `write-spec`,
  `implement-spec`, `stratz-graphql`. Subagents: `data-reviewer` (review a
  NUMBER before believing it), `code-reviewer`, `docs-sync-reviewer`,
  `fair-play-reviewer`, `replay-analyst`, `stratz-schema-explorer`.

## Context policy

Keep raw STRATZ/OpenDota JSON and `.dem` contents out of the main context —
route them through `dota-client` or a subagent. When compacting, preserve:
fair-play decisions, public API/schema changes and their rationale, files
modified and why, and failed approaches (one line each).

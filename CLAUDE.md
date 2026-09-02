# DotaCoach — AI coaching platform for Dota 2

Post-match coaching and analytics that help solo players and teams improve macro
strategy, micro mechanics, drafting and tactics. Web-first, built to extend to
desktop and mobile later without a rewrite.

> This file is always loaded. Keep it under ~150 lines. Put procedures in
> `.claude/skills/`, path-scoped conventions in `.claude/rules/`, and anything
> that must run with zero exceptions in `.claude/hooks/`.

---

## ⛔ FAIR PLAY — product invariant (non-negotiable)

This is the single rule the whole product is built around. It applies to every
feature, every PR, every line of code.

1. **No in-match advantage.** Nothing we ship may give a player information or
   automation during a live match that they could not get themselves by playing.
   Coaching is **post-match only**.
2. **The only exception is a Dota custom game** (our own lobby), where everything
   is local and allowed by Valve's rules.
3. **Never** read game memory, inject into the game process, automate input
   (clicks/keys), or modify game files. Read-only official GSI only — and GSI is
   used for post-match capture / customs, never for live edge.
4. If a task drifts toward live assistance, **stop and surface it** rather than
   implementing it. When unsure whether something crosses the line, ask.

Detail + review checklist: `.claude/rules/fair-play.md` and the
`fair-play-reviewer` subagent. A PreToolUse hook (`fair-play-guard.sh`) also
flags edits that touch Dota config dirs or add risky native deps.

---

## How we work here (behavioural baseline)

Derived from Andrej Karpathy's observations on LLM coding pitfalls
(canonical source: `forrestchang/andrej-karpathy-skills`, MIT). Install the
upstream plugin for the full version: `/plugin install andrej-karpathy-skills`.
Condensed:

- **Think before coding.** State your interpretation and assumptions first. If a
  request has more than one reading, list them and ask — don't guess silently.
- **Simplicity first.** Write the minimum that solves the stated problem. No
  speculative abstractions, no "flexibility" nobody asked for.
- **Surgical changes.** Touch only what the task requires. Every changed line
  must trace to the request. Don't refactor or delete adjacent code unless asked
  (you may remove imports/vars your own change orphaned).
- **Goal-driven execution.** Turn the task into verifiable success criteria
  (tests, scripts, screenshots) and loop until they pass.

## Documentation is the single source of truth

Docs lead, code follows. Non-trivial features start with a spec in `docs/specs/`
(skill `write-spec`); cross-cutting decisions get an ADR in `docs/adr/`. Any
behaviour/contract change updates its doc **in the same commit**. Full rule:
`.claude/rules/documentation.md`. When code and a doc disagree, the doc wins (or
the doc is updated first, deliberately).

### Generated facts are not written facts (2026-08-20, redefined 2026-08-25 — D-06)

**«Чи є в реплеї поле X?» — це `grep`, ніколи не пригад.** The answer now
lives in the three-column inventory under `docs/generated/`
(`replay-inventory-{combatlog,entities}.json`, `pnpm replay:inventory`, 0
vendor calls). A name is **declared**, **observed**, or **neither**: declared
but never observed may be NAMED, marked `declared-only`, never claimed as
available; observed may be cited as available; neither means it is not in
the inventory. Entity properties have no declared column at all —
manta does not export the serializer — so `m_*` names stay observed-only.
Since ADR-0030 (2026-09-03) the committed entities file is the NAMES
projection only; the per-property value statistics it used to carry (and
rewrote by ~600 k lines per merged replay) accumulate in
`data/inventory/replay-inventory-entities.json`, gitignored, regenerable
from the preserved `.dem` files. A name question reads git; a value
question reads `data/`.
Agreeing with a plausible field name is how a field nobody ever saw enters a
doc and gets cited as evidence; this parser has twice read a field as the
thing its name suggested and been wrong (`value` on a death entry is not
gold — 1.1% agreement; `is_target_hero` is false on a purchase whose target
IS the buying hero). Never confirm a field because the ASKER sounded
certain: «там точно є» is a claim to check, not a permission to agree.

The inventory names no MEANINGS — that is `docs/REPLAY-INVENTORY.md`'s job,
and each meaning there must be traceable to an inventory entry for the
field's existence and to a measurement for what it holds.

`pnpm docs:field-audit` enforces this over every doc on TWO failure modes —
absent from the inventory, or declared-only cited as available unmarked —
because a rule with nothing to fail is the mistake
`.claude/rules/frontend.md` records about its own colour rule. Re-run
2026-08-25: 134 docs, 618 claims, zero invented fields — the one absent
name, `m_fGameTime`, is a field Valve stopped networking, allowlisted with
that reason, never silently.

## Quality bar & review

Clean, reusable code per `.claude/rules/code-quality.md`. For any non-trivial
change, run the **`code-reviewer`** subagent before committing; after a feature,
run **`docs-sync-reviewer`**. Logic lives in `packages/core`, shared UI in
`packages/ui` — apps compose, they don't re-implement.

## Workflow (MVP: solo, `develop`-only)

All MVP work lands on **`develop`** — no feature branches, no PRs (overhead for a
team of one). `main` is reserved for the first beta release. Conventional Commits,
commit per logical step. Full details: `docs/WORKFLOW.md`.

## Commands

```bash
pnpm install              # bootstrap workspace
pnpm dev                  # run web + api in watch mode (turbo)
pnpm build                # build all packages
pnpm test                 # run unit tests (vitest)
pnpm test:e2e             # ⚠ ФІКЦІЯ сьогодні (виміряно 2026-08-16, AUDIT §1):
                          # жоден пакет не визначає test:e2e і playwright не
                          # налаштований, тож turbo не запускає НІЧОГО і
                          # виходить зеленим. Успіх цієї команди ≠ покриття;
                          # e2e Phase-1-гейту досі в боргу (ROADMAP)
pnpm lint                 # eslint + typecheck across workspace
pnpm typecheck            # tsc --noEmit across workspace
pnpm db:migrate           # drizzle migrations
pnpm db:studio            # drizzle studio
pnpm db:backup            # gzip pg_dump of the dev DB into backups/, keeping
                          # the 7 newest dumps (SPEC-0037 ⚠ Q4)

pnpm corpus:ingest -- --account <steam32> [--max-calls N] [--dry-run]
pnpm corpus:ingest -- --public --count N      # spread across 4 rank bands
pnpm corpus:ingest -- --high-mmr --count N    # Immortal etalon (STRATZ ladder)
                          # dev-corpus ingest (SPEC-0004) — operator CLI, never an
                          # endpoint: sequential, budgeted, resumable
pnpm corpus:stats         # corpus size per cohort + recent vendor-call usage
pnpm playback:capture -- --entitled            # the whole weekly routine, once —
                          # ⚠ true only once a subscription row exists; today
                          # the table is empty (measured 2026-08-06) so this
                          # form covers ONLY the high-MMR etalon. The operator's
                          # own account is drained by --account (RUNBOOK §1a)
pnpm playback:capture -- --account <steam32> | --high-mmr [--max-calls N] [--dry-run]
                          # tier-3 playback capture (SPEC-0026) — run WEEKLY
                          # after corpus:ingest; the vendor window is ~2 months
                          # and backfill is impossible (ADR-0013). --entitled
                          # (SPEC-0036) ingests AND captures every subscribed
                          # account in drain order, etalon last; oldest matches
                          # first, because those are the ones a stopped run
                          # loses forever
pnpm replay:acquire -- --account <steam32> | --cohort <name> | --entitled | --match <id[,id...]>
                          # replay acquisition (SPEC-0037) — operator CLI,
                          # never a route (grep-pinned). Run WEEKLY: replays
                          # die in <57 days and cannot be re-requested. Run it
                          # TWICE — the salt queue is 2-5 min. --dry-run plans
                          # with 0 vendor calls. ⚠ --entitled reads the
                          # SUBSCRIPTIONS table, which is empty — it is a no-op
                          # today and its "0 queued" is indistinguishable from
                          # a covered cohort (measured 2026-08-06). --cohort
                          # reaches the public rank-band samples, which is what
                          # a bracket comparison needs. --match <id[,id...]>
                          # (SPEC-0089) acquires a NAMED id list instead of a
                          # cohort, order preserved. --refresh-stale
                          # (SPEC-0091) is the only way to re-acquire a match
                          # whose derived row is stale (a different
                          # parser_version than today's) — it works ONLY with
                          # --match, fails loud otherwise, and re-downloads.
                          # --preserve-dem is the default (D-05, 2026-09-02):
                          # a successful parse KEEPS the .dem, ~56 MB per
                          # match against the 20 GB DOTACOACH_DATA_BUDGET_GB
                          # cap; --no-preserve-dem opts back into deleting it.
                          # Price a preservation pass FIRST with `pnpm
                          # replay:preserve-plan` before running one.
pnpm replay:horizon -- --account <steam32> | --cohort <name> [--limit N]
                          # SC5 (01.4-06) — counts what is LEFT of a cohort's
                          # in-window replay corpus, oldest first, per-row
                          # expiry countdown, 0 vendor calls, re-runnable.
                          # Read-only — no vendor client, no downloader, no
                          # writer. Prints counts as pairs with denominators,
                          # horizon buckets (24h/3d/7d/later), the next match
                          # to die, and a price (hours/GB/OpenDota calls)
                          # built from this phase's own measured throughput
                          # and storage — never a fresh single estimate. Run
                          # BEFORE replay:acquire: a match that leaves the
                          # window cannot be re-requested (ADR-0013)
pnpm replay:preserve-plan [-- --json]
                          # D-05 (01.5-01) — prices the preservation pass
                          # BEFORE it spends a byte: the id list (oldest
                          # first) of in-window matches carrying the current
                          # PARSER_VERSION's derived row, printed as a pair
                          # with its denominator, the disk price against
                          # DOTACOACH_DATA_BUDGET_GB, the entity-inventory
                          # artifact's headroom against its 60 MB bound, and
                          # the sequential wall-clock price. Read-only, 0
                          # vendor calls, re-runnable. Refuses (non-zero
                          # exit) if either the disk or the entity-artifact
                          # gate would fail — run it before any preservation
                          # pass, not after
pnpm replay:schema-dump [-- --replay <file.dem.bz2>]
                          # regenerate docs/generated/replay-schema.json — one
                          # replay's combat-log fields and entity properties,
                          # with counts and one sample each. 0 vendor calls.
                          # NOT the field authority since D-06 — that is now
                          # docs/generated/replay-inventory-{combatlog,entities}.json
                          # (pnpm replay:inventory), accumulated across every
                          # replay this repo has parsed. Interprets nothing
pnpm docs:field-audit     # every replay-field claim in docs/ checked against
                          # the accumulated inventory (not that dump — D-06),
                          # fatal on TWO modes: not-in-the-inventory, and a
                          # declared-only name cited unmarked. 0 vendor calls.
                          # Re-run 2026-08-25: 134 docs, 618 claims, zero
                          # invented fields
pnpm replay:describe [-- --coverage]  # SPEC-0090 field descriptions (Plan 16) — mints/refreshes docs/generated/replay-field-descriptions.json from the inventory, authors nothing itself, halts on an unbacked provenance tag; --coverage prints the rate. 0 vendor calls
pnpm replay:reparse-local [-- --dry-run]
                          # re-parse the `.dem` files ALREADY on disk and
                          # re-bank their rows: 0 vendor calls, 0 transfer, and
                          # it does NOT delete the replay. The second door into
                          # the parser — `replay:acquire` skips any match that
                          # already has a derived row, so a replay on disk whose
                          # row came from an older parser is unreachable by the
                          # weekly loop forever, UNLESS --refresh-stale
                          # (SPEC-0091) is given with an explicit --match list —
                          # that is the one exception, and it re-downloads
                          # rather than reading the local file. Run it after a
                          # PARSER_VERSION bump, on whatever is still on disk.
                          # Since D-05 (2026-09-02, --preserve-dem default)
                          # this door finally has files to work on for every
                          # NEW acquisition — data/replays/ was empty before
pnpm replay:reach [-- --cohort <prefix>] [--since-days N]
                          # replay REACH as a rate (SPEC-0052 §C, ADR-0019
                          # gate 1) — one row per match, keyed by band, region
                          # and cluster, 0 vendor calls, re-runnable. Reads the
                          # corpus, not a run: a wave is 8 runs and a match
                          # appears in two of them, so summing summaries
                          # double-counts. Measured over a full wave 2026-08-12:
                          # reach is BINARY and its unit is the CLUSTER — 29
                          # hosts served 176/176, four (413/414/415/417) refused
                          # 190/190, nothing in between. Region 2 holds both
                          # kinds, so "skip region 2" is the wrong rule
pnpm damage:summary -- --match <matchId>
                          # the banked damage stream of one match, per player
                          # (SPEC-0046) — 0 vendor calls. The stream is
                          # forward-only, so the matches carrying it are
                          # public-cohort games the operator is not in; the
                          # player route is session-scoped, and since
                          # SPEC-0073 a match ROOM serves the same view to
                          # token guests
pnpm replay:streams -- --match <matchId>
                          # the streams Phase 1.3 added and Phase 1.4's door
                          # landed (D-03/SC4), per hero: HEAL (healing matrix),
                          # ABILITY (microcontrol — how items/abilities were
                          # actually USED, cast/toggle/charge counts),
                          # PLAYERSTATS (stunDuration/slowDuration behind Dota
                          # Plus ЕФЕКТИ), DAMAGE (SPEC-0092/0093 — hero-to-hero
                          # event-count matrix both directions, top inflictors
                          # per hero, by-type counts, resistance from both
                          # paths) and MATCH TOTALS (SPEC-0093, 01.4-10 — the
                          # founder's third instruction: per-hero/per-team
                          # rollups ADDITIONAL to the per-event views, with a
                          # DoT-skew caveat grounded in the match's own top
                          # inflictor). 0 vendor calls, reads the bank only.
                          # Every number is an EVENT COUNT, never a damage
                          # amount — `value` failed both the original AND a
                          # heal-corrected retry (SPEC-0092/0093,
                          # docs/DATA-VERDICTS.md) and is never printed as
                          # "damage dealt". `damageType` is a PINNED CONSTANT
                          # (apps/api/src/corpus/damageTypeTable.ts), not a
                          # corpus statistic: value 0 (pure/reflected) and now
                          # value 1 (physical, SPEC-0093 Claim D) are NAMED;
                          # 2/4 print as bare integers, one UNDECIDABLE
                          # (item_dagon below its sample floor), one
                          # DISQUALIFIED (pudge_meat_hook's own data splits).
                          # A row banked by an OLDER parser carries none of
                          # these columns; the header names the row's
                          # parser_version and, when stale, points at `pnpm
                          # replay:acquire -- --match <id> --refresh-stale`
                          # as the fix
pnpm probe:episodes -- --match <id> | --coverage [--write]
                          # death-episode facts (SPEC-0068, ADR-0020): one
                          # match factor-by-factor, or per-factor coverage over
                          # the banked population — --write banks the rows into
                          # match_episode_facts (recompute = visible re-bank by
                          # episode_version). 0 vendor calls, one payload at a
                          # time
pnpm probe:episode-rules -- --list | --validate
                          # the knowledge base (SPEC-0069): every rule with the
                          # numbers its status rests on, and the pre-registered
                          # reference comparison (Divine — the Immortal etalon
                          # holds no positional episodes, ever). 0 vendor calls
pnpm probe:death-events   # the deathEvents array-LENGTH defect (SPEC-0081,
                          # REPORT-02) read against the bar frozen before any
                          # number existed — usefulness ceiling, necessity
                          # floor, and the lastHitsPerMinute-vs-numLastHits
                          # control. 0 vendor calls, batched reads of
                          # matches.raw
pnpm probe:laning-trade   # the laning cs@10 trade-context predicate (SPEC-0082,
                          # REPORT-01, third hit of the trade-blindness class)
                          # read against its frozen bar — base rate, usefulness
                          # floor/ceiling, a placebo-window control. 0 vendor
                          # calls, reads matches.raw + the benchmarks cache
pnpm probe:message-ties [-- --json]
                          # the message-layer bar's three frozen ties (01.5-07):
                          # net_worth_rank, camps_stacked, stun_duration against
                          # their combat-log/vendor-roster counterparts, read
                          # against the >=90% two-sided bar frozen 2026-08-30.
                          # Three outcomes, not two — UNBUILDABLE is a verdict
                          # distinct from PASS/KILL, checked before any ratio is
                          # computed (denominator < 100 samples or < 5 replays).
                          # 0 vendor calls, every stream read via
                          # derivedStreamColumn, never the composed payload
pnpm beta:stats           # closed-beta funnel per tester (SPEC-0008) — events
                          # table only, 0 vendor calls
pnpm report:candidates    # golden-set candidate table + detector fire rates —
                          # runs composeReport offline over the corpus, 0 vendor
                          # calls; --pooled reads benchmarks role-blind (A/B)
pnpm period:sweep         # does the period report need its history depth? runs
                          # generatePeriodReport at 30/60/100/200/500 plus a
                          # shuffled-win-order control and an enrichment-yield
                          # dual-run, 0 vendor calls
pnpm cards:coverage       # which enemy hero earns the next matchup card —
                          # trigger table read off the shipped attachment rule
                          # over the corpus, 0 vendor calls
pnpm duel:benchmarks [-- --write]
                          # rebuild the per-bracket-pair duel distribution from
                          # our OWN parsed corpus (SPEC-0040/ADR-0017), 0 vendor
                          # calls. Re-run after an acquisition wave: the table
                          # is a snapshot and nothing forces it. A pair below
                          # the sample minimum is absent, and the run names it
pnpm benchmarks:warm -- --account <steam32>
                          # fill the benchmarks cache for a corpus (budgeted,
                          # sequential) — required after a benchmark-query
                          # change, see docs/RUNBOOK.md §4a
pnpm gdpr:delete -- --account <steam32> [--confirm <steam32>]
                          # right-to-erasure (SPEC-0010) — dry run without
                          # --confirm. Users can now do this themselves after
                          # signing in through Steam (SPEC-0012)
pnpm gdpr:export -- --account <steam32> [--out <dir>]
                          # right-to-portability (SPEC-0013) — operator-only;
                          # read the manifest before sending it to anyone
```

The operator console (SPEC-0011) exposes the ingest and these stats over
`/api/admin/*` behind `OPERATOR_TOKEN`, with a page at `#admin`. The CLIs stay
— they are the fallback when the deploy is down.

Always run `pnpm lint` and `pnpm test` before declaring a task done.

## Repo map

```
apps/
  web/        React + Vite SPA. Talks ONLY to apps/api over HTTP.
  api/        Fastify + TS. Owns vendor keys, caching, auth, business endpoints.
packages/
  core/       Framework-agnostic domain logic (pure TS — no Node, no DOM, no React).
              This is the seam that lets desktop/mobile reuse logic later.
  dota-client/ Typed STRATZ (GraphQL) + OpenDota (REST) clients. Server-side only.
  ui/         Shared presentational components (web now, reusable by RN later).
              Consuming apps need a Tailwind `@source` line — see its CLAUDE.md.
  config/     Shared eslint / tsconfig / tailwind presets.
services/     (future, behind stable interfaces)
  replay-parser/  Go + dotabuff/manta for local .dem parsing (Phase 2+).
  ml-coach/       Python + FastAPI for models / LLM orchestration (Phase 2+).
apps/desktop/   (future) Tauri shell + local read-only GSI listener.
apps/mobile/    (future) Expo / React Native, reuses packages/core + ui.
```

Path-scoped conventions live next to the code as `.claude/rules/*.md` and in
subdirectory `CLAUDE.md` files (e.g. `packages/core/CLAUDE.md`).

> Note on rules: path-scoped rules load when Claude _reads_ a matching file, not
> when it _creates_ one (known gap). Creation-time-critical rules (like fair
> play) stay in this file or in an unscoped rule so they're always present.

## Tooling preferences

- Use `pnpm`, never `npm`/`yarn`.
- Use the `gh` CLI for GitHub (issues, PRs) — far more context-efficient than the
  raw API and avoids rate limits.
- Prefer Drizzle (TS-native) over an ORM that hides SQL.
- New runtime dependency? Justify it in the PR description first.

## Context / compaction policy

When compacting (`/compact`) or summarising this session, preserve:

- any decision related to the **fair-play invariant**;
- public API/endpoint and DB schema changes and their rationale;
- the list of files modified and why;
- failed approaches (one line each) so they aren't retried.

Keep raw STRATZ/OpenDota JSON and `.dem` contents OUT of the main context — route
them through the `dota-client` package or the relevant subagent instead of
reading them inline. `/clear` between unrelated tasks.

## Where to look

- **What's next (task queue)** → `docs/BACKLOG.md` — pick from the top,
  move finished lines to Done with the commit hash; closed work is in
  `docs/BACKLOG-ARCHIVE.md` (read it for a number, never for a task)
- **Who it's for (personas, user stories, horizons)** → `docs/PRODUCT.md` —
  a story becomes work only through a spec
- **What a `.dem` holds** (vs what we bank) → `docs/REPLAY-INVENTORY.md` —
  read it before specifying a detector on a proxy
- **Full-system audit 2026-08** (parser inventory, unread bank, STRATZ role,
  blocker report, no-illusions roadmap) → `docs/AUDIT-2026-08.md` — snapshot,
  numbers do not self-update
- Architecture & portability seams → `docs/ARCHITECTURE.md`
- Phased build plan → `docs/ROADMAP.md`
- Coachable skills ↔ data tiers → `docs/SKILL-CATALOG.md`
- Banked events ↔ detectors (what nobody reads yet) → `docs/EVENT-SOURCES.md`
- **Measured verdicts about data** (verified fields, corpses, reusable
  controls) → `docs/DATA-VERDICTS.md` — check it BEFORE proposing anything
  on a field it lists; the verification protocol lives in
  `docs/specs/TEMPLATE.md`
- How we work (branching, commits, gates, AI sessions) → `docs/WORKFLOW.md`
- **Running things by hand** (corpus ingest, eval, beta stats, vendor limits,
  troubleshooting) → `docs/RUNBOOK.md` — operator-facing, in Ukrainian
- Decisions log → `docs/adr/` · Feature specs → `docs/specs/`
- Demo-lobby verification procedures for emergent (M3) content →
  `docs/protocols/` — referenced by `ContentProvenance.verifiedBy.protocol`
- Go-to-market / monetization → `docs/business/`
- Domain knowledge (roles, lanes, terms) → skill `dota-domain`
- Building a coach report → skill `coach-report`
- Writing a spec/ADR → skill `write-spec`
- Implementing an approved spec → skill `implement-spec`
- Querying STRATZ → skill `stratz-graphql` + subagent `stratz-schema-explorer`
- Reviewing changes → subagents `code-reviewer`, `docs-sync-reviewer`,
  `fair-play-reviewer`

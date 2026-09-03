> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: The stale-row door — `--refresh-stale` on the `--match` list

- **Status:** draft. This document IS the contract for Phase 1.4's door,
  written before the code that implements it, per `.claude/rules/documentation.md`
  ("docs lead and code follows") and this repo's own precedent (SPEC-0089/0087/0088
  all shipped this way).
- **Owner:** founder
- **Related:** SPEC-0037 (replay acquisition planning, the `hasDerived` guard this
  spec adds a sibling question to), SPEC-0089 (the `--match` explicit-id door this
  spec extends, shipped 01.3-15), ADR-0013 (the 57-day retention window and why
  backfill is impossible), `.planning/phases/01.4-the-own-corpus-door-inserted-2026-08-25/01.4-CONTEXT.md`
  §D-01…D-04.

## Problem / why

`derivedIsComplete()` (`apps/api/src/corpus/postgresReplayStore.ts:45-50`) tests
three jsonb/column arms — the legacy key test, a non-null `creep_deaths` column,
and the stream manifest naming `creepDeaths` — and never reads `parser_version` on
any of them. "Parsed" has therefore meant "some parser, at some point", never "the
parser we run today". That gap is not hypothetical: it defeated a founder-approved
9-match acquisition net-zero on 2026-08-25 (`docs/DATA-VERDICTS.md`'s
`acquire-designed-sample` corpse row) — 8 of the 9 designed-sample ids already
carried a derived row from an earlier, unrelated wave, so the guard silently
skipped them, and the 9th was terminally `unreachable`. Zero downloaded, zero
newly parsed, zero vendor calls spent, despite an explicit approval to spend them.

Measured 2026-08-29, 0 vendor calls, against the founder's own cohort
(`account:1088267496`): **127** matches sit inside the 57-day acquisition window,
**0** are `never_derived`, **127** are `stale_derived`, and **0** are
`current_derived`. There is no "never touched" case left to handle in this cohort
— every single in-window match is invisible to `replay:acquire` today, and the
door's only job is to treat a stale-but-present row as needing acquisition.

## Scope

- **In scope:** a `staleDerived` port method (`ReplayStore`), its Postgres and
  memory implementations, a `refreshStale` parameter threaded through
  `planExplicitMatchIds` only, and a `--refresh-stale` CLI flag with a fail-loud
  mode guard.
- **Out of scope, each with its own home:**
  - Acquiring anything — Plan 03 (the urgent two-match run) and Plan 04 (the
    criterion-2 thirty), both after this plan, per D-01's ordering.
  - Any cohort-wide staleness sweep, or any change to `--account` / `--entitled`
    / `--cohort`. D-02 fences this off explicitly: the cohort branch of
    `planReplayAcquisition` (`replayPlan.ts:172-205`) is a SEPARATE function from
    `planExplicitMatchIds` (`replayPlan.ts:112-148`), so "the guard's behaviour
    on every other path is byte-unchanged" is CONSTRUCTIVE — the two branches
    already share nothing but `ReplayCohortPlan`'s output shape — rather than a
    promise to be careful. A cohort-wide sweep is weekly-loop-adjacent, exactly
    what the founder's 2026-08-25 «згоден» fenced off, and nobody asked for it.
  - Editing `hasDerived` or `derivedIsComplete()` in either adapter. The new
    predicate is a SIBLING question ("was this row written by the parser we run
    TODAY"), never a second opinion on the existing one ("was this match EVER
    successfully parsed").
  - A third acquisition CLI. RESEARCH confirms the download/parse/write path —
    including `putDerived`'s `onConflictDoUpdate`, which already overwrites a
    stale row with a fresh `parser_version` and `stream_manifest` — is correct
    and untouched; the entire gap is in the PLANNING layer's definition of
    "already done".

**Why the narrow scope is structural, not disciplinary:** `planExplicitMatchIds`
and the cohort loop inside `planReplayAcquisition` are already two different
code paths in the same function, sharing only the output type. Threading
`refreshStale` into one and never touching the other means the guarantee comes
from the fact that nobody edited the second branch — provable by `git diff`
showing zero lines changed between its `} else {` and its closing brace — not
from a reviewer remembering to check.

## Behaviour (the contract)

**`staleDerived(matchIds: number[]): Promise<Set<number>>`** — of `matchIds`,
the ones that HAVE a derived row (`match_replay_derived`) whose `parser_version`
column `IS DISTINCT FROM` the parser version this code runs today.

- A row whose `parser_version` is NULL counts as stale. `IS DISTINCT FROM`
  treats NULL as distinct from any non-null value (unlike `!=`, which returns
  NULL and silently drops the row from a `WHERE` clause), and 68 rows in the
  live table hold exactly a NULL `parser_version` — rows banked before that
  column existed. Reading them as "not stale" would be reading `!=`'s null
  propagation as a feature.
- An id with NO derived row at all is simply ABSENT from the result — it is not
  "stale", it is `hasDerived`'s business (the "never touched" case), and the two
  predicates are asked in sequence by the planner, never merged into one.
- **Staleness is EXACT STRING INEQUALITY, never an ordering comparison.**
  `apps/api/src/corpus/replayParse.ts:178-183` states this in the codebase's own
  words: "the version is stamped onto banked rows and matched by EQUALITY only
  — nothing in this repo orders it." The current `PARSER_VERSION` value,
  `2026-08-24.death-fields-and-owned-units`, deliberately reads chronologically
  EARLIER than a string it superseded once already
  (`2026-08-21.hero-level-investment` vs `2026-08-22.item-possession` — see
  `replayParse.ts:174-183`), because the version string is an authoring-date
  label pinned to a plan, not a sort key. A `<`/`>` comparison would have
  silently mis-ordered that exact bump.
- The store owns the current version — `staleDerived` takes `matchIds` and
  NOTHING else, exactly as `hasDerived` lets `derivedIsComplete()` own the
  definition of "parsed". This keeps `PARSER_VERSION` (and through it
  `node:fs/promises` and `goParserLauncher`'s transitive imports) OUT of
  `replayPlan.ts`, whose own header comment states the module is kept separate
  from `replayAcquire.ts` precisely so an import pin can tell planning and
  acquiring apart structurally.

**`--refresh-stale` (CLI flag):** valid ONLY when `--match <id[,id…]>` is also
given. Combined with `--account`, `--entitled` or `--cohort`, the CLI exits
non-zero with a message naming `--match`, mirroring the existing "pick exactly
one mode" validation at `apps/api/src/scripts/replayAcquire.ts:122-135`. The
flag is a MODIFIER of the `--match` mode, not a fifth mode of its own — it makes
no sense standing alone — so it is a second guard appended after the existing
mode-exclusivity check, not a fifth entry in that check's `modes` count.

**Planner behaviour (`planExplicitMatchIds`):** with `refreshStale: true`, a
candidate that is both `hasDerived`-true AND `staleDerived`-true is NOT counted
`alreadyParsed` — it falls through to the SAME terminal-attempt / retrying /
queue logic an unparsed id gets. A candidate that is `hasDerived`-true but
`staleDerived`-false (a row written by today's parser) stays `alreadyParsed`
even with the flag set — the flag re-queues STALE rows, not every row. Without
the flag (the default), `staleDerived` is never called and the unflagged path
costs exactly what it costs today — zero behaviour change, zero extra query.

## Acceptance criteria (testable)

- [ ] Given two in-window match ids whose `match_replay_derived` rows carry a
      `parser_version` other than the current `PARSER_VERSION`, when
      `pnpm replay:acquire -- --match <ids> --dry-run` runs WITHOUT the flag,
      then it prints `parsed: 2` and `queued: 0`.
- [ ] Given the SAME two ids, when the identical command runs WITH
      `--refresh-stale --dry-run`, then it prints `parsed: 0` and `queued: 2` —
      the same run, differing in exactly one flag, with 0 vendor calls in
      either case.
- [ ] Given `--refresh-stale` combined with `--account <steam32>`, when the CLI
      runs, then it exits non-zero and the message names `--match`.
- [ ] `pnpm --filter @dotacoach/api exec vitest run src/corpus/replayPlan.test.ts src/corpus/postgresReplayStore.test.ts`
      passes with all pre-existing cases green AND new `staleDerived`/
      `refreshStale` cases green, with `git diff --numstat` showing 0 deletions
      on both files.
- [ ] `apps/api/src/routes/replayAcquisitionBoundary.test.ts` passes — no new
      `corpus/replay*.ts` module was created, so its hand-maintained
      `FORBIDDEN_IN_ROUTES` list needed no new entry.

## Fair-play check

Post-match only, operator CLI only — `staleDerived` and `refreshStale` never
touch a live match, a game process, a game file or an input device. The whole
chain reads and writes `match_replay_derived`, a table populated exclusively by
`pnpm replay:acquire`, a script `apps/api/src/routes/replayAcquisitionBoundary.test.ts`
pins as UNREACHABLE from any HTTP route, the app entry points, or the read-only
report-path reader (`derivedReplayReader.ts`). Green under the founder's own
2026-08-11 test: any player can obtain the same replay themselves from Valve's
CDN and re-parse it with the same open-source manta library this repo uses —
nothing here reads or writes anything a player could not reach on their own.

## Data & dependencies

| Dependency                                         | Role                                                               | Cost / standing today                                                                                                                                                                                                                        |
| -------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OpenDota (`fetchReplayFacts`, `requestMatchParse`) | salt + cluster lookup per match                                    | ≤2 calls/match, against a 3,000/day cap — not a constraint                                                                                                                                                                                   |
| Valve replay CDN                                   | the `.dem` download itself                                         | deliberately NOT budget-metered (`replayDownload.ts:9-14`); ~10 minutes/match of sequential transfer — IS a constraint on task/run sizing, never parallel                                                                                    |
| `match_replay_derived` (Postgres)                  | the row `staleDerived` reads and `putDerived` overwrites           | current-parser rows average ~8.15 MB against ~530 kB for the stale rows they replace (measured via `pg_column_size`); 30 matches ≈ +240 MB, all 127 in-window ≈ +1 GB, against a 20 GB `DOTACOACH_DATA_BUDGET_GB` cap at 1.87 GB current use |
| `PARSER_VERSION` (`replayParse.ts:291`)            | the single definition of "current" this predicate compares against | imported once, never restated as a literal                                                                                                                                                                                                   |

## Verification protocol

**The bar, before any run:** the door is only WORKING if a `--dry-run` over a
list of stale ids moves them out of `alreadyParsed` and into `queue` when
`--refresh-stale` is given, and stable (unchanged) without it.

**The bar, before any run is trusted as DELIVERED:** a direct SQL read against
`match_replay_derived` shows the current `parser_version` on the re-acquired
row, with `heal`, `ability_cast` and `player_stats` all non-null — verified
never from a run's own summary line, always from the table itself. This is the
literal SC2 verification the RUNBOOK subsection gives as a paste-ready query. A
run's own printed "parsed: N" is what it BELIEVES happened; only the database
says what actually did — the 01.3-15 precedent (a founder-approved,
checkpoint-passed run that still downloaded zero replays) is exactly why this
distinction is written down here rather than assumed.

**The kill rule:** if a `--dry-run` WITH `--refresh-stale` reports the same
`queued` number as the identical command WITHOUT it, the predicate is not being
consulted — the flag typechecks and does nothing, precisely the shape of the
01.3-15 failure — and the phase STOPS before spending any quota rather than
proceeding to Plan 03's real acquisition run. This rule exists because "the
dry-run looked right and so did the checkpoint approval" is the exact sentence
that preceded a net-zero acquisition four days before this spec was written.

**The control (per SPEC-TEMPLATE's cooldown/feasibility class):** the equality
check is exercised on BOTH sides — a row whose `parser_version` matches today's
`PARSER_VERSION` exactly must stay `alreadyParsed` even with `--refresh-stale`
set, proving the flag re-queues stale rows specifically and not every row it
touches.

## Non-goals / future

- No cohort-wide staleness sweep — `--account`/`--entitled`/`--cohort` are
  untouched and fail loud if `--refresh-stale` is combined with them.
- No change to `hasDerived` or `derivedIsComplete()` — they keep answering
  their own question exactly as before.
- No third acquisition CLI.
- Acquiring the remaining in-window matches beyond this phase's two named runs
  (the urgent two-match run, then the criterion-2 thirty) is an OPERATIONAL run
  after this phase, not a phase of its own (founder ruling 2026-08-25:
  «погоджуюсь»).

## Results

**01.4-03 — the door's first real run: the acquisition machinery worked, an
UNRELATED coupling did not.** Both D-01 ids (`8879647795`, `8879735392`)
downloaded successfully and every stream read (positions through
`ownedUnitSamples`) — but `parse()` never reached `putDerived`, because
`observeCensus` (`createGoReplayParser`'s fifth argument,
`apps/api/src/corpus/replayParse.ts:606-609` at the time) awaited
`writeEntityArtifactChecked` (`apps/api/src/scripts/replayInventory.ts:321-338`)
UNGUARDED, and that call threw `HALT` — `docs/generated/replay-inventory-entities.json`
would have grown to 6,977,464 / 7,157,661 bytes against its 6,291,456-byte
bound, **58,237 bytes of headroom (0.9%) at discovery**. Both replays were
downloaded, parsed, and then discarded — the exact loss this door exists to
prevent, caused by a documentation side-effect (`createInventoryObserver`,
wired in unconditionally at `apps/api/src/scripts/replayAcquire.ts:275`), not
by the window/CDN/salt machinery this spec governs.

**Founder ruling, 2026-08-29: decouple, do not retune.** Raising
`ENTITY_ARTIFACT_BYTE_BOUND` or narrowing `signatureScope`/`censusValueSetCap`
(the HALT's own two named levers) would have "fixed" the symptom by changing
what the entity inventory records as `observed` — under CLAUDE.md's D-06
("Generated facts are not written facts") that is a change to the field
AUTHORITY, not a size tweak, and not a decision this door's own plan may make
unhurried. The chosen fix instead severs the coupling: a documentation
artifact regenerable at 0 vendor calls (`pnpm replay:inventory`) must never be
able to abort the acquisition of a replay that cannot be re-requested once
ADR-0013's 57-day window closes.

**The resulting contract (01.4-07 Task 1).** `observeCensus`'s call site now
guards the read, the parse and the callback in one `try`: a throw is logged
through the parser's own `log` — naming the match/dem, stating the derived row
was banked ANYWAY, and carrying the original `HALT` text (its own two levers)
verbatim — and never rethrown, never marked on the returned payload. Pinned by
a test that resolves rather than rejects on a throwing observer, asserts the
payload is byte-for-byte what the undefined-observer path produces, and
asserts the failure was logged; reverted and watched red, restored and watched
green. `pnpm replay:inventory` and `replay:reparse-local --census-only` are
UNCHANGED — they still HALT loudly where the artifact IS the product; only the
acquisition path, where the artifact is a side effect, is decoupled.

**A SECOND, unrelated defect surfaced re-running the two ids (01.4-07
Task 2).** With the census guard in place, `pnpm replay:acquire -- --match
8879647795,8879735392 --refresh-stale` reused both `.dem.bz2` (0 vendor
calls), logged the SAME `HALT` non-fatally as designed, and reported `parsed:
2, deleted: 2` — but a direct read of `match_replay_derived` showed only 15 of
24 registered stream columns populated: `heal`, `ability_cast`,
`ability_trigger`, `team_building_kill`, `kill_streak`, `multi_kill`,
`buyback`, `first_blood` and `game_state` were all `NULL` despite
`stream_manifest` correctly naming all nine as attempted. Cause:
`streamColumnValues()` (`apps/api/src/corpus/postgresReplayStore.ts`) built
its write object keyed by the PAYLOAD key `DERIVED_STREAMS` registers
(`heals`), not by the `matchReplayDerived` schema property the value belongs
to (`heal`) — the two diverge on nine of the eleven SPEC-0086 streams, and
Drizzle silently drops an unrecognised property rather than rejecting it.
Fixed (`streamManifest.ts`'s `column` field corrected; `streamColumnValues`
now keys by `column`), pinned with a live round-trip test proven red before
the fix, and `PARSER_VERSION` bumped to `2026-08-29.stream-column-mapping` so
`staleDerived` correctly re-queues every row banked at
`2026-08-24.combatlog-floor-eleven` or later.

**Consequence for THESE two ids, per this spec's own "database is the
authority" rule: the door's delivery bar (§ Verification protocol) is NOT yet
met.** `parseAndStore` deletes a `.dem` only after `putDerived` SUCCEEDS
(`replayAcquire.ts:341`), and the (buggy-but-non-throwing) write above
counted as success — both `.dem.bz2` are now gone from `data/replays/`.
Completing the landing for these two specific ids therefore requires a fresh
download, which is outside what a 0-vendor-call re-bank can do and was
explicitly out of this plan's authorized scope to trigger unattended. See
`01.4-07-SUMMARY.md` for the measured window remaining and the decision this
leaves for the founder.

# Backlog

The task queue that survives AI sessions. One home for "what's next" —
sessions pick from the top, ROADMAP holds the phase-level plan, specs hold
the contracts.

**Closed work lives in [`BACKLOG-ARCHIVE.md`](BACKLOG-ARCHIVE.md).** Split out
2026-08-11, when this file had reached 3,636 lines and **133 of its 173 entries
were already closed** — a queue nobody can scan stops being one. Nothing was
deleted and nothing was reworded; the archive holds the same entries with their
measurements and commit hashes, and it is the right place to look for the
NUMBER behind a decision so a later session does not re-derive it.

**Conventions:**

- Priorities: **P0** = next up, **P1** = after P0s, **P2** = when it hurts.
- A session picks the top unblocked task it can finish, works spec-first
  (write-spec skill for the non-trivial ones), and moves the line to Done
  with the commit hash — in the same commit as the work when practical.
- Adding/reordering is cheap: edit this file, one-line rationale in the
  commit message. Anything phase-sized goes to `.planning/ROADMAP.md` instead.
- Entries are continuous prose. No tables, code fences, or any other block
  that needs a blank line may sit inside a `- [ ]`/`- [x]` entry: the format
  hook's prettier (3.9.4) re-indents such a block by +4 spaces on EVERY save,
  unboundedly (measured 2026-08-09; minimal repro = checkbox item + blank
  line + table). Tables live at column 0 between entries, like the wave table
  below.

## The head — what a session picks from, one screen (updated 2026-09-03)

**Maintenance rule (same as ANALYSIS-ROUTES):** any entry whose status
changes updates this table in the same commit. Rows point at full entries
below or at a doc; nothing here carries detail of its own. A stale head is
worse than none.

| #   | track / task                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | next step                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | blocked on                                                                              |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 0   | **One match, one lesson (ruling 2026-09-03)** — the unit of work is ONE of the founder's own matches carrying ONE lesson, not a phase. Phase insertion is FROZEN until three such lessons fire on his own matches (`.planning/STATE.md` § Current Position)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Take a starting candidate — **8954779895** or **8954878340** — and produce one lesson on it, or a written kill naming what the data cannot carry                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | —                                                                                       |
| 1   | **Episode queue (ADR-0020)** — SPEC-0068 death episodes → SPEC-0069 knowledge base → composition v2 → progress surface v2 → 2D reconstruction                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | **ALL FIVE ROWS SHIPPED; KB v3 REVIEWED & SHIPPED 2026-08-18** («затверджую» whole: six shipped, both self-declines stood, WD flag resolved by the Ogre precedent) — covered mechanism **64.7% (121/187): the Phase C 60% gate is CROSSED**; clause 3 (the friends-checkpoint) is the last open clause — Room v0 shipped 2026-08-18 (row 6), so the checkpoint is blocked only on RUNNING it — and DEFERRED by the founder 2026-08-18 («там нічого ще показувати»): it waits behind the SPEC-0075 Phase-3 computations                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | —                                                                                       |
| 2   | **Weekly ops** — `playback:capture` + `replay:acquire` ×2 (calendar duty, RUNBOOK §1a/§1c)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | next run due ≤2026-08-27 (ran 2026-08-20: 2 ingested, 8 playback, 8/8 replays on two passes; duel benchmarks rebuilt 1164→1176; **high-mmr playback window EMPTY** — etalon top-up (`corpus:ingest --high-mmr`) is a founder budget ask, queued)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | —                                                                                       |
| 3   | **Founder quiz queue — EMPTY** (SPEC-0077 + SPEC-0073 both walked 2026-08-20 — the richest harvest sitting to date: 2 concept verdicts + 5 named defects off his own report; 0064–0072 + design wave cleared 2026-08-16; canonical counts in `docs/QUIZZES.md`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | nothing queued; the 2026-08-20 harvest rows live in the Founder-queue CLEARED record + rows 6/8 + the data section                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | founder                                                                                 |
| 4   | **Deadline probes on the on-disk `.dem`** — `damageCategory` 382; Spectre −119; gold-lost pre-horn                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `pnpm probe:damage-enum` §1 / `--dump-combatlog` 8916184747 — **Phase 1.3 (2026-08-25) did NOT answer any of these three; they remain exactly as before.** The same sixteen replays received extensive new phase work meanwhile — the eleven-type read floor, `heroDeath` widened, `ownedUnitSample`, `itemStates` re-encoded, all 25 declared-but-unseen combat-log types + 16 never-observed fields verdicted (`docs/specs/0088-declared-but-unseen-verdicts.md` § Results) — none of it these three specific probes. `PHYSICAL_DAMAGE_PREVENTED`/`SPELL_ABSORB`, the mitigation-shaped pair, are now MEASURED absent on all sixteen (`docs/REPLAY-INVENTORY.md` § «Measured again, 2026-08-25»), new evidence for a different question than this row's own three                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | dies with the replays (<57 d)                                                           |
| 5   | **SPEC-0067 §C unblock** — a second rank band on disk                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Q1 walked 2026-08-16: he answered with the death-cost idea, NOT the purchase — the resourcing decision stays open, needs a direct ask                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | decision + purchase                                                                     |
| 6   | **Room v0** (gates the friends-checkpoint → Phase C clause 3)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | **IMPLEMENTED 2026-08-18** (`46dc192…8540c91`) — the checkpoint DEFERRED by founder word 2026-08-18 («нічого ще показувати»); **2026-08-20 walkthrough verdict: the Room CONCEPT does not sit with him — «в моєму баченні Room — це просто посилання, яким можна поділитись»** → re-scope candidate (drop «кімната» as a UI concept, keep the ADR-0022 token door as «поділитись розбором лінком»), its own spec + his firm word; the damage-door model stands as committed UNTIL that re-scope (Q2 answer subsumed, no standalone confirmation recorded)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | —                                                                                       |
| 7   | **Timing-heroes matchup-card batch** (ordered 2026-08-13)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | ONE batch-2 verdict left (Sniper — the Assassinate-LoS lobby run; 3 of 4 landed 2026-08-03)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | founder's lobby run                                                                     |
| 8   | **UI/UX track — the founder DICTATED the first defect list 2026-08-18 (live, after opening his room):** ① the room plain kill list is uninformative — the canonical «Хронологія матчу» UI in study-Report-Directions.dc.html was never taken — **RESOLVED 2026-08-23**: SPEC-0083 (`docs/specs/0083-report-information-architecture.md`) is now `Status: approved`, frozen at commit `e96469f` (2026-08-23) — the Claude Design report lens (`apps/web/src/design/DesignPreview.tsx`'s `ReportLens()`) has moved from «never taken» (this row's own standing note since 2026-08-18) to a written, testable contract Plan 06 builds against. At the freeze read-back the founder approved the contract with one amendment: the damage-type decode, which the contract had wrongly called dead per SPEC-0056, is REOPENED and needs its own future spec and plan (see `01.2-05-SUMMARY.md`'s «Handoff» section for the reopening condition and entry point); ② Entry and Matches / Progress and Focus / sketch-Overview .dc.html are NOT implemented (Overview also not computed); ③ he ordered a COMPETITOR UI analysis and an app-wide correction; ④ his catch killed the laning.deaths major title — **DONE 2026-08-21** (01-06/D-03/D-08, `945feda`; see Done); still carries the light-theme walk, canvas polish and SPEC-0072 Q3; ⑦ **SECOND dictated list 2026-08-22** — his first sign-in in 25 days (`sessions` = 2 rows, newest 2026-07-28), four tiers, full entry in the UI/UX track below: **Tiers 0–1 (the report) now belong to ROADMAP Phase 1.2 «The Report Worth Returning To»**; **Tier 2 (the shell — header → особистий кабінет, the «матчів у вікні» window that hides 1,628 of 1,638 matches, the misplaced feedback box with NO submit button, table alignment, rank column, pagination + filtering, CLI-source honesty, missing footer) is named OUT of Phase 1.2's scope and lives ONLY on this row**; Tier 3 he deferred himself (кімнати, прогрес і фокус, підписка)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | **SPEC-0075 Phases 1–2 SHIPPED 2026-08-18** (6 commits, floor delta ZERO byte-identical): the AXIS in two homes, Entry/Progress canonical, шкода sides+portraits, team layer on the match page; **SPEC-0077 (fights+gold swing) IMPLEMENTED 2026-08-20** — approved via the session plan the same day, four commits: fights as interval moments in BOTH homes off one composer + one web module, constants on the sweep's plateau (20 s/30 units, floor 1000 — the whole 3×3 grid measured flat), position coverage 100.0%; **eyeball + quiz WALKED 2026-08-20:** «нехай буде як робочий варіант» with the reservation «щось не так, поки не можу пояснити» recorded as an OPEN line in the spec; Q2 REPLAYED same sitting — full chronology on the match page too (shared `TeamChronology`, fights-only strip removed); NEW named items from the sitting: ⑤ **grouping for наглядність + the «момент висновку» line** — «для глядача це просто різні кольори… додати момент висновку — що взагалі несе ця інформація» (likely his «щось не так»; also absorbs the open tone-from-swing-vs-death-counts choice from quiz Q1); ⑥ **2D reconstruction = KILL CANDIDATE by his word 2026-08-20** («сама карта на css виглядає дуже погано… розділення лише приховує загальну картину і не дає ніякої продуктової цінності» — the all-ten breakdown carries the final coaching) — removal is SPEC-0072-shaped work, its own spec + his firm word; REMAINING in the track: the other Phase-3 computations (source×target cube, class table, streak, availability column, stepped loading — each its own spec), the pivot-strip opponent number (stored-shape change, re-scoped), ErrorNote retry, light-theme walk, canvas polish, SPEC-0072 Q3 (mooted if ⑥ kills the layer)                                                                                                                     | founder's eye; **Tier-2 shell is THIS row's own work — Phase 1.2 took only the report** | **· Since 2026-09-10 a new SIBLING queue holds visual rework: «UI-rework queue — batched work for Claude Design» below — a look-change is drawn on the approved canvas and ruled on there before any component is touched, batched at a wave boundary or ≥3 items.**
| 9   | **Fillers** — per-package `testTimeout` (api+web 2026-08-15, dota-client 2026-08-16 — core/ui/eval still on the 5 s default); `goldLostHasNoConsumer.test.ts` is VACUOUS (scans routes/services/core-analysis while the consumer lives in `corpus/episodeFacts.ts` since SPEC-0068 — retire the pin or re-aim it at what SPEC-0068 left forbidden; EVENT-SOURCES row corrected 2026-08-18); ~~`probe:attribution` heap~~ **FIXED 2026-08-24 (01.3-03, READ-13)** — streamed behind SQL filters, byte-identical to the flagged baseline; `.env.example` vars; gate-2 three-way; the vendor-down fallback shape now has THREE occurrences (matchListService, loadProgressHistory, generatePeriodReport — rule of three met, extraction needs a design moment: source-vs-synced return shapes differ; code-review note 2026-08-18); `room_reports` rows of a revoked-but-not-erased room are unreachable forever (every read filters `revoked_at IS NULL`) — harmless, prune only if room churn grows (code-review note 2026-08-18); `Callout` in `packages/ui` carries the «no screen uses this yet» mark while `ReportView` HAS used it since SPEC-0061 — the list pins membership, not truth, so the lie survives (found 2026-08-18); `gdpr:export` script writes no `focus-selections.json`/`capture-entitlements.json` although the manifest promises both sections (found 2026-08-18); ~~`duel:benchmarks` now OOMs on the default heap (found 2026-08-20 at the weekly rebuild — ran with `--max-old-space-size=12288`; same repair shape as the `probe:attribution` filler: stop selecting every raw payload at once)~~ **FIXED 2026-08-24 (01.3-03, READ-13)** — `duel:benchmarks` and `item:benchmarks` both streamed the same way, byte-identical output including `-- --write`; `docs/RUNBOOK.md` no longer instructs the flag for any of the three, and any future recurrence is now named a regression to log, not a step to repeat; **NEW from Phase 1.3's storage decomposition (01.3-07), found by 01.3-09/01.3-15, logged in `.planning/WINDOWS.md` open items 4-6:** `episodesProbe.ts` reads `match_replay_derived` via a bare `select raw`, predating the decomposition, so it silently reads every decomposed row as `no-positions`; `derivedPayload()`'s single `jsonb_build_object` concatenation across all stream columns OOM-killed the Postgres container three times reading ONE full-composed row (auto-recovered via WAL replay each time, zero data lost, but a real crash risk for any future full-payload reader); `replayInventory.ts`'s `measureSampling()` carries the same messages-summary/`mantaVersion`-wiping bug `01.3-15` fixed in `createInventoryObserver`, unfixed on the `--measure-sampling` path (rare, one-time, not the weekly route); **five more code-review findings, 01.7-REVIEW.md, 2026-09-01 (CR-01 gap closure session), left unfixed as filed rather than forced:** WR-02 — `pct()` is copy-pasted verbatim across at least seven probe scripts (`damageBooleanProbe.ts`, `damageCategoryDeductiveProbe.ts`, `deathHealAbilityProbe.ts`, `eventLocationProbe.ts`, `modifierDurationProbe.ts`, `modifierPurgeProbe.ts`, `modifierVocabularyProbe.ts`), `median()`/`spread()` duplicated between two, `shapeFigure()` duplicated near-verbatim across four — past this repo's own rule-of-three threshold; extract into `apps/api/src/corpus/probeFormatting.ts` when a probe script is next touched, not as a standalone pass; WR-03 — `playerResourceProbe.ts:671-679` runs stage 2 unconditionally in `--json` mode even when the stage-1 join failed, but skips it in text mode, so a JSON consumer has no top-level `joinFailed` flag before trusting `families`; WR-04 — `inventoryMeaningAudit.ts`'s `RouteDecision.rule` is typed `string | undefined`while the sibling in`fieldAnalysisTable.ts`correctly types the same on-disk shape as`string                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | null                                                                                    | undefined`(the`01.7-10`null-vs-undefined regression this repo already fixed once) — today's only call site happens to use the null-safe`isBlank()`helper, so behaviour is correct, but the type gives no static protection against a future direct`=== undefined`check reintroducing it; IN-01 —`entityCensusWiden.ts`and`undecidableBatchMint.ts`each independently reimplement the same "resolve against the live inventory, never a stale snapshot" idiom under different names, a second instance short of the rule-of-three trigger; IN-02 —`entityFamilyCollapse.ts`'s `INDEX_SEGMENT_PATTERN` requires a leading dot, so a bare numeric top-level family name would not collapse — never observed in this data source, worth a one-line test only if a future source lacks a container prefix | any session between waves | —   |
| 10  | **Deploy** — parked 3×, knowingly; principle recorded in STRATEGY header                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | reopens by founder word, WITH per-IP rate limit + batch-2 review                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | founder                                                                                 |
| 11  | **Mechanics lab + ledger (ADR-0021, SPEC-0074)** — scripted custom-game verifier + `mechanic_claims` ledger in `#admin`; first battery = the 5 queued M3 questions incl. the Sniper verdict                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `fair-play-reviewer` pass, then the implementation wave (ledger first, addon second)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | —                                                                                       |
| 12  | **Vendor exit (ADR-0023)** — both community vendors measured down at once 2026-08-18 (STRATZ 503 at the balancer, OpenDota /health 500; our 7772a82 query ruled out — the 503 precedes GraphQL validation); founder directive: «відмовитись від нього. і від opendota. якщо не вийде - відкатити назад»                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | **Stage A SHIPPED 2026-08-18 (SPEC-0076):** the request path survives vendor-down — matches list falls back to the stored window with an honest source note; NEXT: Stage B (Valve Web API discovery) needs `STEAM_API_KEY` (~2 min mint; **apiterms read in full 2026-08-18 — no blocker, no non-commercial clause; 4 constraints recorded in ADR-0023**), Stage C (GC-salt-primary acquisition) needs the GC Steam-account decision; **Stage A2 SHIPPED same day (SPEC-0078):** progress/period/focus-catalog/report-focus-block all serve the stored window vendor-down with the stale line in dataCoverage; the request path is now FULLY vendor-down-proof; stages D/E per the ADR table, each its own spec                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | founder credentials                                                                     |
| 13  | **Post-Phase-1 roadmap re-read — sources vs rules** (planted 2026-08-21, founder direct instruction, before any Phase 1 number exists)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Re-read `.planning/ROADMAP.md` against measured evidence: **18 of 18 shipped `EPISODE_RULES` carry `verifiedBy: "datafeed"`, zero carry `"etalon-corpus"`** (`packages/core/src/analysis/lessons/episode-rules/index.ts`), and what crossed the Phase C 60% gate for the first time — covered mechanism-rate 51.9%→64.7% — was widening the closed condition vocabulary with new RULES on the existing `episode-rule` source, not a new `LessonSource` union member (`.claude/rules/analysis-quality.md`). Phase 1 success criterion 1 assumes the lever is a sixth SOURCE; the question this row asks before Phases 2–6 get invested: does this roadmap still want new SOURCES, or new RULES? See `.planning/ROADMAP.md` Phase 1 and `.claude/rules/analysis-quality.md` §Deductive lane. **ANSWERED 2026-08-21: neither — it wants a wider CONDITION vocabulary**, which became `.planning/ROADMAP.md` Phase 1.1 (the Availability Layer, requirements AVAIL-01…AVAIL-06) and its pre-registration `docs/specs/0080-availability-layer.md`. That spec is where the four bars, kill rules and controls live; this row links it rather than restating it, so the numbers have one home. The availability-gap section below is the same work's detail row. **Phase 1.1 §C OUTCOME 2026-08-22 — the direction is `gated`, NOT `killed`, by the founder's ruling** («не вбивати на покритті»; `9b266e7`): the GATE is coverage (C2 — 1,474 evaluable episodes against a frozen floor of 5,000, forward-only and growing), while **C1's base-rate failure is not a gate and never was** (59.6% against a 0.50 ceiling, complement over every other hero 59.0% — more coverage makes that figure more precise, not smaller; measured `ae32f2c`). No rule was authored, so the floor delta is **ZERO in both halves of both metrics**. Row banked in `docs/ANALYSIS-ROUTES.md` § Routes — `gated`. | Phase 1 closing                                                                         |
| 14  | **No report is generated for a new match until someone opens it** — there is NO background/auto generation. MEASURED 2026-08-22 on the founder account (1088267496): **1,638 matches known, 30 reports total**; of the 12 most recent matches only **7** carry a report, and those 7 only because someone opened them. The web path is NOT broken — `POST /api/reports` exists and `apps/web/src/api.ts:191` calls it — but it is COLD: the `sessions` table holds **2 rows ever, newest 2026-07-28**, i.e. **25 days with no sign-in at all**. So «reports are CLI-only» was the founder's reading and it is correct in practice, though not in code. Decide deliberately: auto-generate on ingest (cost: LLM per match, most never read), generate on first open (today's behaviour, made explicit), or a visible «згенерувати звіт» affordance in the match list so the absence stops looking like a failure. **Blocked on nothing.** Found while walking the live app for the first time in 25 days.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 15  | **Game reference layer (ADR-0028, SPEC-0094 to write)** — Valve's own words as a source class on a three-rung ladder (datafeed → local game files read-only → the ADR-0021 lab), after the founder's 2026-08-29 proposal «пласт сервісу із простим вікі». Measured argument: 417,396 events named nothing that one paragraph of Dagon's item text named in minutes, and the first effect of reading it was CANCELLING a scheduled lab run (`damageTypeTable.ts` value 2). The gap has a size: **506/734 abilities declare a damage NUMBER, 40/734 (5.4%) name its TYPE, zero carry a `damage_type` field.** Ships an internal authority AND player-facing reference views (founder ruling 2026-08-30, over the internal-only recommendation). **ADR accepted 2026-08-30; rung 1 blocked on nothing.** **Follow-up 1 RUN 2026-08-30 and the answer is our MAPPER, not the feed:** the raw ability record carries ~26 keys our zod schema drops, including `damage` (enum `0:329 1:80 2:294 4:31` over 734 abilities; `0` = deals no damage, 329/329 against the feed's own amount array) and a hero-level `talents` array of 8 entries WITH localized names on all 127 heroes — which falsifies evidence leg 1 of `talentsAreNeverNamed.test.ts` (the ban survives on its other three legs). `damage` did NOT clear its 99% bar (magical 63.6%, physical 42.9%, pure 75.0%) and the kill is a named wrong-instrument closure — the prose referee matched resistance clauses; a corrected referee is a NEW pre-registered attempt in SPEC-0094. SPEC-0094's first task is now widening the mapper. Rung 2 is not struck but no longer next: its `fair-play-reviewer` pass waits on that referee, and if the mechanics lab (row 11) ships first, rung 2 is STRUCK rather than built (founder's acceptance note).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 16  | **Hover/click reference card on ability and hero icons — the first PLAYER-FACING reader of row 15** (founder ask, 2026-09-05, on seeing the effects matrix: «мати при наведенні і кліку вспливаючу картку із описом, що це таке», with a link through to our own wiki page). Not new work so much as a consumer: ADR-0028 was accepted 2026-08-30 and the founder ruled the same day that the reference layer ships player-facing views, not only an internal authority. **What exists already:** `abilityIconUrl` and `heroIconUrl` in `packages/core/src/domain` — icons are solved. **What is missing is the TEXT**, which is exactly what row 15 supplies. **The one decision this needs before it can be specced:** where a description comes from — the datafeed record our mapper currently drops ~26 keys from (row 15 measured it: 506/734 abilities declare a damage number, 40/734 name its type, zero carry `damage_type`), or a link out. A card that shows a number we did not verify is the failure mode; a card that says only what the feed asserts, attributed, is not. **Blocked on SPEC-0094, not on design.** |

## P0 — deploy (deliberately parked behind the tier-3 waves)

- [ ] **Deploy pipeline** — Railway/Fly + managed Postgres (PITR), env with
      STRATZ token, deploy from `develop` (closes the Phase 0 gate).
      _CI is done: lint + typecheck + test + build run on push, and since
      2026-07-28 (SPEC-0010) with a Postgres service and `db:migrate`, so the
      `skipIf(DATABASE_URL)` suites actually execute instead of skipping
      green._
      **Status (reconciled 2026-07-30): parked by the founder, twice and
      knowingly** — 2026-07-28 behind P2, 2026-07-30 behind the tier-3 pivot
      (his stated blockers: report quality + hosting cost). It activates when
      he says so; the wave-9 checkpoint this header used to name has long
      passed — the tier-3 waves closed 2026-08-02 with wave 13, and covered
      reports now carry dead-map/rotation-death «why» plus the space-creation
      strength. The recorded no-deploy alternative for first external contact
      is the ADR-0013 friends-checkpoint (Founder queue). Must clear WITH the
      deploy: the LAST batch-2 verdict — the Sniper rotation card, deferred
      to the Assassinate-LoS demo-lobby run (`docs/protocols/assassinate-los.md`;
      3 of 4 verdicts landed 2026-08-03, see BACKLOG-ARCHIVE) — and the
      per-IP rate limit (P1). The old ADR-0008 ordering that used to live in this header is
      fully shipped — deploy is the last piece of it.

## The Opus queue — CLOSED (drafted 2026-08-11; all 11 rows resolved by 2026-08-13)

Eleven rows across two sittings, four of them ending in a measured NO with
none of the four allowed to ship anything — the queue working as designed.
The full table, the SPEC-0057 verdict record and the sitting notes moved to
`BACKLOG-ARCHIVE.md` on 2026-08-15. Two standing invariants carry over to
any future queue: **one owner per wave for BOTH `detectors.ts` files, and
one migration-bearing item per wave.**

## Phase 1.7 sittings — routes backlogged, not built, not killed (D-18/D-19)

Nineteen routes the founder marked `BACKLOG row` across Sitting 1 (combat
log, 2026-08-31), Sitting 2 (entity families, 2026-08-31) and Sitting 3
(messages and game events, 2026-08-31, the phase's closing sitting) — worth
remembering without committing a bar now. Full verdict text, his own words,
and every route he instead picked for `pre-register a bar now` or
`not worth building` live in `docs/REPLAY-FIELD-BARS.md` § "Sitting 1 —
combat log (D-18)", § "Sitting 2 — entity families (D-18)" and § "Sitting 3
— messages and game events (D-18)".

- [ ] **`scepter-timing-in-fight`** — attribute a fight's outcome to a hero's
      Scepter-upgraded ability once their own purchase timestamp confirms
      they had it. Field: `attacker_has_scepter` (family `damage.booleans`,
      combat-log, tier 3), already `measured`. Backlogged at Sitting 1
      (`docs/REPLAY-FIELD-BARS.md` § "Sitting 1 — combat log (D-18)").
- [ ] **`environmental-context-at-death`** — note that a death happened at
      night, since vision and reaction time differ from day fights. Field:
      `at_night_time` (family `damage.booleans`, combat-log, tier 3),
      already `measured`. Backlogged at Sitting 1.
- [ ] **`gold-reason-decode`** — attribute a gold swing to its SOURCE (kill,
      creep, buyback tax, item) instead of only the net total the API
      already exposes, reachable ONLY if Valve's own datafeed or proto ever
      names the `gold_reason` enum (rung 2). Field: `type:DOTA_COMBATLOG_GOLD`
      (combat-log, tier 2), currently `measured` as a type but the reason
      enum itself is unnamed. Backlogged at Sitting 1.
- [ ] **`per-hero-stun-accounting`** — sum a hero's own banked `stun_duration`
      entries into a per-hero "time disabled by stun" figure, the ЕФЕКТІ-style
      accounting the founder named. Field: `stun_duration` (family
      `modifierEvent.durations`, combat-log, tier 3), currently `undecidable`
      — reachable only once this field's own agreement with a trustworthy
      referee (rung 2 datafeed, a talent/Scepter-aware widening of it, or a
      rung-3 lab measurement) clears a bar. Backlogged at Sitting 1.
- [ ] **`per-hero-slow-accounting`** — the same ЕФЕКТІ-style accounting for
      `slow_duration` (same family, combat-log, tier 3), also `undecidable`
      today for the same reason. Backlogged at Sitting 1.
- [ ] **`hero-resistance-mitigation-view`** — the armor/magic-resistance
      mitigation view («ШКОДУ ЗНИЖЕНО» / «хто і як резистив») — how much of a
      hit an opponent's own defenses shave off. Fields:
      `m_flPhysicalArmorValue` / `m_flMagicalResistanceValue` (hero-unit
      entity families, tier 3), currently `undecidable`: no rung-1/rung-2
      referee exists (`data/mechanics-snapshot.json` carries no per-hero
      base-stat table — verified directly, not assumed) and the replay-count
      ceiling (4-of-13 replays for the richest hero class) blocks the corpus
      path. **The SECOND deferral of this exact pair** — the first was the
      founder's own `defer` in `01.2-04`. Rung 3 (the scripted custom-game
      lab, ADR-0021) is the only door left open; he declined to fund it at
      Sitting 2 (`docs/REPLAY-FIELD-BARS.md` § "Sitting 2 — entity families
      (D-18)", Q3+Q4).

**Thirteen more, Sitting 3 (2026-08-31, the phase's closing sitting) — all
`undecidable` for the SAME structural reason: the message-layer census holds
one replay and no per-instance keying, so no referee is buildable from it
today. All thirteen carry the SAME priority — the founder REJECTED a
three-way split the executor recommended (`docs/REPLAY-FIELD-BARS.md` §
"Sitting 3 — messages and game events (D-18)", Q2) — and none is buildable
until Phase 1.5's own precondition (widening the messages parser from a
census to a real banked stream) lands.**

- [ ] **`role-balance-view`** — the Dota client's own farm/fight/push/support
      scoring per player. Fields: `farm_score`, `fight_score`, `push_score`,
      `support_score` (messages layer, tier 3), `undecidable`. Backlogged at
      Sitting 3.
- [ ] **`support-utility-view`** — a support's own contribution (stacks,
      deward, courier kills, wards, rapiers). Fields: `camps_stacked`,
      `wards_dewarded`, `couriers_killed`, `rapiers_purchased`, and 17 more
      (messages layer, tier 3), `undecidable`. Backlogged at Sitting 3.
- [ ] **`relative-performance-view`** — net worth rank and avg/best
      GPM/XPM/kills/assists/deaths against the player's own history. Fields:
      `net_worth_rank`, `avg_gpm_x16`, and 9 more (messages layer, tier 3),
      `undecidable` — additionally gated on the unresolved `_x16` scaling
      claim. Backlogged at Sitting 3.
- [ ] **`mvp-accolade-view`** — which player earned the match MVP award and
      why. Fields: `metadata.mvp_data.mvps.*` (messages layer, tier 3),
      `undecidable`. Backlogged at Sitting 3.
- [ ] **`ping-communication-view`** — where and when a player pinged the map,
      and what kind of ping — a proxy for map awareness and communication.
      Field group: `msg:location_ping` and 11 more (messages layer, tier 3),
      `undecidable`. Backlogged at Sitting 3.
- [ ] **`unit-order-decision-view`** — a per-player unit-order stream
      (move/attack/hold, target selection, queueing, ping) — the closest
      artifact this product has to one player's own micro decision-making.
      Field group: `msg:order_type`, `msg:last_order_latency`, and 9 more
      (messages layer, tier 3), `undecidable`. Backlogged at Sitting 3.
- [ ] **`chat-announcement-view`** — a team-wide chat/kill-streak
      announcement naming up to six involved player slots. Field group:
      `msg:playerid_1`..`msg:playerid_6`, and 3 more (messages layer, tier
      3), `undecidable`. Backlogged at Sitting 3.
- [ ] **`courier-death-view`** — who killed a courier and who owned it — a
      decision-relevant event with no other banked source. Fields:
      `msg:killer_player_id`, `msg:owning_player_id`, and 6 more (messages
      layer, tier 3), `undecidable`. Backlogged at Sitting 3.
- [ ] **`gesture-speech-view`** — a per-unit animation/gesture/speech-event
      view (voice lines, attack/cast animations). Field group:
      `msg:add_gesture`, `msg:speech`, and 29 more (messages layer, tier 3),
      `undecidable`. Backlogged at Sitting 3.
- [ ] **`projection-ability-cast-view`** — a per-cast caster-to-victim
      targeting record for server-tracked projection abilities. Field
      group: `msg:ability_id`, `msg:caster_ent_index`, and 5 more (messages
      layer, tier 3), `undecidable`. Backlogged at Sitting 3.
- [ ] **`projectile-flight-view`** — a per-cast projectile flight view
      (source, target, speed, dodgeability). Field group: `msg:source`,
      `msg:target`, and 35 more (messages layer, tier 3), `undecidable`.
      Backlogged at Sitting 3.
- [ ] **`hero-chase-callout-view`** — a per-event chase/near-death callout
      between two named players — the closest artifact this product has to
      a "clutch moment" HUD cue. Field: `gameEvent:dota_chase_hero`
      (gameEvents layer, tier 3), `undecidable`. Backlogged at Sitting 3.
- [ ] **`misc-gameplay-event-log-view`** — a catch-all per-event gameplay
      log (kill effects, minimap pings, cooldown shares, item finds,
      blood-impact/animation ticks); each event type would need its own
      scoping before becoming a real, individually-routed view. 51 fields
      (messages layer, tier 3), `undecidable`. Backlogged at Sitting 3.

- [ ] **`pnpm replay:fields --layer` does not accept `gameEvents`** — found
      while assembling Sitting 3's reading pack: the CLI's `VALID_LAYERS`
      list (`apps/api/src/scripts/replayFieldQuery.ts`) still reads
      `["combatLog", "entities", "messages"]`, never widened when `01.7-14`
      minted `gameEvents` as a fourth layer. The whole-artifact summary line
      (`pnpm replay:fields`, no flags) already reports gameEvents figures
      correctly; only the `--layer gameEvents` filter itself is unreachable.
      Fix: add `"gameEvents"` to `VALID_LAYERS`.

## Storage & operations — open (raised 2026-08-30, after the 125/125 run)

- [x] **The composed `derivedPayload()` read is off every production path
      (2026-09-03).** Reproduced on ONE fresh `2026-09-01.message-layer` row
      (6.6–9.6 MB on disk): `probe:episodes` got the local backend
      `terminated by signal 9` four runs out of four, through
      `derivedReplayReader.getDerived` — the same reader `reportService` uses
      for the live match report. `derivedRowSelection()` + `foldDerivedRow()`
      (`db/derivedPayload.ts`) now serve `derivedReplayReader` (both doors),
      `postgresReplayStore.getDerived` and `report:candidates`; verified on
      all seven matches acquired that day, 0 kills. **Still composing:** the
      ~24 probe scripts that call `derivedPayload()` directly — each meets
      this failure the first time it reads a fresh row; migrate on contact.

- [ ] **⚠ P0-for-beta — storage does not scale past a handful of accounts. Needs an ADR, not a patch.**
      Measured 2026-08-30 on 77 current-parser rows: **8.0 MB per match**, of which
      `item_states` 3.17 MB (39%), `modifiers` 1.82 MB (22%), `damage` 1.55 MB (19%),
      `positions` 0.44 MB (5%), `heal` 0.26 MB (3%). `match_replay_derived` is
      **2,022 MB — 94% of the whole database**.
      The number that frames the decision: **`match_episode_facts` is 26 MB, derived from
      those 2,022 MB. A ratio of 78:1.** The product reads the facts; the raw streams exist
      so a NEW detector can re-derive them from old matches — which is only valuable because
      a replay outside its 57-day window can never be re-downloaded (ADR-0013).
      Projection at ~10 games/week/account, ×2.1 for backups: 1 account ≈ 8.5 GB/yr,
      10 ≈ 89 GB/yr, **100 ≈ 880 GB/yr and cumulative**. That is a hosting bill that grows
      monthly, not a disk that fills once.
      **Do not reach for compression first:** TOAST already gets a damage event down to
      ~33 bytes, so a binary format buys ~2×, not 10×. The lever is TIERING — how long raw
      streams are kept, for whom, and what is lost the day they are dropped.
      **Do not reach for "drop `item_states`" either:** it is 39% of the payload and it IS
      read — `apps/api/src/corpus/episodeFacts.ts` builds episode facts on it, and
      `episode-rule` is the only teaching source that has moved the product floor
      (18 of 18 shipped rules).
      _Raised by the founder 2026-08-30, unprompted, on exactly the right axis: «поки ж є
      тільки 1 акаунт, а якщо 10? 100?»_
      **Fresh evidence, 2026-08-31 (`01.7-15`):** `match_replay_derived` is now
      **2,435 MB** (was 2,022 MB on 2026-08-30 — growing, not stable), and
      `pnpm report:candidates` (the founder's own 1,633-match cohort) hit the
      SAME `derivedPayload()` OOM `.planning/WINDOWS.md` item 5 already names
      — `docker logs` shows the postgres backend killed by signal 9 twice,
      auto-recovered via WAL replay both times (zero data lost, the same
      signature as the prior incident) — while composing the exact
      `jsonb_build_object` concatenation this row already names. This is the
      FIRST time the bug reproduced on a bulk cohort-wide read rather than
      one probe's single-row read, confirming the risk scales with corpus
      growth exactly as this row predicts.
      **DECIDED 2026-09-02 — `docs/adr/0029-storage-tiering-for-replay-data.md`.**
      The unit is the STREAM, the axis is the CONSUMER plus `.dem` presence (never
      match age), and the budget splits into three independent sub-budgets. Re-measured
      that day: the table is **2,789 MB of 2,912 MB (95.8%)**, a current-parser row is
      **8,034 kB**, and the ratio this row quotes as 78:1 is now **107:1**. Two
      corrections the ADR carries: `item_states` (39.7%, the largest stream) feeds a
      factor **0 of 18 shipped rules** read — so the "it IS read" premise above does not
      survive measurement — and per-stream tiering is FORWARD-ONLY: 1,035 of 1,178 rows
      hold only the legacy blob (1,143 MB, 41.0%) and cannot be tiered at all.
      Implementation specs are owed; this row stays open until they land.

- [ ] **Backup policy protects worse than it looks — retention by COUNT is the wrong axis.**
      `backups/` is 4.4 GB. Measured 2026-08-30, the seven kept dumps are dated
      Aug 12, Aug 15, and **five from Aug 24 within a six-hour span**. The "keep the 7
      newest" rule therefore spent 3.5 GB on near-duplicates of one afternoon and discarded
      everything between Aug 15 and Aug 24. On 2026-08-30, after a day of heavy writes, the
      NEWEST backup was five days stale.
      Retention by age (or by change) gives real coverage for less. Cheap fix, and it
      IMPROVES protection rather than trading it away — which is why it should not wait on
      the tiering ADR above, though it scales with it (each dump is ~30% of the DB, so the
      backup directory is a ~2.1× multiplier on whatever tiering decides).
      SPEC-0037 ⚠ Q4 owns `pnpm db:backup`.
      **MORE urgent since 2026-09-02, and deliberately NOT answered by ADR-0029.**
      That ADR's D4 gives `backups/` its own 6 GB sub-budget, which today's 4.4 GB
      already fills to **73%** — so the near-duplicate spend stops being invisible
      inside a shared 20 GB pool and starts refusing dumps instead.

- [ ] **The entity inventory is frozen and says so nowhere.**
      _Update 2026-09-03 (ADR-0030):_ the artifact no longer gates anything
      on the acquisition path — the value accumulator moved to
      `data/inventory/` ungated, and the committed file is a 5 MB names
      projection (8.1% of the 60 MB bound). The staleness-signal half of this
      row (a frozen inventory has no signal of its own) is still open.
      `docs/generated/replay-inventory-entities.json` has been stuck at 6,233,219 bytes
      since 2026-08-25 14:56, against `ENTITY_ARTIFACT_BYTE_BOUND` = 6,291,456 — it landed
      at **99.1% of its own ceiling**, so every replay since has been correctly refused by
      the size gate. All 84 matches of the 2026-08-30 run logged `census observer failed,
derived row banked anyway` (the non-fatal guard from 01.4-07 working as designed).
      Under D-06 the inventory is the authority on «is field X in the replay?», and for
      ENTITIES that answer now describes the corpus as of 2026-08-25 while the bank has
      grown by 84 matches. **The combat-log half is healthy** and updated 2026-08-29.
      _Severity, stated honestly:_ a frozen inventory is a SUBSET of what is now observable,
      so `pnpm docs:field-audit` becomes MORE conservative, not less — it can block a true
      claim about a newly-observed field, but it cannot admit an invented one. The defect is
      that the staleness has **no signal of its own**: it sinks into a log line and the audit
      stays green.
      Both levers the halt names are already spent: `censusValueSetCap` = 32 was settled by
      01.3-11 Task 1, and `signatureScope` is already narrowed to a closed 12-class set
      (`FULL_SIGNATURE_CLASSES`, `inventoryMerge.ts:1092`) after two failed prefix rules.
      The growth now crossing the bound comes from the namesOnly class POPULATION, which
      grows with every new match — so this recurs on every future wave, it is not a one-off.
      Choosing between "raise the bound" and "limit what accumulates" is ADR-level; the
      executing agent correctly refused to change a lever mid-run.
      **DECIDED 2026-09-02 — ADR-0029 D5.** The bound was raised to 60 MB by 01.7-04
      (D-23) and the artifact is back at **51,825,260 bytes = 82.4%** of it, growing
      **~1.79 MB per merged replay** (≈6 merges of headroom) — the recurrence this row
      predicted, on schedule. Three rulings: the artifact STAYS in git (it
      **accumulates**, `never erasing`, so it does not regenerate — re-rendering would
      lose every observation from an expired replay, making it a THIRD unrecoverable
      asset); no acquisition/preservation/reparse pass may be gated on its size again —
      `preserve-plan`'s 80%-headroom refusal is what actually stopped 99 of 113 approved
      matches on 2026-09-02, reinstating at pass granularity the block the per-replay
      guard from 01.4-07 had removed; and the census writes to staging under `data/`,
      merged into git deliberately by `pnpm replay:inventory`, so the bound can bind
      without an observation being lost. Bound → 250 MB (~110 merges).

## Data & probe rows — open (what the closed queues left behind)

### ⚠ FOUNDER WALKTHROUGH 2026-08-23 (post-Phase-1.2, first eyes on the rebuilt report)

His verdict in one line: **«мобільна версія поки не болить — болить цінність продукту»** —
which retires mobile-first as the next thing to chase and names VALUE as the binding
complaint. Recorded verbatim because it re-aims the queue, not because it is a defect.

| #   | what he saw                                                                                                       | measured follow-up                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | status                                                                     |
| --- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| W-1 | «на головній нічого не змінилось»                                                                                 | CORRECT and by design — Phase 1.2 took only the report; the whole Tier-2 shell (header, кабінет, the matches window, pagination, filtering, footer, misplaced feedback box) was named OUT of its scope and lives on row 8 above. A scope boundary he is now feeling, not a defect.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | open, row 8                                                                |
| W-2 | «звіт — перемикається»                                                                                            | The rebuild works: six bands, expand-in-place findings, route-identity scroll reset. No action.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | ✓                                                                          |
| W-3 | **Хронологія: «подробиці моменту не скролиться, при великій кількості епізодів картка лишається зверху»**         | NEW DEFECT. Phase 1.2 did not touch it and no test covers it. Expanding an episode deep in a long list leaves the detail card pinned at the top instead of bringing it into view. Adjacent to but NOT the same as `useScrollResetOnRoute` (SPEC-0083 / `01.2-06`), which resets on a route-IDENTITY change; this is intra-view scroll-into-view on expand.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | **open, unowned**                                                          |
| W-4 | «Подробиці — Для цього матчу потік шкоди не забанковано… парсер почав його писати 11.08.2026 і назад не заповнює» | The message is HONEST and correct. **The SCALE was never measured until now and is worse than the wording implies: `account:1088267496` carries a banked damage stream on 12 of 1,633 matches — 0.7%.** Corpus-wide `match_replay_derived` holds 204/1,178 rows with `damage`; public cohorts run 14–19% (HERALD_GUARDIAN 59/310, CRUSADER_ARCHON 45/311, DIVINE 43/311, LEGEND_ANCIENT 45/305); **high-mmr is 0/300**. So «Подробиці» is empty on ~99% of the matches he actually opens. Measured 2026-08-23 by direct query, 0 vendor calls. **Re-measured 2026-08-25 (01.3-17, D-22 pair via `formatCoveragePair`): 204 of 1,178 rows banked `damage` / 1,178 of 1,178 in total** — corpus-wide coverage is UNCHANGED by Phase 1.3 (this phase widened WHAT a replay yields, not HOW MANY replays carry the `damage` stream; that needs new acquisition, per the Parser-version-drift row above). | **open — the binding constraint on the damage view is COVERAGE, not type** |

### ⏳ Entity-inventory size policy — undecided by founder ruling (SPEC-0091, 01.4-07, 2026-08-29)

**Not a tuning task — a D-06 field-authority decision, deliberately left
open.** 01.4-03 measured `writeEntityArtifactChecked`'s HALT firing at
6,977,464 / 7,157,661 bytes against a 6,291,456-byte
`ENTITY_ARTIFACT_BYTE_BOUND` — 58,237 bytes of headroom (0.9%) at discovery,
close enough that the next replay to reach the census on ANY acquisition path
can retrigger it. 01.4-07 decoupled the symptom (a census failure no longer
aborts the acquisition it rides along with — see SPEC-0091 § Results) but
deliberately did NOT touch either of the HALT's own two named levers:

- **Raise `ENTITY_ARTIFACT_BYTE_BOUND`** (`apps/api/src/scripts/replayInventory.ts`)
  — lets the artifact grow past 6 MB.
- **Narrow `signatureScope` or lower `censusValueSetCap`** (`services/replay-parser/internal/parse/census.go`)
  — samples less per class/property, shrinking what future replays contribute.

Either changes what `docs/generated/replay-inventory-entities.json` records as
`observed` for every replay merged from here forward — under CLAUDE.md's D-06
("Generated facts are not written facts") that is a change to the field
AUTHORITY the whole `docs:field-audit` gate rests on, not a size knob. Decide
this unhurried, separately from any acquisition run; until it is decided, the
artifact stays over its bound and every acquisition logs the non-fatal HALT
(RUNBOOK § "census observer failed, derived row banked anyway").

### FOUNDER SEQUENCING 2026-08-23, and the tension it must be read against

Asked to aim the next phase, he answered: **«Хочу бачити подробиці як в dota plus, тому це
варте великої роботи… після — твій варіант Фаза на ЦІННІСТЬ.»** So: the Dota-Plus-grade damage
detail FIRST, the deductive-value phase AFTER. Recorded verbatim, undecided, because three
facts were surfaced to him only after he said it and he has not yet answered them.

**What ПОДРОБИЦІ actually is** (`.planning/reference/screens/05-details-damage-and-healing.jpg`,
his own client, 2026-08-20): a MATRIX — rows are the player's damage sources (attack, each
spell, each item), columns are each enemy hero, cells are damage dealt, with a totals row and
column, a parallel healing matrix, a mitigation panel (ЗНИЖЕННЯ), and a time slider
(−2:00 → 45:00) that refilters the whole grid.

**Wall 1 — coverage, and it is permanent.** `account:1088267496` carries a banked damage stream
on **12 of 1,633 matches (0.7%)**. The matrix would be empty on 99.3% of the matches he opens,
and retroactively UNREACHABLE — those replays are past the <57-day window (ADR-0013) and the
stream cannot be backfilled. It fills forward only.

**Wall 2 — his own recorded strategic finding, three days older than this instruction.**
`.planning/reference/screens/README.md`, written 2026-08-20 AFTER he corrected its first
version, says ПОДРОБИЦІ is ⊕ paid Dota Plus and then: «Anything we build that duplicates
ПОДРОБИЦІ or ЕФЕКТИ is competing against a Valve feature bundled into a subscription players
may already own — with the game's own data, drawn inside the client. **Matching it is not a
plan.**» The same file names the gap: «What is on NO tab, free or paid: why a fight was lost,
what decision preceded a death, what to do differently next game.»

**Wall 3 — buildability, the one that is GOOD news.** The matrix shape is reachable from what
is already banked: `bySource`, `damageSource`/`damage_source_name` (SPEC-0058, verified),
`inflictor`, and per-entry timestamps. This is not a data-invention problem. It is a coverage
problem and a differentiation problem.

**Undecided, and deliberately left so.** He said «варте великої роботи» before seeing 12/1,633
and before the README quote was put in front of him. If he reaffirms, the instruction stands
and this row becomes the brief. Do not start the work on the strength of the pre-facts version
of the instruction, and do not quietly substitute the value phase for it either.

**Consequence for SPEC-0084** (approved, frozen `e9f012f` — the damage-type decode). It decodes
a field on a stream his own games almost never carry. The spec stays valid and cheap — a data
verdict at 0 vendor calls, and forward matches accrue the stream — but it must not be sold as a
product-value move while coverage sits at 0.7% on the founder's own cohort. On his own stated
priority, whatever raises damage-stream COVERAGE outranks decoding what the stream says.

### ⏳ Parser-version drift — 1127 matches whose replays are still alive and unreachable (measured 2026-08-21, Phase 1 Plan 01-01)

**Founder proposal, 2026-08-21:** «можливо варто перепарсити матчі після виконання
запланованого? чи є команда для цього?» Banked here so it is not lost. The answer to
the second half is: yes, but it does not reach what he means.

**The measurement.** Our own parser has banked 1178 of the 3170-match corpus. What it
extracted depends entirely on WHICH version parsed it:

| key             | matches | added      |
| --------------- | ------: | ---------- |
| `heroDeaths`    |    1110 | 2026-08-08 |
| `itemPurchases` |     637 | 2026-08-09 |
| `damage`        |     204 | 2026-08-12 |
| `goldLostSteps` |      28 | 2026-08-15 |

Versions in the bank: 473 `hero-deaths`, 433 `item-purchases`, 176 `player-rank`,
68 unnamed, 28 `gold-lost-to-death`. **1155 of the 1178 are still inside the 57-day
replay window; 1127 of those sit on an older version.** Their replays are still alive
at Valve. Also: 504 matches are parsed by us but SHALLOW at STRATZ — we are the only
source there — and only 18 of those carry `damage`, 17 `goldLostSteps`.

**Why neither weekly door reaches them** (both facts already documented in CLAUDE.md;
this row is the first time their INTERSECTION has been measured):

- `replay:reparse-local` reaches only `.dem` still on disk. Measured 2026-08-21:
  **16 files, 855.6 MB, and all 16 are already on `2026-08-15.gold-lost-to-death`** —
  the current `PARSER_VERSION` (`apps/api/src/corpus/replayParse.ts:107`). A dry run
  confirms it would re-parse all 16 and re-bank identical rows. **Zero recovery.**
- `replay:acquire` **skips any match that already has a derived row** (grep-pinned).
  So a match parsed by an old version is invisible to the weekly loop forever.

**Why it is urgent rather than merely open.** The window eats the backlog on a clock:
the 433 `item-purchases` matches and 456 `hero-deaths` matches leave it over the coming
weeks, and a replay that leaves cannot be re-requested (ADR-0013). Every week of delay
is matches permanently frozen at whatever their parser version happened to extract —
even though the replay was in our hands at the moment we parsed it.

**Founder authorisation, 2026-08-21:** «використовуй вендорні виклики до opendota,
якщо потрібно, у межах безкоштовного, звісно» — vendor calls to OpenDota are
authorised for this row, inside the free tier. That removes the budget question but
NOT the design question: the per-vendor cap in `src/budget/callBudget.ts` still
refuses calls past its limit and refuses a vendor with no configured cap outright
(`.claude/rules/api.md`), so the run must be sequential and budgeted like every
other bulk loop, never burst-parallel against a free tier. Whoever writes the spec
states the expected call count per match BEFORE running, and `--dry-run` plans it
at zero calls first.

**What it would take** (not a spec — the shape, for whoever writes one):
a re-acquisition path keyed on `parser_version < PARSER_VERSION AND still-in-window`,
which means the acquire skip-rule needs a documented exception rather than a removal.
It costs vendor calls (salt requests + download), so it is a budget decision, not a
free run. A `--dry-run` plan first, per the house pattern.

**Why this is bigger than one route.** Phase 1 measured that `trade-outcome` is bounded
by STRATZ deep-parse coverage — a vendor ceiling ADR-0023 exists to escape. The escape
is our own parser. This row is the reason that escape is currently narrower than it
looks: not because the parser is weak, but because most of what it already parsed was
parsed before it learned to read the economy.

**Phase 1.3 measured this row's own blocker directly, on a much smaller scale, and it held
exactly as this row predicted.** Every Phase 1.3 re-parse (`replay:reparse-local`, seven
times across the phase's own `PARSER_VERSION` bumps) reached the SAME **16 on-disk
replays**, never the 1,127 whose replays are still alive and unreachable — this row's own
number is unchanged by Phase 1.3. `01.3-15` then tried the OTHER door: `pnpm replay:acquire
-- --match <ids>`, a NEW acquisition path (SPEC-0089) that names specific match ids instead
of a cohort. Founder-approved for 9 ids on 2026-08-25 (`checkpoint:decision
acquire-designed-sample`), it acquired **zero net new replays** — 8 of the 9 already
carried a `matchReplayDerived` row from an unrelated, weeks-old wave and were skipped by
`hasDerived`'s reuse-avoidance guard (the SAME guard this row already names at
`replay:acquire`), and the 9th is terminally `unreachable`. **This is fresh, direct evidence
for "What it would take" above**: `hasDerived` treats ANY prior row — however stale — as
"already parsed," so a re-acquisition path for THIS row's own 1,127 matches needs the exact
documented exception (`parser_version < PARSER_VERSION AND still-in-window`), not a smaller
fix. Filed, not built — `docs/DATA-VERDICTS.md` Corpses table carries the `--match` run's
own corpse row.

### ⏳ Availability gap — the product's own «could have survived» half is unbanked (measured 2026-08-21, founder direction «отже, потрібно працювати і в цьому напрямі також»)

**The gap.** Half the product's own coaching sentence — «правильно, бо ти зміг вийти
без втрат» — needs to enumerate what was AVAILABLE at the moment of death, and nothing
banked today can say that.

**The vocabulary is closed and it is entirely HAPPENED, never AVAILABLE.**
`EpisodeRuleConditions` (`packages/core/src/analysis/lessons/episodeRules.ts:31-57`) is
a closed set: presence (living enemies/allies in region), nearest-ally distance, region,
map half, union disabled seconds, visibility, gold lost, downtime. No HP term, no
possession term, no cooldown-state term, no per-enemy distance. The one factor that
touches availability, `items.activatedInWindow` (`episodeFacts.ts:142`), records a PRESS
and never a non-press — it cannot say «and it was off cooldown». The founder's own
example — «340 HP, 2.1 s of enemy disable in range, there was no out» — is not
expressible today.

**Nothing is missing from the replay.** `m_iHealth`, `m_iMaxHealth`, `m_flMana`,
`m_hItems.NNNN` (25 slots), `m_vecAbilities.NNNN`, `m_fCooldown`, `m_flCooldownLength`,
`m_iCurrentLevel`, `m_flPhysicalArmorValue`, `m_flMagicalResistanceValue` are all in
`docs/generated/replay-schema.json`. A grep over `services/replay-parser/**` returns
**ZERO hits for every one of them** (verified 2026-08-21). A hero entity carries
roughly 250 keys in the dump (252–256 measured across four heroes); the census
extractor reads **5** needles (`m_cellX`, `m_vecX`, `m_lifeState`, `m_iPlayerID`,
`m_hReplicatingOtherHeroModel` — `internal/parse/positions.go:749`), none of which is
health, mana or cooldown state.

**Two unpriced costs inside it.** `m_hItems.NNNN` are entity HANDLES, so «what he
held» needs a handle→entity→class-name join the census has never done for a hero's
own inventory (the `ownedUnits` census below already solves the shape of this join for
damage-owning entities — the pattern transfers, it does not need reinventing). And
possession is not purchases: that proxy is already a logged corpse — 56 of 137
no-boots hero-slots bought ZERO scrolls and all 56 teleported
(`docs/ANALYSIS-ROUTES.md`, TP discipline row).

**Retroactivity is near zero, measured, not assumed.** The 16 `.dem` files that remain
on disk (855.6 MB, see the parser-drift row above) are the only retroactive reach;
everything else is forward-only, on replays that die in <57 days. Weekly ops
discipline IS the data strategy for this row, not a chore.

**Legs must land together.** «He had a stun» teaches nothing without «and it was up,
and he had the mana» — a partial availability read is worse than silence, per «урок
або мовчання».

**⛔ FAIR PLAY.** All of this is Green post-match, Red live — a deductive «you cannot
survive this» during a running match is the Red list's central case, and it is MORE
dangerous than a statistical claim because it is instant and certain
(`.claude/rules/fair-play.md`). Any spec on this row states, in the spec, that the
computation runs offline over banked rows.

Becomes work only through its own spec with the house verification protocol
(`docs/specs/TEMPLATE.md`) — see the new **Deductive lane** section of
`.claude/rules/analysis-quality.md` for the bar and control this row's claims would
need (fire-rate-vs-base-rate, not lift-vs-margin; a feasibility enumeration, not a
shuffle).

**That spec now exists: `docs/specs/0080-availability-layer.md`** (2026-08-22,
`Status: draft` at writing). It is this row's contract, and it carries four
pre-registered sections — §A the `m_fCooldown` / `m_flCooldownLength` semantics,
§B the `m_iHealth` / `m_flMana` semantics, §C the availability rule's
fire-rate-vs-base-rate gate, §D level investment — each with its bar, its kill
rule and its control. **Read the numbers there, not here**: they have one home,
and a figure restated in two places is a figure that will disagree with itself.
Execution is `.planning/ROADMAP.md` Phase 1.1 (requirements AVAIL-01…AVAIL-06).

**§C is measured and FILED as of 2026-08-22, and the filing is the part to read.**
The first declared candidate — Ogre Magi, `hp<=0.25` and at least one carried
item still on cooldown, frozen before it was counted — fires on **31 of 52
evaluable episodes (59.6%)** against a ceiling of **0.50** frozen earlier still,
so §C's first gate closed the candidate before any user-facing text existed.
The founder ruled the ROW `gated` rather than `killed`, and ruled the two
failures separated inside it: **coverage (C2) is the gate and it opens on the
calendar; the base rate (C1) is not a gate and no amount of coverage lowers
it** — the identical condition over every other hero fires at 59.0%, 0.6 pp
away, which is what «this measures dying, not this hero» looks like as a
number. Both post-mortem legs are transferable and are banked in
`docs/DATA-VERDICTS.md`: health at a death is 96.3% at or under half the bar,
and «something of mine was on cooldown» at 73.7% is the FOURTH number in the
band that killed «were you disabled» twice. What survives intact: the four-knob
vocabulary, the Tier B possession join (99.8%), and both field verdicts.

The 2026-08-13 route sitting and its four specs are CLOSED as of 2026-08-15;
the narrative — the five-point plan, the sitting record and the four spec
verdicts — moved to `BACKLOG-ARCHIVE.md` on 2026-08-15, and the verdicts also
live in `docs/ANALYSIS-ROUTES.md`'s status cells and each spec's own report.
What stands after the wave: **the route queue is EMPTY**; four probe-first
waves in a row closed on their pre-registered bars for the price of a probe
each, four DIFFERENT ways (0064 right-but-no-reach, 0065 placebo-reproduced,
0066 pinned-at-its-ceiling, 0067 source-sound-with-nothing-to-compare-against);
**report thickness is still the open defect with no fix attached, for the
fifth time** — and for the first time the blocker is a PRICE (a second rank
band on disk — a resourcing decision, queued to the founder as SPEC-0067 Q1)
rather than an idea. Weekly ops ran 2026-08-15: 1 ingest, 3 playback
captures, 4/4 replays acquired on two passes. The rows below are the open
work this section still owns.

- [ ] **[ADR-0020, content wave] Widen the knowledge base past the v1 batch**
      — the founder's hero pool + the golden-12 heroes, each rule through the
      shipped loop (author on the mechanics basis → `pnpm probe:episode-rules
-- --validate` diagnostic → founder wording review → `shipped`). The
      constraint the first pass measured and every new rule inherits: no
      bracket claim in text (death-shape frequency measures the enemy —
      DATA-VERDICTS row, 2026-08-15), and a trigger that marks behavior
      higher brackets do MORE is a kill, not a reword. Spike table grows the
      same way (per-hero, patch-stamped, uncontroversial only).
      **[DONE 2026-08-16 — both halves. The sitting ran the same day.]**
      Ten draft rules landed at the session half (content battery 61/61,
      drafts inert, 399/1625 byte-identical). The founder's wording review
      then shipped NINE as written (`founderReviewed: 2026-08-16`), killed
      `episode:undying:strength-is-paired` (his kill criterion: the AM
      precedent at lower amplitude — 1.14× deep-alone, widest trigger of
      the wave, risk of coaching against deliberate solo support play;
      re-authoring narrower stays open), read Ogre's 1.06× as
      flat-equivalent and shipped it, and DECLINED both spike candidates
      (PA `item_bfury`, LS `item_armlet` — arguable fails the
      uncontroversial bar). Three glossary entries added for terms the
      shipped texts lean on (сустейн, розмін, диспел) + watchlist pins.
      Measured delta: coaching-rate **24.6% → 25.1% (408/1625)**;
      mechanism covered **51.9% → 56.7% (106/187)** — the largest single
      move of the Phase C number since it was defined, 3.3 pp remain to
      the 60% gate; `episode-rule` 5 → 31; §1 unchanged 164 (10.1%).
- [ ] **Dealt-vs-mitigated damage — resists/amplification as an analysis
      surface (founder direction, 2026-08-20 walkthrough).** His words on the
      «Тип шкоди: <не названо>» placeholder: «ну не вірю. точно десь
      записано, який тип шкоди і скільки видається і скільки знімається —
      тут можна порахувати… скільки реально було завдано шкоди і скільки
      було резисту» — and the payoff he names: such reads «наштовхують як
      гравця, так і нашу систему на правильні/неправильні предмети», draft
      analysis, and TALENTS (untouched to date; his SPEC-0067 addendum
      already ordered talents+innates into the synergy scope). Honest ground
      truth to start from: the SPEC-0056 verdict STANDS — both damage enums
      failed decode (judge-2-subset, `damageCategory` 382 values) — but the
      same spec MEASURED BKB at 7.41e = 60% magic resist off the banked
      stream, which is exactly a dealt-vs-mitigated read working without the
      enum. The probe question: which of the banked per-entry damage values
      are pre- vs post-mitigation, and is the delta computable per
      (source, target, window) pair against item/talent state. Becomes work
      only through its own spec with the house protocol (bar + kill rule +
      control pre-registered). This row IS the concrete first arc of his
      «комплексний аудит — ми топчемось на місці» ask.
- [ ] **[filler] Raw `npc_dota_neutral_*` ids reach report text (founder's
      report, 2026-08-20).** «Тебе 2 рази вбив не герой: дикий
      npc_dota_neutral_alpha_wolf» — the non-hero killer line prints the
      internal unit id. SPEC-0047's datafeed names cover items/abilities;
      whether it names UNITS is exactly branch ① of the ownedUnits
      class→name question above — this is that branch's first USER-VISIBLE
      consumer, which may be answerable with a hand-off-free datafeed read.
      Hand-written class→name tables stay banned (SPEC-0035). Second half of
      the same catch, separate and harder: the metric reads a DELIBERATE
      suicide-to-creeps (denying gold while resourceless, fleeing Lycan) as
      a plain death — «чи раціональніше було піти пішки на фонтан» is a
      tier-4 counterfactual candidate, not a wording fix.
- [ ] **`pnpm probe:attribution` OOMs on the default heap (found 2026-08-15,
      SPEC-0067).** It `select`s every derived row's full `raw` payload in one
      query, and those payloads have carried ~28,000 damage entries each since
      SPEC-0045 — so the audit that SPEC-0067 needed for its own acceptance
      could not run until it was given `--max-old-space-size=12288`. The fix is
      the pattern every recent probe already uses: select `match_id::text` with
      a `jsonb_exists` predicate, then read one payload at a time
      (`damageEnumProbe.ts:498`). Not done inside SPEC-0067 — out of its scope,
      and the audit's NUMBER was what that spec needed, which the bigger heap
      delivered. _[The stale 99.054%/504 figure was refreshed to **99.269%
      (186,792/188,168) over 1,166 parsed matches** in all four named places
      on 2026-08-15 — only the heap fix itself remains open.]_
- [ ] **What moves `m_iGoldLostToDeath` BEFORE the horn? (found 2026-08-15,
      SPEC-0067.)** Ten steps of 13–19 gold land at clock −25 s and −5 s on
      matches whose banked death stream holds no death before 0:45. They are
      the ONLY unpaired steps in the whole 1,299 — the join is otherwise exact
      — so this is a small, sharp, well-isolated question about a counter we now
      depend on. Cheapest next step: `--dump-combatlog` on 8916184747 and look
      for a pre-horn DEATH the hero-death stream drops. **If it finds one, the
      defect is OURS, not Valve's**, and it would be a hero-death stream that
      silently loses pre-horn deaths (SPEC-0041), which matters far beyond this
      spec. 0 vendor calls; the replay is on disk.
- [ ] **Death-cost / «недозароблене» — spec candidate (founder idea, SPEC-0067
      walkthrough Q1, 2026-08-16).** His words: the direct loss «вже самою грою
      рахується»; what the product should estimate is what the player
      UNDER-EARNS — gold AND XP — «поки сидить в таверні і поки добирається до
      джерела золота і досвіду». Shape: banked `m_iGoldLostToDeath` (посадка
      99.2%, no formula knowledge needed) + dead-time + return-travel, priced
      against the player's OWN earning rate in the same match — measured in a
      window BEFORE the death, not the whole-match average, which the deaths
      themselves depress (his own catch at the SPEC-0068 walkthrough Q1) — a
      category-1 comparison (patch-resilient by construction), so it needs NO
      second rank band and does not wait on head row 5. Data path today: heroDeaths
      timestamps + positions for the walk back; exact dead-time wants
      `lifeState`, which the parser DECODES but does not BANK (AUDIT §2) — this
      is the first named consumer for banking it; the XP half rides the tier-2
      per-minute series. Becomes work only through its own spec with the house
      protocol (bar + kill rule + control pre-registered).
- [ ] **Do the four refused replay clusters refuse the FILE or the REQUESTER?
      (founder hypothesis, SPEC-0069 walkthrough sitting, 2026-08-16.)** His
      words: «це ж треба буде дослідити. можливо треба акаунт саме в іншому
      регіоні». The measured verdict (2026-08-12, `pnpm replay:reach`) says
      reach is binary by CLUSTER — 413/414/415/417 refused 190/190 — but every
      request so far left from ONE vantage point, so «absent from storage» and
      «refused to this origin» are indistinguishable in our data. Cheapest
      test: one match from a refused cluster still inside the replay window,
      fetch its replay URL through a different-region egress (VPN or a
      friend's machine). A success flips ~13–17% of matches from «unreachable
      forever» to «reachable with a second vantage» — which would also serve
      his single-source-of-truth direction (SPEC-0068 Q3). The
      different-region ACCOUNT idea only matters if the fetch path proves
      account-bound, which this probe would show first.
- [ ] **The Spectre −119 residual — Jakiro's HALF IS CLOSED (2026-08-11).**
      Measured by `pnpm probe:ownership-join`, 0 vendor calls: on match
      8916184791 the replay's `m_flHeroDamage` says Jakiro 9,950 while
      **STRATZ says 10,744 — which is our number exactly**. So the +794 was
      never our arithmetic; it is two of Valve's own counters disagreeing, and
      the vendor one agrees with us. What is left is Spectre's −119, where both
      referees agree AGAINST us (15,891 vs our 15,772) — that one is real and
      unexplained. Banked data only; whoever takes it starts from the second
      SPEC-0048 probe report.
      **2026-08-12, SPEC-0055 widened this line and it is no longer about one
      hero: 42 of 160 hero rows across the 16 replays on disk sit ABOVE
      Valve's own `m_flHeroDamage`** after the kill edge (112 exact, 6 below),
      concentrated on two matches with 7 and 5 rows. Two named, untested
      candidates: the entity census SAMPLES every 500 updates, so an extracted
      referee is the last sample rather than the final tick — which would make
      the referee low rather than our sum high; or the kill edge over-credits
      a dominated creep whose damage Valve files elsewhere.
      **CAUSE FOUND the same day and SHIPPED as SPEC-0058 (2026-08-13).** The 20
      «we over-credit» rows are illusions of a hero, owned by an ENEMY, that we
      credit to the hero they copy; Valve credits the owner, and says so on
      every entry in a field we bank. Crediting by `damageSource` closed 11 of
      them: exact rows went 112 → 123 of 160, and a re-run of
      `pnpm probe:referee-disagreement` puts the «we over-credit» half at
      **9 rows, down from 20** (census-sampled-low 23, neither 2; the
      arbitrator's standing moved to 14 of 16 because the undisputed set it is
      validated on changed). **The 9 are what is left of this line** — a
      smaller, still-real defect claim, and no longer explainable by illusions.
      The other half stays as measured below.
      **MEASURED 2026-08-13, `pnpm probe:referee-disagreement`, 0 vendor calls,
      no `.dem` needed — and the answer is BOTH, roughly half each.** The
      arbitrator was validated per match before it arbitrated: on the 112 rows
      where our sum and the replay counter already agree, STRATZ reproduces
      109, and **all three misses are one match** (8916184798), so it has full
      standing on **15 of 16**. Of the 42 decided disputed rows: **22 say the
      census sampled low** (our sum is right, the replay counter is the one
      that under-read) and **20 say the shipped sum is TOO HIGH** — a defect
      claim against the damage view, not against the referee. Five rows carry
      three different numbers and are their own question.
      **So this line now splits in two.** The «census sampling» half is
      explained and closed. The other half is new work: **on 20 hero rows our
      `total` exceeds Valve's own number, and both outside sources agree
      against us.** The heroes are a pattern worth reading before anything is
      built — Phantom Lancer, Arc Warden, Undying, Venomancer, Grimstroke —
      i.e. illusions and summons, which is exactly what the SPEC-0048 kill edge
      credits. Named candidate, untested: Valve does not credit an ILLUSION's
      damage to its owner the way it credits a summon's, and our edge does not
      tell them apart. Spectre's original −119 also got a second confirmation
      here (ours 15,772, replay 15,891, vendor 15,891 — both against us).
      Deciding it needs a per-ENTRY look, not a third total.
      _[2026-08-13, SPEC-0058: the named candidate was RIGHT and is now shipped,
      which is why the paragraph above is kept rather than rewritten — it is
      what a correct untested guess looks like. 20 → 9 rows. Spectre is
      untouched by it (she owns no units) and remains the oldest open row on
      this line.]_
      _Route taken, kept because the ordering was the point:_
      **How to separate them, cheapest first — and the first way has NO
      deadline** (corrected 2026-08-13, the original text put the urgency in
      the wrong place): the cached STRATZ `heroDamage` is a THIRD number,
      already in our own store, 0 vendor calls, and it cannot expire. Under
      «census sampled low» it agrees with OUR sum; under «we over-credit» it
      agrees with the CENSUS. Validate it first on the 112 rows of the same 16
      matches where our sum and the census already agree — the SPEC-0048 shape
      — then read the 42 disputed rows. Only if that is inconclusive is a
      replay needed, and only THEN does the deadline apply: an un-sampled read
      of `m_flHeroDamage` (`censusSampleEvery` in `services/replay-parser/
internal/parse/census.go` is the one knob) on 8916184844 and 8916185416,
      the two matches holding 5 and 7 of the 42. The `.dem` files are already
      local, so Valve's <57-day window governs re-DOWNLOADING them, not their
      existence — what must not happen is deleting them while this is open.
- [ ] **`ownedUnits` знає власників, яких ми не можемо застосувати — чи є
      чесне ребро КЛАС → ім'я з бойлогу? (founder question, 2026-08-11)**
      Питання поставив фаундер одразу після SPEC-0048: «хіба це не ті самі
      значення, що вже лежать в іншому полі?» Ні — і різниця та, що робить це
      відкритою можливістю, а не дублем. Перепис `ownedUnits` каже «герой 27
      володів 96 сутностями класу `…ShadowShaman_SerpentWard`», а потік урону
      підписаний ІМЕНАМИ (`npc_dota_shadow_shaman_ward_1`); ребра між
      словниками немає, тож перепис до урону не пристібається взагалі.
      **Але перепис ШИРШИЙ за той ключ, що зашиплено**: він забанкований на 480
      матчах і бачить власників, яких пара `creepDeaths`/`heroDeaths` не бачить
      ніколи — юніт потрапляє в неї лише якщо щось добив або вбив героя. Пряме
      свідчення: 4 з 16 матчів із потоком урону не отримали від join'у нічого,
      і **перепис у них є** (16 із 16). Тобто ми знаємо, що там герої володіли
      юнітами, і все одно не можемо сказати, які рядки урону їхні.
      Що вже виміряно й перевіряти не треба (SPEC-0037 §F, SPEC-0041,
      SPEC-0048): `m_iUnitNameIndex` не резолвиться в жодній із 20 таблиць
      рядків реплею; записів `UNIT_SUMMONED` у бойлозі **нуль**; join по
      класу/`label` мовчить на всіх 74 юнітах рефері-матчу. Тобто в самому
      реплеї ребра НЕМАЄ — питання про **інше допустиме джерело**.
      Дві названі, невиміряні гілки: ① датафід Valve, який ми вже читаємо по
      SPEC-0047 заради `name_loc` — чи подає він імена ЮНІТІВ так само, як
      подає предмети й здібності; ② виключення за переписом у формі, яку
      парсер уже застосовує (`attributeOwned`): перепис пропонує кандидатів на
      команді, а другий незалежний бік обирає одного — для смертей крипів ним
      був лічильник останніх ударів Valve, для урону кандидатом на цю роль є
      `m_flHeroDamage`. Друга гілка вимагає проби з контролем, а не
      припущення. **Заборонено в обох випадках:** таблиця відповідностей
      клас→ім'я, написана руками (SPEC-0035).
      **[ГІЛКА ② ЗАКРИТА ВИМІРОМ 2026-08-12, SPEC-0055 — і не суддею, а
      самим переписом.]** `pnpm probe:census-exclusion`, 0 vendor calls,
      192 рядки перепису + 16 реплеїв на диску як суддя (`m_flHeroDamage`,
      валідований 10/10 проти таблиці SPEC-0045). Перетасований контроль
      відтворив реальний прогін **до одиниці — 100.0% при стелі 80%**, тобто
      перше kill-rule спеки. Причина виміряна двічі й обидва рази НЕ про
      суддю: ① два класи (`CDOTA_BaseNPC`, `CDOTA_NPC_Observer_Ward_TrueSight`)
      є у **192 з 192** матчів по **десять власників** кожен — кожен герой
      чимось володіє в кожній грі, тож пул кандидатів 3–5 із 5, а на **16 із
      32 сторін це весь ростер**, де перестановка взагалі не може нічого
      змінити; ② місця для покращення майже немає — **112 із 160 рядків уже
      ТОЧНО на лічильнику Valve** після ребра SPEC-0048, 42 ВИЩЕ за нього,
      нижче лише 6. Плюс: **100% спірної вартості закінчилось нічиєю** —
      суддя жодного разу не обрав між двома кандидатами, бо покращення це
      `min(значення, залишок)` і двоє з достатнім залишком завжди рівні.
      Нічого не зашиплено; знання лишилось (REPLAY-INVENTORY Part 3).
      **Гілка ① цим виміром не зачеплена** — вона ніколи не залежала від
      виключення.
      _Оригінальний запис нижче — він і є те, як питання ставилось._
      **Рішення фаундера на сидінні 2026-08-12: першою міряється гілка ②** —
      її суддя (`m_flHeroDamage`) вже забанкований і самоперевіряється, тоді
      як ① спершу потребує власного перепису (чи фід Valve узагалі називає
      юніти). Додана ним вимога: проба має ПОДВОЇТИСЬ у перевірене знання
      про світ гри — імена нейтралів це те, з чого вчать Чена/Дума (Devour
      забирає здібності нейтралів), а не тільки ключ джойну. Тестовий герой —
      Чен, за його ж питанням про урон приручених крипів.
- [ ] **`dealtToBuildings` is not per-hero exact — found 2026-08-11 by the
      SPEC-0048 tower referee.** SPEC-0046 §A calls it «the line that
      reproduced Valve's counter exactly», and that was a TEAM-level Radiant
      number (634 = 634). Per hero it is **6 of 10**: Pudge +80, Ember +234,
      Spectre +450, all overshooting on their own hands with no summon
      involved. The named hypothesis, untested: we count every
      `targetIsBuilding` — barracks and the ancient included — while
      `m_flTowerDamage` counts towers. Cheap to settle if a replay is on disk;
      the claim in SPEC-0046 §A should be narrowed either way.
      **2026-08-12 (sitting, Р3): the narrowing half is already in place** —
      SPEC-0046 §A carries the inline REFUTED note (added with SPEC-0048),
      accepted by the founder as sufficient. What this line still owes is
      only the barracks/ancient hypothesis test.
- [x] **[CLOSED 2026-08-15 with SPEC-0070's gates commit — per-package `testTimeout: 30_000` sized from the measured runtimes, in apps/api and apps/web vitest configs; not a retry, a hang still fails] [filler] The suite is FLAKY under `pnpm test`, and it is a timeout, not
      a bug.** Observed 2026-08-11 across six consecutive full runs of one
      unchanged tree: four green, and in the others `SteamIdForm.test.tsx`
      and/or `ingest.test.ts` failed with «Test timed out in 5000ms» — a
      DIFFERENT file each time, each passing immediately when its package runs
      alone (api: 484/484). No `testTimeout` is configured in any
      `vitest.config.ts`, so vitest's 5 s default governs tests whose real
      runtime is 3–12 s, and turbo running six packages in parallel is enough
      to tip them. The cost is real: a red suite that means nothing teaches a
      session to ignore the gate, which is the one habit that must not form.
      Cheapest honest fix is a per-package `testTimeout` sized from measured
      runtimes — not a retry, which would hide a genuine hang.
- [ ] **[filler] EVENT-SOURCES.md re-sweep after the SPEC-0052 wave** —
      found 2026-08-13 by the ANALYSIS-ROUTES agent: the inventory still
      says 480 parse rows (measured 2026-08-08) while the SPEC-0052 gate-1
      entry records 1,154/1,389 parsed, and its own item-purchases row (625)
      exceeds its own parse count; the playback 145-vs-160 discrepancy with
      SKILL-CATALOG is unexplained in either file. ANALYSIS-ROUTES carries
      both numbers with dates; the fix is a re-sweep of EVENT-SOURCES, not a
      patch.
- [ ] **[filler] VENDOR-INVENTORY Part 5 — 21 registered coincidences.**
      Each row names its own verification; each opens on evidence, never on
      the name fitting. The high-value ones already spoken for: rows 15–18 →
      SPEC-0047/0049/0053; row 1 (`position_est`) → Phase B ④; row 9 →
      SPEC-0050 §C. **Row 21 MEASURED 2026-08-11 (founder asked in-chat):
      26 of 60 sampled acquired matches (43%) already carry OpenDota's
      parsed shape, `has_gcdata` 60/60** — the referee layer for rows 3–6 is
      substantially pre-built; the attempt/\* half (matches we could not
      download) stayed unmeasured behind a 429 whose penalty outlives a
      minute (any re-run: ≥2.5 s spacing) — note under the Part 5 table.
      Unclaimed and cheap: row 3 (OpenDota `stuns` as the FOURTH stun
      quantity), row 13 (correct the «buybackCount is sourceless» record),
      and the attempt/\* remainder of row 21 (~16 slow calls).

## Founder queue — batched synchronous work (rule of 2026-07-30)

Everything that needs the founder LIVE collects here instead of blocking the
session that produced it. Batch it: one sitting clears the queue at a wave
boundary, or when ≥3 items wait. Sessions APPEND here; they do not ask.

**Протокол квізів переписано 2026-08-15 (рішення фаундера)**: у блоках лише
три типи питань — «знайди діру», повернене рішення, гра/продукт; іспитові
типи зняті (виміряні 0/13 двічі), черга нижче прорідженa з 30 до 22 питань.
Канонічні лічильники — у `docs/QUIZZES.md` (source of record); цифри в
рядках нижче оновлені під прорідження.

**CLEARED 2026-08-20 — BOTH blocks (SPEC-0077 + SPEC-0073) walked in one
sitting; the richest harvest to date.** Eyeball: «нехай буде як робочий
варіант» + the unarticulated reservation (OPEN line in the spec). SPEC-0077:
Q1 «не знаю» → пояснено on his own match (a 0×3-won fight toned attention);
Q2 REPLAYED — full chronology on the match page, done same sitting; Q3
answered WIDER than the number (tone illegible without a conclusion line →
row-8 item ⑤); Q4 supported the grid («це різні файти із різними
причинами»). SPEC-0073: Q1 «не знаю» → пояснено, and his verdicts on top —
2D reconstruction kill candidate (row-8 item ⑥) + Room → «просто
посилання» re-scope (row 6); Q2 subsumed by the re-scope; Q3 gave the
MONEY BAR verbatim (recorded in QUIZZES + PRODUCT) and five named defects
off his own report: laning.deaths trade-blindness (2nd hit), the «~null%»
jsonb-ref bug (FIXED same sitting in `renderRef` — stored reports heal by
re-render), the missing vision factor on the Lycan episode (the known
`visibleTo*` blocker), raw `npc_dota_neutral_*` ids in report text + the
deliberate-suicide-to-creeps misread (counterfactual candidate), and the
damage-type «не вірю» → the honest SPEC-0056 verdict + the dealt-vs-
mitigated (resists/amp → items/talents) probe row below. His closing ask —
«комплексний аудит… ми топчемось на місці» — answered in-session: the
next-arc recommendation is the data-analysis push (see the probe row).

**~~QUEUED 2026-08-18 — the SPEC-0073 quiz block~~ — CLEARED 2026-08-20 at
the combined sitting above** (answers + the two concept verdicts in
`docs/QUIZZES.md`; the code-review carry — the token door as the one place
guest capability is wider than opt-in — stays live but is subsumed by the
Room re-scope decision on row 6).

**CLEARED 2026-08-18 — the KB v3 wording review ran; «затверджую» whole.**
All six shipped as written (`founderReviewed: "2026-08-18"`); the Witch
Doctor 1.07× flag resolved SHIP by the Ogre precedent (narrow trigger
deciding); both self-declines stood without overrule. **Delta: coaching
25.1% → 25.9% (421/1625); mechanism covered 56.7% → 64.7% (121/187) — the
Phase C clause-1 gate (60%) is CROSSED, the largest single move of the
metric to date (+8.0 pp)**; corpus mechanism 14.5% → 15.4% (251/1625);
`episode-rule` 31 → 74; `explicit-rule` 80 → 79 (the 7-insight cap
displacing one insight, not a removal); §1 unchanged 164 (10.1%). What
remains of Phase C: clause 3 only — the friends-checkpoint behind Room v0
(head row 6). The batch as authored: SIX drafts aimed by measurement — the
founder's
tier-3-covered matches whose hero has no rule: Undying pos3 (19 covered
matches — the re-author his 2026-08-16 kill left open, now carrying the
shape that survived re-measurement: «затиснули 3+ без своїх», 0.95 flat;
the deep-alone direction is CLOSED — narrowed it reads 1.32x opposite,
worse than the 1.14x that died), Drow pos1 (7; 0.95 right), Razor pos3 (7;
0.93 right), Shadow Shaman pos5 (6; 0.92 right), Witch Doctor pos5 (5;
1.07x weakly opposite — the Ogre read, FLAGGED for his eye), Legion
Commander pos3 (4; 0.98 flat). TWO candidates SELF-DECLINED by his own
recorded criterion, overrule is one word: Juggernaut «spin is not armor»
1.27x opposite, Crystal Maiden «aura works from anywhere» 1.93x opposite —
the strongest opposite read to date; deep solo support play IS reference
play for CM, his Undying worry measured. Drow/Shaman/WD first-draft
triggers fired on ~78–81% of episodes (the SPEC-0066 base-rate trap) and
were tightened with maxAllies 1 BEFORE review. Numbers in each rule's
sourceNote; diagnostics via `pnpm probe:episode-rules -- --validate`
2026-08-18.

**CLEARED 2026-08-16 — the KB content wave's wording review ran at the
same-day sitting.** Nine of ten shipped as written; Undying KILLED by his
criterion (AM precedent at lower amplitude — deep-alone 1.14×, widest
trigger of the wave; re-author narrower stays open); Ogre's 1.06× read as
flat-equivalent and shipped; both spike candidates DECLINED (arguable
fails the uncontroversial bar). Outcome and delta recorded at the content
wave's entry above (mechanism covered 51.9% → 56.7%).

**CLEARED 2026-08-16 — SPEC-0072 walked; the quiz queue is EMPTY.** Q1
«не знаю» → пояснено (the shared assembly runs TWICE at different times: a
saved report holds episodes frozen at generation while the reconstruction
reads the CURRENT bank, so «не можуть розійтись» is true only for a FRESH
report; the stale case degrades honestly to «Відтворення недоступне»). Q2
«не знаю» → the sources-switch decision stands as committed, the founder's
eye passed over it (seen, no objection — deliberately not recorded as a
confirmation, the SPEC-0070 `minStrengths` pattern). Q3 «зараз не зручно»
→ DEFERRED to the UI/UX screens pass (head row 8 now carries it); the 30+5
window and 1× speed stay fixed-blind until then. Answers in
`docs/QUIZZES.md`.

**CLEARED 2026-08-16 — SPEC-0071 walked.** Q1 «не знаю» → пояснено (the
mark covers chosen focuses only — games tracked against the report-derived
focus before SPEC-0017 carry none, so «стан на момент матчу» is narrower
than the state progress actually judged by). Q2: «затверджую» — the
`deps.focuses` repair is CONFIRMED explicitly; SPEC-0017 §F lives on the
live path with the founder's word behind it. Q3: his verdict on the pos3
GPM description — «вцілому напрямок добре, але треба переграти»: pos3 does
not only farm, it SPACES (farm, chase heroes, open allies' attacks) — the
line in `packages/core/src/i18n/focuses.ts` was REWRITTEN to his reading in
the same commit; the rest of the catalog descriptions still await his pass.
Answers in `docs/QUIZZES.md`.

**CLEARED 2026-08-16 — SPEC-0070 walked.** Both «не знаю» → пояснено. Q1:
the narrow coherence rule was right — the AM contradiction was ONE measured
defect, and the general «praise × related fix» rule needs a semantic map of
which insight pairs actually contradict, which nobody has measured; a
guessed general rule would also silence honest praise while thickness is
already the open defect. Generalization is earned by the second MEASURED
contradiction (rule of three). Q3: the `minStrengths` 1 → 0 change is a
REPAIR — the gate demanded ≥1 strength even where no honest one exists,
satisfiable only by the fabrication the product itself bans; the decision
stands as committed, the founder's eye passed over it (seen, no objection —
not recorded as a confirmation), replay is one line if he ever wants it.
Answers in `docs/QUIZZES.md`.

**CLEARED 2026-08-16 — SPEC-0069 walked.** Q1, his answer, held both halves
at once: «там грають набагато сильніші гравці» IS the measured verdict
(death shape measures the killer's coordination — why rule texts carry no
bracket claims), AND the mistake, when there is one, lives UPSTREAM of the
death (farm zone, minimap, vision, the save item not yet farmed) — which is
what the episode FACTORS probe, not the death form; his «помер = недограв,
треба виймати урок» is the product thesis in his words. Q3 «не знаю» →
пояснено (residual selection is real — computability correlates with DATE
via the forward-only streams; the same-coverage-structure mitigation is
symmetric but cannot separate a meta shift from a behaviour shift; the flag
is a rule share that jumps between coverage strata). Side product of the
sitting: his refused-clusters hypothesis is banked above as a probe row.
Answers in `docs/QUIZZES.md`.

**CLEARED 2026-08-16 — SPEC-0068 walked.** Q1: he FOUND the hole and its fix
in one line — the rate must be computed «в момент перед смертю», not as the
whole-match average (which the deaths themselves depress → the shipped
formula UNDERSTATES the death cost; conservative side, but «оцінка» must
say so) — folded into the death-cost candidate above. Q3, two answers in
one: the presence strictness CONFIRMED («краще сказати не знаю, ніж ввести
в оману»), and a recorded DIRECTION — «треба старатись максимально повністю
відходити від інших сервісів задля єдиного джерела правди» — aligned with
AUDIT §4's parity track; the measured caveat stands (four CDN clusters
refuse replays forever, ~13–17% of matches — full independence is bought by
the H2 parity work, not declared). Q4: his named exceptions (WK ult, Aegis)
ARE the expected answer — in-place revives, downtime ≈ 0 is their
signature; such an episode reads as a revive event (cost = position +
resource, not time) — successor-of-0069 work. Q5 «не знаю» → пояснено (the
unmeasured `visibleTo*` semantics blocks the fog rule outright; smoked
attackers in the modifiers stream give the verification pairs; the 2.2%
minority is the candidate group, unlike 0066's liftless majority). Answers
in `docs/QUIZZES.md`.

**CLEARED 2026-08-16 — SPEC-0067 walked** (the block where the source
SURVIVED). Q1, his answer, reframed the question: the direct loss «вже самою
грою рахується», and what the product should estimate is the PROJECTED
under-earning — gold AND XP — while dead and walking back; the purchase
decision (second rank band) was NOT taken and stays open (head row 5). The
idea is banked below as the **death-cost candidate** — a category-1
comparison (vs the player's own rate) that needs no second bracket. Q2
«не знаю» → пояснено (a swap control is not supposed to score zero: 9.4% is
the coincidence floor from teamfight-simultaneous deaths, and the
99.2%-vs-9.4% gap IS the proof — a 0% swap would be the suspicious result).
Q4, his judgement recorded honestly: he now calls the pre-fixed ±5 с not
useful — «важливий контекст», windows may need widening per context — with
the counter-explanation beside it (the window turned out insensitive, which
is exactly when pre-registration is invisible; per-context widening is legal
only when declared BEFORE the result asks for it; the standing rule is
untouched). Q5 «не знаю» → пояснено (the denominator stays whole — trimming
after seeing the failures is the selected-set trap; the pre-horn question
already owns its BACKLOG row above, with a <57-day deadline). His off-topic
addendum recorded: the future synergy scope must include TALENTS and INNATE
abilities → SPEC-0074 Non-goals amended. Answers in `docs/QUIZZES.md`.

**CLEARED 2026-08-16 — SPEC-0066 walked.** Q1 «не знаю» → пояснено (a
condition true of everyone always separates nothing — the high-fire-rate
alarm). Q3, his wording: a save item is the «ескейп» element (avoid the
damage / leave the radius), consumables are «розхідники», and the same item
is two-faced (Force Staff into the fight too) — a future save-item family
writes itself from mechanics flags (ADR-0021 ledger), not usage windows. Q5,
his player read: late presses serve the FIGHT, not survival (Glimmer to
finish the ult channel; buying time to win) — the state-at-death lesson
again. Answers in `docs/QUIZZES.md`. **The §B.1 family review is
NOT in this queue**: it was a gate in front of §C code, §C was never written,
and a removals-only review of a list nothing consumes would be ceremony.

**CLEARED 2026-08-16 — SPEC-0065 walked.** Q1 and Q3 both «не знаю» →
пояснено (the placebo moves the WINDOW while terciles slice the SAMPLE, so
robustness confirmed the confound; and a 95.7%-of-losses feature makes C a
selected set of strange wins, not a neutral population). Answers in
`docs/QUIZZES.md`.

**CLEARED 2026-08-16 — SPEC-0064 walked** (started at the parallel sitting,
closed at this one). Q1: «не знаю» → пояснено (vendor agreement, not truth).
Q2: обрав (б), зроблено (а); the standing rule confirmed by the founder —
a failed BAR stays FAIL, no post-hoc threshold rescue, top-up only by a
pre-registered procedure. Answers in `docs/QUIZZES.md`.

**~~QUEUED 2026-08-13 — `FreezeFrameMap` / `QuizQuestionCard`~~ — CLOSED AS
MOOT 2026-08-16 by SPEC-0072: the freeze-frames layer is deleted and
`FreezeFrameMap`'s successor (`ReconstructionMap`) generalizes it inside the
episode cards, so there is no divergence left to decide. The canvas gets a
POLISH pass on the schematic reconstruction map instead (design-track row).**
_Original entry, kept for the record:_ SPEC-0062 says the code
wins and the design gets corrected. It does — but the two are not a detail
apart: ours takes `{label, dots, regions}`, the design system's takes
`{points, activeId, onSelect, size}`, **and `Match.dc.html` — the canonical
screen this whole wave was built from — imports the design-system one with
those exact props.** Rewriting the component to match the code would break that
screen. Two options: (a) rewrite the component AND the screen's usage, or
(b) leave the component and annotate it as diverging, with the code named as
the source of truth. Not done unilaterally: it is the founder's canvas.

**CLEARED 2026-08-16 — the design wave (SPEC-0061 + 0062 + 0063) walked.**
Q1: «не знаю» → пояснено (the invented CAUSAL LINK between two true facts).
Q2: обрав (а), зроблено (б) — the strip lives only in `DesignPreview`, the
real report renders no unsourced numbers. Q4: his own words — a frame asks a
question and gives no answer and no context; the damage breakdown is
STATISTICS (Dota-Plus-paid in the client) and earns its own view. The same
sitting ordered the «урон» → «шкода» terminology sweep (done the same day).
**The light theme's manual walk stays open** (its own queue line above):
nobody has looked at a screen in light yet, and jsdom cannot rasterise.

_The 2026-08-03 sitting's narrative moved to `BACKLOG-ARCHIVE.md` on
2026-08-11 — its agenda cleared in full, and what it left open (the lobby run,
the GTM pass) is an entry below rather than a paragraph above. The
2026-08-10 and 2026-08-13 walkthrough narratives and every closed `[x]`
block of this queue followed on 2026-08-15 — the pending QUEUED blocks
above are all that remains here._

- [ ] **[DEFERRED BY THE FOUNDER 2026-08-11 — do not open until the deploy
      does] DECISION — the new name (ADR-0018).** «Відкласти до бети». Nothing
      breaks meanwhile: ADR-0018 already permits the friends-checkpoint under
      the working name, and the gate is «before ANY public trace», which a
      parked deploy cannot reach. Reopens with the deploy, not on a date.
      _Original entry:_ **(ADR-0018: the beta does not ship as «DotaCoach»).** dotacoach.gg is a live 1M+-user Overwolf overlay
      ($1.99/mo, live-assist — the exact thing our invariant rejects) and
      dota.coach is a human-coaching marketplace since 2020. Candidate names +
      domain check are session work whenever the founder wants them; the
      choice is his. Gate: before ANY public trace — the friends-checkpoint
      may run under the working name, the deploy may not.
- [ ] **[Phase A — DEFERRED 2026-08-11, with its price] Map
      `stats.itemPurchases` into core.** The largest unread source we hold
      (2,436 matches, ~420k events, durable) and it is NOT being mapped now.
      Three reasons, in order of weight: the founder's direction the same day
      («наша мета відмовлятись від STRATZ, ми ж реалізовуємо свій парсер»);
      SPEC-0042's own non-goal («mapping deferred until a reader exists»); and
      SPEC-0042 §D, which measured the two streams as DIFFERENT QUANTITIES —
      the replay logs the components and recipes STRATZ never models, the
      vendor holds a strategy window the replay lacks for 7 of 10 players. With
      both mapped and no boundary written down, the next detector would be the
      two-sources-for-one-feature defect the founder banned on 2026-08-09.
      **The price, accepted knowingly:** item findings reach parse-covered
      matches only — 10.1% of the historical corpus today, approaching every
      NEW match as weekly acquisition runs. The parser covers the future; the
      vendor covered a past we are choosing to stop building on.
      **What reopens it:** an investigation that explains the strategy-window
      hole (which would also unblock starting items — the one thing only the
      vendor has), or a decision that history-wide reach outranks single-source
      purity.
- [ ] **[Phase A] Item-timing/discipline detector spec** against own-corpus
      benchmarks (ADR-0017), once the two streams above exist — item matchup
      cards are the recorded route to coaching (founder queue ③, 2026-08-09);
      starting items stay BLOCKED per the same record. Meta timing favours
      this: 7.41 removed facets, so itemisation+timing is the patch's
      differentiator (STRATEGY-2026H2.md §3).
- [x] **DECISION — how far does STRATZ get cut? ADR-0019 ACCEPTED 2026-08-11.**
      Both open items answered at the sitting: **IMP is dropped from the report
      headline**, which takes STRATZ out of the per-match path ENTIRELY and
      leaves it only the Immortal ladder for discovery; and **weekly playback
      capture STAYS**, confirmed rather than assumed. Four gates now have
      backlog lines of their own (reach by cluster, `m_iRankTier` agreement, the
      `PLAYBACK_QUERY` parity table, and the IMP removal itself).
      _Original entry, kept because the census is what made the question live:_
- [x] **~~DECISION — how far does STRATZ get cut?~~ superseded by ADR-0019;
      this text is the reasoning it was built from.** Scoped to your answer — not «how
      far do we cut» but «what must be true for our pipeline to BE the source»
      — as six gates, each naming the measurement that opens it, and nothing
      switched off by the ADR itself. Two items in it are decisions rather than
      measurements and are yours: **Gate 5**, whether the report headline keeps
      IMP (the only thing STRATZ uniquely computes), and the standing
      recommendation that **playback capture stays for now** — it costs 1–2
      calls, depends on no CDN, and its window is ~2 months against a replay's
      under-57 days, so on today's evidence it is the MORE reliable collector
      rather than the redundant one. **Gate 4 never opens:** you cannot parse a
      file nobody told you exists, so OpenDota discovery and the STRATZ
      Immortal ladder are retained deliberately, and the ADR says so instead of
      pretending otherwise. Accepting it spawns four measurement lines (reach
      by cluster, `m_iRankTier` agreement, the `PLAYBACK_QUERY` parity table,
      the IMP call).
      _Original framing, kept because the census is what made the question
      live:_ **The census answered the blocking question (2026-08-11).** The founder asked whether we can drop
      STRATZ and keep one source of truth. The fact that decided it was
      unmeasured until today: **the replay carries `m_iRankTier`** — the same
      two-digit medal×stars encoding `bracketFromRankTier` already accepts —
      plus `m_iPlayerSteamID` for the roster and `m_iLeaderboardRank`. It also
      carries the two streams the parser was thought to lack against
      `PLAYBACK_QUERY`: buybacks (`m_flLastBuybackTime`) and runes (three
      per-player counters). Match discovery has been OpenDota's job since
      ADR-0012.
      **So what STRATZ still uniquely holds is IMP** — which
      `analysis-quality.md` already bars from being a message or evidence, and
      which the narrator is no longer sent — **and the Immortal ladder** for
      cohort discovery (OpenDota clamps at Divine, measured in SPEC-0004).
      **History is not a dependency:** the 2,436 cached matches are already ours
      and need no vendor again.
      Needs an ADR (hard to reverse). Open question it must answer: bracket
      labels for matches whose replay we never got — the archive keeps STRATZ's
      labels, new matches would take the replay's.
- [x] **[DONE 2026-08-11, `5f462dc`] Census the VENDORS the way we censused
      the replay — `docs/VENDOR-INVENTORY.md` exists.** 21 name-coincidences
      registered in its Part 5, each with its verification named — they open
      on evidence, never on the name fitting. The parity table (Part 6)
      closed ADR-0019 gate 3 in the same commit. Headline finds: OpenDota's
      PARSED players[] carries 205 leaves we read 0 of (`position_est`,
      `purchase_log` with pre-horn times, `stuns`, `item_uses.tpscroll`);
      STRATZ's benchmark row has 74 fields where we select 6 (incl.
      `disableDuration`, `buybackCount` — the latter recorded as
      «sourceless» in this file, which Part 5 row 13 corrects); Valve's
      `herolist`/`itemlist` give `name_loc` for everything in 2 calls.
      _Original instruction:_ His point, stated
      after `name_loc` was found in one request: «можливо відповіді на деякі
      питання уже лежать у файлі, який ми викликаємо, але ми про них не знали,
      бо відкинули, і які парсер не може бачити, бо просто не запрограмований
      на це».
      **Why it is systematic and not one oversight.** Our zod schemas at the
      boundary STRIP every key they do not name. That is the correct safety
      design and it has a cost nobody priced: a discarded field is not logged,
      not counted and not visible anywhere in our own code, so **«we do not
      have X» is indistinguishable from «we never asked for X»**. The replay
      got its census (`REPLAY-INVENTORY.md`: 18–19 combat-log types, the
      parser read 3). No vendor feed ever has.
      **The proof it pays, measured the same day:** `name_loc` sat in the same
      JSON object we have been parsing for months, one field away from the
      `desc_loc` we DO read — while a spec declared no verified display-name
      source existed. The same payload also carries `cooldowns`,
      `mana_costs`, `gold_costs`, `health_costs`.
      **Work:** one raw payload per endpoint of every source we call (Valve
      datafeed, STRATZ, OpenDota), every field listed with a sample and marked
      read / unread — the shape `--census-combatlog` prints, interpreting
      NOTHING. Output a sibling document, `docs/VENDOR-INVENTORY.md`, so the
      gap between «available» and «banked» is written down for vendors the way
      it is for the replay. Costs a handful of free or cheap calls.
      **Open questions it might answer for free**, and this list is the
      argument for doing it first: role detection (`position_est`), starting
      items, what `m_fStuns` actually counts, damage mitigation, and every
      🟡 «no source» row in `SKILL-CATALOG.md`.
- [x] **[BETA BLOCKER, founder 2026-08-11] Valve keys in the UI — and the fix
      is already in a feed we call.** He judged `juggernaut_blade_dance` on a
      screen a blocker for the beta and said to look for a name mapper. It
      exists: `https://www.dota2.com/datafeed/itemdata?item_id=1` returns
      `name_loc: "Blink Dagger"` beside `name: "item_blink"`, and
      `packages/dota-client/src/valve/client.ts` ALREADY reads `desc_loc` off
      that same object while discarding `name_loc`. So the verified source was
      in hand the whole time and the claim «there is no display-name source»
      (SPEC-0046 §B.2) is wrong — correct it there too. Work: add `name_loc`
      to the schema and to `MechanicFacts`, re-snapshot
      `data/mechanics-snapshot.json`, render it. **Same payload also carries
      `cooldowns`, `mana_costs`, `gold_costs`, `health_costs`** — the BKB
      cooldown the death-state probe had to sweep as 60/75/90 is a fact, not a
      guess, and re-running that probe against it is nearly free.
      **Reconciled 2026-08-15: this SHIPPED as SPEC-0047 (`a54f41b`) — the box
      had stayed open as history and scanned as work.**
- [x] **[DEFECT, founder 2026-08-11 — CLOSED the same day by SPEC-0048] The
      damage view must AGREE with the Dota client — the explanation block is not
      a substitute.** His verdict on
      SPEC-0046 §C2: «розбіжність із клієнтом усе одно з'їсть довіру до всієї
      сторінки», plus he could not tell from the page why the block was there
      at all — and a block that needs explaining does not explain. So the fix
      is the one SPEC-0045 deliberately excluded and SPEC-0046 deferred: the
      **ownership join**, crediting a summon's damage to its owner. The parser
      already computes that join for creep deaths, and the referee is measured
      — Shadow Shaman is the one hero it moves (−2,797), so success is «7 of 10
      exact becomes 8, and the remaining two are Jakiro +794 / Spectre −119».
      Until it lands, the section is honest but not trusted, which is worse.
      **Landed: 7 of 10 became 8 of 10, Shadow Shaman reads Valve's 6,640
      exactly — but NOT through the join this line predicted.** The parser's
      creep-death join is keyed on the entity CLASS, and the class never
      reaches the combat-log name; what worked was the pair that join already
      BANKS. Jakiro's +794 also turned out not to be ours (SPEC-0048 probe
      reports).
- [ ] **`damageCategory` holds 382 distinct values, and we bank all of them
      (found 2026-08-13 by SPEC-0056).** Two values cover 99.79% of 6.2 M
      entries; the other 380 are ~13,000 events, largest 597, concentrated on
      summons, wards and Techies mines — including `4294967295`, which is
      `uint32` −1. Either the field is not an enum, or the parser reads it off
      an entry shape where Valve never set it. Nothing consumes it, so this is
      a curiosity with a deadline rather than a bug: the answer lives in the
      `.dem`, and a `.dem` dies in under 57 days. Whoever takes it starts from
      `pnpm probe:damage-enum` §1 and the `--census-combatlog` dump.
      **ONE DEDUCTIVE ATTEMPT MADE, 2026-08-31 (`01.7-07`, `pnpm probe:damage-category`,
      SPEC-0056's own unchanged 99% bar, never lowered) — spend the same
      attempt again only with a NEW witness, not this one.** Value `0`
      (ability/item-credited damage) is NOW NAMED via deductive authority —
      the tiered Dagon family (same witness `damageType` value `2` already
      verified) clears 459/461 (99.6%), control 0.0% — see
      `docs/DATA-VERDICTS.md` § Verified. Value `1` (uncredited basic-attack
      damage) was ALSO attempted, against the no-inflictor +
      already-resolved-`damageType===1` population, and MISSED by a hair:
      3,631,493/3,678,223 (98.7%), control 46,730/3,678,223 (1.3% —
      discriminating, so a genuine near-miss rather than a wrong instrument).
      The 380-member tail (0.2% of the corpus) was not attempted, per D-09's
      base-rate clause: naming only the dominant bucket(s) describes the
      game, not a decision.
- [x] **[from A1, founder 2026-08-11] Possession cannot be inferred from uses
      for a passive item.** The SPEC-0044 claim survives in its own direction
      (a use proves possession) and its CONVERSE is false — «zero uses ⇒ did
      not have it» is the normal state of any passive-only item, which is
      exactly what a «did they own X» detector needs. Two consequences: any
      such detector must know whether the item is activatable at all, and the
      `behavior` bitmask in the Valve feed is the verified source for that;
      and it is measurable whether a **Power Treads toggle emits a
      `DOTA_COMBATLOG_ITEM` entry** — if it does, the stream carries events
      that are not «use» in the sense a detector means. He named the treads
      unprompted. **Both halves MEASURED since: the `behavior` bitmask decodes
      (SPEC-0066 §A — `bit 2 ∨ bit 3`, 96.3%, FP 0), and a Treads toggle DOES
      flood the stream (p90 81, max 420 entries per owner-match —
      REPLAY-INVENTORY, 2026-08-12). Reconciled 2026-08-15.**
- [ ] **[from A3/A4, founder 2026-08-11] Two things the game has and we do not
      bank or read.** ① **Trees.** A planted Iron Branch blocks a path, doubles
      a tango, pushes a hero to high ground or out of a Kinetic Field; a
      Quelling Blade cuts an escape, a ward spot or a stack. None of that is in
      any spec, the inventory, or the parser — and it is his argument for the
      custom-game lab: a script should FIND such tricks, not a person recall
      them. ② **Before the horn is a phase, not a rounding error** — «гонг це
      просто сигнал для кріпів, гра починається з завантаження гравців»: space,
      warding/dewarding, smokes. We keep negative `clockSeconds` and no
      detector reads them.
- [x] **[ADR-0019 gate 5 — DONE 2026-08-12, `6a67d49`, SPEC-0051] IMP removed
      from the report.** The detector, its insight id, `PlayerPerformance.imp`, the
      period field, the i18n `gapImp` note and BOTH selecting queries are gone,
      plus the match-level `averageImp` the spec's egress list had missed.
      Nothing replaced the headline. coaching-rate **unchanged at 389/1621
      (24.0%)**, §1 mechanism 164 (10.1%) unchanged; mechanism-rate +1
      (222 → 223, covered 92 → 93 of 183) purely because a freed slot under the
      7-insight cap stopped trimming findings (`rotations` at the cap 49 → 30).
      **The finding worth keeping** is in the next item.
- [ ] **Report THICKNESS is the defect IMP was hiding — 199/1421 (14.0%,
      re-measured 2026-08-15; 195/1410 when found 2026-08-12).**
      Measured 2026-08-12 while removing IMP (SPEC-0051 §C): reports carrying
      exactly two insights went **109 → 195** of the 1410-report corpus, and on
      many of those the second "insight" is the data-coverage line («повні дані
      по цьому матчу»). IMP was barred from being the message, the evidence or
      a strength, so what it supplied there was BULK. The eval floor moved
      3 → 2 to stop hiding this (founder call, same reasoning as the 4 → 3 call
      of 2026-07-28) — **the floor is not the fix.** The fix is more teaching
      sources reaching more reports. It is the honest companion to the
      coaching-rate, and unlike the coaching-rate it cannot be moved by
      reaching more of the same reports. _[updated 2026-08-12: this line named
      SPEC-0052 (coverage) and SPEC-0053 (item matchup cards) as the two fixes.
      **Both have now landed and NEITHER moved it** — SPEC-0052 bought coverage
      and measured a delta of exactly zero, and SPEC-0053 shipped no cards at
      all: its own control stopped the composition→purchase form. So the
      thickness defect is still open and still has no named fix, which is worse
      news than the line originally carried and is the reason it is being
      recorded rather than quietly re-pointed at the next spec.]_
      _[2026-08-13, sitting: the founder named the first CONCRETE direction
      for this line — ЗВ'ЯЗКА ФАЗ: «програв лінію, але виграв вирішальні
      файти» / «виграв лінію, але пропустив вікно, де гру віддали». The lane
      result alone is something the player already knows; the lesson is its
      consequence for the game — tier-3 material we already bank (fight
      windows from the DAMAGE stream, deaths, positions). Candidate teaching
      source, probe-first.]_
      _[2026-08-15: **that direction is now DEAD, measured — SPEC-0065 §A**
      (`ec91f1d` → the probe report at the bottom of the spec). Probe-first
      worked exactly as intended: 0 vendor calls, 895 bucketed account matches
      (the spec's 95% rule counts 896 — a different denominator, see its report),
      and the deaths-in-window lift came in at **1.28× against a pre-registered
      1.5×** while the **placebo window reproduced it and then some, at
      1.30×** — so the flip
      window carries nothing the game does not already carry. The mirror half
      («програв лінію, виграв файти») is 0.94× and rescues nothing. Nothing
      shipped, `packages/core` untouched, thickness unmoved and NOT re-measured
      for a delta claim. **So this line is back to having no named fix, for the
      third time** — and the cost of finding that out was one probe rather than
      one detector. What the run leaves behind for whoever takes the line next
      is a rule, not a lead: a window defined by the net-worth curve is nearly
      a restatement of the match result (95.7% of lost-game cells carry one
      against 34.9% of won-game cells), so «localise a window, then count
      inside it» is not a way to turn a state into an event.]_
      _[2026-08-15, SPEC-0066 + SPEC-0067: the item arc ① died on its own
      control (−1.3 pp against a pre-registered ≥ +10 pp — non-activation is
      98.7% in killing windows vs 99.0% in survived ones, no variance to
      separate), and the full-pocket source SURVIVED (99.2%) with nothing to
      compare against. So the line is open for the FIFTH time — and for the
      first time the blocker is a PRICE (a second rank band on disk) rather
      than an idea. Thickness re-measured 2026-08-15: **199/1421 (14.0%)** —
      unmoved, as it must be with no new source.]_
- [ ] **[напрям сидіння 2026-08-13] Предметний трек після закриття форми
      «композиція ⇒ покупка» — три арки, названі фаундером, кожна зі своїм
      маршрутом.** Його виклик «можливо, зарано відкинули?» розібрано на
      сидінні: закрито ТРИГЕР, не «розуміння закупу». ① «Купив, але не
      використав у критичний момент» (Mjolnir-приклад друга: куплений, але
      не вішався на себе проти PL) — володіння + використання проти вікна;
      дані забанковані (покупки, `ITEM`-потік, вікна смертей з DAMAGE),
      проба спершу; BKB-варіант уже міряний тонким (26–35/1474). ② «Якби
      збирав Y замість X» — чесний маршрут контрфактуала лише через
      порівняння з вищим брекетом (щабель 4 драбини); названий ризик —
      семпл на комірку герой×брекет×ситуація, та сама пастка мінімуму, що
      в дуельних бенчмарках. ③ «Що, для чого і чому» / «порядок предметів
      не розкриває найсильнішу сторону героя» — контент (картки/курикулум),
      детектора не потребує. Його ж застереження стоїть над усіма трьома:
      будь-яка часова претензія несе контроль на хід гри («важка гра
      законно затримує таймінг»).
- [x] **[ADR-0019 gate 1 — MEASURED 2026-08-12 over a full wave, SPEC-0052 §C]
      Replay reach is a rate, keyed by cluster.** **The gate does NOT open —
      that is the founder's decision — and the reason is only that «known AND
      stable» is one wave short: the rate is now KNOWN, nothing yet says it
      repeats.** What the wave measured, on 366 matches whose CDN host is on
      record: **reach is BINARY and its unit is the CLUSTER. 29 hosts served
      176 of 176; four (`413`, `414`, `415`, `417`) refused 190 of 190; no host
      sits anywhere in between.**
      **This corrects the pre-wave reading in the same spec**, which called
      reach «a REGION» — region 2 holds BOTH kinds
      (`121:4/4 122:3/3 123:7/7 410:6/6 412:2/2` against `413:0/96 414:0/17
415:0/21 417:0/56`), so «skip region 2» would throw away 22 reachable
      matches and would still name the wrong thing. Region was simply the
      finest key available while the cluster column was empty, and the finest
      available key always looks like the answer.
      Corpus after: 1154/1389 parsed (83.1%), 234 unreachable, **0 expired —
      no permanent loss**. Wave 2 is what closes this line, and it is cheap:
      the refusing hosts are terminal now.
- [x] **[RESOLVED BY THE WAVE, 2026-08-12] The old CDN refusals queued as
      retries — and the correction to what it cost.** SPEC-0052's keying found
      159 `failed` rows whose own `detail` carried «HTTP 403»/«HTTP 418» — the
      exact refusal that became terminal on 2026-08-11, left under the one
      status that retries forever, because that change fixed the CLASSIFIER and
      never re-classified the rows already recorded.
      **The line first written here said it cost «~159 OpenDota calls per
      wave». That was wrong, and the wave is what showed it.** On the next
      retry each of those matches hits the same 403/418, the current classifier
      records it `unreachable`, and it leaves the pool for good: `failed` went
      **166 → 1** across the corpus in one pass. So the defect was self-limiting
      — one wave's worth of calls, not a standing tax — and no re-classification
      decision is needed after all. Recorded rather than deleted because the
      overstatement is the lesson: a defect found by keying still has to be
      priced by measurement.
- [x] **[ADR-0019 gate 2 — MEASURED 2026-08-12, `8216a45`] `m_iRankTier` is
      extracted and the agreement is on the table** (SPEC-0050 §C report,
      `pnpm probe:rank-agreement`, 0 vendor calls). **The gate does NOT open
      here — that is the founder's decision, and the two facts it turns on are
      below.** ① The population is 16 matches, all `public:HERALD_GUARDIAN`,
      because the stream only exists where a `.dem` still is: herald 4/4 exact,
      guardian 5/10, crusader 0/2. Nothing above Crusader was in reach, so
      «agreement per bracket» is answered for three brackets and unasked for
      five — SPEC-0052 is what widens it. ② **No label is more than one bracket
      out, and all 7 disagreements point the same way, replay lower.** One-sided
      error is not noise; the two candidate mechanisms (our MEDIAN against the
      vendor's lobby AVERAGE; the 14.8% of slots reading 0, which the median
      drops and the vendor's average may not) are named in the report and
      neither is adopted. Also settled on the way: the wire names slot `0010`
      on 2 of 16 replays, not on all — see `docs/REPLAY-INVENTORY.md`.
- [ ] **[ADR-0019 gate 2, follow-up] Which of the two mechanisms makes the
      replay label sit one bracket low?** Cheap and banked-data-only: STRATZ's
      own `bracket` enum is already in the cached payload and unmapped, so a
      three-way comparison (their `rank`, their `bracket`, our median) needs 0
      vendor calls; recomputing our side as a mean is a second column, not a
      re-pick, as long as the spec's median stays the reported rule. Worth
      doing BEFORE gate 2 is opened, because «their number is the average of a
      pool including players we drop» and «our aggregate is wrong» would lead
      to opposite decisions.
- [x] **[ADR-0019 gate 3 — DONE 2026-08-11, `5f462dc`] The `PLAYBACK_QUERY`
      parity table exists** — `docs/VENDOR-INVENTORY.md` Part 6. The gate
      OPENS; the playback-retirement trigger does NOT: the 🟡/❌ rows
      (per-event cs gold/xp/positions, rune actions and positions, per-event
      buyback times) are exactly the «no field lost» set still unmet, so
      weekly capture stays until those rows change status by measurement.
- [ ] **[Phase A · step 3 of 3] The coaching detector Dota Plus cannot ship —
      MEASURED 2026-08-11 (`02b22df`), and the measurement says ship NOTHING
      yet.** `pnpm probe:death-state` over 1,474 hero deaths in the 16 banked
      matches, 0 vendor calls. «Died while disabled» is true of **69.7%** of
      deaths within 5 s and 81.2% within 10 s — a base rate that high is the
      game, not a finding, and a prescription on it is «died 3 times → die
      less» wearing a modifier stream. «Owned a BKB and did not use it» looked
      real at 75 of 112 BKB-owner deaths (67.0%) — and the cooldown control
      removed between a half and two thirds of them, because those players had
      SPENT the item and died anyway. What survives is 26–35 deaths of 1,474
      (1.8–2.4%), on which a counterfactual would be exactly the confident-wrong
      claim the insight ladder is written against.
      **What would reopen it, in order of cheapness:** ① coverage — 16 matches
      of ONE bracket cannot support «players a bracket above you use it before
      dying more often», which is the ADR-0017 comparison that would turn this
      into a lesson; ~~② a framing nobody has measured yet over the same
      streams (how LONG the disable ran before death, using
      `modifierElapsedDuration`, rather than whether there was one)~~
      **② ANSWERED 2026-08-11 by SPEC-0049 (`1b16e57`), and it is the one
      framing that found something:** re-framed as ACTIVE-in-window the rate is
      **75.4%** at 5 s (the old 69.7% was indeed a lower bound — at 3 s the
      presence test missed 202 deaths outright), so presence stays dead as
      §C pre-committed. But as a LENGTH, **9.6% of deaths carry ≥5 s of union
      disable in their final 10 s against a corpus median of 2.0 s** — inside
      §C's «≲15%» bound and separated from the base rate, so the founder ruled
      the tail earns its OWN spec. That spec's first job is a debt SPEC-0049
      deliberately did not pay: **kill the confound «5–10 s of disable just
      means a big teamfight»**, or it ships the same «you were in a fight» in
      a longer costume. ③ the ownership join, which the SPEC-0045 probe report
      prices at one named hero — **CLOSED by SPEC-0048** (`e64fc75`).
      **The BKB half is now closed on a fact, not a guess** (SPEC-0049 §B.4):
      at the real cooldown of **95 s** (Valve's datafeed, 7.41e) the control
      removes **72.0%** of the 75 — more than any of the 60/75/90 guesses did,
      so the direction is WEAKER than the sweep implied. Residue 21 deaths =
      **1.4% of all deaths** (18.8% of the 112 BKB-owner deaths); founder
      decision 2026-08-11: **all deaths is the denominator that votes**, so
      1.4% < ~5% and it stays closed. His reasoning: on the owner denominator
      the old sweep was already 23–31%, so that reading could never have
      produced the «closed» the first report recorded. And the size was never
      the load-bearing argument — those 21 are still not shown to be mistakes
      (BKB does not stop physical damage; a burst can beat the reaction).
      **The reusable half is the control, not the result:** any future finding
      shaped «owned X and did not use it» must ask whether X was on cooldown —
      and must ask the datafeed, not a guess. On the first item we tried, all
      three guesses were wrong by 5–35 s and every one understated how much of
      the population the control removes.
- [x] **DONE 2026-08-13, `12071ec` + `d36b026` — SPEC-0057, and the answer is
      NO.** The confound this entry demanded be killed first was measured and
      it survived: §D returned (iii) «не розділилось» (66.2% of tail deaths
      carry 3+ enemies against a 70% rule) and §C closed the direction
      outright — the tail GROWS with bracket, 9.1% → 12.8%. No detector, and
      the «which insight id would it emit» obligation below was never reached,
      because nothing earned the right to emit one. Verdict in the Opus-queue
      table (`BACKLOG-ARCHIVE.md` since 2026-08-15) and in
      `docs/specs/0057-disable-tail-crowd-control.md`. _Original
      entry kept below as written, because it is what a correctly-specified
      open question looks like — its first obligation is exactly what killed
      the idea._
      **The long-disable tail — write the spec the founder granted it
      (2026-08-11, off SPEC-0049's report).** The ONLY framing over the
      state-at-death streams that separated anything: **9.6% of deaths (142 of
      1,474) carry ≥5 s of union disable in their final 10 s, against a corpus
      median of 2.0 s.** Inside §C's «≲15% of deaths» bound, so the founder
      ruled it earns its own spec rather than closing as measured-negative.
      **The spec's first section is the confound, not the detector:**
      SPEC-0049 deliberately did not measure whether «5–10 s of disable» is
      just «a big teamfight» — a cross-tab of the tail against distinct
      attackers (already collected by the probe) was a new quantity outside
      its §B. Until that is dead, the tail is a candidate, not a mechanism,
      and shipping on it would be «you were in a fight» in a longer costume —
      the exact defect the two previous framings died of. Second obligation:
      the spec must say which insight id it would emit, because §1/§3 are one
      id each (`laning.deaths` / `macro.deaths`) and a new detector firing
      elsewhere cannot move either. 0 vendor calls; reads the banked
      modifier stream via the same `readParsedReplay` path.
- [ ] **[gated on the founder's OS switch] Damage MITIGATION — a computation,
      not a read.** Dota Plus shows «X damage reduced»; **no such field exists
      in the replay** (the full 78-field message was listed 2026-08-11 — the log
      carries what LANDED). It is computable: `m_flPhysicalArmorValue` and
      `m_flMagicalResistanceValue` sit on the hero entity and are sampled all
      match. Founder decision: compute it AND verify against the client's own
      screen, the way npcId and the item ids were verified — but that costs him
      an OS switch (the Dota client lives on Linux), so it is deliberately NOT
      in the sequence above and must not block it.
- [x] **[DONE 2026-08-12, `601f321`, SPEC-0054] An uncalibrated player still
      deserves a report — and the prediction about the metric was wrong.** The 8 reports
      that did not exist now exist: `skipped 211 → 203` (`BRACKET_UNRESOLVED`
      is gone as a category), **observation-only 1017 → 1025**, and every one
      of the 8 came out observation-only with 2–3 insights. **The rates did
      not move at all** — coaching-rate **393/1621 (24.2%) before and after**,
      mechanism **223/1621 (13.8%) corpus and 93/183 (50.8%) covered,
      unchanged** — and the spec's own «the denominator grows, so the rate may
      tick DOWN» paragraph was retracted inline after the measurement: a
      skipped candidate was ALREADY counted in every denominator, so
      un-skipping moves numerators only. The lesson worth keeping: **a report
      the corpus script skips is not missing from the denominator, it is
      sitting in it as a zero** — which is why «the rate will drop when we add
      honest-but-thin reports» was never possible here.
      **The debt this leaves, logged not hidden:** all 8 are
      observation-only, i.e. exactly the stat recitation
      `.claude/rules/analysis-quality.md` calls a dead product. That is a
      mechanism-source shortage, not a threshold to tune, and it is the same
      defect class as the SPEC-0051 thinness note above.
      Founder decisions taken at implementation time (2026-08-12): the rank
      state is stated in the report HEADER («Матч … · pos3 · без рангу»)
      because the coverage note only fires on a short report and is trimmed
      first at the 7-insight cap; the note keeps its existing emission rule;
      the gap list shows the rank line INSTEAD of «bracket benchmarks», never
      both; and `laneCreepDuel` may keep firing on its own calibrated
      fallback, since its copy names no bracket.
      _Original framing:_ everything that is not a bracket comparison
      survives — deaths, matchups, tier-3 mechanisms, freeze-frames — and the
      rank state itself is STATED as «no rank on record» rather than hidden.
      The trap named in advance: a report that silently drops its comparison
      half looks like a thinner report rather than an honest one, so the
      missing benchmarks need a line of their own the way `dataCoverage`
      notes already work. Do NOT substitute a neighbouring bracket as a proxy
      — that is a fabricated comparison, which is the one thing the floor
      rules never permit.
      _Original framing:_
      `m_iRankTier` is 0 for real players, not only for the empty slot, and
      `bracketFromRankTier` correctly returns `undefined` — after which the
      report is simply skipped (`BRACKET_UNRESOLVED`, 8 reports today). His
      point: whatever we cannot map to a bracket, **the rank state itself should
      still be stated** rather than the reader getting nothing. Needs a design
      pass: which findings survive without a bracket (every non-comparison one
      does), and what the report says in place of a benchmark.
- [ ] **[Phase B] `location_x/y` on GOLD and XP entries — the recorded fact is
      wrong.** SPEC-0037 §F states coordinates "are 0.0 on every combat log
      entry", measured on DEATH entries and generalised. On a DEATH entry they
      are **not set at all**; on `GOLD` and `XP` entries they are set on every
      entry and carry real world coordinates. A creep kill therefore has a
      positioned sibling event, which reopens `CsEvent.x/y` and `mapLocation` —
      declared unreachable by that spec. Measure the join before claiming it.
- [ ] **[Phase B] Patch-resilience sweep — ~~six~~ FIVE small checks left, one
      session, ~0 vendor calls** (STRATEGY-2026H2.md §3): ~~① mechanics
      snapshot 7.41d→7.41e~~ **DONE 2026-08-11, incidentally to SPEC-0047**
      (`f409182`) — the re-snapshot that banked `name_loc` also carried the
      patch: 81 entities moved (Satanic's `AbilityCooldown` among them), and
      the product's own rule was run over the drift — **1 ambient suspicion,
      0 withheld** (`witch_doctor_maledict` reworded, card
      `matchup:30:deaths-in-lane` still on air, text queued for a founder
      read). ② Immortal cohort re-check after the 31 Jul MMR
      compression to 1–9,500 (pre/post-Aug values not comparable); ③ STRATZ
      schema introspection diff — no public changelog exists, the schema is
      the only signal; ④ evaluate OpenDota `position_est` vs our role
      detection — `report:candidates` skips 203 reports on ROLE_UNRESOLVED,
      this may be real coverage recovery; ⑤ manta ≥ v1.5.0 + regenerated
      protos (perf PR #181 promises ~2.5× parse throughput — watch it);
      ⑥ verify the replay downloader detects zstd by magic bytes
      (`28 b5 2f fd`), not extension — Valve kept `.bz2` on 27 Jul; SPEC-0033
      says we already survived this, the check makes it deliberate.
- [ ] **[Phase D — spec before public beta] The retention loop:** «next-game
      focus → measured delta after N games». The one gap NO competitor fills
      (STRATEGY-2026H2.md §2.4) and the direct answer to the Gosu.AI
      post-mortem; ingredients exist (SPEC-0002 period analysis, focus
      goals). Needs a spec — pre-registered factors, windows ≥15 games,
      correlates-not-causes phrasing per `analysis-quality.md`.
- [ ] **[with the deploy] Server-hosted local LLM spec** — the founder asked
      (2026-08-11) to evaluate a quantized open model on a rented server
      against the existing trigger (ROADMAP: deploy lands, or narrative
      quality blocks the floor). The spec prices: model + quantization choice,
      VRAM/hosting cost, tokens per report, versus BYOK. ADR-0002's provider
      abstraction is the code seam; this is the ops half.
- [ ] **DECISION — does the parser get another extraction, and which?
      ⚠ THE PRICING BELOW IS SUPERSEDED, 2026-08-11 — do not decide against it.**
      `docs/REPLAY-INVENTORY.md` censused the file for the first time and the
      four candidates below were never the candidate set. They were chosen from
      what somebody happened to think of; the combat log carries 18–19 entry
      types and this parser reads 3, and the two largest unread ones —
      `DAMAGE` (~28,000/match) and the `MODIFIER` family (~15,900) — are in
      none of the four. Nor is the per-player economy block in
      `CDOTA_DataRadiant`/`CDOTA_DataDire` (~1,285 keys each, sampled all
      match), which carries `m_iGoldLostToDeath`, `m_fStuns`, `m_iCampsStacked`,
      `m_iSmokesUsed` and the whole gold-by-source breakdown.
      **Re-decide against the inventory, not against this list.** Everything
      below stays as the record of how the question was framed before anyone
      looked.
      _Original text, 2026-08-09:_
      The question used to be framed as «spend the LAST re-parse», because every
      new parser field costs a re-download (`.dem` is deleted after a successful
      parse) and replays expire. Measuring the corpus changed that framing twice
      over, so decide against these numbers rather than the old ones.
      **What is actually on a clock.** 485 of 558 rows are re-parseable today.
      400 of them are the public bands, all 12.8–12.9 days old, expiring together
      ~2026-09-22 — but a public band is a **sample, not a history**: a fresh
      `corpus:ingest --public` plus an acquisition redraws it at any time, and a
      newer draw is better patch-aligned. Only `account:1088267496` is
      irreplaceable, and it has no cliff at all — 148 in window, spread 1.5–60.6
      days, losing a few rows a week forever. **So there is no deadline to beat,
      only a standing cost per week of delay on one cohort.**
      **The four candidates, with what is measured about each** _(the table was
      flattened to prose 2026-08-09 — see the conventions note: prettier
      re-indents any table inside a checkbox entry on every save)_:
      **1. The pull's own event (lane creep ← wild neutral).** Cost in the
      parser: narrowing one drop, `creeps.go:367`; the events are already
      buffered every parse. Measured value: `probe:lane-equilibrium` found the
      signal real (r(push,cs@10)=0.044, not a tier-1 restatement) and **no
      teachable consequence in either direction**.
      **2. `NEUTRAL_CAMP_STACK` (log type 20).** Cost: same combat-log pass,
      one more case; unread anywhere today. Measured value: nothing — never
      measured.
      **3. Neutral entity positions.** Cost: a new stream at a different order
      of volume; the entity routing already exists (`positions.go:268-274`).
      Measured value: the camp cannot be named: `neutralCampType` is an opaque
      int under the ADR-0015 ban, constant on only 15 of 46 keys.
      **4. Time-aware ownership (Helm / dominated creep).** Cost: 6 Go files,
      4 TS, `contract.json`; inverts `attributeOwned`/`counterAdmits`, which
      resolve `(name, team)` once per match. Measured value: **0 reports
      affected**; corrects 10 hero-matches still 25+ behind Valve's counter.
      **Recommendation, against both parser lines.** The dominated creep has not
      earned a wave: it is correctness with no report effect, and this file
      already deferred it once for exactly that reason. The pull/camp family is
      the only one that could teach something, and the probe that would justify
      it has already run and come back empty on the consequence — the missing
      piece it named (camp state) is the expensive half, and its value is
      therefore a hypothesis, not a finding. Nothing in the four candidates
      above is a measured mechanism, while `probe:item-decisions` is.
      **ANSWERED 2026-08-09, in-chat: NO — the parser stops widening for
      now, deliberately.** The founder took the recommendation as written.
      This is a decision, not an omission: the four candidates stay listed
      above with their prices, and any of them reopens on evidence — a
      measured mechanism that needs one of those fields, not the bare fact
      that a hole exists. The dominated creep is closed as «priced, 0 report
      effect», not as «the last big hole». Session work moves to item
      purchases (the live ▶ RESUME HERE).
      What keeps the option alive at no cost: banked rows never expire, the
      public bands are redrawable, and `account:1088267496` loses only a few
      in-window rows per week. **Re-price before acting — do not quote these
      numbers later as current.**
      **REOPENED AND REVERSED THE SAME DAY, on evidence — and the reversal
      is the point rather than an embarrassment.** The NO was decided against
      four candidates, none of which had a measured mechanism behind it.
      Going to item purchases immediately produced a fifth that does:
      `DOTA_COMBATLOG_PURCHASE`. The clause above — «any of them reopens on
      evidence — a measured mechanism that needs one of those fields» — is
      exactly what fired, one step later.
      Why this one is not the other four: item purchases already cleared the
      banality gate; the vendor route to their comparison axis was then
      measured CLOSED (STRATZ parses 5 of 521 public matches, and no refetch
      can change it); and the own-history alternative was built and came back
      at chance. So the parser is not a preference here, it is the only
      remaining route. It also spends none of the scarce resource: **no
      re-parse of banked rows**, because the frame is a fresh public draw.
      Now specced as **SPEC-0042** (draft).

- [ ] **DECISION ×5 — SPEC-0038 (the salt-route probe)**, added 2026-08-04.
      **(a)** GC-account isolation: same IP/machine as the gaming account? The
      exposure here is **association**, not throughput. **(b) ANSWERED
      2026-08-05: the two-source default is ADOPTED** («гаразд, нехай поки
      буде так, як ти кажеш»). OpenDota stays primary everywhere it works
      (2 calls, no account risk); the GC is used **only** for matches it
      reports as `has_gcdata: false` and therefore cannot serve at all.
      Recorded with the reasoning, because the reasoning is the load-bearing
      part: OpenDota is not, and never was, our parser — in the replay path it
      mints the salt and nothing else, since we already assemble the CDN URL
      ourselves. So no amount of parser maturity displaces it; only the GC
      does. Keeping it is not a crutch but redundancy — dropping a free,
      zero-risk fallback to depend solely on a bannable account would trade a
      recoverable failure for an unrecoverable one (ADR-0013's dual track,
      applied to acquisition).
      **(c)** A replay term for the SPEC-0036 capacity formula — the probe
      proves sufficiency at operator scale (~12/day) and deliberately NOT at
      70-account scale (~180/day). **(d) After Stage B0: recompute
      `MAX_ENTITLED`.** `ingestFullHistory` re-pages the whole ranked history
      every drain run and the formula has no term for it — at ~1200 matches
      that is +16% weekly / +114% daily, moving the ceiling from 70 toward 33.
      **This number is in the operator console and a subscription is sold
      against it.** **(e)** Whose Steam account holds the Web API key (it is
      bound to an account and a registered domain).
- [ ] **`DOTA_COMBATLOG_GOLD` — MEASURED 2026-08-10, and the answer is YES:
      per-event gold is on the wire. What is NOT yet settled is which reason
      code, and that needs a per-EVENT join rather than the aggregate below.**
      `pnpm probe:gold-entry` (new), 1 OpenDota call + one ~56 MB transfer,
      match 8937870897, replay deleted after the run.
      **The census, and the shapes speak without decoding the enum:**
      `reason=13` — 2 360 entries, 51 distinct values, range **20..73**, sum
      86 923: exactly lane-creep-bounty shaped. `reason=14` — 1 014 entries,
      5..90, sum 32 599. `reason=12` — 610 entries, 40..681, sum 104 934.
      `reason=1` — 138 entries whose values sit near 4 294 967 295, i.e.
      NEGATIVE through an unsigned field: gold LOST (death/buyback). So the
      field carries recipient (`target_name`), amount (`value`), clock
      (`timestamp`) and a reason — everything a join needs.
      **The referee did not close it, and that is stated rather than rounded
      away.** The vendor's own `csEvents` for the same match: **3 333 events,
      113 615 gold** (159 events carry no gold). Our `13 + 14` gives
      **3 374 / 119 522** — 1.2% off on count and 5.2% on sum. Suggestive, not
      a match. Denies (STRATZ does not count them), neutrals, couriers and
      buildings can each move it in either direction, so the code cannot be
      named from totals.
      **The per-event join RAN 2026-08-10 and FAILED — a real negative, and it
      repeats a failure this repo has already met once.** `--dump-gold` now
      prints one row per GOLD entry; the probe matches them against the
      vendor's 3 174 gold-carrying `csEvents` for the same match. Recipient
      deliberately blind (the log names heroes `npc_dota_hero_*`, the vendor by
      id, and this repo has no committed translation — writing one by hand is
      the table ADR-0015 bans). Results, swept rather than picked:
      **reason=13 reproduces the vendor's exact amount on 1.9% of events at
      ±0.5 s, 3.9% at ±1 s, 8.8% at ±2 s** — with 918–1 855 payouts landing
      inside those windows, which is chance.
      **A clock offset does not rescue it.** SPEC-0037 §E measured that the two
      sources do not share a zero, so the offset was SWEPT over ±150 s: the
      landscape is **flat** — best 4.3% at +113 s against 4.1% at +92 s and
      4.0% at +150 s. A real offset produces a spike, not a plateau.
      **What this is, precisely:** gold is on the wire per event, and a payout
      still cannot be attributed to a specific creep kill by clock and amount.
      That is the SAME wall §F hit, and §F's answer is the one left here too —
      align by **ORDER per hero**, not by clock. That needs the recipient
      resolved, which the parser can already do off the replay's own entity
      classes (`heroIDByName`, `creeps.go:422`) and which the dump does not yet
      emit. Cheap in code, one more replay in cost.
      **An earlier instrument was thrown away rather than trusted**, and it is
      worth recording: the first attempt DERIVED the hero pairing by clock
      coincidence and mapped nearly every hero onto `drow_ranger`, because
      unnormalised «hits» reward whichever name has the most payouts. It was
      producing an answer, and the answer was noise.
      **Consequence for the queue item below, now decided rather than leaning:**
      `mapReplayDerived` maps creep COUNTS with `gold` OMITTED. The
      `alliedFarm` lower-bound machinery already handles that shape, and
      carrying a gold number this join cannot justify would be the fabricated
      number the wave before last spent a commit removing.
      _(The original entry, kept because it is the reasoning that earned the
      measurement:)_
      **Raised by the founder 2026-08-10, and the repo already half knew.** His
      argument was not a hunch: «GPM же якось рахується; не вірю, що
      винагорода за конкретного кріпа ніде не записана». Checked against the
      wire, and he is right that the search was too narrow — `units.go:126-142`
      already records it: `gold_reason`/`xp_reason` are 0 on EVERY death entry,
      because **gold and XP travel as their own entry types**. The thread was
      never pulled, because the measured fact about `value` on a DEATH entry
      (equals the vendor's gold on 1.1% of 1,415 events) was being carried as
      if it settled the whole question. That is SPEC-0033's H2 mistake again: a
      hypothesis space narrowed at the start.
      **The measurement, with its method already fixed:** a `DOTA_COMBATLOG_GOLD`
      entry carries `target_name` (who), `value` (how much), `timestamp` (when)
      and `gold_reason` (an opaque int — the enum is NOT in manta's vendored
      protos). Decoding the reason is NOT required: align payouts with the creep
      deaths we already collect on (time, recipient) and check the amount.
      **And unlike npcId this one has a referee** — 347 matches carry BOTH our
      stream and the vendor's `csEvents` with gold, so a candidate join is
      validated against tens of thousands of events instead of argued.
      **Cost: 0 if it rides the next acquisition wave** (founder decision
      2026-08-10: queue it, do not spend a download now — `data/replays/` is
      empty, so measuring today costs 2 OpenDota calls + ~56 MB for one match).
      **What it would unlock:** `alliedFarm.gold` stops being vendor-only, and
      any future item/economy finding gets a payer rather than a count.
- [ ] **Map the parser's creep stream into `csEvents` — UNBLOCKED as of
      2026-08-10, and the founder asked explicitly that it not get lost.**
      `mapReplayDerived` (`replayDerived.ts:338-369`) emits ONLY `positions`;
      the banked `creepDeaths` sit in the row unread. That was deliberate — until
      the fabricated-zero fix landed, feeding them into `csEvents` would have
      produced exactly the 288 fabricated zeros. **The fix landed (`eb8df8d`),
      so the hold is spent**: the stream can now be mapped with `gold` omitted
      per event, and `findSpaceCreationRuns` will report creep COUNTS with no
      gold clause instead of staying silent.
      Do not do it in the same wave as the `DOTA_COMBATLOG_GOLD` measurement
      above without deciding the order: if gold turns out to be joinable, the
      mapper should carry gold from the start rather than ship an omission and
      then remove it.
- [ ] **M3 demo-lobby questions (5 queued; the ~5 custom-game-lab trigger
      is REACHED as of 2026-08-13 — ADR-0015 addendum. THE CALL WAS MADE
      2026-08-16: ADR-0021 + SPEC-0074 — the five questions below are the
      scripted lab's FIRST BATTERY, and this entry closes when that battery's
      first run ingests. A manual lobby run remains a legal fallback if the
      founder wants any answer sooner):** the two tower-aggro claims from the curriculum
      topic + the Assassinate LoS claim from the batch-2 Sniper rotation
      card (added at the 2026-08-03 sitting) + **the TP-scroll grant, added
      2026-08-10**: does the game hand a player a Town Portal Scroll on
      respawn (and does everyone hold one by default)? Raised by the founder
      at the combined walkthrough, and it is a lobby question precisely
      because our verified source cannot answer it — the datafeed carries the
      item's KV, while a respawn rule is game logic that is not in that file,
      and answering from memory is the unverified-community-table failure the
      SPEC-0035 ban exists against. Cheapest of the four: enter, die, look.
      It gates the same finding as the travel-boots defect, from a second
      angle — if scrolls arrive free, «bought zero» stops meaning a deficit
      no matter what the travel-boots share turns out to be. **The FIFTH,
      added at the 2026-08-13 sitting (SPEC-0058 block, the founder's own
      extension):** an illusion created by a Lotus-Orb-reflected cast
      (Grimstroke's Dark Portrait) — whose name does Valve write into
      `damage_source_name`? Our damage page mirrors that field, so the
      answer decides what the page shows; no datafeed can answer a
      runtime-ownership rule, and it settles by casting in a lobby and
      reading one combat-log entry. With five queued, the lab trigger is
      REACHED.
      **The founder states it as certain from play («це точно», 2026-08-10),
      and that is recorded as what it is: a strong prior, not the source of
      record.** ADR-0015 rule 5 assigns the existence of a SYSTEM to the patch
      notes' general section or a demo lobby, never to the datafeed and never
      to memory — and the precedent for insisting is his own: the tower-aggro
      claim he checked is stated WRONGLY by a resource that sounds
      authoritative, which is the evidence that rejected community sources in
      the first place. **So try the cheaper sanctioned route first:** Valve's
      official patch notes, general section, for the patch that introduced it.
      That is minutes at a keyboard against a lobby session, and it produces a
      citable predicate rather than a memory. The lobby stays as the fallback
      and as the way to learn the exact rule (on death or on respawn? only when
      holding none? does the free one occupy the dedicated slot?), which the
      notes may state loosely. **Nothing waits on this to STOP shipping** — the
      finding is already withdrawn — it is needed to decide whether the clean
      support cell may ever return.
      **[REFRAMED the same day, and the EXISTENCE half is now answered from our
      own data.]** `DOTA_COMBATLOG_ITEM` shows 56 of 56 zero-buyers teleporting
      anyway — 411 teleports on zero purchases — so scrolls demonstrably arrive
      unbought, repeatedly. The founder was right, and 160 hero-slots is a
      stronger warrant than one lobby observation would have been. **What
      survives is the RULE, and it now has a consumer:** on death or on
      respawn? only when holding none? one at a time, or does the free scroll
      sit in a dedicated slot? Rung 2 («died without a TP») is blocked on
      exactly that, because inventory is `bought + granted − used` and the
      surplus only bounds the middle term from below. Patch notes first,
      general section; the lobby second, for what the notes state loosely.
      This is no longer a question about whether to trust a claim — it is
      calibration of a mechanic we have already observed.
      **[The alternative was tested rather than argued away, 2026-08-10.]** The
      surplus had two explanations and the first write-up named one: (A) the
      game grants scrolls, or (B) our purchase stream under-logs them — and B
      would taint every item measurement, not one finding. Valve's notes came
      back INCONCLUSIVE, which is itself worth recording: 7.07 gives only a
      starting scroll, and 7.20 says «**You still must purchase Town Portal
      Scrolls from shops as usual**» — so as of 7.20 there was no grant, while
      the corpus at ~7.41 shows one, and the introducing patch was not found.
      So B was tested directly: `pnpm probe:tp-source`, 0 vendor calls, 347
      matches carrying BOTH our stream and the vendor's `stats.itemPurchases`,
      **3,470 hero-slots — identical TP counts on 97.3%, our totals 101.3% of
      the vendor's** (we see marginally MORE, and only 6 slots fall short with
      no pattern). **B is refuted; A stands with its alternative closed.** (The Reaper's Scythe dispute
      is NOT here — `6eeefb7` closed it from Valve's own datafeed, M2, in
      the founder's favour.) _Both procedures are WRITTEN —
      `docs/protocols/tower-aggro.md` (disputed А/Б) and
      `docs/protocols/assassinate-los.md`; handed to the founder at the
      sitting, the run is his homework. A tower run also stamps the topic's
      first real `verifiedBy.onPatch`._
- [x] **`/design consent` — GRANTED 2026-08-12** (founder, in-session; the
      grant prompt fired on the bridge's next call and `list_projects`
      answered). The design track is unblocked; the probe line in the UI/UX
      track below records what the same session seeded.
      _Original entry:_ two minutes, unblocks the whole design track
      (found 2026-08-04) — the MCP bridge refused every call until it ran.
- [ ] **`.env.example` — four SPEC-0036 vars, by hand** (the implementing
      session's tooling cannot write that path):
      `OPENDOTA_DAILY_CALL_BUDGET=3000`, `CAPTURE_DAILY_CALL_CAP=1500`,
      `CAPTURE_SCHEDULER=off`, `CAPTURE_SCHEDULER_UTC_HOUR=4`. Every default
      already lives in `env.ts` and is test-pinned, so nothing breaks without
      them — this is documentation for the next reader. Table in RUNBOOK §1b.
- [ ] **GO-TO-MARKET §§2–8 founder pass** (queued by the 2026-08-02 docs
      audit): the doc got a dated reality-check preamble and inline factual
      fixes (beta trigger superseded, Redis→Postgres, honest value prop,
      coaching-rate in §8, legal checklist narrowed to ToS), but ICP,
      pricing and channels are business judgment — review before the doc is
      shown to anyone external. Not urgent while the deploy is parked; can
      ride any sitting or an async read.
- [ ] **ADR-0013 friends-checkpoint is now OPEN (2026-07-31):** the named
      condition — "the first dead-map-death 'why' reports exist" — is met
      (SPEC-0028 fires on 21 corpus reports and on golden 8865035960).
      The recorded option: hand 2–3 rendered reports to Dota-playing
      friends, no deploy — one evening falsifies or supports "worth paying
      for" before more tier-3 buildout. Founder's call whether and when;
      recorded as available, not scheduled (he rejected "external eyes
      first", ADR-0013). _Wave 10 strengthens the material: 48 covered
      reports now also carry a rotation-death «why» (2026-08-01). Wave 11
      again: 45 covered reports now lead with a positional strength IMP
      cannot see — the exact differentiation claim a friend would be
      judging (2026-08-01)._ **Sitting 2026-08-03: asked directly —
      declined again («лишаємо відкритим»). Stays available-not-scheduled;
      revisit at the next milestone, do not re-ask before one.**
- [ ] **Free-tier capture — deferred BY the founder 2026-08-03 (SPEC-0036
      D-2, in-chat: «зараз не можу вирішити»):** does Free get playback
      capture — none, best-effort below paying priority, or a sign-up trial
      window? Deferral is safe by default: the SPEC-0036 plan set ships
      without `free`, and no entitlement row = no capture, so nothing is
      silently promised. Reopens naturally with the billing decision (GTM
      §10); any answer that adds capture load re-runs the SPEC-0036 §d
      capacity formula first. Small enough to ride any sitting or an
      in-chat call.

## UI-rework queue — batched work for Claude Design (rule of 2026-09-10)

A change to how a shipped screen LOOKS collects here instead of going
straight into a component. Batch it: one sitting takes the whole queue to the
canvas, draws every item on the artboard the screen was approved from, gets
the founder's ruling on the drawings, and only then reaches for code. Trigger
is the same as the Founder queue's: a wave boundary, or ≥3 items waiting.
Sessions APPEND here; they do not ask, and they do not "just fix it while I'm
in the file" — a screen redrawn one patch at a time drifts away from the
artboard it was approved from, one defensible edit at a time.

**Why this queue exists, measured.** «Ефекти» shipped on 2026-09-10 against a
canvas the founder had approved, and passed lint, typecheck, 3 400 tests and
a code review. He then opened it and found, in one look, five things that did
not match the drawing: the current tab was marked by ACCENT INK instead of the
canvas's white-ink-plus-accent-underline, the lens was ten named rows instead
of one line of ten portraits, the window and the unit were three stacked
blocks instead of one line, the pinned band read as a lighter box (a flat
`bg-void` patch inside a grained page), and the view's lead paragraph still
promised a section deleted the day before. Not one of those is catchable by a
test — no assertion in this repo can see `border-bottom: 2px`, and none should
try (`.claude/rules/frontend.md`). They are catchable by drawing them, which
costs a canvas edit instead of a build-review-ship-look-fix round trip.

**Where the canvas is.** `https://claude.ai/code/artifact/1b3fe3ad-f310-40ed-b13d-8224d3473b09`,
page «Ефекти — факти» (`Main.dc.html` desktop, `Mobile.dc.html` phone,
`Measured.dc.html` the width measurement); page «Форми, які порівнювали»
holds the four rejected detail forms; page «Концепти — на майбутнє» holds the
lesson layer that went to the `docs/PRODUCT.md` §7 horizon. **Standing
founder constraint, verbatim (2026-09-07):** «ПЕРЕД БУДЬ-ЯКИМ ПЕРЕСІВОМ
канвасу зроби `seed-canvas.mjs --extract <збережена сторінка> --to <ПОРОЖНЯ
тека>` і пересівай УСІМА файлами звідти. Пересів із чужих локальних файлів
зітре ThreePanels, OneTable і нотатку note-compare.» Read the artifact, extract
into a FRESH directory, edit there, re-seed with every file. An extract into a
directory that already holds files from an earlier run silently refuses and
leaves the older set in place — which is how a session can compare against a
canvas two versions old (happened 2026-09-10).

**FIRST SITTING CLEARED 2026-09-11, five items, all five ruled and shipped the
same day.** The queue worked exactly as it was written to: five drawings on the
canvas (page «Рев'ю верстки · 11.09», artboards `RevHeader` / `RevBand` /
`RevTabs` / `RevDetails`), variants side by side on the match's own numbers,
one letter back per item, then code. Nothing was built before it was drawn, and
two of the five came back DIFFERENT from anything drawn — which is the return
on drawing first.

- [x] **P1 · The match page's team header is not in the drawing at all.** →
      **B.** Result, kill score and duration on ONE line; the lineup as ONE row
      of portraits with no painted names (they stay accessible names). The
      ROOM keeps the comfortable block — `TeamLayerHeader` took a `density`
      parameter rather than a fork. Not taken from variant A: the match
      identity stays its own line rather than moving into the shell's rail.

- [x] **P1 · One pinned band, holding tabs + lens + window.** → **B.** The
      lens and the unit left `EffectMatrixSection` for `MatchLensContext`, a
      page-scoped provider on `MatchWindowContext`'s own precedent;
      `AppShell` gained a `pinned` slot inside its own sticky wrapper and a
      `subViews` row to share it with. «Шкода» and «Лікування» inherit the
      band built rather than as a task.

- [x] **P2 · The view tabs are six on screen and three in the drawing.** →
      Neither. He answered with a STRUCTURE the canvas had not proposed:
      «Табло|Звіт|Хронологія — це шапка матчу, Ефекти|Шкода|Лікування будуть
      всередині нового пункту шапки Подробиці». Four top entries, three inside
      «Подробиці». No route changed — the grouping is a fact about the nav,
      every matrix kept its address and `MATCH_VIEW_IDS` is untouched.

- [x] **P2 · The split table is missing a column and a row the drawing has.**
      → Neither variant: the WHOLE table came off the screen. «вся таблиця йде
      з екрана. код не видаляти, а просто прибрати ui. я просто не бачу
      цінності поки. можливо, як коучрейт суттєво підніметься, тоді буде
      видно». `abilityMatrixRelationSplit` stays in `packages/core` with its
      tests, as does `abilityMatrixStandings` from the day before; `C-9` was
      re-written a third time.

- [x] **P2 · Ability rows with no display name print a raw datafeed key.** →
      **C.** `humaniseAbilityKey` turns the key's own words into
      «Ogre Magi Frost Armor» and the raw key stays VISIBLE beneath it. It
      consults no table and invents no mapping — `displayNameForKey` still
      answers `undefined` for those keys, which is the point. The variant that
      named the hero and ability was drawn and then deleted before publishing:
      neither key is in any table we hold, and «it is probably a devoured
      creep» is an inference, not a measurement.

**QUEUED 2026-09-11, after Phase 7.1 closed. REASSIGNED the same day: these
are MINE, not his.**

Founder ruling 2026-09-11: «що мене дуже втомлює, так це постійні перевірки
щодо ui/ux… наразі ui — непоганий робочий варіант, який, звісно, обов'язково
буде дороблятись. в цьому і суть.» So these stop being questions put to him.
They are settled by whoever is next in the file — by looking, or by deciding
they do not matter enough to look — and they NEVER gate a phase. The original
framing below is left standing because its reasoning about why no test can
answer them is still correct; only the owner changed. They were written into `07.1-06.7`, then
carried into `07.1-07` Task 6, and have not been reported back across three
sittings. They land here rather than in a fourth plan for a reason that is not
impatience: **no test in this repository can answer them.** `apps/web` runs
jsdom, which implements no CSS layout — `scrollWidth`/`clientWidth`/
`offsetWidth` are hardcoded `0` regardless of styles
(`apps/web/scripts/detail-form-width/measure.mjs`'s own module comment). A plan
that keeps re-listing them is a plan that keeps promising an answer it has no
instrument for.

- [ ] **P1 · No sideways scroll at 1600, 1280 and 390** on the three detail
      views. The page body must not scroll horizontally; a wide table scrolls
      inside its own `overflow-x-auto`. The measurement that made the panels
      STACK rather than sit side by side is re-runnable —
      `node apps/web/scripts/detail-form-width/measure.mjs` — but it reads a
      hand-built harness, not the app, and it was written for «Ефекти»'s rows.
      «Шкода» (57–76 rows) and «Лікування» (33–39) are both SMALLER than the
      145 it was calibrated on, so the expectation is that they fit with room
      to spare. Expectation, not measurement: that is what this item is for.
- [ ] **P1 · The pinned band holds while a longer table scrolls.** One
      `position: sticky` box carries the detail tabs, the lens and the window
      (founder ruling 2026-09-11). Two sticky rows at one offset land on top
      of each other, which is why it is one box — and why it is worth one look
      per screen rather than none.
- [ ] **P2 · «Автоатака» and «Відновлення» read as rows, not as gaps.** Both
      are OUR constants (`PLAIN_ATTACK`, `PLAIN_HEAL`) and both are the
      biggest single line on most heroes: 34–57% of damage entries and
      2,179–2,962 heal entries per match. Their labels and their
      no-datafeed-key behaviour are tested; how they READ next to named
      abilities is not testable and is the question.

## P1 — deploy-coupled (nothing here is runnable before the deploy)

Everything else that lived here shipped on 2026-07-28. The
`MIN_WINRATE_GAP` decision moved to the Founder queue on 2026-07-30 — it
waits on the founder, not on the deploy; the full measurement lives in its
entry there and in the 2026-07-29 sweep.

- [ ] **[lands WITH the deploy PR] `data/mechanics-snapshot.json` must ship
      inside the artifact** — since SPEC-0070 the LIVE report path loads it at
      module init (`corpus/activatableItems.ts`), so a deploy that omits
      `data/` now crashes the api at startup instead of failing one CLI
      (review note, 2026-08-15). A deploy checklist line, not a code change.
- [ ] **[lands WITH the deploy PR] Per-IP rate limit on
      `/api/auth/steam/return`** (SPEC-0012 open item). Every local gate on
      that route is attacker-writable, so cheap-reject makes a hostile
      request cheap for STEAM, not for us. The nonce is bounded and indexed
      and both stores prune, so it is no longer a memory-exhaustion path —
      what remains is an unauthenticated route that can be made to POST
      outward. Belongs with the deploy, where a proxy does it properly
      (ADR-0007 defers the general case).

## P2 — when it hurts / Phase 2 seeds

**Execution order (founder decision 2026-07-28).** P2 runs now, ahead of the
P0 deploy. Work goes in waves of at most **two** concurrent tracks — a git
worktree plus `develop`, or two worktrees with `develop` idle. Never three:
setup is ~20 min + a database clone per tree, and concurrency of one has
already twice filled the walkthrough queue to its batch threshold.

Two invariants hold the schedule together, and each exists because of
specific files that two tracks would otherwise edit at once:

- **One owner per wave for `packages/core/src/i18n/detectors.ts` AND
  `packages/core/src/analysis/detectors.ts`.** A new detector edits the i18n
  file in three places (interface, `en`, `uk`), and git will happily merge two
  worktrees into a file where `en` has key X and `uk` has key Y. The
  `Record<Locale, DetectorMessages>` at the tail usually turns that into a
  compile error — but a design that relies on a compile error to do its job is
  how a wrong-language string reaches production. _[2026-08-04: the analysis
  half was added when the track-v2 plan found the invariant naming the file
  that is NOT contended. In this queue exactly one line (v2.3) touches
  `i18n/detectors.ts`, while `analysis/detectors.ts` — ~1300 lines — is edited
  by v2.3 (insight id, `DetectorContext` field, `DETECTORS`,
  `CONTEXT_INSIGHT_IDS`) and by v2.5 (three exported id constants replacing
  five inline literals). An invariant that binds nothing is worse than none:
  it reads as coverage.]_
- **One migration-bearing item per wave.** `apps/api/drizzle/meta/_journal.json`
  is an append-only array; two trees both appending `idx: 9` conflict
  textually, and a mis-resolution ships a migration that silently never runs.

| Wave | Track A                                                                    | Track B                    |
| ---- | -------------------------------------------------------------------------- | -------------------------- |
| 0    | `develop` alone: corrections, number stubs, RUNBOOK §7, hook fix           | —                          |
| 1    | ADR-0012 + withdrawals + STRATZ introspection probe                        | matchup cards              |
| 2    | SPEC-0024 CS series (farm flatline, lane-opponent diff)                    | ADR-0013 replay recon      |
| 3    | SPEC-0025 ward timing + sentries                                           | curriculum (+ hash router) |
| 4    | SPEC-0019 rotation facts v0 ✅                                             | SPEC-0017 focus catalog ✅ |
| 5    | SPEC-0022 query v2 + refetch ✅                                            | patch-aware content        |
| 6    | SPEC-0026 playback capture — `develop` alone (the wave's one migration) ✅ | —                          |
| 7    | playback mapping at the edge (`mapStratzPlayback` + core types) ✅         | —                          |
| 8    | SPEC-0021 decision freeze-frames ✅                                        | —                          |
| 9    | SPEC-0028 dead-map-death detector — first assertive tier-3 ✅              | —                          |
| 10   | SPEC-0029 rotation-death + map regions ✅                                  | —                          |
| 11   | SPEC-0030 space creation (the WK case fires twice) ✅                      | —                          |
| 12   | SPEC-0018 player's story — cheap half ✅                                   | —                          |
| 13   | ADR-0011 + SPEC-0031 structured findings, render-at-display ✅             | —                          |

**The table is CLOSED (2026-08-02).** Wave 13 was its last row; every wave
shipped. It stays as history — the two invariants above still bind any future
wave. _[2026-08-03: the standing candidates that used to live in this
paragraph as prose are now the **tier-3 track v2** below, each with a draft
spec — they were untracked checkbox-less lines, which this file's own rule
calls a bug.]_ [filler] items stay safe for any session; [deploy] items wake
with the deploy.

### Tier-3 track v2 (specs drafted 2026-08-03, the Fable→Sonnet handoff week)

The founder's remaining strong-model week went into SPECS so the next
sessions — on weaker models — implement mechanically (see
`docs/WORKFLOW.md` §Model capacity: spec ambiguity = STOP + Founder queue,
never improvisation). Order is riskiest-last on purpose: the small probes
build the evidence the bigger work consumes. **All four specs were approved
at the 2026-08-03 sitting (SPEC-0034 branch: ship) — every line below is
unblocked**; the old-table invariants (one owner per wave for BOTH
`detectors.ts` files; one migration-bearing item per wave) carry over.

**Facts already established, so no session re-derives them** (track-v2
planning pass, 2026-08-04 — each was verified against this repo, not inferred):

| Question                              | Answer                                                                                                                                                                                                                                           |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Where a committed probe report lives  | The SPEC-0033 form: `## Probe report — … (date)` APPENDED at the end of the spec. `## What the probe measured first` is reserved for pre-spec probes (0028/0029/0030) — do not mint a third heading.                                             |
| `CatalogId` for the SPEC-0032 block   | `packages/core/src/domain/renderRef.ts:9` is a closed union of four; `CATALOGS` in `analysis/render.ts:44-51` is the single map. Adding `"story"` to both is two mechanical edits — it is the spec-conforming move, not a redesign.              |
| eval case 8901170402                  | EXISTS. Jakiro pos5, exactly ONE laning death ⇒ `laningDeaths` returns `undefined` (`detectors.ts:213`); `laningLastHits`/`laneCsDiff` are role-gated to cores. So a C1 story with ZERO evidence is a real case, not a hypothetical.             |
| `networthPerMinute`                   | Cached (`queries.ts:214`), present for 10/10 players in every frozen payload. The TEAM diff is derivable: 0 mismatches against `radiantNetworthLeads[t+1]` across all 55 minutes of 8900951296, max gap 14 521 at minute 54.                     |
| coaching-rate vs `kind:"observation"` | Structurally excluded — `reportCandidates.ts:110` counts only `i.kind === "coaching"`; no threshold, no reclassification path. But `apps/api/src/scripts/` holds no test file, so the downstream half of that guarantee is structural, unpinned. |
| 12 stories / 13 cases                 | 13 `.case.json`, exactly one (`8678912769`) carries no `playerStory` — that is the free «no story ⇒ no block» regression case, not a gap.                                                                                                        |

**RE-ORDERED 2026-08-04, founder call: the parser track (SPEC-0037) runs
BEFORE v2.2–v2.6.** Not because v2 got less valuable — because of
perishability. Every line in this table reads data already banked
(`match_playback`, eval cases) and will still be readable next month; replays
expire in under ~57 days and cannot be re-requested, so the acquisition half
is the only thing here on a clock. The table below keeps its order for when
the track resumes; v2.1 is done either way.

**A founder sitting sits between v2.2 and v2.3, and it is load-bearing.**
SPEC-0034 §Stage A leaves three things undetermined that Stage B needs, so
Stage A raises them rather than improvising (§Model capacity). v2.3 is
startable only once the answers are recorded in SPEC-0034 as
`_[founder 2026-08-XX: …]_` — Stage A landing is necessary and not sufficient.

| #    | Work                                                                                                                          | Spec      | Sized for                  |
| ---- | ----------------------------------------------------------------------------------------------------------------------------- | --------- | -------------------------- |
| v2.1 | npcId probe (H0 index-or-identity first)                                                                                      | SPEC-0035 | one session                |
| v2.2 | Mirror Stage A — region-model re-measurement                                                                                  | SPEC-0034 | one session                |
| —    | **Founder sitting** — clears the queue and answers Stage A's three; without it v2.3 commits nothing                           | —         | one sitting                |
| v2.3 | Mirror Stage B — `macro.gifted-space` observation (the founder's «ship» branch, answered at approval)                         | SPEC-0034 | one session                |
| v2.4 | Story-claim engagement wave E1 (classifier + C7 + C3)                                                                         | SPEC-0032 | one session                |
| v2.5 | Wave E2 (C1 lane-verdict) — **SHIPPED 2026-08-11**                                                                            | SPEC-0032 | one session                |
| v2.6 | Wave E3 (C4 space + C6 closeness) — **SHIPPED 2026-08-11, SPEC-0032 CLOSED**                                                  | SPEC-0032 | one session                |
| —    | Go/manta parser probe — OUTSIDE the queue, trigger-gated (ADR-0013 §8: fires when fields or coverage bite a shipped detector) | SPEC-0033 | two sessions when it fires |

- [ ] **Split `no-deaths` into distinguishable coverage values** (founder
      objection at the 2026-08-10 walkthrough: «АБО бракує позицій» заплутує).
      The note is disjunctive because ONE value reaches the UI, but the server
      knows which branch fired — they are different lines of code
      (`freezeFrameService.ts:59` empty `deathTimes` vs `:68` no frames built,
      and inside the builder: fewer than ten players, viewer absent, a missing
      position sample at frame time). So today's honesty is bought with COPY
      where it should be bought with a TYPE. Splitting lets the common case say
      something plain and leaves the disjunction only where it is true. Already
      listed in SPEC-0021 §Non-goals as deferred — it now has a reason and a
      requester.
- [ ] **The dominated creep — PRICED AND NOT RECOMMENDED, 2026-08-09.** It is
      one of the four rows in the Founder-queue decision «does the parser get
      another extraction, and which?»; take the answer there rather than here,
      and note the two numbers that item adds: the change is 6 Go files + 4 TS +
      `contract.json`, and it affects **0 reports**. The stale «▶ RESUME HERE»
      marker this line used to carry was removed — the live pointer is item
      purchases.
      _[2026-08-06: the four non-helm rows were checked as this item asks.
      Two Wraith Kings, Axe and Grimstroke are NOT one cause. Match
      8845485881's Wraith King has an EMPTY `ownedUnits` and is still 75
      behind with every kill by the hero — no summon explains it. Match
      8871324711's Wraith King owns **183 dominated neutral creeps**, which
      IS the helm on a hero the item assumed was not one. Axe carries 24
      `necrowarrior` entities. So the helm hypothesis is wider than the item
      states, and at least one row needs a different explanation entirely.]_ Of 1259 hero-matches, **10** are still
      25+ last hits behind Valve's counter (was 76). Six of the ten heroes
      **have no summons at all**: Vengeful Spirit 26 vs 321, Spirit Breaker 267
      vs 470, Jakiro 33 vs 218, Bane 10 vs 129, Snapfire 11 vs 128, Witch Doctor
      25 vs 109. A support with 321 last hits is not farming with their own
      hands — that is Helm of the Overlord, i.e. role (c) of the neutral-creep
      answer.
      **Why the census cannot follow it today, stated so the fix is not
      guessed at:** a dominated `npc_dota_neutral_*` is written in the combat
      log exactly like a wild one, and its ownership CHANGES mid-match while
      `ownershipCollector` collapses ownership with no clock. So the fix is a
      TIME-AWARE owner, not another name table — and the decisive measurement
      (a census of every DEATH attacker, not just hero-flagged ones) is still
      not done.
      **Cheap to check first:** the two Wraith Kings, Axe and Grimstroke in that
      list of ten are NOT the helm hypothesis and may be a second cause. Four
      rows, already banked, 0 vendor calls.
      **The SIZE of the shrug bucket this feeds, measured 2026-08-22
      (Phase 1.2 Plan 04, `pnpm damage:summary` on 6 banked matches, 0
      vendor calls — the figure `01.2-RESEARCH.md` Assumption A4 recorded
      as missing):** pooled, **7.05% of total match damage is
      unattributed** (610,221 / 8,650,094), and **26.93% of THAT bucket
      (164,320 / 610,221) is the `npc_dota_neutral_*` dominated-creep
      proxy** `heroNamesFromStream` drops as `contested` — roughly a
      quarter of the shrug, not the whole of it; the remainder is lane
      creeps, towers, Roshan and other units Valve itself never assigns an
      owner, which stay unattributed regardless of this row's fix. The
      report's WORDING for this bucket is already fixed (Plan 04, `0d10619`
      — states what we do not know instead of implying Valve is at fault);
      the TIME-AWARE ownership extraction this row describes is what would
      still shrink the number itself.
- [ ] **Dealt-vs-mitigated — DEFERRED to its own spec after Phase 1.2
      closes (founder decision, 2026-08-22, Plan 04 Task 3).**
      `m_flPhysicalArmorValue` and `m_flMagicalResistanceValue` are both
      present in `docs/generated/replay-schema.json`, on the hero-entity
      block neighbouring `m_flMana`/`m_flMaxMana`, and
      `grep -rn "PhysicalArmorValue|MagicalResistanceValue" services/replay-parser --include="*.go"`
      returns zero hits — the parser does not read them today. The work is
      Tier-A-shaped: the same `heroTrack`/`onHero`/`maybeEmit` pattern
      Phase 1.1 used twice already (health/mana; level/XP/ability-points/
      facet-key), priced roughly as "two more fields on the per-second
      stream that already exists" — not a no-analog problem. **The forward
      cost of deferring, stated plainly:** the `.dem` retention window is
      longer than 14 days and shorter than 57 (ADR-0013, measured HTTP 200
      at 1d/14d, 502 at 57d) and backfill is impossible once a replay
      leaves it — every match acquired between now and a later build is
      banked without these two fields, permanently, and cannot be
      re-requested. The 16 `.dem` files currently on disk are NOT at risk:
      they re-parse for free at 0 vendor calls via
      `pnpm replay:reparse-local` whenever the spec lands, backwards-
      compatibly. The founder chose `defer` on the recommendation's own
      reasoning: keeping Phase 1.2 at three workstreams (two Tier-0 fixes,
      one route verdict, one IA rebuild) rather than a fourth, not because
      the parser work is hard. _[`01.2-04-SUMMARY.md` § Task 3.]_
- [ ] **NEW, and it may outrank the summons hole — the parser can name a
      hero's KILLER, including when the killer is not a hero.** Measured
      2026-08-05 (SPEC-0037 «Neutral-creep report»): every DEATH entry whose
      target is a hero names its attacker, with `is_attacker_hero` and
      `attacker_team`. One match had a hero killed by a **team-2
      `npc_dota_neutral_mud_golem`** (Enchantress's dominated creep) and two by
      team-3 Wraith King skeletons.
      **Why this is not just another stream.** `DeathEvent.killerHeroId`
      (SPEC-0005 §1) is ABSENT for such a death, so `attributeDeaths` cannot
      tell «killed by the jungle» from «killer unknown» and stays silent — and
      no vendor can fix it: STRATZ playback carries
      `deathTimeRemainingSeconds` on position samples and no death events at
      all. The founder's own framing is the product argument: a neutral creep
      has actives and auras, and dying to one is a different lesson from dying
      to a hero. It also feeds SPEC-0005 §4's modal-killer-role patterns, which
      today drop every non-hero death on the floor.
      **Needs a spec** (new stream + a new coaching input), not an amendment.
      Cheap in the parser — same combat-log pass, the `IsTargetHero` branch the
      collector already skips.
- [ ] **OPEN QUESTION — does a kill by a WILD neutral pay anybody?** Founder,
      2026-08-05: «не знаю за досвід, але золото не дається». It changes what a
      finding may say, so it cannot be left as folklore. **Not answerable from
      the death entry:** `gold_reason`/`xp_reason` are 0 on every one, hero
      kills included (measured) — gold and XP travel as their own combat-log
      entry types, whose reason codes are opaque ints (this match: GOLD reasons
      0,1,6,11–17,20–22; XP 0,1,2,4,7,8) and whose enum is **not** in manta's
      vendored protos. Naming them from memory is the unverified community
      table SPEC-0035's ban exists against. Settling it needs the §F treatment:
      correlate a payout entry with the death that precedes it, over enough
      matches for the mapping to be unanimous.
- [ ] **DECISION — should a GDPR export carry the raw ten-player positional
      trace?** Founder, 2026-08-05: "ну і нехай — я можу завантажити реплей у
      клієнті доти і подивитись будь-кого, навіть його очима". The fact is
      right; what follows from it is the open question.
      **Today's line, which is narrower than it sounds:** the export DOES
      include facts about opponents via the `matches` projection — their
      heroes, their last hits, what they did. Excluded is only
      `match_playback` / `match_replay_derived`, the raw positions-over-time
      for all ten. So the rule is "not the raw trace", not "nothing about
      others".
      **The argument for keeping it excluded** is not that the facts are
      secret — they are not. It is that a replay in the Dota client expires in
      under 57 days, needs the client, is not indexed and is not keyed to an
      identity in anyone's database, while an export is a structured file we
      compile and hand over under a legal obligation and which then lives
      forever. Same facts, different processing; GDPR regulates the
      processing. Art. 20 also says portability must not adversely affect the
      rights of others.
      **Nothing about analysis depends on this** — the data stays retained
      either way, which is what makes opponents-as-teaching-material possible.
      Whichever way it goes, it lands in `docs/PRIVACY.md` as a stated
      decision rather than as a default nobody chose.
- [ ] **[candidate, needs a spec] Learn the player from what the OPPONENTS
      did** (founder, 2026-08-05). His framing: if the enemy played well,
      that skill is teachable material — the data is public and anyone can
      watch that game.
      **The line, in his words (2026-08-05), and it is sharper than the one
      this entry originally carried:** what is off-limits is _other users'
      results from using our service_ — their reports, focuses, insights;
      those belong to them and no other user sees them. The MATCH is not our
      product, it is an event, and what ten people did inside it is analysis
      material. That is exactly how the schema already splits: `reports`,
      `focus_selections` and `events` are per-account and erased with the
      account, while `matches`, `match_playback` and `match_replay_derived`
      are keyed by match and retained.
      **Not blocked, and partly already built**: analysis already spans all
      ten players (`MatchPlayback.players` is the whole payload; detectors
      read `enemyHeroIds` and the resolved `laneOpponent`), and the `high-mmr`
      etalon cohort exists precisely as "how stronger players play it"
      (SPEC-0004). Fair play is green — finished match, public data.
      **His worked example, kept because it is a mechanism and not a stat:**
      an enemy position 4 stacking the hard camp. The tell is an absence — the
      hero repeatedly leaves the lane and does NOT appear on any other lane —
      and it reads two ways at once: a warning to the player (nobody is
      rotating at you, they are farming), and a judgement on the enemy's play
      (either they kept the stacks or we took them). Both halves need camp
      state plus positions, i.e. the 🔴 tier that SPEC-0037 is the
      precondition for. Not reachable before the parser; reachable after it.
      **What is actually new** is narrower and worth a spec of its own: today
      the enemy appears as a COMPARISON (their CS, their hero), never as a
      CAUSE the player could have read. Tier-3 makes the causal version
      reachable — the enemy support's ward placement, the rotation that was
      visible before it landed — which is exactly a §1 mechanism source, the
      thing the coaching-rate floor is short of.
      **The one constraint to settle in that spec, and it is not privacy of
      the match:** a per-match observation about an opponent is one thing; a
      persistent COACHING PROFILE of a named person who never signed up is
      another product with another legal shape. The line belongs in the spec,
      before the first detector, not after.
- [ ] **[option, not scheduled] Multi-account GC pool — how we would scale
      replay throughput if one account is not enough** (founder, 2026-08-05:
      "запиши у можливий план"). Recorded because the honest state is that
      **we do not know how many replays we can pull**: `steamgc` is capped at
      12/day, and that 12 is **insurance, not a measurement** — our number,
      not Valve's, chosen above the probe's need and far below the folklore
      100/day, with the ceiling deliberately never measured because the price
      of measuring it is the asset itself.
      **Do not build this before the two numbers that decide it exist:**
      (1) measured wall-clock to download + parse one match, and (2) real
      matches/day across entitled accounts. Today's arithmetic points at the
      laptop, not the account: ~180 matches/day at 70 subscribers is ~10 GB/day
      of download and 180–360 MB/day of derived rows against a **20 GB total**
      budget that also holds the backups ⚠ Q4 named as the real consumer. A
      pool solves a bottleneck we have not shown we have.
      **The cheap move that comes first, and is not the same thing as probing
      the ceiling:** ratchet the cap upward with observed need — 12 → 20 → 30 —
      stopping at the first refusal or throttle. That approaches demand and
      retreats on a signal; a ceiling probe _seeks_ the limit and pays for
      finding it. Only if a single account is provably the binding constraint
      does the pool question open.
      **If it ever opens, it is an ADR, not a backlog line** (ADR-0006's
      Redis-trigger precedent): it is hard to reverse, Valve acts on patterns
      rather than accounts, association with the founder's own account is a
      live exposure (founder-queue item (a)), and it sits in tension with the
      M3 custom-game laboratory, which needs Valve's goodwill. Fair play is
      NOT the objection — everything here stays post-match.
      **And it scales quantity, while the thesis is quality:** more accounts
      buy more of the same replays. Differentiation comes from what one replay
      yields — SPEC-0037 §E/§F and the 🔴 tier (creep waves, camps, fog).

### UI/UX + productization track (founder direction, 2026-08-03 sitting close)

Ordered by the founder at the sitting close: strong UI/UX developed in
parallel via Claude Design (the MCP bridge to Design exists in sessions —
projects, files, previews, comments), where he intends to prototype feature
ideas himself. Design drafts ideas; `packages/ui` stays the source of truth.

- [ ] **[founder's SECOND dictated defect list — 2026-08-22; head row 8 ⑦]
      He opened the live app for the first time in 25 days and dictated a
      four-tier list.** Measured the same day: `sessions` holds 2 rows,
      newest 2026-07-28. Screenshots kept at `screens/1.png` (match list)
      and `screens/2.png` (chronology of the Anti-Mage loss, match
      8958140383). **OWNERSHIP, so no reader has to guess: Tiers 0 and 1
      are owned by `.planning/ROADMAP.md` Phase 1.2 «The Report Worth
      Returning To» (inserted the same day). Tier 2 is EXPLICITLY out of
      that phase's scope — Phase 1.2 names it out in its own «Explicitly
      OUT of scope» clause — so THIS ROW IS THE ONLY HOME the shell
      defects have. Tier 3 he deferred himself.**
      **▍TIER 0 — trust defects: the report is WRONG (Phase 1.2 criterion
      1).** ⓐ The Undying win, «явний провал у аналізі» — **CLOSED
      2026-08-23 by measurement, then withdrawal, see Done** (Plan 03:
      `pnpm probe:laning-trade` against `docs/specs/0082-laning-trade-context.md`'s
      frozen bar, commits `01b89da`/`9af9759`/`d66904b`). The third hit of
      the trade-blindness class, closed the same `945feda` shape the
      second hit (`laning.deaths`) already used, now applied to the
      laning-economy cs@10 verdict — the CLASS, not one hero.
      ⓑ «12:11 Tinker — від Tinker» — **CLOSED 2026-08-22, see Done**
      (Plan 01 self-attribution arm `55b5c18`; Plan 02 measured the
      length-mismatch half and REFUSED it under its own pre-registered
      necessity floor, `bff0d46`/`7c76994`, filed `gated` in
      `docs/ANALYSIS-ROUTES.md` — reopens on ordinary corpus growth, no new
      spec needed). The two populations this line used to conflate (Tinker
      field-shape, Meepo attribution) are separated; the field-shape half
      is fully closed, the length-mismatch residual is deliberately left
      open and pinned rather than hidden (`teamChronology.test.ts`).
      ⓒ «Повні дані по цьому матчу / Джерело даних віддало всі
      відстежувані метрики цього матчу» occupying a lesson's place —
      **CLOSED 2026-08-22, see Done** (Plan 04, `cabb9dc`): renders in its
      own bare `Callout`, keyed on its own presence, never inside the
      lesson list.
      **▍TIER 1 — report architecture (Phase 1.2 criteria 2–5).** **His
      ruling: REBUILD the architecture**, chosen over targeted fixes with
      the ~5× cost difference stated to him. «все навалено на кучу,
      неінформативно». His general verdict on topic-shaped lessons: «вже
      на цьому прикладі ламається корисність минулого підходу з топіками
      уроків — вони про щось говорять, але ні про що конкретно, неясно, що
      і які знання це дасть». Broken in-report navigation: the expander
      opens only when clicked in the nav, and **opens at the END of the
      page** — «треба гортати; неочевидний і неінтуїтивний ux». **The
      rebuild itself, the piled-up hierarchy and the broken navigation —
      CLOSED 2026-08-23, see Done** (Plan 05's `docs/specs/0083-report-information-architecture.md`,
      frozen `e96469f`, approved AGAINST the existing Claude Design
      artifacts before any component was rewritten; Plan 06 rebuilt
      `ReportView.tsx` into six labelled bands with expand-in-place
      `<details>` findings and a route-identity scroll reset, `9447b94`/`5ccdfaa`).
      Browser back/forward is a NAMED, NOT SILENT residual —
      **NEW OPEN LINE, 2026-08-23** (`01.2-06-SUMMARY.md`/SPEC-0083 §
      Non-goals): `useScrollResetOnRoute` resets on a route-IDENTITY change
      only; a browser history POP already restores its own prior scroll
      position, and distinguishing a push from a pop needs a `popstate`
      listener this complaint did not justify building yet.
      **Mobile-first stays UNMET and the founder accepted it as a gap,
      2026-08-23 («05 - прогалина») — with a ROUTE he opened in the same
      breath.** SPEC-0083 § Non-goals concedes the one shipped phone
      accommodation (the stat strip `grid-cols-2 sm:grid-cols-4`) is an
      honest INTERIM, «never a claim that mobile-first is satisfied»; his
      own 2026-08-22 ruling is «це різні дизайни, а не різні брекпойнти».
      The route: **drive Claude Design remotely from Claude Code.**
      MEASURED in that session rather than assumed — the `claude-design`
      MCP bridge carries read (`list_files`/`read_file`, used to pull
      `ux-audit.md` and the Screens `README.md`), write (`write_files`,
      `copy_files` server-side past the 256 KiB read cap, `delete_files`),
      `render_preview` (a short-lived serve URL a headless browser can
      screenshot at phone width — so a phone artboard can be VERIFIED, not
      argued about) and the comment round-trip (`list_comments`,
      `ack_comments`, closing the loop the Screens README still describes
      as manual «Send to Claude»). This makes the phone layout drawable in
      the canonical «DotaCoach — Screens» project instead of generated
      fresh a THIRD time, which is the outcome the ROADMAP tells this
      phase to avoid. **⚠ Operational limit, measured not assumed: the
      bridge was present in the orchestrator session and ABSENT in the
      `01.2-05` subagent, which said so and fell back to the in-repo
      transcription — a fallback that cost a hand-correction when its
      «stale label» reading of the design/product divergence turned out to
      be three dead or renamed views. Design work against the canonical
      artifacts must be driven from the MAIN session, never delegated.**
      Vocabulary: «розгортка» — «неочевидний термін, треба змінити» → his
      instruction is to take «Подробиці» from Dota Plus — **CLOSED
      2026-08-22, see Done** (Plan 04, `0d10619`; route id, `MatchViewId`
      union and URL grammar byte-identical). Damage parity: the report
      says only «Шкода, яку Valve не зараховує жодному герою», while «в
      dota plus все розкладається, і тип шкоди і навіть вплив
      задомінованих крипів (ми ж говоримо не тільки про нанесену шкоду)».
      **⚠ This ask PARTIALLY collided with a logged corpse, and that
      changed 2026-08-23.** `docs/DATA-VERDICTS.md` records both
      damage-type enums as opaque after a pre-registered decode
      (98.00%/97.38% vs a 99% bar, SPEC-0056, 2026-08-13) — ~~so the
      damage-TYPE half of the parity is blocked on a decode that already
      died~~ **REOPENED by founder ruling 2026-08-23** (`01.2-05-SUMMARY.md`
      § Handoff): SPEC-0056 is a failed INSTRUMENT at a bar that still
      stands (referee 1: 98.00%/97.38%, one point short — not a rout), not
      a closed topic. **Reopening needs a referee that is NOT a subset of
      «attacks»** (`docs/ANALYSIS-ROUTES.md:262`), entry point
      `pnpm probe:damage-enum` §1 / `--census-combatlog`
      (`docs/ANALYSIS-ROUTES.md:171`), with a `<57-day` disk deadline — its
      own future spec and plan, scheduled by the orchestrator, not yet
      created; it stays OUT of SPEC-0083's own scope. The dominated-creep
      half — wording **CLOSED 2026-08-22, see Done** (Plan 04, `0d10619`:
      states what we do not know instead of implying Valve is at fault,
      measured 7.05% of pooled damage unattributed, 26.93% of that the
      dominated-creep proxy) — the TIME-AWARE ownership fix itself is
      still unbuilt; see the `ownershipCollector` paragraph below. **Mobile
      ruling: mobile matters, mobile-first** — «звіт після гри часто
      читають з телефона… це різні дизайни, а не різні брекпойнти» — plus
      «якщо буде успіх, треба буде робити і мобільний додаток — ios і
      android, і скоріше за все це буде react native». **PARTIALLY
      addressed, 2026-08-23 (REPORT-05 stays Pending):** the report's
      presentational pieces (`InsightCard`, `VerdictBand`, `FindingsBand`,
      `StatStrip`) now live in `packages/ui`, platform-neutral, per the
      founder's `full` scope choice at Plan 07 Task 1 — but the genuine
      phone-first VISUAL pass stays undesigned beyond the stat strip's one
      `grid-cols-2 sm:grid-cols-4` breakpoint fallback, which SPEC-0083
      itself names an honest INTERIM, never a claim that mobile-first is
      satisfied. **Хронологія is the ONE thing he praised** — «сама
      задумка мені подобається, треба тільки довести аналіз матчів до
      ідеалу» — so it survives the rebuild; only its analysis improves —
      **confirmed intact end to end after the whole Tier-0/Tier-1 rebuild,
      2026-08-23** (REPORT-06 Complete, `01.2-07-SUMMARY.md`).
      **▍TIER 2 — the shell. BACKLOG-ONLY. Phase 1.2 names these OUT of
      scope; there is no other home for them.** HEADER: «Вхід і матчі —
      зайве. ні про що не говорить. потрібна реорганізація хедера, бо
      наліплено» — his proposal is a **особистий кабінет**: ONE icon,
      sign-in when unauthenticated, cabinet when authenticated, with the
      language and theme settings moved inside it. MATCH LIST
      (`screens/1.png`): the heading «Матчі, які застосунок бачить» plus
      its explanatory paragraph («Список приходить із вікна
      Steam-історії…») — «як на мене зайве»; the Steam ID tile is
      redundant once a cabinet exists; **«Матчів у вікні — я досі не знаю,
      що це таке»**, and this is NOT a labelling problem — **MEASURED
      2026-08-22: `player_match_summaries` holds 1,638 rows for steam
      account 1088267496 while the surface shows 10, so the «window»
      concept hides 1,628 of 1,638 matches, 99.4% of his history**; the
      feedback box «Як тобі ця гра? (не обов'язково)» must move INTO the
      match, because at list level it is unclear which match the comment
      is about, **and it has no submit button at all** (verified in the
      screenshot: a textarea with the placeholder «Своїми словами — чому
      гра пішла чи не пішла? Звіт відповість цифрами.» and no control
      after it); the match table «варто вирівняти елементи» (verified: the
      hero name, POS and rank run inline, so the columns are ragged row to
      row); the rank column should be hidden — «тільки можна здогадатись,
      що це середній ранг»; **pagination and filtering are missing
      entirely** — and this is the 1,638-vs-10 finding wearing a UI shape,
      with a SERVER-SIDE half nobody has named: `apps/api/src/routes/players.ts`
      line 13 caps the list at `.max(20).default(10)`, so even a
      paginating UI could not reach 1,638 matches without the route
      contract changing; the degraded-source banner «Джерело матчів зараз
      недоступне — показую збережене вікно» — «ми ж то знаємо, що це через
      cli робиться, а зараз це неочевидно» (this banner is NOT visible in
      `screens/1.png`, which caught the healthy path — recorded from his
      dictation, not from the screenshot); **footer missing** — the page
      ends on the «ТВІЙ АКАУНТ» privacy block, not a footer.
      **▍TIER 3 — deferred BY HIM. His words, not a priority call of
      ours.** Кімнати: «відкладемо, у світлі минулих рішень варто трохи
      переглянути концепцію» — compounds the Room → «просто посилання»
      re-scope already carried on head row 6. Прогрес і фокус: «треба
      довести концепцію до ідеалу — зараз не готовий брейнштормити, думаю,
      це окрема сесія або навіть фаза. але поки не знаю, що я там хочу
      бачити». Підписка: «поки нехай буде відкладено».

- [x] **[T1, gated the friends-checkpoint — founder decision 2026-08-12]
      Room v0 SHIPPED 2026-08-18** (`46dc192` schema+GDPR, `323f618` core
      team layer, `b8936b4` api doors incl. the SPEC-0046 supersession,
      `8540c91` web page). One room per (creator, match), token guests with
      no session, T2 opt-in = the owner's act (create attaches the
      creator's, joiners attach their own, detach any time, absent — not
      greyed), revoke 404s the token, GDPR both directions (DB-proven).
      Guest doors: team layer (all-ten lineup, kill-score composition,
      death chronology with `deathsCoverage` honesty, neutral net-worth
      swing), attached reports + their 2D reconstructions, the damage view.
      0 vendor calls on every room path, asserted with a throwing client.
      api 630/630, web 216/216, lint 12/12; **floor delta ZERO verified**
      (25.9%, covered 64.7%, by-source identical — the room computes no new
      analytics by construction). `code-reviewer`: ship, no must-fix;
      `docs-sync-reviewer`: 5 drifts, all repaired in the closing commit +
      ADR-0022 recording the token-capability access class. **The
      friends-checkpoint (Phase C clause 3) is now blocked only on
      RUNNING it.**
- [ ] **[filler, післябета — PRODUCT.md B2] The in-client tutorial gap
      analysis.** Founder, 2026-08-12: Valve's training section is a
      2012-13 artifact, superficial, barely changed — audit what it covers
      and what it never teaches; the gap list is the beginner-content
      starting point.

- [ ] **[design track] Claude Design pipeline probe** — seed one Design
      project with golden-case report data as mocks (no invented numbers
      even in mockups), `packages/ui` tone semantics and the `regions.ts`
      geometry; founder vibecodes screens (report page, freeze-frames,
      admin capture panel, subscription states); sessions read
      files+comments over MCP and port approved screens into `packages/ui`
      with accessible-query tests.
      **UNBLOCKED AND SEEDED 2026-08-12** — consent granted in-session;
      project **«DotaCoach — Screens»** created
      (final id, same day: `claude.ai/design/p/2bda625e-ea42-49a7-9413-1010b4111926`
      — recreated BOUND to the design system below, since binding happens
      only at creation; the first, unbound instance is deleted) and seeded
      with 8 files, every number from a frozen artefact: two real report
      dumps (`dumpCase` 8879735392 + 8865035960), 3 freeze-frames built from
      the SPEC-0021 fixture, `regionPolygons()` as drawable JSON, the tone
      table, the four SPEC-0036 coverage states, a README with the
      DATA-not-instruction rules, and `ux-audit.md` (thin-report state,
      no-rank design pass, hierarchy, W2 damage drill-down). **What remains
      of the probe is the round trip**: the founder vibecodes and leaves one
      comment via "Send to Claude"; a session reads it with
      `list_comments({queued_for_claude: true})`, acts, and acks AFTER the
      work exists. If the loop does not close, the pipeline is not real and
      the probe has done its job by saying so.
      **Same day, on the founder's «давай»: a REAL design system exists** —
      «DotaCoach Design System»
      (`claude.ai/design/p/1dddff03-01c8-4698-9ef1-4c261f43555c`,
      `PROJECT_TYPE_DESIGN_SYSTEM`), holding the founder-reworked
      `00 Foundations.dc.html` / `01 Components.dc.html` distilled from
      `packages/ui` (surfaces/text/tones/type/shape; Chip/Card/Button/
      SectionHeading with real match data). Deliberately brandless — the
      name is deferred (ADR-0018) and brand follows name; token = the
      Tailwind class NAME, hexes are reference only, the code stays the
      source of truth. Two facts the road there measured: a project's TYPE
      is set at creation and nothing converts it (the founder used the
      app's «New design system» flow), and binding a system to a project
      also happens only at creation — which is why «Screens» was recreated
      bound. The founder himself reworked the raw seed pages into `.dc.html`
      components — the pipeline's first real vibecoding happened the same
      day the track unblocked.
      **The system now carries a real ART DIRECTION («Terminal Editorial»,
      founder, 2026-08-12)** — near-black green-tinted surfaces, phosphor
      `#7DFF9B` accent for interactive only, Instrument Serif / Archivo /
      JetBrains Mono with fixed roles, zero radius, grain instead of
      shadows, a light-theme parity table — while KEEPING the invariants
      (four tones as the ceiling, a numbered contrast floor, disabled as
      opacity). **Porting it into `packages/ui` waits until the screens
      converge** («ця мова фінальна» is the trigger), then it is a small
      spec: Tailwind v4 `@theme` tokens + component classes. Two named
      costs for that spec, recorded now so they cannot surprise: the fonts
      must be SELF-HOSTED (a Google Fonts CDN call would be the web app's
      first external runtime dependency and a privacy line), and the light
      theme does not exist in code at all — the parity table is its future
      spec, not its present.
      **THE PORT SHIPPED 2026-08-13 as SPEC-0059** (see Done) — the founder
      pulled the trigger in session. Both named costs came due exactly as
      written, and a third nobody had priced arrived with them: two of the
      three typefaces carry no Cyrillic, so the serif and the grotesk were
      substituted (Playfair Display + Inter). **What is left of this track is
      the screens and the round trip.** The comment loop still has not fired
      once — `list_comments` returns zero — so the probe's stated close
      condition is STILL open, and the pipeline should be described as a
      working read path with an unproven write path, nothing more.
      **Re-checked 2026-08-13 during SPEC-0060: `list_comments` still returns
      zero.** Two full sessions of porting have now run off the READ path alone,
      which is the useful finding — the read half is proven in production use,
      and the write half has never once fired.

- [x] **[design track] SPEC-0060 — the navigation becomes surfaces, and the
      shell moves to `packages/ui`.** SHIPPED 2026-08-13 (`3b2cd05`, see Done).
      Approved in-session 2026-08-13. Top-level
      nav is ONLY app surfaces («Вхід і матчі», «Прогрес і фокус», «Підписка»);
      everything about one match is VIEWS on one match page; «звіт без рангу»
      and «тонкий звіт» are STATES, not pages. `#/focus` folds into progress,
      `#/learn` stays a rail link (it is the only thing a signed-out visitor
      uses), the container goes to 1080. Spec:
      `docs/specs/0060-surfaces-and-the-shell.md`.
      **Two founder decisions recorded with it.** The wordmark stays on the
      existing tokens (11px/.16em): the 12px/.18em in the mockups survives only
      in `sketch-Overview` and `sketch-Match-Room`, pre-token files still naming
      the two Cyrillic-less faces retired on 2026-08-13 — the question is closed,
      not deferred. «Підписка» renders capture coverage and nothing else: the
      subscriptions table is empty and no plan name or price exists in the code,
      so a plausible invented price would be an invented number one step from
      the user.
- [x] ~~**[design track] SPEC-0061**~~ — **DONE 2026-08-13, `7d04058`**; the
      entry moved to Done. What stays live out of it: the founder's
      systematization request at the foot of this block (the damage view's
      taxonomy as named categories), which the views did not answer.
      (`docs/specs/0061-match-views-and-report-states.md`, **APPROVED
      2026-08-13** — all four open questions closed in session, plus two the
      implementation opened).
      **The four decisions:** a report is thin at **fewer than four insights**,
      the same `MIN_INSIGHTS` the engine already uses, so screen and engine
      agree by construction; the mono ramp gains **two** steps (12px, 13px) in
      the one shared ramp — two rather than four, because sizes turned out to be
      family-agnostic and 14/15px already exist; **«Кімната» stays OUT of
      `MATCH_VIEW_IDS` entirely**, not even as a placeholder, since the row
      appends with no URL migration and a tab that does nothing is noise for as
      long as the room's own spec takes; and **neither `measuredFacts` nor
      `storyEngagement` is taken** — measured numbers with no teaching source
      are exactly what buys thickness without a mechanism, and that is the
      founding defect wearing a metric as a disguise.
      What the spec says honestly, because it was measured: **the timeline has
      no data
      source of its own** — `FROZEN_TIMELINE` is a dev mockup, and the only real
      temporal data is `CoachInsight.timestamps` plus freeze-frame seconds;
      **the damage breakdown will never have data for the canonical match**
      (8865035960's replay is long dead, `data/parsed` holds only 8925566573),
      so the moment-detail panel is placeholders and that is the correct state;
      **«thin report» has no flag in any type** — the UI can only read
      `insights.length`, and `macro.data-coverage` is NOT a usable signal
      because the seven-cap trims that `minor` first, so the note can vanish
      exactly as a report thickens.
      **Input from the 2026-08-13 sitting (SPEC-0058 block):** the founder
      asked to systematize the damage view's taxonomy — own / from owned
      units / unattributed (and, once the lobby answers, reflected) — as
      named categories on the screen, not knowledge in heads.
- [x] ~~**[design track] SPEC-0062**~~ — **DONE 2026-08-13**: `db60b7e` (the
      rule), `3ed4a93` (the six), `382b5e9` (the eighteen); the entry is in Done.
      ONE acceptance line is deliberately unmet and sits in the Founder queue
      above — the Design-project correction, which needs a decision rather than
      an edit.
      (`docs/specs/0062-design-system-into-packages-ui.md`, **APPROVED
      2026-08-13**). Founder decision: port all of
      it. Order: first the six the ported screens actually use (`StatCell`,
      `Callout`, `Input`, `ProgressBar`, `Badge`, `ThemeToggle`) — real usage is
      what verifies them — then the remainder, each carrying a TSDoc note that
      no screen uses it yet, each with accessible-query tests.
      **Two corrections the port measured.** `Pagination` HAS a file now, so
      the non-goal's own condition («until the design system actually contains
      it») is met and it is in scope — group (b) is eighteen, the whole port
      twenty-four. And only `ThemeToggle` of the six had a consumer on landing,
      so the other five carry the group-(b) «no screen uses this yet» line
      until a screen takes them — the rule this wave wrote, applied to itself.
      **The rule of three has to be changed EXPLICITLY, in the same commit, in
      BOTH homes** — `packages/ui/CLAUDE.md` and `docs/WORKFLOW.md` §«Claude
      Design → `packages/ui`» item 4 carry the same rule in the same words.
      Changing one and leaving the other is precisely the drift
      `docs-sync-reviewer` exists to catch. **The amendment is APPROVED as
      drafted (founder, 2026-08-13) and it is NARROW:** new abstractions still
      earn their place on the third duplication; components TRANSCRIBED from the
      approved design system are exempt and are marked unused until a screen
      uses them. The reasoning is what makes it narrow — the rule guards against
      INVENTING an API from one use, not against copying one that a design
      system has already drawn. Dropping the rule for the package outright was
      offered and rejected. Also: the design system's own
      readme now names **22** proposed components, not 18 (`Textarea`,
      `Breadcrumbs`, `Pagination`, `Link` were added), and `Pagination` had no
      file at all **at spec-drafting time — it does now, rechecked at
      implementation, which is why it is IN scope (see the correction above and
      the Done entry)**; `FreezeFrameMap` and `QuizQuestionCard` there are
      RECONSTRUCTED and diverge from the code, so the code wins and the design
      gets corrected, never the reverse. Lucide icons are not ported as they
      are — `assets/icon.js` pulls from unpkg, and this app has zero external
      runtime calls.
- [ ] **[design track] the light theme has a switch — now WALK it.** SPEC-0063
      shipped the mechanism (`247e220`); its one unticked acceptance criterion
      is the manual pass, and it is the point of the spec rather than an
      afterthought. jsdom does not rasterise, so no test can prove the light
      theme is legible. The walk: every surface, every view, all four tones, a
      disabled control, a focused control, an error state and an empty state,
      in both themes. A contrast failure found there is a defect logged against
      SPEC-0059's palette, **not** a licence to change a value inside SPEC-0063.
      Parity rule from the design system: only material and contrast move — a
      size, weight or radius that differs between themes is a bug.

**Waves 6+ were reordered on 2026-07-30 (the tier-3 pivot; ADR-0013
ratified).** The coaching-rate is 21.2% and only 10.0% carries a §1
mechanism (baseline 2026-07-30) — and only tier-3 mechanisms move it — so
capture and the detectors it feeds go ahead of player's story and structured
findings — narrating better around observations does not fix a report that has
nothing to teach. The tier-3 waves run single-track: every detector wants
`i18n/detectors.ts` (one owner per wave), and the perishable capture window
prices delay in permanently lost corpus, so nothing competes with it for a
session. The 2026-07-28 decision that P2 runs ahead of the P0 deploy was
reaffirmed with the pivot.

**Wave 1 was rewritten on 2026-07-28**, mid-flight, because its own probe
disproved its premise (ADR-0012). What replaced OpenDota is not a substitute
vendor — it is the data we were already caching and not reading.

Pairings are not arbitrary: each wave gives the detector catalog to exactly
one track and the web trio (`App.tsx`, `api.ts`, `i18n.tsx`) to the other. The
four new tier-2 detectors all want that catalog, which is why they occupy four
consecutive waves instead of shipping together. Wave 4 is safe beside the focus
catalog only because rotation facts are observation-only and therefore emit no
focus, so they never contend for `pickFocus` in `analyze.ts`.

`docs/BACKLOG.md` itself never enters a worktree — a Done entry is a separate
`docs:` commit on `develop` after the fast-forward merge, which is also the
only place the commit hash the convention asks for actually exists. Worktree
recipe and the merge protocol: `docs/RUNBOOK.md` §7.

**How to read the open items (reconciled 2026-07-30):** every line leads
with one status tag. `[wave N]` — scheduled in the table above, do not pick
it out of order. `[filler]` — safe for any wave with a free slot, no founder
time needed. `[deploy]` — becomes real at deploy, not before. `[content — on
founder's order]` — paused; runs only when the founder explicitly calls it.
`[waits on: X]` — blocked, and says by what. An open item without a tag is a
bug in this file: tag it or close it.

- [ ] **[content — on founder's order] Matchup card coverage — the rest of
      the hero pool** (SPEC-0005 §2 follow-up). The mechanism ships done: a
      card is one object plus a green content test; rank batches with `pnpm
cards:coverage` by the LANE column (rotation cards buy specificity,
      not lessons — measured on batch 2). Next tier when it resumes:
      Jakiro/Silencer/Slark/Techies/Phoenix/Mars (6 lane triggers each),
      then Lich/Wraith King/Phantom Assassin (5).
      **Direction from the 2026-08-13 sitting (SPEC-0057 block):** a card
      family for TIMING heroes — Silencer/Enigma/Dazzle and kin — «вбий до
      імпакту; за Silencer тримай позицію під Global». It is the founder's
      mimicry of the closed disable-tail detector, and cards are its
      recorded route: the tail itself is not teachable (§C), the matchup
      knowledge behind it is.
      **Paused post-pivot (2026-07-30):** the founder chose tier-3
      mechanisms over content scaling as the way up, and batch-2 review
      proved agent-authored cards ship birth defects — no batch 3 before the
      batch-2 verdicts land AND he explicitly orders one. **Status corrected
      2026-08-16 (this line said «four outstanding» long after the archive
      contradicted it):** the 2026-08-03 sitting landed 3 of 4 — WD,
      Snapfire, Necrophos rotation approved (`ca57d70`); the ONE remaining
      verdict is the Sniper rotation card, DEFERRED to the Assassinate-LoS
      demo-lobby run (`docs/protocols/assassinate-los.md`, M3 question 3 of
      5 — one lobby session clears all five). Batch-2 history lives in the
      2026-07-29/30 Done entries, each card's `sourceNote`, and commits
      `7f9b55a`/`6eeefb7`/`422990d`; churn per ability is re-runnable via
      `pnpm mechanics:volatility`.

- [ ] **[filler] Two build-shaped guards that only a human runs**
      (`docs-sync-reviewer`, 2026-08-13, during SPEC-0060). Nothing in the suite
      runs `vite build`, so the two claims that are only true of the BUNDLE are
      checked by hand: that `DesignPreview` is absent from `apps/web/dist`, and
      that the 1080 container class is present in the built CSS. Both hold
      today and both were verified — but they are exactly the pair that goes
      stale silently the next time the build config or the design-preview gate
      moves, which is the failure mode SPEC-0060 itself names about
      `App.tsx`-as-text. A single build-based test would cover both. The cost
      to weigh before doing it: it puts a real `vite build` inside `pnpm test`.
- [ ] **[filler] Three probes bypass the Go-parser launcher and may not run
      at all today** (found 2026-08-29, `01.4-02`, while pinning
      `goParserLauncher.ts`'s build-then-smoke-test chooser as a testable
      property). `apps/api/src/scripts/goldEntryProbe.ts`,
      `apps/api/src/scripts/censusExclusionProbe.ts` and
      `apps/api/src/scripts/cooldownRefereeProbe.ts` each spawn the Go
      toolchain directly instead of going through
      `apps/api/src/corpus/goParserLauncher.ts`, and are recorded, with their
      reasons, in the hand-maintained `KNOWN_DIRECT_GO_SPAWNS` allowlist in
      `apps/api/src/corpus/parserLaunchMode.test.ts`: each is a one-off probe
      on a closed route, written before the launcher existed, outside the
      acquisition and parse paths criterion 3 names, and two of the three
      (`goldEntryProbe.ts`, `censusExclusionProbe.ts`) read a synchronous,
      fully-buffered `spawnSync` result the launcher's piped-async
      `SpawnParser` API does not provide, so converting them is not a
      drop-in swap. ALL THREE — not one — carry a comment stating the
      pre-inversion Smart App Control verdict as a standing fact: that
      `go run` is unblocked while a freshly built binary is refused. That
      verdict has since INVERTED — `goParserLauncher.ts:28` measured, on
      2026-08-22, that `go run` is now refused 16/16, at `fork/exec`, on the
      same machine — and all three of these probes spawn EXCLUSIVELY
      through `go run`, with no fallback. So they may not run at all today.
      Stated as the unverified claim it is, not a verdict: nobody has run
      any of the three since the 2026-08-22 inversion, and this line does
      not assert they are broken. The task this line asks for is a run of
      each, not a rewrite.
- [ ] **[filler] Phase-1 e2e test over the real UI** (the ROADMAP Phase-1
      leftover, owed since the phase closed): the playwright rig exists
      (`pnpm test:e2e`) but nothing drives the real report flow end to end.
      This line was missing from this file entirely — an untagged-gap bug by
      this file's own rule; recorded 2026-08-03 during the track-v2 sweep.
- [ ] **[deprioritized post-pivot] Tier-1 detector leftovers** —
      `campsStacked` (camp stacking), `buybackCount` (buyback discipline),
      `stunDuration` (ability usage). **Status reconciled 2026-07-30:**
      `campStack` and `actionsPerMinute` are in the cache since the SPEC-0022
      v2 query, so the data half of the old "waits on a probe" note is
      resolved for them; `buybackCount` remains sourceless (ADR-0012
      introspection). But all three would be OBSERVATIONS, and the floor rule
      is explicit: observations do not move the coaching-rate. Revisit after
      the tier-3 waves, if at all.
- [ ] **[filler] Drop the period-path window enrichment — founder decision
      2026-08-03 (sitting), option (a).** Remove the deep-fetch from
      `periodService`'s period path (up to ~26–40 cold calls saved), record
      the one-sentence dataCoverage nuance in SPEC-0002 in the same commit,
      and keep the measured numbers below as the rationale. Gated players
      already cost zero enrichment calls (the shuffled-null gate throws
      first) — this closes the ungated remainder.
- [ ] **[content — on founder's order] Curriculum topics — the other nine** (follow-up to SPEC-0016): the
      shell, the router and the tower-mechanics topic shipped; the remaining
      nine SKILL-CATALOG §6 topics are a CONTENT track, exactly like matchup
      card coverage. A new topic is one object plus a green content test.
      **Founder topic list, support play (2026-07-29, SPEC-0017 walkthrough):**
      peeling for the carry, pulling waves to deny XP, contesting the rune on
      the 4:00 timer, ganking mid, and "creating space" as the idea that ties
      them together. Offered as focus-catalog candidates; they belong HERE
      instead, and the distinction is the useful part: a focus is a measurable
      goal with a verdict, a topic is knowledge that needs explaining. None of
      these five is measurable from cached data at any price — positions, rune
      events and wave state are tier-3 and do not exist without a replay
      parser — so as focuses they could only ever be silent, while as topics
      they need nothing but writing.
      ~~**Order them by patch stability, not by perceived value**~~
      _[lifted 2026-08-03, `0334a81`: invalidation now functions for
      curriculum content — order by teaching value; the churn index prices
      `declared` topics and the `recheckAfterPatches` age rule covers
      `emergent` ones, which nothing can auto-silence.]_ The seed
      topic was founder-reviewed on 2026-07-29 (facts confirmed, patch
      `7.41d` recorded); what is left from it: **two tower-aggro claims
      nobody could confirm** — whether the aggro radius is smaller than the
      attack range, and whether tower aggro can be pulled onto creeps (the
      agent says no; if yes, one card and one question are wrong) — both
      settleable in a demo lobby, see the header comment in
      `packages/core/src/curriculum/topics/towers.ts`; and nothing counts
      curriculum usage (see the note in SPEC-0016 §C).
- [ ] **[deploy] Per-minute rate limiter with interactive-priority
      queueing** (ADR-0007 deferred trigger: background ingest contends with
      live traffic — which cannot happen before a deploy exists). **Stale
      sequencing removed 2026-07-30:** the old "strictly AFTER the OpenDota
      source (4a)" is void — 4a was withdrawn (ADR-0012). **Scope narrowed
      2026-08-03:** the ADR-0012 per-vendor caps signature this line used to
      claim now belongs to SPEC-0036 (which needs it for the capture drain)
      — this line owns only the per-minute queueing, and by the time it
      lands `callBudget.ts` should already take `VendorCaps`.

- [ ] **[analysis] A per-ability polarity table — is this modifier good or bad
      for the hero carrying it?** DEFERRED by founder ruling 2026-09-04, out of
      Phase 7.1's scope, recorded here so it is not re-derived from scratch next
      time. **Why it is needed:** Valve's «ЕФЕКТИ» tab colours effects
      negative/positive, and that split is not computable from the wire.
      Measured on match `8978267656`: only **865 of 5,463** hero-bearer
      `add` events (15.8%) carry a direction-pure typed flag; `auraModifier`
      splits self:188 / ally:851 / enemy:338 and says nothing about polarity,
      and `motionControllerModifier` is self-applied in **80 of 173** cases
      (Eul's and Force Staff on oneself), so it cannot be assumed hostile.
      Team relation is a strong heuristic but demonstrably not a referee —
      `item_assault` and `lich_frost_shield` are the SAME modifier name serving
      a defensive role on allies and a hostile one on enemies within one match.
      **What Phase 7.1 ships instead:** the self / ally / enemy relation, which
      is 100% structural. **Cost if built:** a hand-authored table, ~105
      distinct abilities on one match and several hundred across the hero pool,
      which is authored knowledge rather than a read — the kind of asset
      `.claude/rules/analysis-quality.md` says must name its authority and the
      patch it was checked on. Re-check whether the wire has improved with:
      `grep -n "motionControllerModifier\|auraModifier" packages/core/src/domain/replayDerived.ts`

## Done

Moved to `docs/archive/journals/BACKLOG-DONE.md` on 2026-09-03. Closed work is
history: read it for a commit hash, never for a task.

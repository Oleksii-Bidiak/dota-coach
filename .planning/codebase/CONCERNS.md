# Codebase Concerns

**Analysis Date:** 2026-08-20

> Every path in this file was existence-checked and every number re-measured on
> 2026-08-20. Where a figure is quoted from a repo doc rather than measured here,
> the `file:line` that states it is named. Figures this project measures itself
> (coaching-rate, coverage, reach) are cited from their maintained homes; re-run
> the named tool before quoting a delta.

## Tech Debt

**The built api artifact does not run — and `pnpm build` is green** _[FIXED
2026-08-20, commit `6ac9629`: tsup now carries `noExternal: [/^@dotacoach\//]`,
and `pnpm build:smoke` fails the build when the artifact cannot serve
`/api/health`. Kept here because the SHAPE recurs: a green command whose
success means less than it looks like.]_

- Issue: `apps/api/tsup.config.ts` bundles only `src/server.ts` into a single
  `apps/api/dist/server.js`, leaving `@dotacoach/core` and
  `@dotacoach/dota-client` external. Both packages declare
  `"exports": {".": "./src/index.ts"}` and define **no `build` script**, so Node
  resolves them to raw TypeScript and dies on the first extensionless relative
  import.
- Files: `apps/api/tsup.config.ts`, `packages/core/package.json`,
  `packages/dota-client/package.json`, `packages/ui/package.json`,
  `turbo.json`, `.github/workflows/ci.yml`
- Impact: Measured this run — rebuilt with `npx tsup` (218.28 KB, 2 files in
  `dist/`), then `node dist/server.js` exits 1 with
  `ERR_MODULE_NOT_FOUND: Cannot find module '…/packages/dota-client/src/errors'
imported from …/packages/dota-client/src/index.ts`. `turbo.json` declares
  `build.dependsOn: ["^build"]`, but with no `build` task in the packages there
  is nothing to depend on, so the graph is satisfied vacuously. CI runs
  `pnpm build` (`.github/workflows/ci.yml`) and passes, because building is not
  running. This is the real first blocker under "no deploy artifact" — a
  Dockerfile written today would produce an image that crashes on boot.
- Fix approach: Either give `core`/`dota-client`/`ui` a real build with
  `exports` pointing at `dist`, or set `noExternal` in `apps/api/tsup.config.ts`
  so the workspace packages are bundled in. Then add a CI step that actually
  _starts_ the built server (a boot smoke check), because a build that is never
  executed cannot detect this class again.

**The bundled server looks for `data/` one directory above the repo root**
_[FIXED 2026-08-20, commit `6ac9629`: the loader walks UP until the committed
`data/` directory appears, so it resolves from both `src/corpus/` and `dist/`.]_

- Issue: `apps/api/src/corpus/activatableItems.ts` resolves
  `resolve(import.meta.dirname, "../../../../data/mechanics-snapshot.json")` and
  reads it with `readFileSync` at **module init** (the top-level
  `ACTIVATABLE_ITEMS` constant on the last line of the file). Four levels up is
  correct from `apps/api/src/corpus/`; from the bundle's `apps/api/dist/` it is
  the parent of the repo root.
- Files: `apps/api/src/corpus/activatableItems.ts`,
  `data/mechanics-snapshot.json` (1,333,026 bytes, tracked in git)
- Impact: Verified this run — the freshly built `apps/api/dist/server.js`
  contains the literal string `"../../../../data/mechanics-snapshot.json"`;
  resolved from `apps/api/dist` it points at `D:\projects\data\…` (does not
  exist), resolved from source it points at the real file. Because the read is
  at module init, the failure is a hard startup crash, not a lazy one. The same
  four-level path is copy-pasted into four probe scripts
  (`damageEnumProbe.ts:425`, `deathStateProbe.ts:117`, `itemMatchupProbe.ts:202`,
  `saveItemWindowProbe.ts:132`), which run from source and are unaffected —
  which is exactly why nobody has hit it. `docs/BACKLOG.md:1406-1409` already
  logs "a deploy that omits `data/` now crashes the api at startup"; the sharper
  fact is that a deploy that _includes_ `data/` at the repo root still crashes.
- Fix approach: Resolve the snapshot from a configured root (env var or
  `process.cwd()`), or bundle the JSON as an import so the path question
  disappears. Pin it with the boot smoke check above.

**`derivedIsComplete` gates on one stream while eight are banked**

- Issue: `apps/api/src/corpus/postgresReplayStore.ts:25-26` defines "parsed" as
  `raw ?| array['creepDeaths','creepDeathsUnavailable']` — a single stream.
  `DerivedReplay` in `packages/core/src/domain/replayDerived.ts:452-536` now
  carries eight optional streams: `creepDeaths`, `heroDeaths`, `ownedUnits`,
  `itemPurchases`, `itemUses`, `damage`, `modifiers`, `playerRanks`,
  `goldLostSteps`.
- Files: `apps/api/src/corpus/postgresReplayStore.ts:25-26,82`,
  `packages/core/src/domain/replayDerived.ts:452-536`,
  `apps/api/src/scripts/replayReach.ts:87` (the reach report reads the same
  predicate on purpose)
- Impact: The predicate's own comment says "the next stream added will extend
  this predicate", and six specs since have instead written the opposite into
  each stream's TSDoc — `itemPurchases`, `itemUses`, `damage`/`modifiers`,
  `playerRanks` and `goldLostSteps` each state "`hasDerived` was left
  unextended" / "not backfilled". So this is a **decision repeated six times,
  not an oversight** — but the consequence is unchanged: coverage of every
  stream after the first grows only forward from the next acquisition, a match
  banked with `creepDeaths` alone is invisible to the planner forever, and the
  only door to the replays already on disk is the manual
  `pnpm replay:reparse-local` (0 vendor calls).
- Fix approach: Decide once, in a spec, between per-stream completion flags and
  a widened predicate, and record the choice where the next stream author will
  read it — currently that reasoning is spread across six TSDoc blocks in one
  interface.

**Two thirds of the api package is one-shot operator/probe code with no tests**

- Issue: `apps/api/src/scripts/` holds 70 files totalling 30,026 lines — 67% of
  the api package's 44,783 non-test lines. 40 of them are named `*Probe.ts`.
  There are **zero** `.test.ts` files in that directory.
- Files: `apps/api/src/scripts/` (largest: `spaceProbe.ts` 1,749,
  `censusExclusionProbe.ts` 1,326, `saveItemWindowProbe.ts` 1,230,
  `phaseLinkageProbe.ts` 1,123, `npcIdProbe.ts` 1,078, `damageEnumProbe.ts`
  1,030, `itemMatchupProbe.ts` 1,007)
- Impact: They are typechecked and linted (`apps/api/tsconfig.json` includes
  `src`), so a Drizzle column rename is caught — but every one holds hand-written
  SQL and payload-shape assumptions that only fail at run time, on an operator's
  machine, weeks later. Measured pull on the project's attention: of 453 commits
  since 2026-08-01, **125 (27.6%) touch `apps/api/src/scripts/`** and **42
  (9.3%) touch `apps/web`** — the only tree a user ever sees.
  `docs/AUDIT-2026-08.md:468-470` names the same gravity from its own count.
- Fix approach: This is deliberate (probe-first is a house rule) and should not
  be "fixed" by deleting probes. The actionable half is retiring probes whose
  verdict is already banked in `docs/DATA-VERDICTS.md` — a closed question does
  not need its script kept compiling forever.

**`goldLostHasNoConsumer.test.ts` asserts something that is false**

- Issue: SPEC-0067 AC7 says "no production code path reads the gold-lost
  stream". The pin scans `apps/api/src/routes`, `apps/api/src/services` and
  `packages/core/src/analysis` — with a non-recursive `readdirSync`. The real
  consumer is `apps/api/src/corpus/episodeFacts.ts:204`
  (`pairGold(input.goldLostSteps, input.heroDeaths)`), in a directory the scan
  never opens.
- Files: `apps/api/src/corpus/goldLostHasNoConsumer.test.ts:47-71`,
  `apps/api/src/corpus/episodeFacts.ts:204,298-299,882,921-923`,
  `packages/core/src/domain/episodeFacts.ts:206`,
  `apps/api/src/services/reportService.ts:36`,
  `apps/api/src/services/reconstructionService.ts:8`
- Impact: The stream reaches the **live report path**: `episodesForMatch`
  (`episodeFacts.ts:882`) feeds `goldLostSteps` into `computeMatchEpisodes`,
  which emits `EpisodeFacts.price`, which
  `packages/core/src/analysis/lessons/episodeRules.ts:244,328` reads as a rule
  condition. The pin passes and reports the opposite. Two separate blind spots
  cause it: `apps/api/src/corpus/` is not in the scan list at all, and the scan
  is one directory deep, so `packages/core/src/analysis/lessons/` — where all 11
  lesson-source files live, i.e. the exact place a detector _would_ be written —
  is invisible too. `docs/BACKLOG.md:46` (head row 9) already logs the vacuity.
  The sibling pin `apps/api/src/corpus/playerRankHasNoConsumer.test.ts` uses the
  same scan and is currently true only by luck.
- Fix approach: Retire the pin (its claim is spent) or re-aim it at what
  SPEC-0068 actually left forbidden, and make the scan recursive in the same
  edit so the `lessons/` hole closes for the rank pin too.

**Spec `Status:` is not a reliable index of what is built**

- Issue: Across 79 files in `docs/specs/`, the first word of the `Status:` line
  is: `implemented` 53, `approved` 8, `shipped` 6, `closed` 3, `withdrawn` 2,
  `done` 2, plus 4 free-form. Three vocabularies mean "built"; `approved` means
  both "queued" and "shipped, line never flipped".
- Files: `docs/specs/0078-vendor-down-progress-period.md` (Status: `approved`,
  zero "implemented as" notes — yet commit `6815270` shipped it and
  `apps/api/src/services/progressService.ts:285-320` names SPEC-0078 in its
  TSDoc), `docs/specs/0076-vendor-down-request-path.md` (Status: `approved`, one
  "implemented as"), `docs/specs/0033-replay-parser-probe.md` (Status:
  `approved & ARMED`, four "implemented as")
- Impact: No query answers "what is still owed". A session scanning statuses
  reads SPEC-0078 as pending work and can re-plan something already live. Only
  the genuinely unbuilt one in that group — `docs/specs/0074-mechanics-lab-and-ledger.md`
  (approved 2026-08-16; `grep mechanic_claims` over `apps/` and `packages/`
  returns nothing) — looks identical to the shipped ones.
- Fix approach: One controlled vocabulary, and flip the line in the shipping
  commit as SPEC-0077 did (`docs/specs/0077-fights-on-the-chronology.md:3`).

**Governing docs have outgrown the sessions that must read them**

- Issue: Measured 2026-08-20 — `CLAUDE.md` is **315 lines** against the ~150-line
  limit it sets for itself on its own line 7. `docs/BACKLOG.md` is **256,271
  bytes / 2,837 lines**; `docs/QUIZZES.md` 156,585; `docs/RUNBOOK.md` 112,846.
- Files: `CLAUDE.md:7`, `docs/BACKLOG.md`, `docs/AUDIT-2026-08.md:106`
- Impact: `docs/AUDIT-2026-08.md:106` records these as "BACKLOG.md 202 KB;
  CLAUDE.md 269 рядків" — measured 2026-08-16, and **already wrong four days
  later** (+27% and +46 lines). The audit's own header warns its numbers do not
  self-update, and this is the proof; it is also the trap that produced wrong
  figures in the previous version of this document. Cost is paid per session: a
  head row in `BACKLOG.md` is now a single 1,400-character table cell (row 9),
  which no reader scans.
- Fix approach: Treat any measured number inside a snapshot doc as needing a
  measured-on date beside it, and prefer pointing at the command that produces
  it. Split `BACKLOG.md` head row 9 ("Fillers") into real entries — it currently
  hides nine distinct defects inside one cell.

**Episode composition has two homes**

- Issue: `apps/api/src/corpus/episodeFacts.ts:157 computeMatchEpisodes` is
  called on the live report path via `episodesForMatch`
  (`apps/api/src/services/reportService.ts:36`,
  `apps/api/src/services/reconstructionService.ts:8`) and _separately_ banked by
  `apps/api/src/scripts/episodesProbe.ts:282` into `match_episode_facts`
  (`apps/api/src/db/schema.ts:106-113`).
- Files: as above
- Impact: One implementation, two invocation paths with different lifetimes.
  `schema.ts:92-104` documents the intent (`episode_version` re-banks visibly,
  never silently) and the derived table is honest about being derived — so this
  is a managed risk, not an accident. What remains unguarded: nothing recomputes
  the banked rows when the rules change, and no consumer reads
  `match_episode_facts` on a request path, so a stale bank is invisible until a
  deliberate audit runs `pnpm probe:episodes -- --coverage`.
- Fix approach: Keep the split, but have `probe:episode-rules` fail loudly when
  the banked `episode_version` is behind the code's.

**Content ids are append-only forever, enforced by prose only**

- Issue: `packages/core/src/analysis/render.ts:87,94,109` **throws** on an
  unknown matchup card, episode rule or catalog key. Persisted reports store
  refs (`packages/core/src/domain/renderRef.ts:36-46`), so any id that ever
  shipped can never be removed or renamed.
- Files: `packages/core/src/analysis/render.ts:87,94,109`,
  `packages/core/src/analysis/analyze.ts:307-310,384`,
  `packages/core/src/analysis/lessons/matchupCards.ts:60-62`,
  `packages/core/src/analysis/lessons/episode-rules/index.ts` (18 rule ids)
- Impact: Two aggravating details. First, `matchupCardId` is **derived** —
  `` `matchup:${card.enemyHeroId}:${card.contextTag}` `` — so editing
  `contextTag`, an ordinary content-authoring field, silently changes a card's
  id and breaks every saved report holding the old ref. Second, `grep -rln
tombstone packages/core/src --include="*.test.ts"` returns **nothing**: the
  append-only rule lives in three TSDoc comments and no test. The render tests
  (`packages/core/src/analysis/render.test.ts:97,105,172`) pin that an unknown
  id _throws_ — nothing pins that a known id stays known. Failure mode is an
  exception on a user's saved report, not a degraded string.
- Fix approach: A snapshot test over the shipped id set that fails on removal
  (additions free). Cheap, and it converts the highest-consequence invariant in
  the content layer from a promise into a gate.

**`pnpm test:e2e` runs nothing and exits green**

- Issue: `package.json:13` defines `test:e2e` as `turbo run test:e2e`. No
  workspace package defines a `test:e2e` script (checked across `apps/`,
  `packages/`, `services/`, `eval/`), no `playwright*` file exists anywhere, and
  `playwright` appears in no `package.json`. `turbo.json` declares the task, so
  turbo finds zero targets and exits 0.
- Files: `package.json:13`, `turbo.json`, `CLAUDE.md` (Commands block),
  `docs/ROADMAP.md:193-195`
- Impact: `docs/ROADMAP.md:193-195` and `CLAUDE.md` both already flag it — this
  is _documented_ fiction rather than undetected drift, and
  `docs/AUDIT-2026-08.md:453-455` calls it "the cleanest found case of a doc
  leading sessions the wrong way". CI does not run it at all
  (`.github/workflows/ci.yml` runs `pnpm lint`, `pnpm test`, `pnpm build`), so
  the green exit misleads only a human at a terminal.
- Fix approach: Delete the script and the `turbo.json` task until Playwright
  actually lands. A command that cannot fail is worse than an absent one.

## Known Bugs

**Persisted reports rendered `null` where an optional arg was absent — fixed**

- Symptoms: The founder's own report printed «був за ~null% мапи».
- Files: `packages/core/src/analysis/render.ts:113-120`
- Trigger: An optional render arg absent at generation time serializes into
  `jsonb` as `null` (JSON has no `undefined`), while every optional-arg guard in
  the catalogs tests `=== undefined`, so a re-rendered stored report took the
  wrong branch.
- Workaround: Fixed 2026-08-20 (SPEC-0077 sitting) — `renderRef` normalizes a
  stored `null` back to `undefined` at the edge. No migration: stored reports
  heal on re-render. The residual concern is the class, not the instance —
  anything else round-tripping through `jsonb` and distinguishing `null` from
  `undefined` has the same hole, and only this one call site is normalized.

**Report defects named by the founder on 2026-08-20, still open**

- Symptoms: Five defects dictated during the walkthrough, recorded verbatim at
  `docs/BACKLOG.md:390-408`: (1) `laning.deaths` is trade-blind — second hit on
  the same defect; (2) the missing vision factor on a Lycan episode (blocked on
  the `visibleTo*` semantics below); (3) raw `npc_dota_neutral_*` ids leaking
  into report text; (4) a deliberate suicide-to-creeps read as a plain death;
  (5) damage-type «не вірю» → the honest SPEC-0056 verdict.
- Files: `packages/core/src/analysis/detectors.ts` (1,674 lines — the
  `laning.deaths` home), `apps/api/src/corpus/episodeFacts.ts`
- Trigger: His own matches; reproducible from the cached corpus at 0 vendor
  calls.
- Workaround: None. (1) and (3) are wording/rule fixes; (2) is blocked; (4) is a
  tier-4 counterfactual candidate and must not be shipped as a tier-2 claim.

**Spectre damage disagrees with both referees**

- Symptoms: On one named match our per-hero damage sum is −119 against Valve's
  own `m_flHeroDamage` _and_ STRATZ, which agree with each other.
- Files: `services/replay-parser/internal/parse/damage.go`,
  `services/replay-parser/internal/parse/census.go`
- Trigger: Two named `.dem` files still on disk.
- Workaround: None. `docs/DATA-VERDICTS.md` ("Open questions with a clock")
  gives the deadline as "2 named `.dem`, <57 days" — after that the evidence is
  gone permanently. Survives the SPEC-0058 illusion fix.

**`damageCategory` holds 382 distinct values including `uint32 −1`**

- Symptoms: A field typed and documented as an enum
  (`packages/core/src/domain/replayDerived.ts:264`) that behaves like something
  else — either not an enum or read off the wrong shape.
- Files: `packages/core/src/domain/replayDerived.ts:264`,
  `services/replay-parser/internal/parse/damage.go`
- Trigger: Corpus-wide; `docs/DATA-VERDICTS.md` corpses table records "2 values
  cover 99.79% of 6.2 M" (2026-08-13, SPEC-0056).
- Workaround: No consumer reads it, so nothing is currently wrong in output.
  Deadline is the same on-disk `.dem` window.

**Banked fields whose measurement refused their name**

- Symptoms: `buyBackEvents.cost` is 0 on all 677 events; `m_iTPScrollsPurchased`
  reads 0 for all ten players on a match whose log shows 16 purchases;
  `m_iCampsStacked` reads 0 × 10; `value` on a death entry is not gold (1.1%
  agreement over 1,415 aligned events); `networth` on a damage entry is not
  unspent gold.
- Files: `packages/core/src/domain/replayDerived.ts`,
  `services/replay-parser/internal/parse/`
- Trigger: Documented per row with date and record in the
  `docs/DATA-VERDICTS.md` corpses table.
- Workaround: None needed — each is a corpse with a reader-free field. The
  concern is that they remain banked and typed, so a future author can reach one
  by name without meeting the verdict. Read `docs/DATA-VERDICTS.md` first; that
  is what it is for.

## Security Considerations

**No rate limiting of any kind on the request path**

- Risk: `apps/api` depends only on `fastify`, `drizzle-orm`, `postgres`, `zod`
  and the two workspace packages. There is no rate-limit plugin, no throttle
  middleware, and no `cors`/`helmet` — a case-insensitive grep for
  `cors|helmet|Access-Control|Content-Security` over `apps/api/src` returns
  nothing. Every `rate-limit` hit in the tree is _outbound_ vendor budgeting
  (`apps/api/src/corpus/replayAcquire.ts:237` etc.), not inbound.
- Files: `apps/api/package.json`, `apps/api/src/app.ts`,
  `apps/api/src/routes/`
- Current mitigation: The app is not deployed, and `apps/web/vite.config.ts`
  proxies `/api` to `127.0.0.1:3001` so dev is same-origin. Outbound spend is
  genuinely protected: `vendorCaps` in `apps/api/src/env.ts:138-146` refuses any
  vendor without a configured cap.
- Recommendations: `docs/BACKLOG.md:1411-1418` scopes the sharpest case —
  `/api/auth/steam/return` is unauthenticated and "can be made to POST outward",
  with every local gate attacker-writable, so cheap-reject makes hostile traffic
  cheap for Steam rather than for us. That entry says it lands with the deploy
  PR; `docs/BACKLOG.md:47` (head row 10) makes per-IP rate limiting a condition
  of reopening deploy at all. Add CORS and security headers in the same wave —
  today the browser is only safe because it shares an origin.

**Fog/visibility fields are banked, and only architecture keeps them post-match**

- Risk: `visibleToRadiant` / `visibleToDire` on damage entries
  (`packages/core/src/domain/replayDerived.ts:282-283`) are exactly the data
  `.claude/rules/fair-play.md` names Red in any live or real-time-inferred form
  — "a live answer to 'can the enemy see me right now' IS a wallhack".
- Files: `packages/core/src/domain/replayDerived.ts:282-283`,
  `apps/api/src/corpus/episodeFacts.ts:542-567` (`surpriseFactor`, the one
  consumer), `.claude/rules/fair-play.md`, `.claude/hooks/fair-play-guard.sh`
- Current mitigation: Strong and layered — the fields exist only on
  replay-derived rows, never on a GSI or live path; the founder's own test
  (`.claude/rules/fair-play.md`, 2026-08-11) settles that post-match use is
  Green because any player can toggle full vision in a replay; a PreToolUse hook
  (`.claude/hooks/fair-play-guard.sh`, wired in `.claude/settings.json:44-56`)
  flags edits toward the game client; and the `fair-play-reviewer` subagent
  exists for Amber cases.
- Recommendations: The rule was written before any consumer existed and now has
  one. Add the Red-line statement to the field's own TSDoc in
  `replayDerived.ts`, so an author reaching for it meets the constraint at the
  definition rather than in a rules file they may not have loaded.

**Untracked founder screenshots sitting at the repo root**

- Risk: `screens/` holds 2.4 MB of `photo_2026-08-20_*.jpg` walkthrough
  captures. It is untracked **and** absent from `.gitignore`, so it is one
  `git add .` from being committed. These are screenshots of the founder's own
  match reports and can carry his Steam identity.
- Files: `screens/`, `.gitignore`
- Current mitigation: None — it is untracked only by not having been added yet.
  `.gitignore` is otherwise careful about this class (`data/replays/`,
  `data/steam/`, `exports/`, `backups/` are all covered with reasons).
- Recommendations: Add `screens/` to `.gitignore` now, or move the files out of
  the repo.

**GDPR export promises two sections it never writes**

- Risk: `apps/api/src/services/accountExport.ts:252-311` builds a manifest with
  eleven sections including `focus_selections` and `capture_entitlements`, and
  populates `data.focusSelections` / `data.captureEntitlements`.
  `apps/api/src/scripts/exportAccount.ts:55-68` writes `manifest.json` plus
  **nine** data files — `focus-selections.json` and `capture-entitlements.json`
  are not among them.
- Files: `apps/api/src/services/accountExport.ts:252-311`,
  `apps/api/src/scripts/exportAccount.ts:55-68`
- Current mitigation: The data is present in the manifest's row counts, so the
  subject is told the data exists; they just cannot read it. Deletion
  (`pnpm gdpr:delete`) is a separate path and unaffected. Logged at
  `docs/BACKLOG.md:46`.
- Recommendations: Write the two files, then add a test asserting that every
  `sections[].table` has a corresponding file on disk — the manifest and the
  writer are two lists that must agree and currently nothing makes them.

## Performance Bottlenecks

**Three offline tools load every derived payload into heap at once**

- Problem: `select` of `matchReplayDerived.raw` (and `matches.raw`) with no
  streaming, materialized before iteration.
- Files: `apps/api/src/scripts/attributionAudit.ts:71-72` (`pnpm
probe:attribution`), `apps/api/src/scripts/duelBenchmarks.ts:109-123`
  (`pnpm duel:benchmarks`), `apps/api/src/scripts/itemBenchmarks.ts:84-85`
  (`pnpm item:benchmarks`)
- Cause: Derived payloads have carried ~28,000 damage entries each since
  SPEC-0045; `docs/RUNBOOK.md:314-316` measures them at ~3.9 MB per row.
  `docs/BACKLOG.md:150-165` records the `probe:attribution` case as OOM on the
  default heap over 1,166 parsed matches; `docs/BACKLOG.md:46` records
  `duel:benchmarks` joining it at the 2026-08-20 weekly rebuild.
- Measured impact: All three require `NODE_OPTIONS=--max-old-space-size=12288`.
  `docs/RUNBOOK.md:317-323` documents the workaround for two of them and says so
  plainly: «Це обхід, а не полагодження: справжній фікс — читати рядки потоком.»
- Improvement path: The pattern already exists in this repo and should simply be
  copied — `apps/api/src/scripts/damageEnumProbe.ts:498-505` filters in SQL with
  `jsonb_exists`, selects only `match_id`, then reads one payload at a time. Its
  comment names the same lesson from SPEC-0055's first run.

**Every stream pays for all streams**

- Problem: `match_replay_derived` stores one opaque `jsonb` `raw` column
  (`apps/api/src/db/schema.ts:61-63`), so a query needing only `creepDeaths`
  still reads the ~28,000-entry `damage` array in the same row.
- Cause: Single-blob design; the planner cannot project into it.
- Impact: This is the root the three OOMs share, and it grows with every stream
  added. It also makes `derivedIsComplete` a `?|` key-existence test rather than
  a column check.
- Improvement path: Do **not** decompose the blob reflexively — `schema.ts:38-104`
  documents good reasons for the shape (keyed by match only, so the GDPR
  deletion manifest stays untouched). The cheap win is projecting in SQL
  (`raw->'creepDeaths'`) at each call site instead of selecting `raw`, which
  gets most of the benefit with no migration.

## Fragile Areas

**`surpriseFactor` ships on an unmeasured semantic**

- Files: `apps/api/src/corpus/episodeFacts.ts:542-567`,
  `packages/core/src/domain/replayDerived.ts:282-283`
- Why fragile: `docs/DATA-VERDICTS.md` ("Open questions with a clock") states
  the question outright — "whose visibility a `visibleTo*` flag states (event?
  attacker? target?) — **unmeasured**; SPEC-0068's surprise factor claims only
  «the victim's own entries», base rate ~98% visible". The corpses table
  separately records that the flag is never sent as `false`, so absence is the
  only "not visible" signal. The code handles the absence correctly (`entriesRead
=== 0` returns `undefined` rather than fabricating "unseen"), but the _whose_
  question is load-bearing for a shipped teaching factor and has no measurement
  behind it.
- Safe modification: Do not widen this factor, and do not build a second
  consumer of `visibleTo*`, until the semantics are measured — that measurement
  is also what unblocks the founder's Lycan vision-factor defect.
- Test coverage: The factor is exercised; the semantic assumption is not
  testable from our data today.

**The vendor-down fallback exists three times in three shapes**

- Files: `apps/api/src/services/matchListService.ts:15,30,48` (returns
  `source: "live" | "cache"`),
  `apps/api/src/services/progressService.ts:293-321` (returns
  `{ facts, synced }`), `apps/api/src/services/periodService.ts:54-97` (local
  `synced` flag)
- Why fragile: Three implementations of "try the vendor, fall back to what is
  stored, tell the caller which you got", with two different return vocabularies
  (`source` vs `synced`) and a third inlined. The rule of three is met and
  `docs/BACKLOG.md:46` records the extraction as owed with the reason it is not
  trivial: the return shapes genuinely differ. `NOT_FOUND` must keep propagating
  through all three (an answer about the account, not an outage) — that rule is
  currently restated in prose per site.
- Safe modification: Change all three together, or none. When extracting, keep
  the `NOT_FOUND` carve-out in the shared helper so it cannot be forgotten at a
  fourth call site.

**`packages/ui/src/unusedComponents.test.ts` pins a hand-written list, not truth**

- Files: `packages/ui/src/unusedComponents.test.ts:21,28-49`,
  `packages/ui/src/Callout.tsx`,
  `apps/web/src/components/ReportView.tsx:11,157,160`
- Why fragile: The `UNUSED` array is a manual membership list; the test checks
  that each named component carries the string «no screen uses this yet». It
  cannot notice a component entering use. Cross-checked all 21 names against
  real (non-test) usage in `apps/web/src` this run: exactly one is wrong —
  `Callout`, used by `ReportView` since SPEC-0061. The other twenty are honest.
- Safe modification: Invert the check — derive usage by scanning `apps/web/src`
  and fail when a marked component is imported. Then the list cannot lie.
- Test coverage: The mechanism is tested; its premise is not.

**A local variable named `window` inside the package that forbids `window`**

- Files: `packages/ui/src/Pagination.tsx:26-33`
- Why fragile: `pageWindow` declares `const window: (number | "gap")[]`,
  shadowing the global. `.claude/rules/frontend.md` bans `window`/`document` in
  shared components precisely so they can port to React Native, and this is the
  one package where the rule bites. Any grep-based audit of that rule returns
  this file as a false positive, in the exact package it most needs to scan.
- Safe modification: Rename to `pages`. One-line change, removes a permanent
  false positive from every future audit.

**`packages/core` purity holds, but by review rather than by test**

- Files: `.claude/rules/core-portability.md`, `packages/core/src/`
- Why fragile: Checked this run — no `node:*` import, no `require(`, no
  `window.`/`document.`/`localStorage`, no `react` import anywhere in
  `packages/core/src` (the only grep hits are a local variable named `window` in
  `detectors.ts`). `packages/dota-client` is likewise absent from
  `apps/web/src`. The seams are intact — but unlike the design-token rule
  (`apps/web/src/designTokens.test.ts`) and the Tailwind `@source` rule
  (`apps/web/src/tailwindSource.test.ts`), the two most important portability
  seams have **no test**.
- Safe modification: Add the two scans as tests. The repo's own history is the
  argument: `.claude/rules/frontend.md` notes the colour rule "was true for a
  month before anything could enforce it, and the app broke it in a dozen places
  in the meantime".

**Revoked rooms strand their attachments**

- Files: `apps/api/src/rooms/postgresRoomStore.ts:30,43,61-62`
- Why fragile: Every read filters `isNull(rooms.revokedAt)`, so once a room is
  revoked its `room_reports` rows are unreachable forever — including by the
  owner. Harmless today (rooms are new, churn is nil) and logged at
  `docs/BACKLOG.md:46`.
- Safe modification: Leave it. It only becomes a problem if room churn grows,
  and the GDPR export does include `room_reports`
  (`apps/api/src/services/accountExport.ts`), so the data is not lost to the
  subject.

## Scaling Limits

**The replay window is ~57 days and there is no backfill**

- Current capacity: Replays die on the CDN and cannot be re-requested; playback
  capture (`pnpm playback:capture`, SPEC-0026) has its own ~2-month vendor
  window and no backfill either (ADR-0013).
- Limit: A skipped week is permanently lost corpus. `CLAUDE.md` marks both CLIs
  as weekly calendar duty and `docs/BACKLOG.md:44` (head row 2) tracks them as a
  standing obligation. The three open `.dem`-deadline questions (Spectre −119,
  `damageCategory`'s tail, pre-horn gold-lost) each expire with the specific
  files they need — `docs/DATA-VERDICTS.md` gives each a clock.
- Scaling path: Nothing engineering can do about the window; the exposure is
  that the schedule depends on one operator running two commands. Any
  reliability work here beats any new probe, because a missed week cannot be
  bought back at any price.

**Replay reach is binary and its unit is the cluster**

- Current capacity: `docs/DATA-VERDICTS.md` (verified table, 2026-08-12,
  SPEC-0052 / `replay:reach`): 29 hosts served 176/176; four hosts refused
  190/190. Nothing in between.
- Limit: Whole clusters are unreachable from this egress, permanently, and
  region is the wrong grouping — `CLAUDE.md` records that region 2 holds both
  kinds, so "skip region 2" is the wrong rule.
- Scaling path: `pnpm replay:reach` re-measures at 0 vendor calls and is
  re-runnable; treat reach as a rate per cluster, never per run (summing run
  summaries double-counts, since a match appears in two runs of a wave).

**High-MMR etalon is static, so form-shape rules cannot be re-validated**

- Current capacity: `docs/DATA-VERDICTS.md` corpses table: the Immortal etalon
  holds "0 playback / 0 episode rows of 300" — permanently, because the 2024-25
  leaderboard sample predates episode capture. `public:DIVINE` (247 episode
  matches) is the stand-in reference.
- Limit: The same table records the consequence — death-shape frequency runs in
  the **opposite** direction on 3 of 4 pre-registered rules, re-confirmed
  2026-08-16 over the ten-rule content wave (6 flat/weak, 2 thin, 2 weakly
  opposite, none near the bar). Enemy quality confounds every death-shape
  metric.
- Scaling path: A fresh high-MMR acquisition is the only unblock, and the
  2026-08-20 ops run found the window empty (`docs/BACKLOG.md:44`, head row 2).
  Until then, rules resting on form shape carry hand-reviewed verdicts, not
  measurements — do not add more of them.

**Content ids accumulate and can never be compacted**

- Current capacity: 18 episode-rule ids in
  `packages/core/src/analysis/lessons/episode-rules/index.ts`, plus the matchup
  card set and four string catalogs.
- Limit: Unbounded by construction (see the append-only entry under Tech Debt).
  Every killed rule leaves a tombstone that must keep rendering — e.g.
  `episode:undying:tombstone-needs-a-fight` at `index.ts:365` is itself a
  re-authoring of a founder-killed rule.
- Scaling path: There is none without a migration that rewrites stored refs.
  Accept it and budget for it; the practical mitigation is keeping ids
  content-free so a wording change never needs a new id — which is exactly what
  the derived `matchupCardId` violates.

## Dependencies at Risk

**Both community vendors went down on the same day**

- Risk: 2026-08-18 — STRATZ 503 at the balancer and OpenDota `/health` 500,
  simultaneously. Recorded at `docs/BACKLOG.md:48` (head row 12) with our own
  query ruled out (the 503 precedes GraphQL validation).
- Impact: The read path for a cached match now survives (SPEC-0076 Stage A,
  `apps/api/src/services/matchListService.ts`; Stage A2 for progress and period,
  `apps/api/src/services/progressService.ts:285-321`). What still requires a
  live vendor is report generation for an **uncached** match — by nature, until
  ADR-0023 Stage B.
- Migration path: ADR-0023's staged exit. Stage B (Valve Web API discovery) is
  half-wired: `apps/api/src/env.ts:83,143` already allocates a `steamapi` daily
  cap, but no client calls it — a grep for `api.steampowered.com` over `apps/`
  and `packages/` returns nothing. The existing
  `packages/dota-client/src/valve/client.ts` is the **datafeed** (patches, hero
  and item facts, no key, free), not match discovery. Stage C (GC salt) is
  blocked on a founder decision about which account to use.

**STRATZ carries the largest teaching source**

- Risk: `matchup-knowledge` is the biggest contributor to the mechanism-rate —
  `.claude/rules/analysis-quality.md:76-80` records the 2026-08-18 by-source
  split as `matchup-knowledge 150, explicit-rule 79, episode-rule 74,
death-attribution 14`.
- Impact: Cached match data is immutable and survives an outage (ADR-0006), but
  bracket benchmarks refresh on staleness and new matches stop arriving.
- Mitigation: Own tables have started — `pnpm duel:benchmarks` and
  `pnpm item:benchmarks` rebuild from our own parsed corpus (SPEC-0040 /
  ADR-0017) — but they are snapshots that nothing forces, so they silently age
  after each acquisition wave, and a bracket pair below the sample minimum is
  simply absent.

**The Go parser is outside the pnpm workspace**

- Risk: `services/replay-parser` (35 Go files, 15 of them `_test.go`) is not in
  the workspace, so `pnpm test` never touches it.
- Impact: `.github/workflows/ci.yml:7-13` states the history plainly — "2247
  lines of production Go shipped a corpus with no automated gate at all", and
  the operator machine cannot supply one because Windows Smart App Control
  blocks `go test` non-deterministically.
- Mitigation: Good — a dedicated `go` job now runs `go build`, `go vet`, a
  `gofmt -l` gate and `go test ./...` on a Linux runner, deliberately separate
  so it fails on its own evidence. The residual risk is that this is the only
  place the Go gate can run, so a CI outage means no Go coverage anywhere.

## Missing Critical Features

**No deployment artifact of any kind**

- Problem: Verified — no `Dockerfile`, no `fly.toml`, no `railway`/`render`/
  `vercel` config anywhere in the tree. `docker-compose.yml` is a dev Postgres
  container only.
- Blocks: The Phase 0 gate — first external user. `docs/AUDIT-2026-08.md:412-433`
  lists five conditions between today and a user and finds **four of the five
  terminate in the founder's synchronous time**, which `docs/QUIZZES.md` itself
  calls the project's scarcest resource. Deploy is parked three times knowingly
  (`docs/BACKLOG.md:47`, head row 10).
- Impact: Beyond "cannot show anyone" — the two build bugs at the top of this
  document are only invisible _because_ nothing deploys. The first real deploy
  attempt will hit both before it hits a hosting decision.
- Fix approach: Sequence matters. Fix the bundle and the `data/` path first, add
  a boot smoke check to CI, then choose hosting, then add per-IP rate limiting
  (a stated precondition of reopening the row).

**The mechanics lab and verification ledger are approved but unbuilt**

- Problem: SPEC-0074 (`docs/specs/0074-mechanics-lab-and-ledger.md`, approved
  2026-08-16) specifies a scripted custom-game verifier plus a `mechanic_claims`
  ledger in `#admin`. Grep for `mechanic_claims`/`mechanicClaims` over `apps/`
  and `packages/` returns nothing; there is no such table among the 21 in
  `apps/api/src/db/schema.ts`.
- Blocks: The five queued M3 questions, including the Sniper verdict
  (`docs/BACKLOG.md:49`, head row 11). Emergent-tier content currently rests on
  manual protocols in `docs/protocols/`.
- Impact: Every M3 claim needs a human running a demo lobby by hand, which
  routes yet another item into the founder's queue — the bottleneck the audit
  identifies as primary.

**2D reconstruction is live and the founder has called it a kill candidate**

- Problem: The founder's 2026-08-20 verdict, recorded at
  `docs/BACKLOG.md:396-398`, makes the 2D reconstruction a kill candidate in his
  own words, with its own spec owed (head row 8, item ⑥).
- Files: `packages/ui/src/ReconstructionMap.tsx` (155),
  `apps/web/src/components/EpisodeReconstructionView.tsx` (195),
  `apps/web/src/components/ReportView.tsx:19,302` (the mount),
  `packages/core/src/analysis/episodeReconstruction.ts` (190),
  `apps/api/src/services/reconstructionService.ts` (79),
  `apps/api/src/routes/reconstruction.ts` (57) — 676 lines plus the route
- Impact: A shipped feature (SPEC-0072) that the only user has rejected. Not a
  hard block, but it is live surface area carrying maintenance cost while under
  a removal verdict, and it is one of two SPEC-0072 successors to the deleted
  freeze-frames.
- Fix approach: Write the removal spec before touching code, per house process.
  The load-bearing question is whether the death and ward timelines carry every
  coaching signal the map carried — answer that first, in the spec.

**Room v0 needs a re-scope to match the founder's model**

- Problem: Room shipped 2026-08-18 as a token-gated shareable match report
  (SPEC-0073, ADR-0022). The founder's model, recorded at
  `docs/BACKLOG.md:397-398`: «просто посилання, яким можна поділитись» — a link,
  not a room entity.
- Files: `apps/api/src/db/schema.ts:537,571` (`rooms`, `room_reports`),
  `apps/api/src/services/roomService.ts`, `apps/web/src/room/RoomPage.tsx`,
  `apps/web/src/room/RoomControls.tsx`
- Blocks: The friends-checkpoint, deferred by his word («нічого ще
  показувати»), which in turn gates Phase C clause 3.
- Impact: No functional breakage — the token door works and serves guests. The
  mismatch is conceptual and therefore lives in naming, UI and narrative; likely
  no schema change.

## Test Coverage Gaps

**No end-to-end test of any user flow**

- What's not tested: Sign in with Steam → view a report → share it → read it as
  a guest. Not one of these crosses a browser in any automated run.
- Files: no Playwright config anywhere; `package.json:13` (`test:e2e`, a no-op);
  `.github/workflows/ci.yml` (runs `pnpm lint`, `pnpm test`, `pnpm build` and no
  e2e)
- Risk: The integration tests are strong at the api boundary
  (`apps/api/src/routes/*.test.ts`, and the CI Postgres service exists precisely
  so the `describe.skipIf(DATABASE_URL === undefined)` suites actually execute —
  `.github/workflows/ci.yml:41-46`). What no test covers is the seam between
  browser and api, which is exactly where the guest-token flow lives.
- Priority: High — and note it is _also_ what would have caught the unrunnable
  bundle.
- Fix approach: One Playwright flow (sign in → report → share → guest read) buys
  most of the value. Wire it to a real `test:e2e` script in `apps/web` so the
  root command stops lying.

**Nothing executes the built server**

- What's not tested: That `apps/api/dist/server.js` starts.
- Files: `.github/workflows/ci.yml`, `apps/api/tsup.config.ts`
- Risk: Proven this run — the artifact `pnpm build` produces exits 1 on
  `ERR_MODULE_NOT_FOUND`, and every gate in the project is green.
- Priority: High. It is a one-line CI step and it closes two of the highest-cost
  findings in this document at once.

**70 operator scripts, 30,026 lines, zero tests**

- What's not tested: `apps/api/src/scripts/` — including the tools whose numbers
  become spec acceptance criteria (`probe:episodes`, `probe:episode-rules`,
  `report:candidates`, `duel:benchmarks`) and the ones that spend irreplaceable
  vendor calls (`replay:acquire`, `playback:capture`, `corpus:ingest`).
- Files: `apps/api/src/scripts/` (0 `.test.ts` files)
- Risk: Asymmetric by script. A wrong probe number reaches a spec and is quoted
  for months; a wrong acquisition script burns a weekly window that cannot be
  re-run. The _logic_ those scripts orchestrate is largely tested where it lives
  (`apps/api/src/corpus/replayAcquire.test.ts`,
  `apps/api/src/corpus/playbackCapture.test.ts`), so the gap is the wiring and
  the SQL, not the rules.
- Priority: Medium overall, High for the three acquisition CLIs.
- Fix approach: Do not chase coverage across 70 files. Test the wiring of the
  ones that spend an irreplaceable resource, and rely on `--dry-run` (which they
  already have) for the rest.

**Two portability seams and one append-only rule have no gate**

- What's not tested: (1) `packages/core` staying free of Node/DOM/React; (2)
  `packages/dota-client` never being imported by `apps/web`; (3) shipped content
  ids never disappearing.
- Files: `.claude/rules/core-portability.md`, `.claude/rules/dota-data.md`,
  `packages/core/src/analysis/render.ts:87,94,109`
- Risk: All three currently hold — verified this run. Each fails silently and
  expensively: (1) and (2) surface only when desktop/mobile is attempted, (3)
  surfaces as an exception on a user's saved report.
- Priority: Medium — cheap to close, and the repo already has the pattern
  (`apps/web/src/designTokens.test.ts`,
  `apps/web/src/tailwindSource.test.ts`,
  `apps/api/src/routes/replayAcquisitionBoundary.test.ts`).

**Default 5-second test timeout in three packages**

- What's not tested reliably: `packages/core` and `eval` have **no**
  `vitest.config.ts` at all; `packages/ui/vitest.config.ts` has no
  `testTimeout`. `apps/api`, `apps/web` and `packages/dota-client` all set
  `testTimeout: 30_000`.
- Files: `packages/ui/vitest.config.ts`, `apps/api/vitest.config.ts:17`,
  `apps/web/vitest.config.ts:20`, `packages/dota-client/vitest.config.ts:11`
- Risk: Flake under `turbo`'s parallelism, which is how CI runs them. Logged at
  `docs/BACKLOG.md:46`.
- Priority: Low, but it is a five-minute fix that removes a class of false red.

## Cross-Cutting Observations

**Debt lives in docs, not in code**

A grep for `TODO|FIXME|HACK|XXX` across `apps/`, `packages/`, `services/` and
`eval/` returns exactly one hit, and it is a filename template string inside a
script (`apps/api/src/scripts/docsPathAudit.ts`). For an 84,140-line non-test
codebase this is remarkable discipline — every shortcut is written up in
`docs/BACKLOG.md` with a measurement instead of dropped as a comment.

The cost is real and worth stating: nothing in the source tells a reader that
`derivedIsComplete` is a known gap, that `goldLostHasNoConsumer.test.ts` is
vacuous, or that `Callout` is mismarked. All three are logged — inside a single
1,400-character table cell at `docs/BACKLOG.md:46`. When adding to this
codebase, read the BACKLOG head row for the area you are touching before
trusting a comment, and prefer putting a new gap where the code is rather than
only where the queue is.

**Snapshot numbers age faster than the docs that hold them**

`docs/AUDIT-2026-08.md` warns in its own header that its figures are fixed at
2026-08-16 and do not self-update. Four days later two of them are wrong
(`BACKLOG.md` 202 KB → 256,271 bytes; `CLAUDE.md` 269 → 315 lines). The house
convention already has the right answer — `docs/DATA-VERDICTS.md` pairs every
verdict with a date and the tool that produced it. Apply the same rule to
structural numbers: cite the command, not the value.

---

_Concerns audit: 2026-08-20_

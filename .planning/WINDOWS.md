---
schema_version: 1
open_count: 13
waived_count: 0
fixed_count: 13
total_count: 26
last_updated: 2026-09-07T12:00:00.000Z
---

# Broken Windows Ledger

> Cross-phase defect register. With `workflow.windows_enforce` enabled, `/gsd-ship` blocks while `open_count > 0`.
> Waive with `gsd-tools windows waive <id> "<reason>"` (reason required).
> Mark fixed with `gsd-tools windows fixed <id>`.

| id  | phase | kind         | file                                                                             | line | description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | status | reason | recorded_at              | resolved_at              |
| --- | ----- | ------------ | -------------------------------------------------------------------------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------ | ------------------------ | ------------------------ |
| 1   | 01.1  | unrun-verify | apps/api/src/scripts/replayReparseLocal.ts                                       |      | replay:reparse-local reached 13 of 16 (not the required 16/0) — Windows Application Control blocks the freshly linked Go parser; 3 matches hold pre-bump resourceSamples rows (288 episodes, 0.3%)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | fixed  |        | 2026-08-22T09:15:03.053Z | 2026-08-22T10:09:59.764Z |
| 2   | 01.1  | unmet-truth  | apps/api/src/corpus/replayParse.ts                                               |      | Tier B payload crashes Postgres: match_replay_derived is 337 MB over 16 matches (~21 MB/row jsonb) and the backend died mid-reparse with 'terminating connection because of crash of another server process'. Retries carried the run to a correct final state, so this is survivable, not data loss - but Plan 04's PROJECTED payload cost is now a MEASURED backend crash, and it scales with every acquisition wave.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | open   |        | 2026-08-22T10:10:36.090Z |                          |
| 3   | 01.2  | unrun-verify | apps/api/src/scripts/reportCandidates.ts                                         |      | pnpm report:candidates could not run this session (local Postgres unreachable, ECONNREFUSED 127.0.0.1:5433); floor delta is expected/guaranteed ZERO by construction (zero packages/core files touched across 01.2-06's three commits — confirmed via git diff --stat 15fac5a HEAD), but the quantitative re-run against the last known reading (01.2-03-SUMMARY.md: coaching-rate 432/1633, mechanism 258/1633) is deferred to Plan 07's phase-close re-run.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | fixed  |        | 2026-08-23T09:04:07.565Z | 2026-08-23T11:26:25.714Z |
| 4   | 01.3  | deviation    | apps/api/src/scripts/episodesProbe.ts                                            |      | Reads match_replay_derived via a bare 'select raw' predating SPEC-0085's storage decomposition (01.3-07) -- silently reads every decomposed row as no-positions. Not fixed here (out of this plan's scope); this plan's own corroboration used a safe per-column throwaway workaround instead.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | fixed  |        | 2026-08-24T18:04:38.348Z | 2026-08-25T15:05:13.018Z |
| 5   | 01.3  | deviation    | apps/api/src/db/derivedPayload.ts                                                |      | derivedPayload()'s single jsonb_build_object concatenation across all 25 stream columns OOM-killed the Postgres container (signal 9) three times in a row on this machine reading one row for match 8916184791/8916185131 -- auto-recovered via WAL replay each time, zero data lost, but a real crash risk for any future caller (route/service) reading a full composed payload.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | open   |        | 2026-08-24T18:04:38.681Z |                          |
| 6   | 01.3  | deviation    | apps/api/src/scripts/replayInventory.ts                                          |      | measureSampling()'s own renderInventoryIndex call (same file, ~line 680) carries the identical bug shape fixed in createInventoryObserver at 01.3-15 Task 3: no messages summary, mantaVersion hardcoded undefined. Not fixed -- out of the path Task 3 runs (only --measure-sampling triggers it, a rare one-time operation per docs/RUNBOOK.md, not the weekly replay:reparse-local route).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | open   |        | 2026-08-25T11:36:49.766Z |                          |
| 7   | 01.3  | deviation    | apps/api/src/scripts/deathStateProbe.ts                                          |      | CR-01 (phase-close code review + verification, 01.3-REVIEW.md/01.3-VERIFICATION.md): line 138 tested raw ? 'modifiers', predating the storage decomposition (migrations 0017-0019) -- silently matched zero/near-zero rows for any match parsed by the current parser. Found by the phase-close review and closed same-day via the 01.3 gap-closure task (routed through jsonb_exists(rawResidueColumn(),'modifiers') OR derivedStreamColumn('modifiers') IS NOT NULL, disableCrowdProbe.ts's pattern).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | fixed  |        | 2026-08-25T15:05:29.223Z | 2026-08-25T15:05:52.086Z |
| 8   | 01.3  | deviation    | apps/api/src/scripts/rankAgreementProbe.ts                                       |      | CR-01 (phase-close code review + verification, 01.3-REVIEW.md/01.3-VERIFICATION.md): line 90 tested raw ? 'playerRanks', predating the storage decomposition -- same defect as the deathStateProbe.ts sibling. Found by the phase-close review and closed same-day via the 01.3 gap-closure task.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | fixed  |        | 2026-08-25T15:05:38.989Z | 2026-08-25T15:05:52.427Z |
| 9   | 01.3  | deviation    | apps/api/src/scripts/itemMatchupProbe.ts                                         |      | CR-01 (phase-close code review + verification, 01.3-REVIEW.md/01.3-VERIFICATION.md): lines 228-229 tested raw ?\| array['itemPurchases','itemUses','modifiers'], predating the storage decomposition -- same defect. Found by the phase-close review and closed same-day via the 01.3 gap-closure task.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | fixed  |        | 2026-08-25T15:05:39.325Z | 2026-08-25T15:05:52.771Z |
| 10  | 01.3  | deviation    | apps/api/src/scripts/saveItemWindowProbe.ts                                      |      | CR-01 (phase-close code review + verification, 01.3-REVIEW.md/01.3-VERIFICATION.md): lines 208-209 and 800-801 (two call sites) tested raw ?& array[...], predating the storage decomposition -- same defect. Found by the phase-close review and closed same-day via the 01.3 gap-closure task.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | fixed  |        | 2026-08-25T15:05:39.650Z | 2026-08-25T15:05:53.123Z |
| 11  | 01.4  | deviation    | .planning/phases/01.4-the-own-corpus-door-inserted-2026-08-25/01.4-03-SUMMARY.md |      | 01.4-03: neither expiring match (8879647795, 8879735392) landed -- entity-inventory census 6MB HALT blocks putDerived for any new replay; plan's own landed+terminal=2 check FAILS (0+0<2); founder decision needed before ~8-9h window closes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | fixed  |        | 2026-08-29T10:45:33.643Z | 2026-08-29T11:42:38.644Z |
| 12  | 01.4  | unmet-truth  | .planning/phases/01.4-the-own-corpus-door-inserted-2026-08-25/01.4-07-PLAN.md    |      | must_haves truth 6 unmet: 8879647795/8879735392 not re-banked at 0 vendor calls — a separate stream-column-mapping bug (fixed, PARSER_VERSION bumped) consumed both .dem via a non-throwing but incomplete putDerived before it was found; both .dem now gone; completing the landing requires a fresh download, explicitly not triggered per this plan's own STOP-and-report gate. Window closes ~2026-08-29T19:12Z/20:17Z.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | fixed  |        | 2026-08-29T11:26:52.860Z | 2026-08-29T11:42:01.697Z |
| 13  | 01.7  | deviation    | apps/api/src/corpus/entityFamilyCollapse.ts                                      |      | Widening surfaced a genuine 3-member heterogeneous-pack family (CDOTAPlayerController.m_flMusicOperatorVals) the module's own doc comment said didn't occur; tracked as a named, open exception (entityFamilyCollapse.test.ts) rather than resolved -- whether collapseToFamily needs a fixed-arity carve-out is unresolved                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | open   |        | 2026-08-31T08:18:40.796Z |                          |
| 14  | 01.7  | todo         | apps/api/src/scripts/entityCensusWiden.ts                                        |      | Per-tier five figures (elapsed seconds, classes reached/attempted, bytes) are only durably logged to the ledger on a STOP, not on a successful tier -- a session that ends between tiers (as happened 2026-08-31) loses that timing data permanently; should log on success too                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | open   |        | 2026-08-31T08:18:41.173Z |                          |
| 15  | 01.7  | fixme        | apps/api/src/scripts/replayFieldQuery.ts                                         |      | replay:fields --layer validator (VALID_LAYERS) never widened for the gameEvents layer 01.7-14 minted; filed as a BACKLOG row                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | open   |        | 2026-08-31T22:59:33.626Z |                          |
| 16  | 01.7  | deviation    | docs/generated/replay-field-descriptions.json                                    |      | The 5 routes carrying a docs/REPLAY-FIELD-BARS.md Route bar section still read status:candidate in the JSON, never updated to pre-registered (pre-existing gap from 01.7-12, left as-is per scope boundary)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | open   |        | 2026-08-31T22:59:42.270Z |                          |
| 17  | 01.7  | unrun-verify |                                                                                  |      | pnpm report:candidates could not complete this session -- hit the pre-existing derivedPayload() OOM (docker logs confirmed, WAL auto-recovery, zero data lost); last confirmed coaching/mechanism figures cited with an expected-not-confirmed ZERO delta                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | open   |        | 2026-08-31T22:59:42.756Z |                          |
| 18  | 01.7  | deviation    | docs/DATA-VERDICTS.md                                                            |      | No row for the game-events layer or the container/pointer-segment group, despite 01.7-11's own precedent of one row per batch-mint action; recorded as a deliberate, documented omission at phase close rather than un-requested scope growth                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | open   |        | 2026-08-31T22:59:51.046Z |                          |
| 19  | 01.5  | deviation    | apps/web/src/i18n.tsx                                                            |      | CONTEXT.md D-20 named the renamed damage view «Урон» (Valve's tab spelling); SPEC-0075's glossary rule bans that word for user-facing text, so the visible label ships as «Шкода» instead — flagged for founder review                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | open   |        | 2026-09-02T12:05:36.616Z |                          |
| 20  | 01.5  | deviation    | apps/web/src/components/DamageSection.tsx                                        |      | the damage stream's coverage pair for a single-match view has no natural corpus-scale meaning (no new API route was permitted, and criterion 2 requires every visible number to trace to the match payload) — construed as data.events verbatim on all three positions (banked=bankedAny=population); flagged for founder review of whether a genuinely corpus-wide statistic was intended                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | open   |        | 2026-09-02T12:05:43.612Z |                          |
| 21  | 07    | deviation    | apps/api/src/corpus/streamManifest.ts                                            |      | Hero-attribution resolver gap: AttackerHeroID is a pure string-equality lookup of attacker_name against rostered hero class names, misses every ability/item/modifier source name (64.5% unattributed on a 10-match probe, most of it recoverable). Fix carried forward to 07-04: read damageSource/targetSource as fallbacks, pure function over already-banked data, no re-parse.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | fixed  |        | 2026-09-03T23:15:24.217Z | 2026-09-04T10:08:07.575Z |
| 22  | 07    | deviation    | packages/core/src/domain/replayDerived.ts                                        | 939  | DerivedPlayerStatsEvent's doc comment ('every field set on every entry') is measurably false — 65.8% of rows lack attackerHeroId on 10 real matches; the one-probe-replay measurement that produced it does not generalise. Correction carried forward to 07-04.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | fixed  |        | 2026-09-03T23:15:24.627Z | 2026-09-04T10:08:08.002Z |
| 23  | 07    | unmet-truth  | packages/core/src/analysis/matchRecord.ts                                        |      | sideIndex() pairs matchMetadataPlayers rows to Match.players ordinally per side (Dota's 0-4/128-132 player_slot convention) — an assumption about vendor player-array ordering never independently verified, because no banked stream carries both playerSlot and a hero/account identity                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | open   |        | 2026-09-04T09:01:31.113Z |                          |
| 24  | 07    | deviation    | apps/api/src/services/matchRecordService.ts                                      |      | 07-07 Task 2's acceptance text names a three-key getStreams list; the shipped list is four keys (goldLostSteps, per 07-05's own founder-ruled widening) — the route test asserts the real four-key list, unchanged from 07-05                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | open   |        | 2026-09-04T12:09:57.092Z |                          |
| 25  | 07.1  | unrun-verify | .planning/phases/07.1-zapis-nazivaye-kogo-i-chim/07.1-06.1-PLAN.md               |      | Manual visual verification of #/match/8978267656/effects (wide+narrow viewport: three-panel layout, enemy=red/self+ally=green colour, accordion, one-decimal rounding) was not performed -- executor's environment forbade starting a dev server. Layout/colour/rounding are proven at the accessible-query/unit level only.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | fixed  |        | 2026-09-05T00:47:11.406Z | 2026-09-05T11:30:00.000Z |
| 26  | 07.1  | unmet-truth  | apps/web/src/components/AbilityMatrixTable.tsx                                   |      | The effects view's document scrolled sideways — re-measured 2026-09-06 by walking the DOM: documentElement.scrollWidth 1347 against 1265 at 1280 and 942 against 375 at 390, with the document's right edge matching TO THE PIXEL the right edge of a span.sr-only carrying RelationValue's relation label. The cause was never the matrix's width: Tailwind's sr-only is position:absolute, and an absolutely positioned box is clipped by an overflow ancestor only when that ancestor is its containing block — so an overflow-x-auto div with no 'relative' clipped the table it wrapped and let every hidden label inside that table through into the root scroller. Nor was it one table's defect: the same construction wrapped all ten DataTables in the app. Fixed in 013723b by making every scroller a containing block; measured after, on the same harness: 1585=1585, 1265=1265, 375=375. apps/web/src/scrollerContainment.test.ts fails, naming file and line, if a scroller loses its 'relative'. Two readings in this row's original text were luck rather than health — 'clean at 390' (2026-09-05) and 'clean at 1600' (2026-09-06) both meant only that the escaping labels happened to land inside those viewports. | fixed  |        | 2026-09-05T18:00:00.000Z | 2026-09-07T12:00:00.000Z |

```json
[
  {
    "id": 1,
    "kind": "unrun-verify",
    "phase": "01.1",
    "file": "apps/api/src/scripts/replayReparseLocal.ts",
    "line": null,
    "description": "replay:reparse-local reached 13 of 16 (not the required 16/0) — Windows Application Control blocks the freshly linked Go parser; 3 matches hold pre-bump resourceSamples rows (288 episodes, 0.3%)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-08-22T09:15:03.053Z",
    "resolved_at": "2026-08-22T10:09:59.764Z"
  },
  {
    "id": 2,
    "kind": "unmet-truth",
    "phase": "01.1",
    "file": "apps/api/src/corpus/replayParse.ts",
    "line": null,
    "description": "Tier B payload crashes Postgres: match_replay_derived is 337 MB over 16 matches (~21 MB/row jsonb) and the backend died mid-reparse with 'terminating connection because of crash of another server process'. Retries carried the run to a correct final state, so this is survivable, not data loss - but Plan 04's PROJECTED payload cost is now a MEASURED backend crash, and it scales with every acquisition wave.",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-08-22T10:10:36.090Z",
    "resolved_at": null
  },
  {
    "id": 3,
    "kind": "unrun-verify",
    "phase": "01.2",
    "file": "apps/api/src/scripts/reportCandidates.ts",
    "line": null,
    "description": "pnpm report:candidates could not run this session (local Postgres unreachable, ECONNREFUSED 127.0.0.1:5433); floor delta is expected/guaranteed ZERO by construction (zero packages/core files touched across 01.2-06's three commits — confirmed via git diff --stat 15fac5a HEAD), but the quantitative re-run against the last known reading (01.2-03-SUMMARY.md: coaching-rate 432/1633, mechanism 258/1633) is deferred to Plan 07's phase-close re-run.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-08-23T09:04:07.565Z",
    "resolved_at": "2026-08-23T11:26:25.714Z"
  },
  {
    "id": 4,
    "kind": "deviation",
    "phase": "01.3",
    "file": "apps/api/src/scripts/episodesProbe.ts",
    "line": null,
    "description": "Reads match_replay_derived via a bare 'select raw' predating SPEC-0085's storage decomposition (01.3-07) -- silently reads every decomposed row as no-positions. Not fixed here (out of this plan's scope); this plan's own corroboration used a safe per-column throwaway workaround instead.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-08-24T18:04:38.348Z",
    "resolved_at": "2026-08-25T15:05:13.018Z"
  },
  {
    "id": 5,
    "kind": "deviation",
    "phase": "01.3",
    "file": "apps/api/src/db/derivedPayload.ts",
    "line": null,
    "description": "derivedPayload()'s single jsonb_build_object concatenation across all 25 stream columns OOM-killed the Postgres container (signal 9) three times in a row on this machine reading one row for match 8916184791/8916185131 -- auto-recovered via WAL replay each time, zero data lost, but a real crash risk for any future caller (route/service) reading a full composed payload.",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-08-24T18:04:38.681Z",
    "resolved_at": null
  },
  {
    "id": 6,
    "kind": "deviation",
    "phase": "01.3",
    "file": "apps/api/src/scripts/replayInventory.ts",
    "line": null,
    "description": "measureSampling()'s own renderInventoryIndex call (same file, ~line 680) carries the identical bug shape fixed in createInventoryObserver at 01.3-15 Task 3: no messages summary, mantaVersion hardcoded undefined. Not fixed -- out of the path Task 3 runs (only --measure-sampling triggers it, a rare one-time operation per docs/RUNBOOK.md, not the weekly replay:reparse-local route).",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-08-25T11:36:49.766Z",
    "resolved_at": null
  },
  {
    "id": 7,
    "kind": "deviation",
    "phase": "01.3",
    "file": "apps/api/src/scripts/deathStateProbe.ts",
    "line": null,
    "description": "CR-01 (phase-close code review + verification, 01.3-REVIEW.md/01.3-VERIFICATION.md): line 138 tested raw ? 'modifiers', predating the storage decomposition (migrations 0017-0019) -- silently matched zero/near-zero rows for any match parsed by the current parser. Found by the phase-close review and closed same-day via the 01.3 gap-closure task (routed through jsonb_exists(rawResidueColumn(),'modifiers') OR derivedStreamColumn('modifiers') IS NOT NULL, disableCrowdProbe.ts's pattern).",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-08-25T15:05:29.223Z",
    "resolved_at": "2026-08-25T15:05:52.086Z"
  },
  {
    "id": 8,
    "kind": "deviation",
    "phase": "01.3",
    "file": "apps/api/src/scripts/rankAgreementProbe.ts",
    "line": null,
    "description": "CR-01 (phase-close code review + verification, 01.3-REVIEW.md/01.3-VERIFICATION.md): line 90 tested raw ? 'playerRanks', predating the storage decomposition -- same defect as the deathStateProbe.ts sibling. Found by the phase-close review and closed same-day via the 01.3 gap-closure task.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-08-25T15:05:38.989Z",
    "resolved_at": "2026-08-25T15:05:52.427Z"
  },
  {
    "id": 9,
    "kind": "deviation",
    "phase": "01.3",
    "file": "apps/api/src/scripts/itemMatchupProbe.ts",
    "line": null,
    "description": "CR-01 (phase-close code review + verification, 01.3-REVIEW.md/01.3-VERIFICATION.md): lines 228-229 tested raw ?| array['itemPurchases','itemUses','modifiers'], predating the storage decomposition -- same defect. Found by the phase-close review and closed same-day via the 01.3 gap-closure task.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-08-25T15:05:39.325Z",
    "resolved_at": "2026-08-25T15:05:52.771Z"
  },
  {
    "id": 10,
    "kind": "deviation",
    "phase": "01.3",
    "file": "apps/api/src/scripts/saveItemWindowProbe.ts",
    "line": null,
    "description": "CR-01 (phase-close code review + verification, 01.3-REVIEW.md/01.3-VERIFICATION.md): lines 208-209 and 800-801 (two call sites) tested raw ?& array[...], predating the storage decomposition -- same defect. Found by the phase-close review and closed same-day via the 01.3 gap-closure task.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-08-25T15:05:39.650Z",
    "resolved_at": "2026-08-25T15:05:53.123Z"
  },
  {
    "id": 11,
    "kind": "deviation",
    "phase": "01.4",
    "file": ".planning/phases/01.4-the-own-corpus-door-inserted-2026-08-25/01.4-03-SUMMARY.md",
    "line": null,
    "description": "01.4-03: neither expiring match (8879647795, 8879735392) landed -- entity-inventory census 6MB HALT blocks putDerived for any new replay; plan's own landed+terminal=2 check FAILS (0+0<2); founder decision needed before ~8-9h window closes",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-08-29T10:45:33.643Z",
    "resolved_at": "2026-08-29T11:42:38.644Z"
  },
  {
    "id": 12,
    "kind": "unmet-truth",
    "phase": "01.4",
    "file": ".planning/phases/01.4-the-own-corpus-door-inserted-2026-08-25/01.4-07-PLAN.md",
    "line": null,
    "description": "must_haves truth 6 unmet: 8879647795/8879735392 not re-banked at 0 vendor calls — a separate stream-column-mapping bug (fixed, PARSER_VERSION bumped) consumed both .dem via a non-throwing but incomplete putDerived before it was found; both .dem now gone; completing the landing requires a fresh download, explicitly not triggered per this plan's own STOP-and-report gate. Window closes ~2026-08-29T19:12Z/20:17Z.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-08-29T11:26:52.860Z",
    "resolved_at": "2026-08-29T11:42:01.697Z"
  },
  {
    "id": 13,
    "kind": "deviation",
    "phase": "01.7",
    "file": "apps/api/src/corpus/entityFamilyCollapse.ts",
    "line": null,
    "description": "Widening surfaced a genuine 3-member heterogeneous-pack family (CDOTAPlayerController.m_flMusicOperatorVals) the module's own doc comment said didn't occur; tracked as a named, open exception (entityFamilyCollapse.test.ts) rather than resolved -- whether collapseToFamily needs a fixed-arity carve-out is unresolved",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-08-31T08:18:40.796Z",
    "resolved_at": null
  },
  {
    "id": 14,
    "kind": "todo",
    "phase": "01.7",
    "file": "apps/api/src/scripts/entityCensusWiden.ts",
    "line": null,
    "description": "Per-tier five figures (elapsed seconds, classes reached/attempted, bytes) are only durably logged to the ledger on a STOP, not on a successful tier -- a session that ends between tiers (as happened 2026-08-31) loses that timing data permanently; should log on success too",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-08-31T08:18:41.173Z",
    "resolved_at": null
  },
  {
    "id": 15,
    "kind": "fixme",
    "phase": "01.7",
    "file": "apps/api/src/scripts/replayFieldQuery.ts",
    "line": null,
    "description": "replay:fields --layer validator (VALID_LAYERS) never widened for the gameEvents layer 01.7-14 minted; filed as a BACKLOG row",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-08-31T22:59:33.626Z",
    "resolved_at": null
  },
  {
    "id": 16,
    "kind": "deviation",
    "phase": "01.7",
    "file": "docs/generated/replay-field-descriptions.json",
    "line": null,
    "description": "The 5 routes carrying a docs/REPLAY-FIELD-BARS.md Route bar section still read status:candidate in the JSON, never updated to pre-registered (pre-existing gap from 01.7-12, left as-is per scope boundary)",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-08-31T22:59:42.270Z",
    "resolved_at": null
  },
  {
    "id": 17,
    "kind": "unrun-verify",
    "phase": "01.7",
    "file": "",
    "line": null,
    "description": "pnpm report:candidates could not complete this session -- hit the pre-existing derivedPayload() OOM (docker logs confirmed, WAL auto-recovery, zero data lost); last confirmed coaching/mechanism figures cited with an expected-not-confirmed ZERO delta",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-08-31T22:59:42.756Z",
    "resolved_at": null
  },
  {
    "id": 18,
    "kind": "deviation",
    "phase": "01.7",
    "file": "docs/DATA-VERDICTS.md",
    "line": null,
    "description": "No row for the game-events layer or the container/pointer-segment group, despite 01.7-11's own precedent of one row per batch-mint action; recorded as a deliberate, documented omission at phase close rather than un-requested scope growth",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-08-31T22:59:51.046Z",
    "resolved_at": null
  },
  {
    "id": 19,
    "kind": "deviation",
    "phase": "01.5",
    "file": "apps/web/src/i18n.tsx",
    "line": null,
    "description": "CONTEXT.md D-20 named the renamed damage view «Урон» (Valve's tab spelling); SPEC-0075's glossary rule bans that word for user-facing text, so the visible label ships as «Шкода» instead — flagged for founder review",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-09-02T12:05:36.616Z",
    "resolved_at": null
  },
  {
    "id": 20,
    "kind": "deviation",
    "phase": "01.5",
    "file": "apps/web/src/components/DamageSection.tsx",
    "line": null,
    "description": "the damage stream's coverage pair for a single-match view has no natural corpus-scale meaning (no new API route was permitted, and criterion 2 requires every visible number to trace to the match payload) — construed as data.events verbatim on all three positions (banked=bankedAny=population); flagged for founder review of whether a genuinely corpus-wide statistic was intended",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-09-02T12:05:43.612Z",
    "resolved_at": null
  },
  {
    "id": 21,
    "kind": "deviation",
    "phase": "07",
    "file": "apps/api/src/corpus/streamManifest.ts",
    "line": null,
    "description": "Hero-attribution resolver gap: AttackerHeroID is a pure string-equality lookup of attacker_name against rostered hero class names, misses every ability/item/modifier source name (64.5% unattributed on a 10-match probe, most of it recoverable). Fix carried forward to 07-04: read damageSource/targetSource as fallbacks, pure function over already-banked data, no re-parse.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-03T23:15:24.217Z",
    "resolved_at": "2026-09-04T10:08:07.575Z"
  },
  {
    "id": 22,
    "kind": "deviation",
    "phase": "07",
    "file": "packages/core/src/domain/replayDerived.ts",
    "line": 939,
    "description": "DerivedPlayerStatsEvent's doc comment ('every field set on every entry') is measurably false — 65.8% of rows lack attackerHeroId on 10 real matches; the one-probe-replay measurement that produced it does not generalise. Correction carried forward to 07-04.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-03T23:15:24.627Z",
    "resolved_at": "2026-09-04T10:08:08.002Z"
  },
  {
    "id": 23,
    "kind": "unmet-truth",
    "phase": "07",
    "file": "packages/core/src/analysis/matchRecord.ts",
    "line": null,
    "description": "sideIndex() pairs matchMetadataPlayers rows to Match.players ordinally per side (Dota's 0-4/128-132 player_slot convention) — an assumption about vendor player-array ordering never independently verified, because no banked stream carries both playerSlot and a hero/account identity",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-09-04T09:01:31.113Z",
    "resolved_at": null
  },
  {
    "id": 24,
    "kind": "deviation",
    "phase": "07",
    "file": "apps/api/src/services/matchRecordService.ts",
    "line": null,
    "description": "07-07 Task 2's acceptance text names a three-key getStreams list; the shipped list is four keys (goldLostSteps, per 07-05's own founder-ruled widening) — the route test asserts the real four-key list, unchanged from 07-05",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-09-04T12:09:57.092Z",
    "resolved_at": null
  },
  {
    "id": 25,
    "kind": "unrun-verify",
    "phase": "07.1",
    "file": ".planning/phases/07.1-zapis-nazivaye-kogo-i-chim/07.1-06.1-PLAN.md",
    "line": null,
    "description": "Manual visual verification of #/match/8978267656/effects (wide+narrow viewport: three-panel layout, enemy=red/self+ally=green colour, accordion, one-decimal rounding) was not performed -- executor's environment forbade starting a dev server. Layout/colour/rounding are proven at the accessible-query/unit level only.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-05T00:47:11.406Z",
    "resolved_at": "2026-09-05T11:30:00.000Z"
  },
  {
    "id": 26,
    "kind": "unmet-truth",
    "phase": "07.1",
    "file": "apps/web/src/components/AbilityMatrixTable.tsx",
    "line": null,
    "description": "The effects view's document scrolled sideways — re-measured 2026-09-06 by walking the DOM: documentElement.scrollWidth 1347 against 1265 at 1280 and 942 against 375 at 390, with the document's right edge matching TO THE PIXEL the right edge of a span.sr-only carrying RelationValue's relation label. The cause was never the matrix's width: Tailwind's sr-only is position:absolute, and an absolutely positioned box is clipped by an overflow ancestor only when that ancestor is its containing block — so an overflow-x-auto div with no 'relative' clipped the table it wrapped and let every hidden label inside that table through into the root scroller. Nor was it one table's defect: the same construction wrapped all ten DataTables in the app. Fixed in 013723b by making every scroller a containing block; measured after, on the same harness: 1585=1585, 1265=1265, 375=375. apps/web/src/scrollerContainment.test.ts fails, naming file and line, if a scroller loses its 'relative'. Two readings in this row's original text were luck rather than health — 'clean at 390' (2026-09-05) and 'clean at 1600' (2026-09-06) both meant only that the escaping labels happened to land inside those viewports.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-05T18:00:00.000Z",
    "resolved_at": "2026-09-07T12:00:00.000Z"
  }
]
```

## Correction — entry 12's cause statement (2026-08-29, orchestrator)

Entry 12 above records that a "stream-column-mapping bug ... consumed both `.dem`
via a non-throwing but incomplete `putDerived`". The OUTCOME is right — both
`.dem` were consumed, and 01.4-08 recovered both ids from a fresh download. The
CAUSE is not supported by the table and must not be cited.

Measured corpus-wide after 01.4-08 closed: **18** rows carry a non-null `heal`,
and **0** rows have a `stream_manifest` claiming heal while the column is NULL.
The sixteen public rows were banked 2026-08-24 17:37-17:39Z at
`2026-08-24.death-fields-and-owned-units` — after `b14afcf` introduced the
divergent `{ key: "heals", column: "heals" }` entries — carrying real arrays
(9,755 / 3,418 / 6,158 / 8,576 heal events) with an EMPTY `raw` residue. Empty
residue means `heals` was registered, stripped by `residueOf`, and still reached
the `heal` column: the pre-fix write worked. Older rows read NULL because they
predate the column, which is `unattempted`, not loss.

The code change (`DERIVED_STREAMS.column` now holding real Drizzle property
names, `streamColumnValues` reading it) is correct hardening and stands. Why
01.4-07 read NULL was never established; a read keyed by payload name rather
than column is an unverified hypothesis. Full statement: `STATE.md` § Decisions
and `01.4-07-SUMMARY.md`'s correction block.

---

## 25. Чотири дефекти подання, схвалені до виправлення 2026-09-04 — ще не зроблені

**Status:** open. Approved by the founder on 2026-09-04 («зараз, до закриття
фази») after he inspected match `8978267656` for Phase 7's criterion 6 and
answered «не можу судити через подання». Recorded here because they were agreed
in conversation and existed nowhere on disk — his own standing request is that
deferred items be written down rather than carried between sessions.

**In Phase 7's own scope** (the «Табло» summary columns 07-09 shipped):

1. **`scoreboardControlDuration` has no direction.** The column reads «Контроль»
   and the founder guessed it meant control applied TO the hero. It is control
   the hero APPLIED — `sumControlDurationByHero`'s own doc says «every id gets a
   row, including one that applied no control at all». Proposed: «Контролю
   накладено». Wording not yet ratified.
2. **`scoreboardHealingGiven` reads «Дано хілу»** and his first thought was
   «дровка не хілить». Whoever fixes this must first read what
   `summariseMatchHealing` counts — in particular whether self-healing is
   included — and label accordingly, rather than picking a prettier phrase.

**Outside Phase 7** (SPEC-0046 and earlier, same defect class):

3. **`DamageSection.tsx` renders a real zero as a BLANK cell.** `heroColumns`'
   `numeric(..., blankWhenZero)` does `if (blankWhenZero && n <= 0) return ""`,
   and the module comment argues FOR it («a column of zeros on most heroes would
   still be noise»). This directly contradicts Phase 7's criterion 4 — absent
   means «the parser could not read it», zero means zero — so the app now ships
   two opposite conventions in adjacent tables. The founder hit it: Doom's blank
   «Від його юнітів» and «По собі» cells are real zeros, and he read them as
   missing data.
4. **The damage table mixes dealt and received with no separation.** «По героях,
   разом» sits beside «Від героїв» — one is damage dealt, the other damage
   taken — with no grouping, colour or prefix to tell them apart. Valve solves
   the same problem with separate blocks and headers
   (`.planning/reference/screens/06-details-damage-mitigated.jpg`). Also: the
   «Командний шар» section sits FIRST on the match page and carries nothing the
   founder found useful.

**Why these are not Phase 7.1's job.** 7.1 rebuilds «Ефекти» as an ability ×
hero matrix and then extends that shape to «Шкода» and «Лікування». These four
are corrections to what is on screen TODAY, cheap, and agreed before that
rebuild starts. Doing them inside 7.1 would hide four honest bug fixes inside a
redesign.

Re-check whether #3 is still live with:
`grep -n "blankWhenZero" apps/web/src/components/DamageSection.tsx`

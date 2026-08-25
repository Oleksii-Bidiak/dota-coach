---
schema_version: 1
open_count: 4
waived_count: 0
fixed_count: 2
total_count: 6
last_updated: 2026-08-25T11:36:49.766Z
---

# Broken Windows Ledger

> Cross-phase defect register. With `workflow.windows_enforce` enabled, `/gsd-ship` blocks while `open_count > 0`.
> Waive with `gsd-tools windows waive <id> "<reason>"` (reason required).
> Mark fixed with `gsd-tools windows fixed <id>`.

| id | phase | kind | file | line | description | status | reason | recorded_at | resolved_at |
|----|-------|------|------|------|-------------|--------|--------|-------------|-------------|
| 1 | 01.1 | unrun-verify | apps/api/src/scripts/replayReparseLocal.ts |  | replay:reparse-local reached 13 of 16 (not the required 16/0) — Windows Application Control blocks the freshly linked Go parser; 3 matches hold pre-bump resourceSamples rows (288 episodes, 0.3%) | fixed |  | 2026-08-22T09:15:03.053Z | 2026-08-22T10:09:59.764Z |
| 2 | 01.1 | unmet-truth | apps/api/src/corpus/replayParse.ts |  | Tier B payload crashes Postgres: match_replay_derived is 337 MB over 16 matches (~21 MB/row jsonb) and the backend died mid-reparse with 'terminating connection because of crash of another server process'. Retries carried the run to a correct final state, so this is survivable, not data loss - but Plan 04's PROJECTED payload cost is now a MEASURED backend crash, and it scales with every acquisition wave. | open |  | 2026-08-22T10:10:36.090Z |  |
| 3 | 01.2 | unrun-verify | apps/api/src/scripts/reportCandidates.ts |  | pnpm report:candidates could not run this session (local Postgres unreachable, ECONNREFUSED 127.0.0.1:5433); floor delta is expected/guaranteed ZERO by construction (zero packages/core files touched across 01.2-06's three commits — confirmed via git diff --stat 15fac5a HEAD), but the quantitative re-run against the last known reading (01.2-03-SUMMARY.md: coaching-rate 432/1633, mechanism 258/1633) is deferred to Plan 07's phase-close re-run. | fixed |  | 2026-08-23T09:04:07.565Z | 2026-08-23T11:26:25.714Z |
| 4 | 01.3 | deviation | apps/api/src/scripts/episodesProbe.ts |  | Reads match_replay_derived via a bare 'select raw' predating SPEC-0085's storage decomposition (01.3-07) -- silently reads every decomposed row as no-positions. Not fixed here (out of this plan's scope); this plan's own corroboration used a safe per-column throwaway workaround instead. | open |  | 2026-08-24T18:04:38.348Z |  |
| 5 | 01.3 | deviation | apps/api/src/db/derivedPayload.ts |  | derivedPayload()'s single jsonb_build_object concatenation across all 25 stream columns OOM-killed the Postgres container (signal 9) three times in a row on this machine reading one row for match 8916184791/8916185131 -- auto-recovered via WAL replay each time, zero data lost, but a real crash risk for any future caller (route/service) reading a full composed payload. | open |  | 2026-08-24T18:04:38.681Z |  |
| 6 | 01.3 | deviation | apps/api/src/scripts/replayInventory.ts |  | measureSampling()'s own renderInventoryIndex call (same file, ~line 680) carries the identical bug shape fixed in createInventoryObserver at 01.3-15 Task 3: no messages summary, mantaVersion hardcoded undefined. Not fixed -- out of the path Task 3 runs (only --measure-sampling triggers it, a rare one-time operation per docs/RUNBOOK.md, not the weekly replay:reparse-local route). | open |  | 2026-08-25T11:36:49.766Z |  |

````json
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
    "status": "open",
    "reason": "",
    "recorded_at": "2026-08-24T18:04:38.348Z",
    "resolved_at": null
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
  }
]
````

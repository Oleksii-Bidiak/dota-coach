---
schema_version: 1
open_count: 1
waived_count: 0
fixed_count: 1
total_count: 2
last_updated: 2026-08-22T10:10:36.090Z
---

# Broken Windows Ledger

> Cross-phase defect register. With `workflow.windows_enforce` enabled, `/gsd-ship` blocks while `open_count > 0`.
> Waive with `gsd-tools windows waive <id> "<reason>"` (reason required).
> Mark fixed with `gsd-tools windows fixed <id>`.

| id | phase | kind | file | line | description | status | reason | recorded_at | resolved_at |
|----|-------|------|------|------|-------------|--------|--------|-------------|-------------|
| 1 | 01.1 | unrun-verify | apps/api/src/scripts/replayReparseLocal.ts |  | replay:reparse-local reached 13 of 16 (not the required 16/0) — Windows Application Control blocks the freshly linked Go parser; 3 matches hold pre-bump resourceSamples rows (288 episodes, 0.3%) | fixed |  | 2026-08-22T09:15:03.053Z | 2026-08-22T10:09:59.764Z |
| 2 | 01.1 | unmet-truth | apps/api/src/corpus/replayParse.ts |  | Tier B payload crashes Postgres: match_replay_derived is 337 MB over 16 matches (~21 MB/row jsonb) and the backend died mid-reparse with 'terminating connection because of crash of another server process'. Retries carried the run to a correct final state, so this is survivable, not data loss - but Plan 04's PROJECTED payload cost is now a MEASURED backend crash, and it scales with every acquisition wave. | open |  | 2026-08-22T10:10:36.090Z |  |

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
  }
]
````

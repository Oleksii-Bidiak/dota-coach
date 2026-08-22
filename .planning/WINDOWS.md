---
schema_version: 1
open_count: 1
waived_count: 0
fixed_count: 0
total_count: 1
last_updated: 2026-08-22T09:15:03.053Z
---

# Broken Windows Ledger

> Cross-phase defect register. With `workflow.windows_enforce` enabled, `/gsd-ship` blocks while `open_count > 0`.
> Waive with `gsd-tools windows waive <id> "<reason>"` (reason required).
> Mark fixed with `gsd-tools windows fixed <id>`.

| id | phase | kind | file | line | description | status | reason | recorded_at | resolved_at |
|----|-------|------|------|------|-------------|--------|--------|-------------|-------------|
| 1 | 01.1 | unrun-verify | apps/api/src/scripts/replayReparseLocal.ts |  | replay:reparse-local reached 13 of 16 (not the required 16/0) — Windows Application Control blocks the freshly linked Go parser; 3 matches hold pre-bump resourceSamples rows (288 episodes, 0.3%) | open |  | 2026-08-22T09:15:03.053Z |  |

````json
[
  {
    "id": 1,
    "kind": "unrun-verify",
    "phase": "01.1",
    "file": "apps/api/src/scripts/replayReparseLocal.ts",
    "line": null,
    "description": "replay:reparse-local reached 13 of 16 (not the required 16/0) — Windows Application Control blocks the freshly linked Go parser; 3 matches hold pre-bump resourceSamples rows (288 episodes, 0.3%)",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-08-22T09:15:03.053Z",
    "resolved_at": null
  }
]
````

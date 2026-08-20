# Synthesis summary

Entry point for `gsd-roadmapper`. Ingest mode: `new`. Source: `CLASSIFICATIONS_DIR` = `.planning/intel/classifications/` (49 files, all manifest-declared, `confidence: high`).

## Doc counts by type

| type      | count  |
| --------- | ------ |
| ADR       | 24     |
| SPEC      | 15     |
| DOC       | 10     |
| PRD       | 0      |
| **total** | **49** |

## Decisions locked (24)

All 24 ADRs are `locked: true`, `Status: accepted`. Source paths: `docs/adr/0001-…` through `docs/adr/0024-…` (see `decisions.md` for the full list with per-decision detail). Notable structure found while synthesizing:

- Explicit extension (not contradiction): ADR-0021 extends ADR-0015.
- Explicit trigger-fulfillment (not contradiction): ADR-0016 answers a trigger opened by ADR-0013 §8.
- Explicit partial supersession: ADR-0020 rewrites one Phase-C gate clause carried in `STRATEGY-2026H2.md` (attributed to ADR-0019's framing).
- Explicit named retirement of a lower-precedence doc: ADR-0024 names `docs/WORKFLOW.md` as the first document retired under its own supersession rule.
- Staged, conditional future changes (not yet enacted): ADR-0023's five-stage vendor exit touches ADR-0006/0012/0013/0016/0017; only Stage A is live.

Full detail and reasoning for each: `INGEST-CONFLICTS.md` INFO bucket.

## Requirements extracted (0)

No PRD-classified documents in this ingest. `requirements.md` documents the absence explicitly. Product-facing intent is carried instead by `docs/PRODUCT.md` (→ `context.md`, topic "Product — personas, user stories, success criteria") and by the 15 SPECs (→ `constraints.md`).

## Constraints (15)

By type: `api-contract` 5 (SPEC-0018, 0060, 0073, 0076, 0078), `schema` 4 (SPEC-0068, 0069, 0074, 0077), `protocol` 4 (SPEC-0033, 0034, 0035, 0053), `nfr` 2 (SPEC-0003, 0075).

By implementation status (as recorded in each SPEC's own Status line): implemented/shipped 8 (0003, 0018-cheap-half, 0068, 0069, 0073, 0075-phases-1-2, 0077), approved/forward work 4 (0060, 0074, 0076, 0078), probe-complete/closed 3 (0033, 0035, 0053 — 0034 also complete). See `constraints.md` for per-spec detail; downstream planning should treat "approved" entries as backlog candidates, not existing behaviour.

## Context topics (10)

`docs/business/GO-TO-MARKET.md`, `docs/business/STRATEGY-2026H2.md`, `docs/VENDOR-INVENTORY.md`, `docs/ARCHITECTURE.md`, `docs/AUDIT-2026-08.md`, `docs/BACKLOG.md`, `docs/DATA-VERDICTS.md`, `docs/PRODUCT.md`, `docs/ROADMAP.md`, `docs/WORKFLOW.md`. See `context.md` for topic-keyed notes. `docs/WORKFLOW.md`'s entry carries a flag: ADR-0024 names it superseded, but the file's own text does not acknowledge this.

## Cross-cutting constraint carried forward from CLAUDE.md / rules (not a separate doc in this ingest, but load-bearing for every downstream decision)

**FAIR PLAY is a non-negotiable product invariant**, present throughout the ingested corpus (ADR-0018, ADR-0022, SPEC-0033, SPEC-0068, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md` all cite it): no in-match advantage; coaching is post-match only; the sole exception is the team's own Dota custom-game lobby; never read game memory, inject into the game process, automate input, or modify game files; read-only official GSI only, used for post-match capture, never live edge. `gsd-roadmapper` should treat this as a standing constraint on every feature, not a one-time requirement.

## Conflicts

- **BLOCKERS: 0**
- **WARNINGS (competing-variants): 0**
- **INFO (auto-resolved / transparency notes): 8**

Full report: `../INGEST-CONFLICTS.md`

## Per-type intel files

- `decisions.md` — 24 ADR entries
- `requirements.md` — 0 entries (absence documented)
- `constraints.md` — 15 SPEC entries
- `context.md` — 10 DOC topic entries

## STATUS: READY — safe to route

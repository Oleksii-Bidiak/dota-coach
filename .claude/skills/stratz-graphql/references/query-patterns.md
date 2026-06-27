# STRATZ query patterns (reference)

Load when actually writing queries. Verify field names with the schema explorer
before relying on them — STRATZ iterates fast and fields change.

## Principles
- One query per use case, scoped to a single `core` return type.
- Always paginate/limit. Never request unbounded lists.
- Prefer IDs + the few stats you render over fat nested objects.

## Field → core type mapping (fill in as you build)

| use case            | STRATZ entry point (verify!) | core return type        |
|---------------------|------------------------------|-------------------------|
| match overview      | `match(id)`                  | `Match`                 |
| player performance  | `match.players`              | `PlayerPerformance`     |
| player recent games | `player(steamAccountId).matches` | `MatchSummary[]`    |
| hero benchmarks     | `heroStats`                  | `HeroBenchmark`         |
| draft / picks-bans  | `match.pickBans`             | `DraftState`            |
| contribution score  | `match.players.imp`          | part of `PlayerPerformance` (IMP) |

## Notes
- IMP (Individual Match Performance) is a STRATZ metric (−100..+100) describing a
  player's contribution to win probability — useful as a headline number, but
  always pair it with concrete evidence in coach reports.
- Benchmarks must be bracket-aware (compare like with like).
- Keep this table truthful: if a field doesn't exist, fix the row rather than
  guessing.

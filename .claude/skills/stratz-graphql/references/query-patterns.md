# STRATZ query patterns (reference)

Load when actually writing queries. Verify field names with the schema explorer
before relying on them — STRATZ iterates fast and fields change.

## Principles

- One query per use case, scoped to a single `core` return type.
- Always paginate/limit. Never request unbounded lists.
- Prefer IDs + the few stats you render over fat nested objects.

## Field → core type mapping (fill in as you build)

| use case            | STRATZ entry point (verify!)                                                     | core return type                  | live-verified                                          |
| ------------------- | -------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------ |
| match overview      | `match(id)`                                                                      | `Match`                           | no — zod-guarded in `stratz/queries.ts`                |
| player performance  | `match.players` (+ optional `stats { lastHitsPerMinute, deathEvents { time } }`) | `PlayerPerformance`               | no — optional fields degrade gracefully                |
| player recent games | `player(steamAccountId).matches(request: { take, lobbyTypeIds: [RANKED] })`      | `MatchSummary[]`                  | no                                                     |
| hero benchmarks     | `heroStats.stats(heroIds, bracketIds)`                                           | `HeroBenchmark`                   | no — most uncertain shape; report degrades if it fails |
| draft / picks-bans  | `match.pickBans`                                                                 | `DraftState`                      | not used yet                                           |
| contribution score  | `match.players.imp`                                                              | part of `PlayerPerformance` (IMP) | no                                                     |

> First run with a real `STRATZ_API_TOKEN`: if a query 400s, fix the field in
> `packages/dota-client/src/stratz/queries.ts`, then flip the row to "yes".

## Notes

- IMP (Individual Match Performance) is a STRATZ metric (−100..+100) describing a
  player's contribution to win probability — useful as a headline number, but
  always pair it with concrete evidence in coach reports.
- Benchmarks must be bracket-aware (compare like with like).
- Keep this table truthful: if a field doesn't exist, fix the row rather than
  guessing.

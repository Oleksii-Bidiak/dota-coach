import { sql, type SQL, type SQLWrapper } from "drizzle-orm";

/**
 * The correct "does this jsonb array field carry an event" predicate — a
 * fix for the LAX-mode `jsonb_path_exists` bug found during `01-01`'s
 * adversarial verification pass (2026-08-21, `tradeOutcomeProbe.ts` lines
 * 99/102/107/110/116).
 *
 * PostgreSQL's default LAX jsonpath mode auto-wraps a scalar (including
 * JSON `null`) in a single-element array before applying an array-index
 * accessor, so `jsonb_path_exists(x, '$.field[0]')` reads a `null` as
 * PRESENT. STRATZ writes `null` (never `[]`) on a shallow-fetched match, so
 * every predicate of that shape over-counted. Proven on this container
 * (PostgreSQL 17.10):
 *   jsonb_path_exists('{"nw":null}', '$.nw[0]')  -> TRUE   (the bug)
 *   jsonb_path_exists('{"nw":[]}',   '$.nw[0]')  -> false  (correct)
 * These three functions replace every affected predicate with an explicit
 * `jsonb_typeof(...) = 'array' AND ... <> '[]'::jsonb` test, which treats
 * null, a missing key, and an empty array identically as ABSENT.
 */

/**
 * True when `<container> -> field` resolves to a non-empty JSON array. The
 * top-level form — used for `match_replay_derived` fields (`heroDeaths`,
 * `goldLostSteps`) that sit directly on the payload, not nested under a
 * per-player object. `container` may itself be SQL NULL (a LEFT JOIN miss)
 * and the key may be entirely absent (`jsonb_typeof(x -> missingKey)` is SQL
 * NULL, not `false`) — both are wrapped in `coalesce(..., false)` here so
 * every caller gets a real boolean, never a three-valued NULL silently
 * propagating into an `and`/`or` chain.
 */
export function jsonbArrayFieldNonEmpty(
  container: SQLWrapper,
  field: string,
): SQL<boolean> {
  return sql<boolean>`coalesce(jsonb_typeof(${container} -> ${field}) = 'array' and (${container} -> ${field}) <> '[]'::jsonb, false)`;
}

/**
 * The per-player form: true when ANY element of `<container> -> 'players'`
 * carries a non-empty JSON array at `stats -> field`. STRATZ nests
 * `killEvents` / `networthPerMinute` / `deathEvents` one level under
 * `players[*].stats`, so `jsonbArrayFieldNonEmpty` above cannot reach them
 * directly — this walks the players array in SQL instead of navigating a
 * jsonpath with an array-index accessor, sidestepping the LAX-mode bug
 * entirely rather than working around it.
 */
export function anyPlayerStatsArrayNonEmpty(
  container: SQLWrapper,
  field: string,
): SQL<boolean> {
  return sql<boolean>`exists (
    select 1
    from jsonb_array_elements(coalesce(${container} -> 'players', '[]'::jsonb)) as pl
    where jsonb_typeof(pl -> 'stats' -> ${field}) = 'array'
      and (pl -> 'stats' -> ${field}) <> '[]'::jsonb
  )`;
}

/**
 * True when ANY player has the key `field` under `stats` at all — present
 * whether its value is an array, JSON null, or anything else; absent only
 * when the key is genuinely missing from every player's `stats` object.
 * This answers `keyKnown`'s question ("did we have the opportunity to
 * look"), not `present`'s ("did we find an event") — and it checks every
 * player rather than player index 0 only. The prior `$.players[0].stats.*`
 * form was harmless while `present` was inflated to ~100% (keyKnown was
 * never consulted); it stopped being harmless once `present` started
 * returning honest `false`s, because a row where player 0 lacks the key but
 * player 3 has it (null or otherwise) must not be misclassified `pre-stream`.
 */
export function anyPlayerStatsKeyPresent(
  container: SQLWrapper,
  field: string,
): SQL<boolean> {
  return sql<boolean>`exists (
    select 1
    from jsonb_array_elements(coalesce(${container} -> 'players', '[]'::jsonb)) as pl
    where (pl -> 'stats') ? ${field}
  )`;
}

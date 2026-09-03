> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Playback mapping at the edge

- **Status:** implemented 2026-07-30 — this step is named verbatim in the
  tier-3 pivot plan (founder sign-off 2026-07-30): "mapping at the edge, no
  user-visible change"
- **Owner:** Oleksii
- **Related:** SPEC-0026 (produces the raw payloads this maps), ADR-0013
  (stream selection), SPEC-0021 (the first consumer — decision freeze-frames,
  next wave), `.claude/rules/dota-data.md` (map at the edge),
  `.claude/rules/core-portability.md`

## Problem / why

Captured playback sits in `match_playback` as raw vendor jsonb, and the rule
is absolute: raw payloads never enter business logic. Before any tier-3
feature can exist, core needs the domain vocabulary (positions over time, farm
routing events) and dota-client needs the one mapper that turns a stored
payload into it. This wave ships exactly that seam — nothing user-visible.

## Scope

- In scope: domain types in `packages/core/src/domain/playback.ts`; a zod
  schema and `mapStratzPlayback` in `packages/dota-client`; fixture tests over
  the nine golden playback files. 0 vendor calls.
- Out of scope: any detector, freeze-frames, joining `match_playback` into
  `report:candidates`, any endpoint.

## Behaviour (the contract)

`mapStratzPlayback(raw: unknown): MatchPlayback` — raw is the stored
`match_playback.raw` (or a golden `.playback.json`), shape guarded by zod at
the edge, `DotaClientError("VENDOR_ERROR")` with the first issues on mismatch
(the `mapStratzMatch` precedent).

Domain types (core, pure data):

- `MatchPlayback { matchId, durationSeconds, players: PlayerPlayback[] }` —
  every player of the match appears, in payload order.
- `PlayerPlayback { steamAccountId, heroId, isRadiant, positions?,
csEvents?, runeEvents?, buybackEvents?, itemPurchases? }` — the five streams
  are **all absent together** when the vendor served `playbackData: null` for
  that player (partial coverage is stored as returned, SPEC-0026). Downstream
  decides completeness; e.g. a 10-player freeze-frame requires all ten to
  carry positions.
- `PositionSample { timeSeconds, x, y }` — the tier-3 core: one sample per
  ~1.5 s of match clock.
- `CsEvent { timeSeconds, npcId, attacker, gold?, xp?, x?, y?, isCreep,
isNeutral, isAncient, mapLocation }` — farm routing. `gold`/`xp`/positions
  are nullable in real payloads (measured: ~7% of events in the golden set)
  and degrade to omission. **`attacker` and `npcId` semantics are
  unverified** against live data; both are mapped 1:1 under their vendor
  names and documented as such — a detector may not consume them until a
  probe settles what they mean (dota-data rule: never invent).
  _[amended 2026-08-01 by SPEC-0030's probe (255,537 corpus events):
  `attacker` IS the owning player's heroId in 100.0% of events and each
  event sits at the owner's own position (≤10 grid units in 99.7%) — the
  stream is "this player's creep kills, where they stood", so cs counts
  and gold are now consumable by detectors. `npcId` (small creep-type
  ints) remains unverified and remains banned.]_ _[amended again
  2026-08-04, SPEC-0035's own probe over 283,009 corpus events: the ints
  ARE cross-match identities (154 of them; 150/150 recurring ids carry
  exactly one value of `isCreep`/`isNeutral`/`isAncient` corpus-wide), but
  the classification gate verified **0 classes** — 3 ids clear H0 agreement
  at every swept tolerance and carry 0.2% of events, and none clears the
  ≥95% region-share bar. `npcId` stays banned; the ban is now a PROBED
  one.]_ _[amended 2026-08-05, SPEC-0037 §F: the ban is LIFTED for decoded ids. The replay's combat log names the unit that died, so identity is read off Valve's own file instead of inferred from an id's statistics — which is why this spec's gate could not settle it. Consume through `csEventClass(npcId)` in `packages/core`, never the raw int: it decodes the ids the join agreed on and returns `undefined` for the rest, so the ban above still governs everything outside that table.]_
- `RuneEvent { timeSeconds, rune, action, x, y }` — `rune`/`action` are the
  vendor's enum strings, passed through. The vendor's `gold` field is
  **dropped at the edge**: null on every event across all nine fixtures, and
  an unmapped-but-cached field is recoverable while an unread core field is
  dead code (SPEC-0022 principle).
- `BuybackEvent { timeSeconds, deathTimeRemainingSeconds, cost }` — the
  vendor's `heroId` is dropped: the stream is per-player and the player
  already carries it.
- `ItemPurchase { timeSeconds, itemId }`.

All event arrays are **sorted ascending by `timeSeconds` by the mapper** —
the vendor's ordering is unverified, and every consumer wants time order, so
the guarantee lives in one place.

Naming: `timeSeconds` (house convention — `DeathEvent`, `WardEvent`), never
the vendor's bare `time`.

## Acceptance criteria (testable)

- [x] All nine golden `.playback.json` files map without error; each yields
      10 players, and every player with vendor playback carries non-empty
      `positions` sorted ascending by `timeSeconds`.
- [x] A player with `playbackData: null` maps to a `PlayerPlayback` with all
      five stream fields absent — the player is not dropped.
- [x] A `CsEvent` with null `gold`/`xp`/`positionX`/`positionY` maps to
      omitted fields, not zeros.
- [x] A malformed payload (missing `players`, wrong types) throws
      `DotaClientError` with code `VENDOR_ERROR`, naming the first bad path.
- [x] `packages/core` gains no imports (pure types), and the mapper lives in
      `packages/dota-client` — verified by lint/typecheck as usual.

## Fair-play check

Post-match data mapping only; no live data, no game-client interaction. Green.

## Data & dependencies

- Input: `match_playback.raw` rows (SPEC-0026) / golden fixtures in
  `eval/cases/data/`. Shape measured 2026-07-30 over all nine fixtures (90
  players, 0 null playback in the golden set — empties are never stored).
- No DB, no vendor calls, no new dependencies.

## Non-goals / future

- Verifying `csEvents.attacker`/`npcId` semantics — probe when the farm-
  routing detector (wave 9+) wants them. _[arrived: the `attacker` half was
  settled by SPEC-0030's probe, 2026-08-01 — see the amendment above; the
  `npcId` half by SPEC-0035's probe, 2026-08-04, which verified 0 classes
  and left the ban standing as a probed ban.]_
- Mapping the ~20 uncaptured streams — impossible by construction (ADR-0013).
- Any aggregation (lane inference, distance) — that is detector logic, next
  waves, in core with its own specs.

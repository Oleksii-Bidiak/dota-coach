> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Display names and numeric facts from the Valve datafeed

- **Status:** SHIPPED 2026-08-11 (`74a827d`…`a54f41b`) — approved by the
  founder the same day, in-chat («затверджую всі вісім»). All five acceptance
  criteria met, one with a stated miss: display-name coverage clears >95% on
  non-recipe item rows (98.3%) but not on all rows (93.2%), and 🔴 the founder
  picks whether the criterion or the population is restated (Founder queue).
  Deviations are inline below as `_[implemented as: …]_`.
- **Owner:** founder
- **Related:** SPEC-0046 §B.2 (the corrected wrong claim), SPEC-0035 (ban on
  unverified community tables), `docs/VENDOR-INVENTORY.md` Part 1 + Part 5
  rows 15–18, ADR-0015 (admissible sources). Beta blocker per the founder,
  2026-08-11 («це блокер для бети»).

## Problem / why

The damage view renders raw Valve keys (`juggernaut_blade_dance`) mechanically
prettified. The founder judged that a beta blocker. The verified source was in
hand the whole time: the SAME datafeed objects we already parse carry
`name_loc` («Blade Dance»), and the census (VENDOR-INVENTORY Part 1) confirmed
it plus the numeric facts probes keep needing: `cooldowns[]` (the BKB cooldown
the death-state probe had to sweep as 60/75/90), `mana_costs[]`,
`gold_costs[]`, `health_costs[]`, and `item_cost` — the SHOP price, which is
what «вартість предмета» actually is in this feed (`gold_costs` is an
ability-cast cost array, empty on most items).

## Scope

- **In scope:**
  1. Extend `abilitySchema` in `packages/dota-client/src/valve/client.ts` and
     `MechanicFacts` in `packages/core/src/mechanics/types.ts` with:
     `name_loc` → `displayName`, `cooldowns`, `mana_costs` → `manaCosts`,
     `gold_costs` → `goldCosts`, `health_costs` → `healthCosts`,
     `item_cost` → `itemCost`, `item_initial_charges` → `itemInitialCharges`.
     All optional at the type level — the census shows empty arrays are normal.
  2. Re-run `pnpm mechanics:snapshot` so `data/mechanics-snapshot.json`
     carries the new fields (existing script, existing budget discipline).
  3. A **generated display-name table** in `packages/core` mapping BOTH
     `key → displayName` and `id → displayName` for items and abilities,
     generated from the snapshot by a script with a generated-file header —
     the `itemBenchmarkTable.ts` / `duelBenchmarkTable.ts` precedent exactly.
     No runtime JSON reads (core stays pure; today NOTHING reads the snapshot
     at runtime, and this spec keeps it that way).
     _[implemented as: `pnpm mechanics:display-names [-- --write]`
     (`apps/api/src/scripts/displayNames.ts`) — a separate script, not a step
     of `mechanics:snapshot`, so the table can be rebuilt with 0 network. A
     bare run prints the drift check, the `itemBenchmarks` precedent.]_
     _[implemented as: the id map is **items only**. The spec's prose says
     «for items and abilities», but the only exported id function is
     `displayNameForItemId`; an ability-id map would be dead code and would
     make that function name a lie. Ability names stay reachable by key.
     Measured: the two id spaces and the two key spaces are disjoint today,
     and the generator ABORTS on a key collision rather than letting one
     entity silently win.]_
     _[implemented as: **no heroes in the table.** The spec permits rather
     than requires them, and the snapshot has no hero-level section — adding
     one would change `MechanicSnapshot` and the snapshot script for zero
     consumers.]_
     _[implemented as: the id map stores id → KEY, so the 507 names are
     written once. Generated file: 1 790 lines.]_
  4. `DamageSection.tsx` (`prettifySource`) renders the display name when the
     table has the key; otherwise today's mechanical prettification stays as
     the fallback. No hand-written names anywhere — a missing key renders the
     key, never an invented label.
  5. Correct the stale claim wherever else it survives: grep docs for
     «no display-name source» phrasing and fix in the same commit.
- **Out of scope:**
  - Localized (Ukrainian) display names. The feed takes `language=`, but
    Dota's item vocabulary is English in every bracket and the uk UI keeps
    English item names deliberately. Revisit only if a tester asks.
  - Hero display names in the UI (no surface renders a raw hero key today).
    The table may still carry them — `herolist` gives all 127 in one call —
    but no UI change is in this spec's contract for heroes.
  - Any gameplay logic reading the new numeric facts. SPEC-0049 and
    SPEC-0053 are the consumers; this spec only makes the facts available.

## Behaviour (the contract)

- Inputs: the same datafeed endpoints the client already calls; no new
  endpoint, no new vendor.
- Outputs:
  - `MechanicFacts` gains the seven fields above; the snapshot regenerates.
  - `packages/core/src/mechanics/displayNames.ts` (generated): exported
    lookup functions `displayNameForKey(key: string): string | undefined` and
    `displayNameForItemId(id: number): string | undefined`. Undefined means
    «not in the table», never a guess.
  - The damage view shows «Blade Dance», «Blink Dagger» style names; sources
    without a table entry render exactly as they do today.
- Errors / failure modes: a snapshot row missing `name_loc` (the census saw
  none, but the schema keeps it optional) simply produces no table entry —
  fallback rendering, no crash, no empty label.
- Edge cases: talents share the ability shape but are NOT in the table
  (nothing renders them); neutral items are items and come along for free.

## Acceptance criteria (testable)

- [x] The extended zod schema parses the census sample payloads (itemdata
      item 1, herodata hero 1) including every new field.
      _[implemented as: the census printed shapes but never wrote payloads
      to disk (`probe:valve-feed` is a printer), so the fixtures in
      `client.test.ts` are built from the census TABLES in
      `VENDOR-INVENTORY.md` — item 1's own values, and a hero-1 ability.
      Proven far beyond the two samples: `pnpm mechanics:snapshot --
--dry-run` parsed all 127 heroes and 544 items with zero rejections
      before the schema was committed.]_
- [x] Regenerated snapshot: >95% of item rows carry a non-empty
      `displayName`, and `item_bkb`'s facts include a numeric cooldown —
      the SPEC-0049 input, asserted by test against the snapshot.
      _[implemented as: `item_black_king_bar` (id 116). `item_bkb` is not a
      key in the feed — the only bkb-shaped rows are 116 and
      `item_recipe_black_king_bar` (115). **Its cooldown is 95**, i.e. none
      of the 60/75/90 the death-state probe swept.]_
      _[implemented as: the >95% bar is asserted on the 415 NON-RECIPE item
      rows, where coverage is 408/415 = **98.3%**. Over all 544 rows it is
      507/544 = **93.2%**, which does NOT clear the bar, so the test asserts
      that number too rather than only the flattering one. The 37 blanks are
      Valve's own: 30 `item_recipe_*` plus seven cut/internal items
      (`item_greater_mango`, `item_horizon`, `item_mechanical_arm`,
      `item_bottomless_chalice`, `item_super_blink`,
      `item_miniboss_minion_summoner`, `item_caster_rapier`). No source
      exists for those names. Abilities are 734/734 = 100%. **Founder call
      available:** if the criterion meant all rows, the honest fix is to
      restate the bar, never to widen what counts as a name.]_
      _[implemented as: the re-snapshot moved the patch stamp **7.41d →
      7.41e** — the committed file was two months stale — so 81 entities
      moved on fields this spec does not touch. Ran the product's own rule
      over the drift (`findSuspicions` + `withheldContentIds`, both
      snapshots, all 36 provenanced content items): **1 ambient suspicion,
      0 withheld** — `matchup:30:deaths-in-lane` rests on ability 5140
      (`witch_doctor_maledict`) whose `desc` was reworded. Content stays on
      air; the reword is a founder read, queued, not fixed here.]_
- [x] `displayNameForKey("item_blink")` → `"Blink Dagger"`;
      `displayNameForKey("nonexistent_key")` → `undefined`; pinned by unit
      tests on the generated table.
- [x] DamageSection renders the display name for a source present in the
      table and the prettified key for one absent — both asserted through
      accessible queries.
      _[measured on the real data, not only in fixtures: over all **16**
      matches that carry a banked damage stream (990 derived rows, 974
      predate SPEC-0045), **282 of 285 distinct inflictors resolve to a
      display name — 98.9%**. The three that do not are Valve's own gaps
      and all fall back to the key: `nevermore_shadowraze2` and
      `_shadowraze3` (the feed carries only `nevermore_shadowraze1` →
      «Shadowraze», while the combat log emits all three) and
      `dawnbreaker_converge` (absent from the feed entirely).]_
- [x] `pnpm lint && pnpm typecheck && pnpm test` green;
      `pnpm report:candidates` re-run and its delta stated — expected ZERO
      (nothing under `packages/core/src/analysis` changes).
      _[measured: **delta ZERO.** coaching-rate 389/1621 (24.0%), §1 mechanism
      164 (10.1%), mechanism-rate 222/1621 (13.7%) and 92/183 (50.3%) of the
      tier-3-covered reports — every figure identical to the floor recorded in
      `.claude/rules/analysis-quality.md`. One comment changed under
      `packages/core/src/analysis`, nothing else.]_

## Fair-play check

Green. Static game facts from Valve's public datafeed, rendered post-match.
No live surface, no game-client contact.

## Data & dependencies

- `packages/dota-client/src/valve/client.ts` (schema, lines ~70–111);
  `packages/core/src/mechanics/types.ts:21`; snapshot script
  `apps/api/src/scripts/mechanicsSnapshot.ts`; new generated module in
  `packages/core/src/mechanics/`; `apps/web/src/components/DamageSection.tsx`.
  _[implemented as: also `apps/web/src/api.ts` — the wire type carries its own
  copy of the «there is no source for one» comment, which this list did not
  name and a grep for «no display-name source» did not match. Both review
  subagents found it independently.]_
- No DB change, no migration, no new vendor call class.

## Non-goals / future

- Decoding the `behavior` bitmask positions (VENDOR-INVENTORY Part 5 row 18)
  — SPEC-0053 handles activatability EMPIRICALLY instead.
- Using `herolist`/`itemlist` as a cheaper snapshot route (2 calls vs
  per-id). Recorded as an optimization candidate; not worth touching the
  working snapshot script now.

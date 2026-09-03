> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: damage attribution by the banked `damageSource`

- **Status:** **implemented (2026-08-13)** — §A–§E as written, both pinned
  vectors reproduced exactly (shipped 123/160, retired kill edge 112/160). Two
  departures from the spec TEXT, neither a behaviour change, both recorded
  inline below as `_[implemented as: …]_`; one factual slip in an acceptance
  criterion corrected in place. Walkthrough queued in `docs/BACKLOG.md`.
- **Owner:** founder
- **Related:** SPEC-0045 (banked the field), SPEC-0046 (the damage view),
  SPEC-0047 (display names), SPEC-0048 (the kill-edge join this supersedes),
  SPEC-0055 (census branch closed; the frozen referee this spec measures
  against), ADR-0015 (no hand-written name tables), ADR-0019 (our parser as
  the single source), `docs/BACKLOG.md` ⭐ line of 2026-08-13,
  `docs/REPLAY-INVENTORY.md` Part 1 «`damage_source_name` is the OWNER».

## Problem / why

Every banked `DOTA_COMBATLOG_DAMAGE` entry names THREE parties, and we read
two. The third — `damage_source_name`, banked as
`DerivedDamageEvent.damageSource` since SPEC-0045 — is Valve's own statement
of which hero the damage happened on behalf of, present on every entry, read
by nothing. It is the attribution SPEC-0041, SPEC-0048 and SPEC-0055 tried to
reconstruct from the side. Measured 2026-08-13 (0 vendor calls, full re-run in
the probe report below):

- `npc_dota_shadow_shaman_ward_1` carries
  `damageSource = npc_dota_hero_shadow_shaman`; the two ward rows sum to
  **2,797 to heroes — the exact figure SPEC-0048 built an entire join to
  reach**, here with no join at all.
- **Illusions: Valve credits the OWNER, we credit the hero the illusion
  copies.** On 8916184844, «Axe» damage sourced `grimstroke` 4,912 +
  `dark_seer` 2,485 = **7,397** — Axe's overshoot over Valve's counter to the
  unit; Phantom Lancer 3,213 + 2,164 = **5,377**, his overshoot to the unit;
  the same rows are what Dark Seer (**5,481**) and Grimstroke (**8,470**) were
  missing. Four reconciliations, four exact, no residue.
- Corpus-wide over the 16 replays with a banked `m_flHeroDamage` referee:
  crediting by `damageSource` takes exact hero rows from **112/160 to
  123/160, and no match gets worse** — against a referee that itself
  under-reads on ~22 rows (the census samples), so 123 is a floor, not a
  ceiling.

The lesson is the `VENDOR-INVENTORY.md` failure class in our own parser's
output: the field was banked, named in `contract.json`, and never asked a
question. The fix is to make the shipped damage view credit what Valve's own
log states per entry, instead of reconstructing ownership from a kill edge
that is structurally blind to summons that never last-hit anything and
wrong about illusions.

This changes `total`, `fromOwnedUnits` and the meaning of `unattributed` on a
page whose whole purpose is agreeing with the client — which is why it is a
spec and not a refactor (BACKLOG, 2026-08-13).

## Scope

- In scope: the crediting rule inside
  `packages/core/src/analysis/damageSummary.ts` and the knock-on edits in its
  readers (`apps/api/src/services/damageService.ts`,
  `apps/api/src/scripts/damageSummary.ts`), the fate of
  `packages/core/src/analysis/ownedUnits.ts`, four i18n strings, the two
  probes that read the shipped path, tests, and the same-commit doc updates
  listed in the acceptance criteria.
- Out of scope: SPEC-0056 (damage-type enum decode), BACKLOG branch ① (Valve
  datafeed unit names), any detector or teaching surface on the damage view,
  any re-parse, any migration, any vendor call — the field is already in the
  bank on every row that has a damage stream.

## Behaviour (the contract)

### §A The crediting rule

**Credit every damage entry to the hero its own `damageSource` names.
Resolution is learned from the stream itself; an entry whose source resolves
to no hero goes to `unattributed`. No flag is consulted, no name table is
written by hand.**

1. **The name map.** New exported function in
   `packages/core/src/analysis/damageSummary.ts`:

   ```ts
   /** attackerUnit → attackerHeroId, learned from the stream itself. */
   export function heroNamesFromStream(
     damage: readonly DerivedDamageEvent[],
   ): ReadonlyMap<string, number>;
   ```

   Iterate every entry where `attackerHeroId !== undefined` and record
   `attackerUnit → attackerHeroId`. A name observed under two different ids
   is DELETED at the end — exactly-one-or-nothing, the same rule
   `ownedUnitOwners` uses for contested keys, and for the same reason: a
   guess credits the wrong hero on a page whose purpose is agreeing with the
   client. (An illusion entry teaches the map nothing new: its `attackerUnit`
   is the copied hero's name and its `attackerHeroId` is the copied hero's
   id — a consistent pair.)

   This is the EXACT rule `damageSourceProbe.ts --all` measured 123/160 with
   — attacker side only. Widening the map (e.g. learning from
   `targetUnit`/`targetHeroId` too) is prohibited in this spec: it would ship
   a rule the probe did not measure, and could move the pinned per-match
   vector in either direction. If a future measurement wants the wider map,
   that is a new probe first.

   _[implemented as: it was NOT the exact rule — the probe's local block did
   not delete contested names, this function does, and «the same rule» was an
   assumption rather than a reading. So the deletion was measured BEFORE the
   summariser was touched (commit `f83ef90`): the export was added, the probe's
   block swapped for it, and `--all` re-run with the old crediting still in
   place. Both columns came back unmoved — 112 and 123, per-match identical —
   so the deletion is a no-op on real data, as expected: hero names are 1:1
   with ids, and an illusion entry carries a CONSISTENT pair. That last point
   is now a named unit test rather than a line of reasoning. Had it moved, the
   spec's STOP-and-ask would have fired with nothing yet rewritten.]_

   No hand-written `npc_dota_hero_*` table, and no inversion of
   `HERO_CDN_NAMES` (ADR-0015 / SPEC-0035: two naming systems coincide only
   by luck).

2. **The credit.** For every entry:
   `owner = names.get(event.damageSource)`.
   - `owner` defined → the entry is credited to `owner` (a hero row is
     created on the fly if `owner` is not in the roster argument — the same
     record-rather-than-drop rule the attacker path has today).
   - `owner` undefined (creeps, towers, neutrals naming themselves; or an
     empty string) → the entry lands in `unattributed`, keyed and displayed
     by `event.damageSource`, falling back to `event.attackerUnit` iff
     `damageSource === ""`. Measured 2026-08-13: the empty string occurs on
     **0 of 6,236,597** entries across all 192 matches with a damage stream,
     so the fallback is a guard, not a behaviour.
   - **Never fall back to `attackerHeroId`** when the source does not
     resolve: that would silently reinstate copy-crediting for illusions —
     the exact defect this spec removes.
   - `attackerHeroId` is no longer consulted for crediting at all; it feeds
     only the name map. `attackerIsIllusion` and the other flags stay banked
     data, never questions (SPEC-0045 §A.1).

3. **The bucket ladder is unchanged.** What changes is WHO is credited,
   never WHICH bucket: `targetIsBuilding` → `dealtToBuildings`; hero target +
   `targetIsIllusion` → `dealtToIllusions`; hero target + `targetIsSelf` →
   `selfInflicted`; hero target → hero damage (own hand vs
   `fromOwnedUnits`, §B); else → `dealtToOther`. Measured 2026-08-13: on
   8916184791, building damage grouped by `damageSource` gives Shadow Shaman
   **13,501 — SPEC-0048's «with owned units» column exactly** (own hand
   2,892 + wards 10,609), while Spectre 5,184 / Ember 3,699 / Axe 1,470 /
   Pudge 1,349 (no owned units) are unchanged to the unit. The founder's
   SPEC-0048 rule «все власнику; споруди — за референсом» becomes automatic
   under source crediting, confirmed rather than assumed.

### §B What each field means after the change

- `dealtToHeroes` — **own hand**: source-credited hero damage where
  `attackerUnit === damageSource`. A hero's OWN illusions land here (the
  names are equal, and Valve's counter merges them anyway). An enemy-owned
  replica has `attackerUnit ≠ damageSource` and credits its OWNER — the
  copied hero gets nothing, which is precisely the four-way reconciliation
  in Problem/why.
- `fromOwnedUnits` — kept, redefined (⚠ 1, founder decision 2026-08-13):
  source-credited hero damage
  where `attackerUnit !== damageSource` — wards, dominated creeps, the
  replicas a hero owns. Measured 2026-08-13: on 8916184791 this bucket is
  exactly two attacker units, `npc_dota_shadow_shaman_ward_1` 1,858 +
  `npc_dota_shadow_shaman_ward_2` 939 = **2,797** — it reproduces today's
  value on the referee match to the unit. Field name is kept: it still means
  «damage through units this hero owns», now with full coverage instead of
  kill-edge coverage.
- `total` — formula unchanged: `dealtToHeroes + fromOwnedUnits`, still «the
  number the Dota client shows», now by Valve's own per-entry statement.
- `bySource` — own-hand entries only: skip accumulation when
  `attackerUnit !== damageSource`. The list answers «which of your abilities
  did this», and a portrait's Axe-shaped attacks must not appear among
  Grimstroke's abilities. (Same `byOwnedUnit`-skip shape as today; only the
  condition producing the flag changes.)
- `selfInflicted`, `dealtToIllusions`, `dealtToBuildings`, `dealtToOther` —
  definitions unchanged (bucket ladder, §A.3); only the crediting key
  changes.
- `takenFromHeroes` — **the mirror is restored (⚠ 2, founder decision
  2026-08-13).** Count an entry iff `names.get(event.damageSource)` is
  defined AND `targetHeroId !== undefined` AND `targetIsIllusion !== true`
  AND `targetIsSelf !== true` AND `targetIsBuilding !== true` — the exact
  predicate the dealt side's hero-damage branch reduces to, restoring the
  code's own stated principle («same predicate on both sides, so a match's
  two columns describe one game») that SPEC-0048 suspended while ownership
  was unmeasured. The invariant this buys is an acceptance criterion: per
  match, Σ heroes' `total` = Σ heroes' `takenFromHeroes`. Ward and replica
  damage taken is now counted — the column sums what arrived from heroes'
  actions; the dealt side says from whom. The SPEC-0048 asymmetry
  (predicate on `attackerHeroId`) was the offered fallback and was
  declined.
- `unattributed` — new predicate: entries whose `damageSource` resolves to
  no hero (§A.2). It now holds ONLY what Valve itself credits to nobody —
  lane creeps, towers, neutrals. The honesty block stays on the page; hiding
  it is still the failure mode the view exists against.
- **Spectre −119 stays a named residual.** Spectre owns no units on
  8916184791, so her total stays **15,772** against both Valve counters'
  15,891 — the module doc's residual note must survive the rewrite, not be
  silently dropped.

The TSDoc for `dealtToHeroes`, `fromOwnedUnits`, `takenFromHeroes`, the
`summariseMatchDamage` module header and the `unattributed`/
`UnattributedDamage` comments must be rewritten to state the rules above —
the implementing session updates them to say exactly what this section says
(numbers included), and adds nothing it does not.

### §C `ownedUnitOwners` — retired from the production path, kept as a probe referee

Criterion, not taste: **a second reader is kept only if it answers a question
the banked field cannot.** For crediting it cannot — 123 ≥ 112 with no match
worse, and the edge is structurally blind to summons that never last-hit
(4 of 16 matches gain nothing from it) and wrong about illusions. What it
uniquely retains: it is an INDEPENDENTLY-derived attribution — Valve's
last-hit counter, not the `damageSource` field — available for every banked
match with no `.dem` on disk. That makes it the one cross-check that can
still interrogate the field on future corpora after the frozen 16-match
referee's replays expire (ADR-0013: `.dem`s die in <57 days).

Concretely:

- `summariseMatchDamage` drops its `ownership` parameter (§D.1).
- `apps/api/src/services/damageService.ts` and
  `apps/api/src/scripts/damageSummary.ts` stop importing and computing
  `ownedUnitOwners`.
- `apps/api/src/scripts/refereeDisagreementProbe.ts` drops its
  `ownedUnitOwners` call (it exists to reproduce the SHIPPED path, which no
  longer takes one) — a mechanical signature update.
- `apps/api/src/scripts/damageSourceProbe.ts` KEEPS `ownedUnitOwners` and
  becomes the module's one reader: its comparison column computes the
  retired kill-edge rule explicitly (§E), so the old-vs-new table stays
  reproducible instead of collapsing into a tautology.
- `packages/core/src/analysis/ownedUnits.ts` and its tests stay unchanged
  except the header: the final paragraph («until it is written this table
  remains what the shipped view uses») is replaced by one stating the
  probe-referee role and naming this spec.

### §D Surfaces

1. **Core signature:**

   ```ts
   export function summariseMatchDamage(
     damage: readonly DerivedDamageEvent[],
     heroIds: readonly number[],
   ): MatchDamageSummary;
   ```

   All output types (`HeroDamageSummary`, `DamageSource`,
   `UnattributedDamage`, `MatchDamageSummary`) keep their names and fields —
   the route response, `apps/web/src/api.ts` types and the web component are
   structurally untouched.

2. **Route** `GET /api/players/:steamAccountId/matches/:matchId/damage` —
   unchanged shape, unchanged auth, unchanged `coverage` ladder.

3. **Operator CLI** `pnpm damage:summary -- --match <id>` — same columns,
   same headers (`owned` now reads the §B `fromOwnedUnits`); the
   unattributed block's introductory line changes to match the new meaning:
   `damage Valve credits to no hero (creeps, towers, neutrals):`.

4. **i18n — exact strings, nothing else changes:**
   - `damageFromOwnedUnits` en: `"By their summons"` → `"Through their
units"` (replicas are not summons). uk stays exactly
     `"Від його юнітів"` — still accurate, and the accessible-query test's
     anchor survives.
   - `damageUnattributedHeading` en: `"Damage by units that resolve to no
owner"` → `"Damage Valve credits to no hero"`. uk:
     `"Урон від юнітів, у яких не встановлено власника"` →
     `"Урон, який Valve не зараховує жодному герою"`.
   - `damageUnattributedNote` en → `"Lane creeps, towers and neutrals: every
damage entry names the hero it happened on behalf of, and for the units
here Valve itself names nobody. Folding them into the nearest hero
would invent attribution, so they stay on their own line."` uk →
     `"Кріпи лінії, вежі та нейтрали: кожен запис урону називає героя, від
чийого імені він стався, і для юнітів у цьому списку сама Valve не
називає нікого. Приписати їх найближчому герою означало б вигадати
атрибуцію, тому вони стоять окремим рядком."` (The old note's «a summon
     reaches its owner only if it last-hit something» becomes FALSE under
     this spec and must not survive anywhere.)
   - No other string changes. No new UI note for the illusion flip: the row
     now agrees with the Dota client's own postgame screen, which is this
     page's entire contract.

5. **Errors / failure modes:** unchanged (`coverage` ladder, CLI exit
   codes). **Edge cases pinned:** empty `damageSource` → unattributed keyed
   by `attackerUnit` (measured 0 of 6,236,597 today); a source hero whose id
   never appears as any entry's `attackerHeroId` (dealt no direct damage all
   match, e.g. wards-only) is unresolvable → unattributed — honest, rare,
   and exactly what the probe's 123/160 already contains; a name under two
   ids → deleted from the map → unattributed; a credited hero absent from
   the roster argument → row created on the fly.

### §E Probes after the change

`pnpm probe:damage-source -- --all` keeps its referee
(`data/referee-hero-damage.json`) and its per-match table, with columns
renamed to what they now mean:

| match | rows | exact by kill edge (retired) | exact shipped (`damageSource`) |

- **«exact shipped»** reads the shipped path (`summariseMatchDamage` totals)
  and must reproduce the pinned vector below — Σ **123/160**.
- **«exact by kill edge»** computes the retired SPEC-0048 rule explicitly
  inside the probe: per hero, Σ `value` over entries passing the probe's
  existing `countsAsHeroDamage` where `attackerHeroId === hero` OR
  (`attackerHeroId === undefined` and
  `ownedUnitOwners(...).get(ownedUnitKey(attackerUnit, attackerTeam)) ===
hero`). This must reproduce today's shipped vector — Σ **112/160** — and
  is the regression pin that keeps `ownedUnitOwners` honest in its referee
  role.
- The probe's standalone name-map block is replaced by the exported
  `heroNamesFromStream`, so the probe and the shipped path cannot drift.
  _[implemented as: replaced by the shipped `summariseMatchDamage` itself. Once
  «exact shipped» reads the shipped totals, the name map is reached THROUGH the
  shipped path rather than beside it, which is strictly stronger against drift
  — there is no second call site left to drift. `heroNamesFromStream` stays
  exported and unit-tested in core; the probe no longer imports it, and its
  import was removed rather than left unused.]_
- The single-match explainer mode is unchanged.

`pnpm probe:referee-disagreement` — mechanical update only (§C); its
disputed-rows analysis now describes the source-credited totals.

## Acceptance criteria (testable)

Referee values quoted below are frozen in SPEC-0055's probe report and do not
depend on the gitignored cache.

- [x] 8916184791: Shadow Shaman `total` = **6,640** EXACTLY, as
      `dealtToHeroes` 3,843 + `fromOwnedUnits` 2,797 — the SPEC-0055 §A2
      regression floor holds with the ownership edge removed from the path.
      _[verified by hand, `pnpm damage:summary -- --match 8916184791`.]_
- [x] 8916184844: totals land on the frozen referee EXACTLY for the four
      illusion-flip heroes — Axe (2) **70,381**, Phantom Lancer (12)
      **31,429**, Dark Seer (55) **43,250**, Grimstroke (101) **53,997**.
      _[implemented as: all four land exactly, and the criterion carried a slip
      worth correcting rather than quietly passing — **hero 101 is Skywrath
      Mage, not Grimstroke**. Grimstroke is **121**, and he reads **39,174**
      against Valve's 39,174. Skywrath Mage (101) reads 53,997 against 53,997.
      So both the id/number pair as written AND the named hero are exact; only
      the label pairing them was wrong. Checked against
      `data/referee-hero-damage.json` row by row: 8 of 10 exact on this match,
      the two misses being Dazzle (50) and Oracle (111), neither an
      illusion-flip hero.]_
- [x] 8916184791: Shadow Shaman `dealtToBuildings` = **13,501** (no
      regression vs the shipped edge); Spectre `total` stays **15,772** (the
      named residual moves for nobody). _[both verified by hand.]_
- [x] Post-change `pnpm probe:damage-source -- --all`: «exact shipped» per
      match equals the pinned vector — 8916184791:8, 8916184844:8,
      8916184904:9, 8916185036:8, 8916185054:9, 8916185088:5, 8916185131:5,
      8916185416:7, 8916185426:9, 8916185554:9, 8916184747:5, 8916184798:9,
      8916184908:9, 8916185070:6, 8916185367:10, 8916185530:7, Σ =
      **123/160** — and «exact by kill edge» equals today's shipped vector
      (Σ = 112/160). Any match below its pinned value is a regression; any
      OTHER deviation is a STOP-and-ask, not a tolerated drift.
      _[met exactly, match for match, both columns. Measured twice: once
      before the summariser was rewritten (§A.1 note) and once after, with
      identical results — which is what makes the second run evidence about the
      REWRITE rather than about the field.]_
- [x] Unit fixtures (`packages/core/src/analysis/damageSummary.test.ts`):
      a ward entry credits its owner with NO ownership edge in sight; an
      enemy-owned replica (attacker carries the copied hero's id and name,
      `damageSource` names the owner) credits the OWNER and leaves the
      copied hero at 0 — **mutation check: reverting the crediting key to
      `attackerHeroId` turns exactly this named test red**; a hero's own
      illusion lands in `dealtToHeroes`; an unresolvable source lands in
      `unattributed` keyed by the source name; a ward hitting a building
      lands in the owner's `dealtToBuildings`; `bySource` gains nothing from
      a `attackerUnit ≠ damageSource` entry; Σ `total` =
      Σ `takenFromHeroes` on a mixed fixture (the ⚠ 2 mirror).
      _[all shipped, plus four for `heroNamesFromStream` itself. The mutation
      check was RUN, not merely written: reverting the key turns the named
      replica test red, along with three others. Two notes. The replica fixture
      is built on the real 8916184844 numbers, so it reproduces the
      reconciliation rather than illustrating it — Axe 70,381, Dark Seer
      40,765 own hand + 2,485 replica = 43,250, both Valve's own. And §D.5's
      unresolvable-source case earned its OWN fixture because it caught a wrong
      test of mine: my first replica fixture gave Dark Seer no own-hand entry,
      so his name never entered the map and the credit correctly went nowhere.
      The code was right and the test was wrong — on exactly the edge this spec
      had already pinned.]_
- [x] `ownedUnits.test.ts` passes unchanged. Route tests: the
      credits-a-summon case asserts credit WITHOUT any `creepDeaths` edge
      banked; the mirror case uses a creep/tower entry and asserts it lands
      in `unattributed` under its source name. Web tests: only the changed
      strings' assertions move; the «Від його юнітів» single-row assertion
      survives as-is. _[all as written. The route test's numbers survived the
      `creepDeaths` block's deletion untouched — 120 + 77 = 197 — because the
      ward event already inherited the fixture's default `damageSource`.
      **Review caught that as a readability defect and it was fixed**: the
      fixture said `npc_dota_shadow_shaman_ward_1` while silently crediting
      Juggernaut off an unlabelled default, so the test discriminated correctly
      but READ as nonsense. It now uses a dominated neutral with `damageSource`
      spelled out, which is the edge the test exists to show.]_
- [x] `pnpm lint && pnpm typecheck && pnpm test` green;
      `pnpm report:candidates` re-run and its delta stated in the Done entry
      — expected **ZERO** (this summariser is a dashboard by its own module
      doc; nothing here is an insight and no number here may move the
      coaching-rate). _[1,616 tests green across 6 packages. Delta **ZERO** on
      all three printed numbers — coaching-rate 393/1621 (24.2%), mechanism
      223/1621 (13.8%) corpus and 93/183 (50.8%) covered — identical to
      SPEC-0054's measured triple. Read the baseline carefully:
      `.claude/rules/analysis-quality.md` still calls 389/1621 (24.0%) the
      «current floor», which is stale by one spec, so the delta is against
      SPEC-0054's numbers and not the rule file's.]_
- [x] Same commit updates: SPEC-0046 §A gets its third inline narrowing note
      (`unattributed` predicate → «resolves to no `damageSource` hero»);
      SPEC-0048 gets an inline superseded-by-SPEC-0058 amendment; the
      REPLAY-INVENTORY Part 1 section gains a «shipped by SPEC-0058» line;
      ADR-0019 gets a second append-only addendum (corpus-wide 123/160
      replaces the 8-of-10 reading); the BACKLOG ⭐ line moves to Done with
      the commit hash; `docs/EVENT-SOURCES.md` marks `damageSource` as read
      if it lists it as unread.
      _[all done. Four notes on the last three. The ADR addendum states the
      referee explicitly, because the file's other addendum measures 119→131
      against STRATZ `heroDamage` and the two must not be added. EVENT-SOURCES
      lists STREAMS, not fields, so «marks `damageSource` as read» had no
      literal target; what was false there was the `ownedUnits` row's closing
      «the join stays on `creepDeaths.attackerUnit` + `heroDeaths`», which §C
      retires — that was corrected, the damage row now records the view and
      this spec as its readers, and `targetSource` is named as still unread.
      Moving the ⭐ line to Done would have broken the Spectre −119 item, which
      referenced it by POSITION («see the `damageSource` line above»); that
      reference was repointed to this spec. And SPEC-0046's Non-goals sentence
      «Three claims in §A were narrowed or refuted by that work» was left
      alone deliberately: «that work» is SPEC-0048, so it stays true.]_
- [x] **One out-of-scope fix, taken deliberately and named here.**
      `apps/api/src/scripts/damageSourceProbe.ts` carried a raw NUL byte at
      offset 8192 (the separator in the pairs-map key), which predates this
      spec — and which made git report the file as **binary**, so this
      commit's changes to the probe were invisible to `git diff` and to the
      reviewer. Replaced with the six-character escape `\u0000`: the string the
      code builds is byte-identical, the FILE is text again. Fixed rather than
      logged because the file was already open on this diff and the cost of
      leaving it is that the NEXT change to this script is unreviewable too, in
      a process that runs on reviewable diffs. Noted for the reviewer's record:
      this is the same trap SPEC-0048 hit once before.
- [x] **Knock-on, not required by this spec but measured because the line it
      belongs to made a falsifiable claim:** re-running
      `pnpm probe:referee-disagreement` puts the «our sum is too high» half of
      the Spectre −119 backlog line at **9 rows, down from 20** — the 11 that
      moved are exactly the +11 on the exact count, which is the two probes
      agreeing about the same change from opposite directions. The line's named
      untested candidate («Valve does not credit an ILLUSION's damage to its
      owner the way it credits a summon's») was right, and is recorded as such
      rather than rewritten.

## Fair-play check

Green. Post-match analysis of banked replay data only — the same
`damageSource` field any player can see by downloading the replay
(founder's test, `.claude/rules/fair-play.md`, 2026-08-11). No live surface,
no real-time consumer, no memory/automation/file modification. Expected
coaching-rate delta: ZERO — this is a dashboard, not an insight.

## Data & dependencies

- Reads `match_replay_derived.raw → damage[]` only (SPEC-0045). The field is
  banked on every entry of every damage stream: 6,236,597 entries across 192
  matches as of 2026-08-13. **0 vendor calls, no migration, no re-parse.**
- Probe referee: `data/referee-hero-damage.json` — gitignored by design;
  restorable by `pnpm probe:census-exclusion` while the `.dem`s live; the
  values this spec pins are frozen in SPEC-0055's probe report and inlined in
  unit fixtures, so acceptance survives the replays' expiry.
- Files touched (implementation inventory):
  `packages/core/src/analysis/damageSummary.ts` (+ test),
  `packages/core/src/analysis/ownedUnits.ts`
  (header only), `apps/api/src/services/damageService.ts`,
  `apps/api/src/scripts/damageSummary.ts`,
  `apps/api/src/scripts/damageSourceProbe.ts`,
  `apps/api/src/scripts/refereeDisagreementProbe.ts`,
  `apps/api/src/routes/damageRoutes.test.ts`, `apps/web/src/i18n.tsx`,
  `apps/web/src/components/DamageSection.test.tsx`, and the docs listed in
  the last criterion. Response shapes and `apps/web/src/api.ts` are
  untouched.

## Non-goals / future

- **`targetSource` stays unread** — the mirror field on the taken side,
  banked beside `damageSource` and equally unasked. Named here so it cannot
  become a second ⭐ surprise; reading it is a future spec with its own
  measurement.
- SPEC-0056 (enum decode) and BACKLOG branch ① (Valve datafeed unit names) —
  untouched.
- The per-hero buildings-vs-towers bucket mismatch (we count every
  `targetIsBuilding`, `m_flTowerDamage` counts towers) keeps its own backlog
  line; this spec pins only that source crediting does not change the
  buildings column on the referee match.
- No detector, no coaching surface, no narrative change — the view stays a
  dashboard.

## Probe report — 2026-08-13 (pre-implementation, this spec's evidence)

All numbers re-measured this day, 0 vendor calls; recorded here because the
working referee cache is gitignored and the `.dem`s it came from expire.

`pnpm probe:damage-source -- --all` — referee is per-hero `m_flHeroDamage`
(SPEC-0055); «today» is the shipped rule (attacker + SPEC-0048 kill edge),
«by source» credits the hero the entry itself names:

|      match |    rows |     exact today | exact by `damageSource` |
| ---------: | ------: | --------------: | ----------------------: |
| 8916184791 |      10 |               8 |                       8 |
| 8916184844 |      10 |               3 |                       8 |
| 8916184904 |      10 |               9 |                       9 |
| 8916185036 |      10 |               8 |                       8 |
| 8916185054 |      10 |               9 |                       9 |
| 8916185088 |      10 |               5 |                       5 |
| 8916185131 |      10 |               5 |                       5 |
| 8916185416 |      10 |               2 |                       7 |
| 8916185426 |      10 |               9 |                       9 |
| 8916185554 |      10 |               9 |                       9 |
| 8916184747 |      10 |               4 |                       5 |
| 8916184798 |      10 |               9 |                       9 |
| 8916184908 |      10 |               9 |                       9 |
| 8916185070 |      10 |               6 |                       6 |
| 8916185367 |      10 |              10 |                      10 |
| 8916185530 |      10 |               7 |                       7 |
|    **all** | **160** | **112** (70.0%) |         **123** (76.9%) |

Supplementary SQL over `match_replay_derived` (read-only, same day):

- **Buildings follow the source automatically.** On 8916184791, building
  damage grouped by `damageSource`: `npc_dota_hero_shadow_shaman` **13,501**
  (SPEC-0048's «with owned units» column exactly); Spectre 5,184, Ember
  3,699, Axe 1,470, Pudge 1,349 — the no-summon heroes unchanged to the
  unit. Lane and siege creeps carry their own names and stay unattributed.
- **The §B breakdown reproduces today's number.** Hero-damage entries with
  `attackerUnit ≠ damageSource` on 8916184791 are exactly two attacker
  units: `npc_dota_shadow_shaman_ward_1` 1,858 + `npc_dota_shadow_shaman_ward_2`
  939 = **2,797**.
- **Empty `damageSource`: 0 of 6,236,597** entries across all 192 matches
  carrying a damage stream.

## ⚠ Founder questions — ANSWERED 2026-08-13, both recommendations accepted

1. **The breakdown row (`fromOwnedUnits`): KEEP**, redefined as
   `attackerUnit ≠ damageSource` (§B), en label "Through their units", uk
   «Від його юнітів» unchanged. It reproduces 2,797 on the referee match
   exactly, and the split «own hand vs their units» is information the Dota
   client itself does not show — the one thing on this page that is ours.
   The alternative (drop the row, show only `total`) was declined.
2. **`takenFromHeroes`: MIRROR** — count an entry when its `damageSource`
   resolves, the same predicate as the dealt side (§B), with the per-match
   invariant Σ dealt = Σ taken as an acceptance criterion. SPEC-0048 kept
   the asymmetry only because ownership was then unmeasured on the taken
   side; the field measures it now. The alternative (keep the asymmetry)
   was declined. No external referee exists for the taken side, so this was
   a product call, recorded here.

With both answered this spec carries no open decisions: implement §A–§E as
written, and any remaining ambiguity is a STOP-and-ask, not a judgment call
(WORKFLOW §Model capacity).

> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: the match damage view — all ten players, over the banked streams

- **Status:** implemented (2026-08-11). Walkthrough queued in `docs/BACKLOG.md`.
- **Owner:** Oleksii
- **Related:** SPEC-0045 (the streams this reads), SPEC-0021 (freeze-frames —
  the route shape and the coverage answer this copies), SPEC-0011 (operator
  console), ADR-0015 (why two columns cannot be labelled),
  `.claude/rules/analysis-quality.md`

## Problem / why

SPEC-0045 banks 28,098 damage entries and 15,856 modifier entries per match and
**nothing reads them**. This spec is the first reader: the screen the founder
described — who dealt what to whom, for all ten players — over data we now hold.

**It is a dashboard, and this file says so before anybody else does.**
`.claude/rules/analysis-quality.md` opens by calling stat recitation a product
with no future, and Valve ships damage accounting itself. So this view earns no
coaching claim, moves no metric, and is not evidence that Phase A is working.
What it is for, exactly:

1. **The founder asked for it** as step 2 of the Phase A line.
2. **It is the human check on step 1, and it paid for itself before it
   rendered anything.** Building the summariser is what produced the per-hero
   comparison that CORRECTED the SPEC-0045 probe report: the report had read the
   88.0% team gap as summon ownership, and the per-hero pass showed self-damage
   was the larger term and that 7 of 10 heroes reproduce Valve's counter
   exactly. A screen a person reads against their memory of a game finds the
   class of error a sum cannot — this one was found while writing the sum.
3. **Step 3 needs the vocabulary.** «Which ability opened the chain» is a
   grouping this view has to get right before a detector can phrase it.

## Scope

- **In scope:** a pure summariser in `packages/core`, one API service with a
  session-scoped route, a report-page section, and an operator script that
  prints the summary for any banked match. _[Superseded in part by SPEC-0073
  (2026-08-18): a match ROOM serves this same view to token-bearing guests
  with no session — `GET /api/rooms/:token/damage`. The player route keeps
  its session scope; the supersession is the second door, not a loosening of
  the first.]_
- **Out of scope:**
  - **Any coaching insight or lesson.** This is `kind: "observation"` material
    at best, and it does not even enter the report's insight list — it is a
    section that renders numbers, not a detector.
  - **Modifier state.** The streams ship together but this view reads only
    `damage`. Stun/silence/root belong to step 3, where they carry a mechanism.
  - **Mitigation, effective HP, per-fight grouping** — computations over entity
    properties this stream does not hold (SPEC-0045 Non-goals).
  - **A damage-per-type breakdown.** See §B.

## Behaviour (the contract)

### §A `summariseMatchDamage` — pure, in `packages/core/src/analysis`

Input: `ParsedReplay.damage` plus the roster (hero ids and sides). Output, per
hero id present in the match:

- `dealtToHeroes`, `takenFromHeroes` — `Σ value` over entries whose other side
  is a hero, with illusion targets and SELF-damage excluded and counted
  separately. **Those two exclusions are what make the number Valve's**: with
  them it equals `m_flHeroDamage` exactly on 7 of 10 heroes; without the
  self-damage one, Pudge reads 120.5% of it, because Rot damages Pudge.
  _[narrowed by SPEC-0048 (2026-08-11): it is now `total`, not `dealtToHeroes`,
  that carries the client's number, because Valve also credits a hero for their
  summons. `dealtToHeroes` is their own hands alone, and the exact count went
  from 7 of 10 to **8 of 10** once the ownership join landed.]_
- `selfInflicted` — Rot, Armlet, Blade Mail's recoil. Separated, not dropped.
- `dealtToIllusions` — the other exclusion, and it gets a field for the same
  reason: it is real damage that a player spent, and Valve's own hero-damage
  counter is unclear on it, so folding it into either neighbour would be a
  guess. Rendered on the screen only for the heroes who have it, like
  `selfInflicted` — a column of zeros on eight of ten rows is noise around the
  one number worth seeing.
- `dealtToBuildings` — the line that reproduced Valve's counter exactly.
  _[REFUTED by SPEC-0048's tower referee (2026-08-11): the 634 = 634 behind this
  sentence is a TEAM total. Per hero it is 6 of 10, and the four misses
  overshoot — Pudge +80, Ember +234, Spectre +450 — with no summon involved.
  Named hypothesis, untested: we count every `targetIsBuilding` while
  `m_flTowerDamage` counts towers. Its own backlog line.]_
- `dealtToOther` — everything else (creeps, wards, neutrals), one number.
- `bySource` — up to N entries of `{ inflictor, value, events }`, plus one
  bucket for entries with NO inflictor, which is the plain attack.

And, per match rather than per hero:

- `unattributed` — `Σ value` dealt by units that resolve to no hero, grouped by
  unit name. **This is not a rounding error and is not hidden**: it is where
  the summons live, it is why our per-hero totals sit below the client's on a
  summon-heavy team, and putting it on the page is how the reader learns that
  before they learn it by disbelieving a number.
  _[narrowed by SPEC-0048 (2026-08-11): the predicate is now «resolves to no
  OWNER». Most summons leave this block for their owner's row, so it no longer
  explains a gap against the client — it holds lane creeps and towers, which
  belong to nobody, plus the summons the ownership edge could not see (a unit
  reaches that edge only by last-hitting something or killing a hero). The
  honesty rule is unchanged and is why the block stayed on the page.]_
  _[narrowed again by SPEC-0058 (2026-08-13): the predicate is now «resolves to
  no `damageSource` hero» — Valve's own per-entry statement of whose behalf the
  damage happened on. The clause above about summons the edge could not see is
  **retired**: no summon lands here for want of an ownership edge any more,
  because the edge is on the entry. What remains is what Valve itself credits
  to nobody — lane creeps, towers, neutrals — which on 8916184791 is exactly
  what the block prints. The honesty rule is still unchanged, and is still why
  the block is on the page.]_

Pure and deterministic: plain data in, plain data out, no clock, no I/O
(`.claude/rules/core-portability.md`). 100% of it unit-tested.

### §B Two things the view may NOT say, both measured

1. **No «damage by type» column.** `damageType` and `damageCategory` are bare
   integers in Valve's own proto with no enum and no `String()`, so «physical /
   magical / pure» would be a guess wearing a label — the `gold_reason` rule
   (ADR-0015). The breakdown is therefore **by `inflictor`**, which the wire
   carries as a NAME. The integers stay in the payload, unlabelled, for whoever
   decodes them from an admissible source later.
2. **~~Ability and item names are Valve keys, not display names.~~ WRONG, and
   corrected the same day (founder walkthrough, 2026-08-11).** He called this a
   beta blocker and said to look for a mapper; there is one, in a feed this repo
   already calls. `dota2.com/datafeed/itemdata` returns `name_loc: "Blink
Dagger"` beside `name: "item_blink"`, and `packages/dota-client`'s Valve
   client already reads `desc_loc` off that same object. The paragraph below is
   kept because the way it was wrong is the lesson: **«our snapshot has no
   display name» was checked, and «no admissible source has one» was inferred
   from it.** The first is a fact about a file we wrote; the second is a claim
   about the world, and nobody tested it.
   **Closed by SPEC-0047 (shipped 2026-08-11):** the schema now keeps
   `name_loc`, the snapshot carries it for 734/734 abilities and 507/544
   items, and `prettifySource` renders «Blade Dance». The mechanical
   prettification below survives as the FALLBACK for the rows Valve itself
   leaves blank — it was never wrong as a rendering rule, only as a claim
   about what exists.
   _Original text:_
   `data/mechanics-snapshot.json` — our verified datafeed — carries `name:
"ringmaster_spotlight"`, i.e. the key again. There is no display-name source
   in this repo, so the view renders the key, mechanically prettified
   (underscores to spaces, no hand-written table). A hand-written label table is
   exactly the unverified-community-source failure the SPEC-0035 ban exists
   against, and it would be 700+ rows of it.

### §C Coverage, and why the honest answer is «almost nowhere» today

The streams are forward-only, so at the time of writing they exist on **16
matches**, all of them `public:CRUSADER_ARCHON` — none of them the founder's.
His own 152 parsed matches were parsed before SPEC-0045 and their `.dem` are
deleted, so this view will answer `coverage: "no-damage-stream"` for every match
he can currently open, and will light up as the weekly run banks his new games.

That is stated in the UI, not just here: the section renders a named coverage
line, never an empty table. Distinguishing «this match has no banked damage
stream» from «this player dealt no damage» is the absent-≠-empty rule reaching
the screen, and it is the whole reason the read edge kept them apart.

**`pnpm damage:summary -- --match <id>` is what makes the view verifiable
today**: it prints the same core summary for any banked match, needs no
session, and costs 0 vendor calls. Without it, this spec would ship a screen
nobody can look at.

### §D The route

`GET /api/players/:steamAccountId/matches/:matchId/damage`, session-scoped with
`assertOwnAccount`, 0 vendor calls, answering `{ coverage }` rather than an
error when the stream is absent — the `freezeFrames.ts` shape exactly.

_[SPEC-0073 (2026-08-18) adds a second, token-scoped door to the SAME
service: `GET /api/rooms/:token/damage`, no session, for room guests. The
response shape and the 0-vendor-calls contract are identical; what the room
token proves is «someone this match's player invited», which is the scope the
founder's fair-play test asks for.]_

## Acceptance criteria (testable)

- [x] Given a match's `damage` stream, `summariseMatchDamage` returns one row
      per hero with every field §A names, and the numbers reproduce a
      hand-computed fixture. _[«the six fields» until 2026-08-11, when review
      found §A had never listed `dealtToIllusions` — which the code, the API
      type, the web type and the operator CLI all carried. A count in an
      acceptance criterion goes stale the moment a field is added; naming the
      section does not.]_
- [x] Given damage dealt by a unit that resolves to no hero, then it appears in
      `unattributed` under its unit name and in NO hero's total. _[narrowed by
      SPEC-0048: «no hero» became «no OWNER». A unit whose owner the banked edge
      names is credited to that owner; the criterion still holds for everything
      else, and SPEC-0048 ships three fixtures for it.]_ _[narrowed again by
      SPEC-0058 (2026-08-13): «no OWNER» became «no `damageSource` hero», and
      the key is the SOURCE name rather than the unit name — which for these
      entries is the unit naming itself, so the row reads the same.]_
- [x] Given an entry with no `inflictor`, then it lands in the plain-attack
      bucket rather than under a fabricated source name.
- [x] Given a banked row with no `damage` key, then the route answers
      `coverage: "no-damage-stream"` and the section renders that line — not an
      empty table and not a zero.
- [x] Given a match with damage, then the route returns all ten players and the
      web section renders them, asserted through accessible queries only.
- [x] `pnpm damage:summary -- --match <id>` prints the summary for a banked
      match with 0 vendor calls.
- [x] `pnpm lint && pnpm typecheck && pnpm test` green, and
      `pnpm report:candidates` re-run with its delta stated — **ZERO, as
      predicted**: coaching-rate 389/1621 (24.0%), mechanism 222/1621 (13.7%)
      of the corpus and 92/183 (50.3%) of tier-3-covered reports, all three
      unchanged. Nothing here feeds an insight, so nothing here may move the
      floor.

## Fair-play check

Green. Post-match only, over a replay of a finished game, read from our own
store. No live path, no game-client contact. The view shows all ten players'
damage, which is information the Dota client itself shows anybody who loads the
replay after the match.

## Data & dependencies

- `ParsedReplay.damage` (SPEC-0045) via `readParsedReplay`; no new store, no
  migration, no vendor call.
- `packages/core/src/analysis/damageSummary.ts` — new, pure.
- `apps/api/src/services/` — one service; `apps/api/src/routes/damage.ts`.
- `apps/web/src/components/` — one section; shared pieces from `packages/ui`.

## Non-goals / future

- The state-at-death detector (step 3), which is where the modifier stream and
  the mechanism live.
- Decoding `damageType` / `damageCategory`; if an admissible source appears, the
  column is a small change because the integers are already banked.
- ~~Attributing summon damage to its owner~~ — **SHIPPED as SPEC-0048
  (2026-08-11)**, and not by the key anyone expected: the entity CLASS never
  joined to the combat-log name, while the pair the creep stream already banks
  did. The view now leads with `total`, Shadow Shaman reads Valve's 6,640
  exactly, and `unattributed` means «no owner established» rather than «summon».
  Three claims in §A were narrowed or refuted by that work and carry the
  correction where they stand: the «7 of 10» count, the `dealtToBuildings` line,
  and the definition of `unattributed`.

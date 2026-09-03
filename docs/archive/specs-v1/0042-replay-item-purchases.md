> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: item purchases from the replay

- **Status:** implemented (2026-08-09) — §A §B §C §D all done
- **Owner:** Oleksii
- **Related:** SPEC-0037 (production replay parser), SPEC-0039 (the first
  parser-fed detector), SPEC-0040 / ADR-0017 (our corpus as a benchmark
  source), ADR-0015 (mechanic knowledge tiers), ADR-0014 (relative beats
  absolute), `docs/EVENT-SOURCES.md`

## Problem / why

Item purchases are the only high-coverage discrete event stream nobody reads,
and `pnpm probe:item-decisions` (2026-08-08) showed they clear the banality
gate: 161 of 178 frequent ids sit below |r| 0.3 against GPM, where SPEC-0039's
lane duel restates cs@10 at 0.801. Items are the first candidate mechanism in
weeks that does not retell a tier-1 row.

**Its comparison axis is the blocker, and on 2026-08-09 both halves were
measured.**

- **The bracket half is closed in the vendor and cannot be reopened there.**
  STRATZ serves `stats.itemPurchases` only for matches it has itself parsed.
  The whole deep payload moves as one block — `itemPurchases`, `laneReport`,
  `towerDeaths`, `pickBans`, `radiantNetworthLeads` all present or all absent,
  with identical per-cohort counts: `account:1088267496` 1137/1615,
  `high-mmr` 300/300, and the four public rank bands **5 of 521**. A refetch
  cannot help — every cached match already carries `gameVersionId`, so
  `refetch:v2` has an empty pending set and would re-request the same nulls.
  Because the public bands are the only rank-stratified sample we can draw,
  **there is no vendor route to a bracket percentile for items.** SPEC-0040's
  route does not generalise: the duel benchmark works on any match because our
  parser reads our replay; items depended on someone else's parse.
- **The own-history half was built and is nearly empty.**
  `pnpm probe:item-history` passes the banality gate cleanly (r = −0.122 for
  consumables, 0.092 for one-offs against GPM drift) and then finds 1 of 9
  consumables and 11 of 99 one-offs beating their own reshuffled null, against
  0.5 and 5.0 expected by chance. ADR-0017 §81-86 had already fixed its
  ceiling — it can say a habit CHANGED, never that it is bad.

The replay does not have the vendor's problem. `DOTA_COMBATLOG_PURCHASE`
(type 11) is in every `.dem` we can download, our parser reads none of it, and
`pnpm probe:item-field` established on match 8934399513 that the item is
carried by **`value` resolved through the combat-log name table** and the buyer
by `target_name`.

**So this spec exists to make the bracket axis reachable at all**, by the same
route that made the lane duel's benchmark possible.

## Scope

- **In scope:** a fourth parser stream (item purchases), its contract, its
  banked shape, and the acquisition of a fresh public sample to compare
  against. Plus the two measurements §D names, which gate everything after.
- **Out of scope, deliberately:**
  - **Any detector or user-facing insight.** Two facts are unexplained (§D);
    a coaching line built over them would be a confident wrong number, which
    `analysis-quality.md` calls worse than silence. A detector is a later spec.
  - **Re-parsing the banked corpus.** Not needed and not wanted: the founder's
    own items already come from STRATZ at 70%, and the comparison frame is a
    NEW public draw that is parsed with purchases from the first pass. The last
    re-parse cost 78 rows their creep stream (SPEC-0041); this spec spends none
    of that budget.
  - Mapping purchases into `PlayerPerformance` / `Match`. That edge belongs to
    the detector spec, and mapping a stream nothing reads is how
    `findSpaceCreationRuns` came to fabricate zeros.
  - Buyback and rune events — separate gaps in `EVENT-SOURCES.md`.

## Behaviour (the contract)

### §A The parser stream

One more case in the combat-log pass that `creeps.go` already runs — no second
pass, no new callback.

- **Input:** `CMsgDOTACombatLogEntry` where
  `type == DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_PURCHASE`.
- **The item** is `value`, resolved through the combat-log name string table
  (`combatLogName`), yielding a Valve unit key such as `item_quelling_blade`.
- **The buyer** is `target_name`, resolved the same way, yielding
  `npc_dota_hero_*`, mapped to a heroId by the same map `creeps.go` already
  builds.
- **`is_target_hero` is `false` on every purchase entry** even though the
  target IS a hero — measured on 8934399513. **Nothing may filter on it.** This
  is SPEC-0037's `is_attacker_hero` trap repeating, and it is written into the
  contract so the next reader does not rediscover it.

**Output** — one record per purchase:

| field          | type    | notes                                     |
| -------------- | ------- | ----------------------------------------- |
| `timeSeconds`  | float64 | replay time, as `creepDeath.timeSeconds`  |
| `clockSeconds` | int     | match clock; **negative before the horn** |
| `item`         | string  | the Valve key, e.g. `item_tango`          |
| `buyerHeroId`  | int32   | resolved buyer                            |

**A NAME, not an id, and that is the design.** The replay's `value` is a
string-table index and is **not** STRATZ's item id — replay 43 is
`item_branches` where STRATZ 43 is the sentry ward. Emitting the number would
invite exactly the SPEC-0037 `value`-as-gold error a second time. A name needs
no decode table (unlike §F's npcIds), and joins to Valve's datafeed directly.

**Pre-horn purchases are kept.** Other streams drop pre-horn samples;
this one must not, because the strategy-window buy IS the starting-item
decision — one of the `SKILL-CATALOG` rows this whole spec exists to unblock.
STRATZ records them at −89 s and so must we.

_[corrected by §D, 2026-08-09: the requirement stands and its JUSTIFICATION
does not. Keeping pre-horn records is right — the parser now emits 22 of them
where it emitted 0 — but the replay turns out to be the WEAKER source here,
missing the strategy window entirely for 7 of 10 players while STRATZ has all
of them. So a starting-item finding should read the vendor, not this stream.
The stream's value is everything AFTER the horn, where it is strictly richer
and exists on matches the vendor never parsed.]_

**Failure mode:** if the buyer does not resolve to one of the match's ten
heroes, the record is dropped and counted, and the count is printed. A
purchase nobody can attribute is not attached to a guess.

### §B The banked row

`match_replay_derived.raw` gains an optional `itemPurchases` key, following
`creepDeaths` / `heroDeaths` exactly: absent on older rows, and absence is a
claim rather than a default. `contract.json` gains an `itemPurchase` stream so
both test suites read one source. `PARSER_VERSION` is bumped — the output
changed.

`hasDerived` in `postgresReplayStore.ts` is **NOT** extended to require the new
key. Its comment anticipates the opposite ("the next stream added will extend
this predicate"), and here that would re-queue every banked row for a
re-download — precisely the cost §Scope refuses. Older rows stay complete;
purchases arrive on rows parsed from now on.

### §C The comparison frame

A fresh `pnpm corpus:ingest -- --public` draw plus `pnpm replay:acquire --
--cohort`, parsed with purchases from the first pass. This is what makes a
bracket percentile possible, and it is the SPEC-0040 shape: our own corpus,
per bracket pair, with a stated sample minimum.

Two things the draw must record, both measured facts rather than fears:
region 2 answers 403/418 forever and is ~17.5% of a public sample
(SPEC-0040), and the current public rows all expire together around
2026-09-22 (measured 2026-08-09), so a redraw is routine rather than a rescue.

**§C report — done 2026-08-09.** `corpus:ingest --public --count 520` fetched
**516** matches for 520 STRATZ calls (4 skipped — the vendor had not parsed them
yet), roughly doubling the four bands. Acquisition then ran **twice**, as the
RUNBOOK requires, because OpenDota's salt queue takes 2–5 minutes and the first
pass leaves ~40% of a band waiting on it — that is cadence, not failure, and
the second pass closed `no-salt` to **0**.

The frame, per band: **116 / 107 / 106 / 97 matches carrying purchases —
426 in all, 207,838 purchase events**, balanced enough that no band is the
weak one. What still fails is the 274 region-2 rows, exactly as SPEC-0040
measured; each pass spends ~2 calls on them and always will.

**The side effect is larger than the feature.** The corpus grew by 339 parsed
matches, so the SPEC-0040 duel benchmarks were rebuilt on it: **2,712 → 4,977
core duels** over 982 matches, all four pairs far above the 100-duel minimum
(1618 / 1113 / 852 / 1394). A detector nobody wrote got a near-doubled sample.

**The floor metric did not move — 383/1615 (23.7%) — and must not have.** This
spec ships no detector by design, and the public bands are not the founder's
reports. A moved number here would have meant something leaked.

### §D The two measurements that gate everything after

Both must be answered IN THIS SPEC, by measurement, before any detector spec
starts. Neither blocks §A/§B.

1. **327 against 210.** The replay carries 327 PURCHASE entries where STRATZ
   reports 210 for the same match. Until the difference is named, "how many
   times you bought X" means two different things depending on the source, and
   a bracket comparison built across them would be measuring the discrepancy.
   Candidates to test, not to assume: recipes, stash/courier deliveries,
   refunded or sold items, side-shop entries, purchases by illusions.
2. **The clock.** The dump's first purchase reads `t=119.93` where STRATZ says
   −89 s for the same strategy window. The mapping must be verified against
   STRATZ's own times on a match both sources cover, not derived on paper.

## Acceptance criteria (testable)

- [x] Given a replay, when parsed, then `itemPurchases` carries one record per
      `DOTA_COMBATLOG_PURCHASE` entry whose buyer resolves, with `item` as a
      Valve key and `clockSeconds` negative for pre-horn buys.
- [x] Given a purchase entry with `is_target_hero == false` (i.e. all of them),
      when parsed, then the record is still emitted — pinned by a Go test that
      fails if a filter on that field is reintroduced.
- [x] Given match 8934399513, when parsed, then the decoded first six purchases
      of the Juggernaut slot are slippers, circlet, quelling blade, tango,
      branches, branches — the sequence already verified 6/6 against STRATZ's
      `14, 20, 11, 44, 16, 16` through `data/mechanics-snapshot.json`.
- [x] Given a banked row written before this spec, when read, then it validates
      and reports `itemPurchases` as absent — never as an empty array.
- [x] `contract.json` gains `itemPurchase`, and both `contract_test.go` and
      `parserContract.test.ts` fail if either side renames a field.
- [x] `PARSER_VERSION` differs from `2026-08-08.lane-siege`.
- [x] The 327-vs-210 gap is explained in a §Probe report appended to this spec,
      with the measurement that settles it.
- [x] The clock mapping is verified against STRATZ times on a covered match and
      the agreement rate is stated.
- [x] `pnpm lint && pnpm test` green; `go vet` clean.

## Fair-play check

**Green, and identical to SPEC-0037's.** Everything here reads a `.dem` of a
FINISHED match, downloaded by an operator CLI that is never an endpoint. No
game memory is read, no process is injected, no input is automated, no game
file is touched. Nothing runs during a live match and nothing could: the
replay does not exist until the game is over. The public-cohort half is other
people's finished, public matches — the same read-only post-match activity as
our own, and the basis SPEC-0040 already established.

## Data & dependencies

- **Vendor:** none for §A/§B — the data is already inside replays we download.
  §C spends the usual ~2 OpenDota calls per match for salt, under the daily
  budget.
- **Parser:** `internal/parse/creeps.go` (the existing combat-log pass),
  `contract.json`, `cmd/replay-parser/main.go` output wiring.
- **Core:** `packages/core/src/domain/replayDerived.ts` — a new optional stream
  type beside `DerivedCreepDeath` / `DerivedHeroDeath`.
- **API:** `apps/api/src/corpus/readDerivedPlayback.ts` (zod, which strips
  unnamed keys), `replayParse.ts` (`PARSER_VERSION`).
- **Names:** `data/mechanics-snapshot.json`, Valve's datafeed, patch 7.41d —
  the id→name source whose id space was shown to be STRATZ's, 6 of 6, on
  2026-08-09. Needed only to JOIN to vendor data; the replay itself needs no
  table.

## Probe report — §A implemented, and what the clock cost (2026-08-09)

Run on match 8934399513, whose replay was on disk from `probe:item-field`, so
this cost **0 additional vendor calls**.

**327 purchases emitted, 10 of 10 buyers resolved, 0 dropped.** The acceptance
sequence holds exactly: Juggernaut's first six decode as slippers, circlet,
quelling blade, tango, branches, branches.

**The clock was wrong in the first implementation and the spec's own pre-horn
requirement is what caught it.** `matchClock()` subtracts `m_flGameStartTime`,
which the gamerules proxy does not publish until the horn — so an inline read
during the strategy window subtracts **zero**, and the first run emitted **0
pre-horn purchases** with the Juggernaut's slippers at clock **124** where
STRATZ says −85. No existing stream could have exposed this: nothing dies
before the horn, so the death streams never read the clock while it was unset.
_[implemented as: the entry banks its paused-adjusted TICK COUNT and raw
timestamp, and both times are computed at resolution with the final
`startTime` — the same two-phase shape the buyer resolution already needed.
`matchClock()` was split into `effectiveTicks()` + `clockFromTicks()` so the
existing callers are unchanged.]_ After the fix: **22 pre-horn purchases,
earliest clock −90**, and the Juggernaut reads −85, −85, −83, −80, −78, −77
against STRATZ's −85, −84, −82, −79, −77, −76 — **agreement within 1 second on
every one**, the residue being `floorDiv` truncating toward −∞ where the vendor
appears to round.

**327 against 210 is NARROWED, not settled — the criterion is not met.** The
difference is two-way, which already rules out "the replay logs everything and
STRATZ filters":

- the replay has MORE components: `item_ward_dispenser` +30, `item_boots` +8,
  `item_void_stone` +6, `item_broadsword` +5, `item_ogre_axe` +5,
  `item_staff_of_wizardry` +5 …, 144 extra events in total;
- STRATZ has MORE consumables: `item_tango` +7, `item_magic_stick` +4,
  `item_branches` +3, `item_blood_grenade` +3, `item_ward_observer` +3,
  `item_ward_sentry` +3 …

Two named components of the gap, both measured: **`item_ward_dispenser` is a
replay-only pseudo-item** — 30 entries across 5 heroes, while observer (23) and
sentry (36) are logged separately in the same stream and STRATZ carries neither
a dispenser nor those 30; and **26 entries are exact `(hero, item, clock)`
duplicates**, so some double-logging is real. Together they are ~56 of the 117,
and the remainder is unexplained. Recorded rather than rounded off, because
until it is closed "how many times you bought X" means two different things
depending on the source.

## §B report — the row, proved in Postgres rather than in a unit test

Re-parsed match 8934399513 end to end at **0 vendor calls and 0 transfer**: its
`.dem` was still on disk from the field probe, so `acquireOne` reused it
(`reused: 1`, `downloaded: 0`). The banked row now reads
`parser_version = 2026-08-09.item-purchases`, **327 purchases, 22 of them
pre-horn, earliest clock −90**.

Proving it against the database and not only against a fixture is deliberate:
SPEC-0039 shipped a feature whose 24 unit tests were green while nothing was
wired on the real path, and §B is precisely a claim about what a row contains.

_[implemented as: the re-queue used the §1c RENAME reset (`creepDeathsPrev`),
which incidentally confirms the RUNBOOK's claim that a successful parse
overwrites the row wholesale — the rollback key is gone without anyone deleting
it.]_

_[implemented as: `replayParse.test.ts`'s fake parser now writes an empty items
file rather than `readJsonl` tolerating a missing one. A tolerant reader would
turn "this parser never wrote the stream" into "nobody bought anything", which
is the fabricated empty the key's optionality exists to prevent.]_

## §D report — 327 against 210, settled (2026-08-09)

Measured from the banked row against the cached vendor payload for match
8934399513, **0 vendor calls**. Aligned by `(hero, item, time ±2 s)`, the
tolerance chosen because the clock agreement was already measured at ≤1 s.

**176 of 210 STRATZ events (83.8%) have a replay counterpart. The two sources
are NOT nested — each holds events the other lacks**, and the arithmetic
closes: 210 − 34 = 176, 327 − 176 = 151.

**The replay adds 151 events, and they are one thing: intermediate purchases.**
98 components, 23 recipes, and 30 `item_ward_dispenser` — a container the
replay logs and STRATZ does not model at all. STRATZ records the assembled
item; the replay records every purchase that went into it. Hero 8 is the clean
illustration: both carry `item_bfury` at 1050, only the replay carries the
`broadsword` ×2, `ring_of_health`, `void_stone`, `pers` and `recipe_bfury`
that became it.

**STRATZ adds 34 events, all in the strategy window, all stamped exactly −89,
belonging to 7 of the 10 players — and the replay lacks them entirely**, not
merely at a different time: matching by `(hero, item)` with time ignored still
leaves all 34 unmatched. The other 3 players' pre-horn buys carry spread
timestamps (−85 … −58) and DO match. So this is missing data, not a clamp: for
most players the strategy-window purchases never reach the combat log, and
STRATZ sources them elsewhere.

**The uncomfortable consequence, stated plainly because §A claims the
opposite.** §A keeps pre-horn purchases on the grounds that the
strategy-window buy IS the starting-item decision. It is — but **the replay is
the WEAKER source for exactly that**, missing it for 7 of 10 players, while the
vendor has it for all of them and only at a flattened timestamp. The stream
still earns its place for everything after the horn, where it is strictly
richer and available on matches the vendor never parsed. A starting-item
finding, though, should read STRATZ and not this stream — the reverse of what
this spec assumed.

**What a detector spec must therefore not do:** compare a purchase COUNT across
the two sources. "How many times you bought X" includes components in one and
not the other, so a replay-derived rate and a STRATZ-derived rate are different
quantities. A bracket comparison built from the replay must be replay-only on
both sides — which the §C draw satisfies by construction.

## Non-goals / future

- A detector, an insight, or any user-facing line — a later spec, gated on §D.
- The bracket percentile table itself; §C acquires the sample, ADR-0017's shape
  is already established for when a detector wants it.
- Mapping into `PlayerPerformance`; deferred until a reader exists.
- Explaining what a purchase COST. The combat log's `value` is the item here,
  and there is no gold field on the entry — SPEC-0037 already measured that the
  log's money-shaped fields are not money.

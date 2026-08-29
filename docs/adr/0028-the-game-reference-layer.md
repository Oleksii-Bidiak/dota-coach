# 0028. The game reference layer: Valve's own words as a source class

- **Status:** accepted
- **Date:** 2026-08-30
- **Deciders:** founder — proposed the layer 2026-08-29 at the close of Phase
  1.4, answered the four forks in §Decision live 2026-08-30, and accepted the
  written ADR the same day («затверджую»), with the note recorded at the end
  of this file.
- **Extends:** ADR-0015 (mechanic knowledge tiers) and ADR-0021 (mechanics
  verification industrialised). **Neither is superseded.** This ADR inserts a
  cheaper rung BELOW the lab and gives the datafeed row of ADR-0021 decision 5
  a machine of its own.
- **Related:** ADR-0025 (the three-column read model — the EXISTENCE authority
  this layer is deliberately not), ADR-0014 (patch resilience; category-2 game
  constants), ADR-0023 (the vendor exit — why freshness is not a network test),
  SPEC-0020 (the snapshot machinery this generalises), SPEC-0047 (display
  names), SPEC-0090 (`replay-field-descriptions.json` and its four provenance
  tags), SPEC-0092/0093 (the measured argument), SPEC-0035 (community-table
  ban), SPEC-0060 (navigation names surfaces), `.claude/rules/fair-play.md`,
  CLAUDE.md §«Generated facts are not written facts» (D-06).

## Context

At the close of Phase 1.4 the founder proposed, unprompted:

> «до речі - вважаю непоганим зробити пласт сервісу із простим вікі: просто
> перечитувати актуальну інформацію по героям, предметам і подібному»

The proposal arrived exactly where the phase's own evidence had been pointing
all week. Every number below is measured, not recalled.

- **Three dead ends, one instrument.** SPEC-0092 ran **417,396** no-inflictor
  damage events through a 99%-agreement hypothesis test to decide what
  `damageType = 1` means, got **97.76%**, and correctly named nothing. Its two
  siblings died the same way. A percentage over a heterogeneous corpus is not
  how a game constant gets its name.
- **The item's own text closed two of those questions in minutes.** The
  founder pasted Dagon's in-game card («Damage: 400 / 500 / 600 / 700 / 800»,
  «Emits a powerful burst of magical damage upon a targeted enemy unit») and
  it beat the apparatus outright: `damageType 2` named magical on **86/86**
  events across all five tiers with `distinct_types = 1` in every tier, and
  `value` proven to be damage actually landed — exactly 400 on a
  no-magic-resist neutral, capped by the target's remaining health
  (SPEC-0093, amended by 01.4-11/01.4-12).
- **That text was already in this repo.** `data/mechanics-snapshot.json`
  (patch 7.41e, taken 2026-07-30) holds **734 abilities and 544 items**, with
  `item_dagon` … `item_dagon_5` carrying their shop costs
  (3000/4100/5200/6300/7400) and the identical `damage` array
  `[400,500,600,700,800]` on every tier. Nothing fetched it on 08-29; a human
  read it out of the game client. **The first missing piece of this layer is
  not a fetch — it is a reader.**
- **But the gap is real and it has a size.** Measured 2026-08-30 against the
  same snapshot: **506 of 734** abilities carry a `specialValues` key naming
  damage — i.e. they declare a NUMBER — while only **40 of 734 (5.4%)** name
  the damage TYPE anywhere in their text, and **zero** carry a `damage_type`
  field (the sole `damage_type` substring in the whole 1.3 MB file is
  `pure_damage_type`, inside one ability's `specialValues`). Laguna Blade's
  entire description is «Fires off a bolt of lightning at a single enemy unit,
  dealing massive damage.» Dagon was lucky in its phrasing; it is not a
  system. **This is why Phase 1.4 went to probes at all**, and no amount of
  reading rung 1 harder will close it.
- **The deductive lane is the only one that has moved the product's floor.**
  18 of 18 shipped `EPISODE_RULES` carry `verifiedBy: "datafeed"`; **zero**
  carry `"etalon-corpus"` (`.claude/rules/analysis-quality.md` §Deductive
  lane). The lane's own precondition is a trustworthy statement of what the
  game declares — which is this layer.
- **The queue behind it is already named.** `m_fCooldown` /
  `m_flCooldownLength` sit on **344 of 348** ability and item classes with
  names that read exactly like the answer, and CLAUDE.md already requires them
  refereed against a known case (the datafeed pins BKB at 95 s, SPEC-0049)
  BEFORE they enter a spec. That referee IS a reference-layer read.
- **The sharpest fact, and the one that settles this ADR's relationship to
  ADR-0021.** `apps/api/src/corpus/damageTypeTable.ts`'s value-2 entry ends:
  «Escalation route (a demo-lobby cast) is no longer needed.» **The first
  measured effect of reading Valve's own words was to cancel a scheduled lab
  run.** The lab is the most expensive verifier we have and it is not built
  yet (BACKLOG row 11); anything that keeps questions out of it pays for
  itself before the lab exists.

## Decision

### 1. Valve's own words become a first-class source class, on a three-rung ladder with rung discipline

A fact is taken from the **lowest rung that declares it**, and the rung is
recorded WITH the fact. Escalating past a rung requires a check showing the
lower rung does not declare it — pre-registered, not asserted.

| rung | source                                                                                                                                     | status                                                                                   |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| 1    | Valve's public datafeed (`https://www.dota2.com/datafeed`) — no key, free, outside `STRATZ_DAILY_CALL_BUDGET`, fetched sequentially anyway | **already ours** (`packages/dota-client/src/valve/client.ts`, `pnpm mechanics:snapshot`) |
| 2    | the installed game's own files on the operator's disk, **read-only**                                                                       | new; gated (§8)                                                                          |
| 3    | the ADR-0021 scripted lab                                                                                                                  | unchanged                                                                                |

**The official site and the datafeed are ONE rung, not two.** The founder
named «офіційний сайт» as a third source; measured by `pnpm probe:valve-feed`
and recorded in the client's own header, `dota2.com/hero/…` and
`dota2.com/patches/…` are JavaScript shells with no content — only the
`/datafeed` endpoints carry data. The site is the datafeed wearing a page, so
scraping the page would buy a fragile parser and not one new fact.

**Items ARE on rung 1**, answering the founder's own «можливо там немає
предметів (треба перевірити)»: 544 items reach the snapshot through
`itemlist` + `itemdata`; 293 carry a shop price and 292 carry tooltip text.
The asymmetry to remember is the reverse of his worry — items are present,
their _coverage_ is partial (292/544 with text), while abilities carry text on
all 734.

**Community tables stay banned** (SPEC-0035, the tower-aggro precedent):
dotaconstants, the Dota 2 Wiki and OpenDota's constants would supply a
per-ability damage type today, and none of them is Valve saying it.

### 2. Reading is not naming

The layer serves values and Valve's own words. It never converts prose into a
fact by agreement or by plausibility. A named constant needs a clause that
admits no other reading — the `damageTypeTable.ts` bar: Dagon's clause is
unconditional («a powerful burst of magical damage», no qualifier), so it
names; «dealing massive damage» names nothing and the ability stays unnamed.
**40 of 734 is the honest ceiling of the prose route**, and a layer that
reported more would be agreeing with names rather than reading them — the
failure CLAUDE.md's D-06 rule exists to prevent, applied to meanings instead
of field names.

### 3. Existence and meaning are different authorities and never merge

- The **replay inventory** (ADR-0025, `docs/generated/replay-inventory-*.json`)
  answers **does this field exist** — declared, observed, or neither.
- The **reference layer** answers **what does it mean, and what is this value**.

Neither substitutes for the other, and the failure modes are different:

- a reading with no inventory entry is a claim about a field that does not
  exist — already fatal in `pnpm docs:field-audit`;
- a reading with an inventory entry and no reference backing is
  `provenance: "inferred"` in `docs/generated/replay-field-descriptions.json`
  — it may be mentioned in a doc but never leaned on in an evidence position
  (SPEC-0090 §F).

The layer's concrete job in that machine: **move readings from `inferred` to
`datafeed`.** That tag is already one of the four permitted values
(`measured | datafeed | proto | inferred`), so this needs no new vocabulary —
it needs a source that can back the tag.

### 4. Two consumers: an internal authority AND player-facing reference pages

**Founder's ruling, 2026-08-30**, overruling the recommendation that v1 stay
internal. The layer therefore ships both faces, and the second one carries a
stated guard, because the objection does not disappear by being overruled:

> A reference page that only re-prints Valve's tooltip is «stat dashboards are
> free» wearing reference clothes — the argument `.claude/rules/analysis-quality.md`
> opens with, applied to our own page.

What our page carries that Dotabuff and Liquipedia do not, and what makes it
ours rather than a worse copy:

1. **A patch stamp on every number** — the reader knows what it was checked on.
2. **The change** — what moved on this ability at the last patch, which we
   already compute (`pnpm mechanics:volatility`, `mechanics:snapshot`'s
   attribution diff) and nobody else keys to the player.
3. **The player's own matches on the same page** — the one join no reference
   site can make.

**Addressing:** reference pages are VIEWS (`#/reference/hero/<name>`,
`#/reference/item/<name>`), reached from wherever the name already appears (a
hero in a report, an item in the damage matrix). SPEC-0060's rule is explicit —
top-level navigation names surfaces, and «a new data layer earns a view; it
does not earn a nav entry». Promoting reference to a fourth surface is a
SPEC-0060 amendment and its own decision, not a side effect of this one.

### 5. Freshness: stamped, tested, and counted — never a network test

- Every constant derived from the layer carries **authority + patch stamp**,
  the shape `damageTypeTable.ts` already proves, with a validator that throws
  on a named entry lacking either and a test that proves the validator can
  fail.
- A test asserts each stamp against **the committed snapshot's** patch —
  offline, deterministic.
- «Has Valve moved past our snapshot?» is an **operator number**
  (`mechanics:volatility` already fetches the patch list), printed, never a
  failing build.

Reason recorded: a test that reddens on Valve's release schedule trains a
solo founder to ignore red, and this month both vendors went down at once
(ADR-0023) — a CI gate that needs the network is a gate that fails for
reasons that are not about the code. `DAMAGE_TYPE_LIVE_PATCH` is already this
tripwire for one table; this ADR makes it the pattern.

### 6. Traceability is the layer's own, and the ledger later ingests it

- A doc claim resting on a reference fact cites it in a **checkable form**
  (the observable, in `MechanicRef` terms: kind + id/name + field), and
  `pnpm docs:field-audit` gains a **second claim class** checked against the
  committed snapshot exactly as replay claims are checked against the
  inventory. The committed snapshot needs no new generator to serve as that
  authority — it is already complete and in git.
- When SPEC-0074's `mechanic_claims` ledger is built, it **ingests** these
  rows with provenance `datafeed`. The dependency never runs the other way.

Reason recorded: the ledger's value is making M3 DEBT visible — a queue of
things awaiting an expensive verifier. Rows from this layer are terminal on
arrival (a declared value is not awaiting anything), so blocking the cheap
layer on the expensive one inverts the cost that motivated the layer.

### 7. Placement

The repo already answers this and the answer holds:

- **`packages/core/src/mechanics/`** — types and pure readers (`MechanicFacts`,
  `MechanicSnapshot`, `MechanicRef`, `readMechanicField`, `resolveRef`). Core
  stays pure: the snapshot is passed IN, never loaded (the pattern
  `apps/api/src/corpus/episodeFacts.ts:148` already states — «supplied by the
  caller because the datafeed snapshot is I/O»).
- **`packages/dota-client/src/valve/`** — the fetch, typed at the boundary,
  server-side only.
- **`apps/api`** — the loader, the CLIs, the routes.

One cleanup lands with the layer, not before: `activatableItems.ts` and
`damageTypeTable.ts` each walk up the tree to find `data/`. A third copy is
the rule-of-three trigger — the layer brings **one** loader module and the two
existing callers move onto it.

### 8. Fair play: Green, and said out loud

Static reference data about heroes, items and abilities is **Green**, by the
founder's own test («чи може кожен дізнатись це сам?» — every player has this
text in their own client and on Valve's own site). Stated explicitly rather
than left to inference, because the layer touches the game installation:

- Rungs 1 and 2 are **reads**. Rung 2 reads files the player already has on
  disk; it never writes them, never touches a running process, never reads
  process memory, never automates input. That is the whole Red list, and this
  layer is on the far side of all of it.
- **Rung 2 does not start before a `fair-play-reviewer` pass** — ADR-0015
  deferred local game-file reading behind exactly that gate and ADR-0021 left
  the deferral standing. This ADR does not lift the gate; it names the case
  that should walk through it.
- **What this ADR does NOT license:** a live surface. A reference page open
  during a match is a player reading a tooltip they could read in-game — fine.
  A reference page that knows what is happening in the current match is Red,
  permanently, and no rung of this ladder changes that.

## Alternatives considered

- **Community tables (dotaconstants / Dota 2 Wiki / OpenDota constants).**
  Would supply per-ability damage type today, for free, with no reader to
  write. Rejected: SPEC-0035 bans them and the tower-aggro precedent is what
  the ban was written from — a confident claim with no referee behind it.
- **Rung 1 only; anything it does not declare waits for the lab.** Honest and
  cheapest, and the founder rejected it. It would leave 466 abilities
  declaring a damage number with no declared type, behind a verifier that does
  not exist yet (BACKLOG row 11) — an answer deferred to no date.
- **Internal authority only, player pages later.** Recommended and overruled.
  The recommendation's argument (a reference page competes with sites that do
  it better) survives as the §4 guard rather than as a scope limit.
- **Wait for SPEC-0074 and ship the layer inside the ledger.** One home for
  all mechanical truth, one admin screen, no duplication. Rejected on cost
  inversion — it makes a Lua addon and a fair-play pass the precondition for
  reading a JSON file we already commit.
- **Keep answering these questions with corpus probes.** Rejected by
  measurement, not by preference: 417,396 events named nothing that one
  paragraph of item text named in minutes.
- **A network freshness test that fails when a new patch ships.** Rejected —
  see §5.
- **Scraping `dota2.com`'s rendered pages.** Rejected as a non-source: the
  pages are JavaScript shells and the data behind them is rung 1.

## Consequences

- **Positive.** The layer that beat a 417,396-event apparatus becomes a
  machine instead of an anecdote, and the first thing it did — cancelling a
  scheduled lab run — is the thing it keeps doing: the lab stays for questions
  no file can answer.
- **Positive.** The deductive lane (the only lane that has moved the coaching
  floor: 18/18 vs 0) gets a maintained input instead of a hand-read one.
- **Positive.** `m_fCooldown` / `m_flCooldownLength` — 344/348 classes, the
  next field pair whose names read like the answer — get their referee before
  they enter a spec, which CLAUDE.md already requires and nothing currently
  supplies.
- **Positive.** Reference pages give the product a surface whose content
  cannot go stale silently, because staleness is the thing it displays.
- **Negative.** Rung 2 introduces an operator-machine dependency: reading the
  installed game's files needs the game installed, so a rung-2 fact cannot be
  refreshed by CI or by a deploy — it is refreshed by the founder, like a lab
  run, only far cheaper.
- **Negative.** Player-facing pages are scope the internal argument did not
  need, and they carry the §4 guard as ongoing work: the day a reference page
  shows only Valve's tooltip, it has become the defect this project's first
  rule names.
- **Negative.** A second claim class in `docs:field-audit` widens a gate that
  currently fires honestly. It must be as narrow as the first one — an
  unambiguous citation form only — or it will drown a real finding in noise,
  which is the trade-off that gate's own header already records.
- **Trade-off accepted.** Rung discipline costs a check before every
  escalation. That is the point: it is the check Phase 1.4 skipped when it
  reached for a corpus probe to answer a question a datafeed clause answers.

## Follow-ups (each with its trigger)

1. ~~**Pre-registered check, before any rung-2 work:** does ANY rung-1
   endpoint declare a per-ability damage type — under any key, on the ability
   record or elsewhere?~~ **RUN 2026-08-30 — result below.**
2. **`fair-play-reviewer` pass on rung 2**, before the first line of it —
   inherited unchanged from ADR-0015.
3. **The feature contract: SPEC-0094**, covering the reader, the citation
   form, the second `docs:field-audit` claim class, the loader extraction, and
   the reference views.
4. **Revisit trigger — supersede this ADR if:** rung 1 turns out to declare
   damage type after all (§Follow-up 1 comes back positive), and rung 2 is
   then unnecessary; or the ADR-0021 ledger ships and its rows subsume the
   layer's own traceability, at which point §6's direction of ingestion is the
   thing to re-decide. A third path — the lab arriving before rung 2 is
   built — is an AMENDMENT rather than a supersession; see the acceptance note
   below.

## Founder's note on acceptance (2026-08-30)

> «затверджую. мождиво, більшість цих питань буде вирішено із приходом
> кастомки»

Recorded rather than merely agreed with, because it is probably right about
one rung and definitely not about the rest, and that difference decides what
gets built first.

**What the lab would genuinely subsume: rung 2, possibly entirely.** ADR-0021
decision 5 and §C already establish the shape — a running custom game reads
properties through the scripting API at runtime and emits them as a run
artifact, «no file reading, same official values» — and ADR-0015's own
alternatives list keeps local game-file reading deferred on exactly that
argument. Per-ability damage type is the same class of question, so if the lab
arrives first, **rung 2 may never be built at all**. That is a good outcome,
not a loss: §1's ladder is a discipline about which rung ANSWERS, never a
commitment to build all three. The same holds for `m_fCooldown` /
`m_flCooldownLength` — a lab run knows the ground truth of a cooldown it
started itself, which is a stronger referee than BKB's 95 s read off the
datafeed.

**What the lab does not subsume, and why rung 1 is not waiting for it:**

- **Cost per patch.** ADR-0021's own promise is founder-evenings → a scripted
  run: minutes, not zero. Rung 1 is a `git diff` over a committed file that
  covers 734 abilities and 544 items at once, with no human in the loop.
- **The words.** §4's reference pages need `name_loc`, `desc_loc`, shop prices
  and tooltips — localized text the engine does not hand a Lua script. Rung 1
  is the only source for prose, and prose is what won on 2026-08-29.
- **The machinery.** §5's stamps, §6's citation form and second
  `docs:field-audit` claim class, and §7's loader belong to the layer whatever
  rung supplies a given number — they are what makes any of it citable.
- **Time.** The lab is BACKLOG row 11, behind a `fair-play-reviewer` pass and
  a Lua addon carrying its own bit-rot. Rung 1 works today.

**Consequence for sequencing:** SPEC-0094 covers rung 1 and the machinery and
does **not** build rung 2. Follow-up 1 (the raw-payload check) stays, because
a positive answer there kills rung 2 for a cheaper reason than the lab does.
If the lab ships first, rung 2 is **struck rather than built**, and this ADR
is amended in place with that fact — no supersession, because none of the
other seven decisions change.

## Follow-up 1 — RESULT (run 2026-08-30, 0 budgeted vendor calls)

**The answer is that our MAPPING was the limiting factor, not the feed.** Run
against the raw payload for all **127 heroes / 734 abilities**, plus
`itemlist` and two item records, reading the payload before zod rather than
the mapped type.

**What the raw ability record carries that our schema silently drops:**
`type`, `damage`, `damages`, `flags`, `max_level`, `cast_points`,
`cast_ranges`, `channel_times`, `durations`, `notes_loc`, `lore_loc`,
`scepter_loc`, `shard_loc`, `facets_loc`, `target_team`, `target_type`,
`is_item`, `item_quality`, `item_neutral_tier`, `item_stock_max`,
`item_stock_time`, `ability_has_scepter`, `ability_has_shard`,
`ability_is_granted_by_scepter`, `ability_is_granted_by_shard`,
`ability_is_innate`. Each `special_values` entry additionally carries
`is_percentage`, `heading_loc`, `bonuses`, `facet_bonus`, `required_facet`,
`values_scepter`, `values_shard` — we read `name` and `values_float` only.

**No key literally named for damage type exists.** `damage_type`,
`damagetype`, `dmg_type`, `damage_class`, `dmgtype`: ABSENT from every raw
payload read. The only keys ending in `type` are `type` and `target_type`.

**`type` is excluded, not named.** Across ten abilities whose damage type
Dota's own rules settle, `type` is `[1,0,0,1]` on the magical ones and
`[1,0,1,0]` on the physical ones — no separation. In those same ten it is 1
on exactly the five ultimates and 0 on the five non-ultimates, so it reads as
ability class. Enough to exclude it here; not enough to name it, and it is
not named.

**`damage` is a strong candidate that did NOT clear its pre-registered bar.**
Bar written before the numbers: ≥99% agreement with the referee and ≥20
witnesses; kill below either. Referee: an ability whose own description names
exactly one damage type. Measured — 37 of 734 abilities settled by prose;
agreement **magical 63.6% (14/22), physical 42.9% (3/7), pure 75.0% (6/8)**.
**KILL as written. Nothing is named.**

**The kill is a wrong-instrument closure and the instrument is named.** The
prose referee matches «magical damage» anywhere in a description, including
clauses about RESISTING or AMPLIFYING it: 8 of the 22 magical witnesses are
abilities that deal no damage at all (`pugna_decrepify`,
`necrolyte_ghost_shroud`, `elder_titan_natural_order`, `oracle_fates_edict`,
`skywrath_mage_shield_of_the_scion`, `huskar_blood_magic`,
`leshrac_greater_lightning_storm`, `phoenix_dying_light`) — and the feed's own
amount array agrees with `damage = 0` on every one of them. Per the rule this
repo added after 01.4-11, that is recorded as a defective instrument, never
re-read as a pass. **A corrected referee is a NEW pre-registered attempt in
SPEC-0094, not a re-reading of these numbers.**

**One leg did clear a bar, on two independent keys of the same record.**
`damage = 0` on **329 of 734** abilities, and **0 of those 329** carry a
non-zero `damages` amount array — 329/329, no exceptions. So `damage` is an
enum whose `0` means «deals no damage», established without touching the
prose. Observed value set: `0: 329, 1: 80, 2: 294, 4: 31`. **Note the
collision and do not resolve it by assumption:** the replay's own `damageType`
also uses `{0,1,2,4}`, and `damageTypeTable.ts` names `0` THERE as
pure/reflected. The two enums cannot both be right about `0`; which is which
is a SPEC-0094 question with its own referee, not an inference to make here.

**A second finding, unasked for and consequential: talents are on rung 1.**
Every one of the 127 heroes carries a hero-level `talents` array of exactly 8
entries with `id`, internal `name` (`special_bonus_*`) and a localized
`name_loc`; our mapper reads neither key. This **falsifies evidence leg 1 of
`apps/api/src/corpus/talentsAreNeverNamed.test.ts`** («The datafeed carries no
talents at all … there is no sanctioned name to use») — that leg was a
statement about our snapshot, not about the feed. The test's operative ban
survives on its other three legs (the replay's `Special_Bonus_*` classes are
generic; a hand-written table is banned three times over; the item-index
precedent), and **nothing here licenses naming a talent from a replay index**
— the join from a replay-side observation to a feed talent id is unverified
and out of scope. `facets` is present as a key and EMPTY on all 127 heroes,
consistent with 7.41 shipping none.

**Consequence for rung 2:** not struck, but no longer the obvious next step.
Rung 1 declares a per-ability candidate a corrected referee may settle for
free, so the `fair-play-reviewer` pass is not scheduled until that referee has
run. **Consequence for SPEC-0094:** its first task is widening the mapper —
every finding above was reachable only because the check read past it.

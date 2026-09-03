> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: The designed replay sample — greedy by coverage, with a family floor

- **Status:** draft. This document IS the pre-registration itself. No number
  this spec's implementing plan produces exists anywhere below the Results
  section (below) at approval time. Its integrity is provable only from
  commit order: this spec is committed on its own, `Frozen at:` below is
  re-derived from
  `git log --oneline -1 -- docs/specs/0089-designed-replay-sample.md` AFTER
  that commit exists (never guessed, never remembered — Phase 1.1's own
  lesson: one commit earlier the same command answers the wrong hash, the
  authoring commit rather than the approval point), and every task after
  this one may fill the Results section (below) and nothing above it.
- **Frozen at:** commit `f5a53a5` — re-derived with
  `git log --oneline -1 -- docs/specs/0089-designed-replay-sample.md` after
  that commit existed. `git diff f5a53a5 -- docs/specs/0089-designed-replay-sample.md`
  is the standing proof that nothing above the Results section moved after
  approval.
- **Owner:** founder
- **Related:** SPEC-0088 (the verdict rule this sample's inventory run feeds),
  SPEC-0087 (the drift mechanism this sample is orthogonal to), ADR-0013
  (replay acquisition reconnaissance — the 57-day window and why backfill is
  impossible), ADR-0012 (OpenDota kept for exactly one purpose — match-id
  discovery), ADR-0015 (the datafeed is the only sanctioned source of
  ability/item constants; hand-written class-to-name tables are banned),
  READ-04, READ-08, `.planning/phases/01.3-the-complete-read-inserted-2026-08-23/01.3-CONTEXT.md`
  § D-23.

## Problem / why

The one-replay dump's ten hero classes ARE the ten heroes of one match
(Broodmother, Centaur, Death Prophet, Hoodwink, Phantom Assassin, Pudge,
Skeleton King, Spectre, Techies, Venomancer). Entity classes for Chen's
dominated units, Meepo clones, Tempest Double, illusions, Warlock golems,
Visage familiars and the Spirit Bear do not exist in the inventory **at
all** — not because the game lacks them, but because those heroes were not
in that one draft. The only summon family present at all is Broodmother's.

That is not a gap the inventory can shrug off as "not yet measured": an
inventory built on that sample would report an absence that is a property of
one draft and read it as a property of the game — the exact failure mode
`.claude/rules/analysis-quality.md` names as the founding defect this whole
phase exists to end, applied here to the sample itself rather than to a
detector.

The founder's own proposal, verbatim: «можливо варто після планування
розпарсити з десяток різних матчів (рангів і піків — де будуть і сумонери,
домінатори, ілюзіоністи і т.д.)?» It turned out to be a **requirement of
criterion 1**, not an addition to it — the dominated-creep attribution the
founder calls «критично необхідно» cannot even be INVENTORIED on the sample
this phase has had until now.

## Scope

- **In scope:** the selection objective (§A); both stopping constants (§B);
  the family-derivation predicates (§C); the item signal and its undercount
  (§D); the tie-break order (§E); the reporting contract (§F); the
  acquisition order if acquisition is ever approved (§G); the kill rule.
- **Out of scope, each with its own home:**
  - Acquiring anything — a `blocking-human` `checkpoint:decision` in the
    implementing plan, never a spec clause.
  - Parsing anything.
  - The D-17 verdicts themselves — SPEC-0088's, applied by the implementing
    plan's own last task, against the rule frozen there, not here.
  - The drift mechanism — SPEC-0087's.
  - Any consumer of any of it.

## Behaviour (the contract)

### §A The objective and its unit

Maximise **NEW HEROES covered per match**, because a hero is the cheapest
available proxy for a family of ENTITY CLASSES the inventory has never seen
— a hero absent from the sample takes its summons, its illusions and its
unit classes with it.

The pool as measured while writing this spec (2026-08-23, D-23): **1,396
cached matches** inside the 57-day acquisition window (ADR-0013), newest
**2026-08-22**, carrying **127 distinct heroes** over **13,960 hero slots**
(the rarest hero still appears twice) and **all 8 brackets** (60–266 matches
each). These figures are a SNAPSHOT — the implementing run re-derives its own
denominators from the corpus as it stands on the day it runs, and states so
explicitly wherever its own numbers differ from these.

### §B The two constants, pre-registered as numbers

- **`MIN_NEW_HEROES_PER_MATCH = 3`** — the greedy stops when the best
  remaining candidate would add fewer than three heroes not yet covered.
  Three is low enough that a genuinely thin remainder (a pool running out of
  distinct heroes) stops the trace before it starts padding the sample with
  near-duplicate drafts, and high enough that a single-hero coincidence
  (two candidates sharing nine of ten heroes) does not count as meaningful
  progress.
- **`MAX_GREEDY_MATCHES = 12`** — the ceiling on greedy picks, taken
  directly from the founder's own «з десяток різних матчів» («about a dozen
  different matches»).

**The falsifiable prediction, written before any trace exists:** with at
most 10 heroes per match and 127 to cover, covering the pool needs at least
13 matches with zero overlap between them — a mathematical floor already
above the 12-match ceiling. The **CEILING is therefore expected to bind
first**. If the stopping rule binds instead, that means the pool is far
more redundant than measured (heroes clustering into a smaller number of
common drafts than the raw 127-distinct-heroes figure suggests) — and
recording that in advance is what turns "the ceiling bound" into a result
instead of an excuse either way.

**Threshold category (`.claude/rules/analysis-quality.md`):** both
constants are cost knobs on a SELECTION, not detector triggers — they gate
no user-facing claim, `Visible: NO` holds throughout this phase. They are
frozen on the same terms as a category-3 calibrated threshold anyway,
because a knob retuned after its output exists is indistinguishable from a
threshold retuned after its output exists, and the whole value of a
pre-registration is that nothing tunable moves after the numbers arrive.

### §C The family floor, derived and never remembered

The three families the founder named — **summoners, dominators,
illusionists** — are force-included ON TOP of the ceiling and are not
subject to either constant above; their contribution is reported
separately so the ceiling's own effect on hero coverage stays readable.

Membership is **DERIVED** from `data/mechanics-snapshot.json` — never a
hand-written roster (ADR-0015 bans those) — by three predicates, applied to
BOTH the `abilities` table and the `items` table, matching over `name`,
`displayName` and `desc`:

```
summoners:    /\bsummon(?:s|ed|ing)?\b/i
dominators:   /\bdomin\w*\b|\btakes?\s+control\s+of\b/i
illusionists: /\b(?:creat(?:es?|ing)|summon(?:s|ing)?|conjur(?:es?|ing))\b
               [\s\S]{0,80}\b(?:illusions?|images?|copi(?:es)?|copy|doppelgangers?)/i
```

(Valve's `name` field is snake_case, and `_` is a WORD character to a
`\b`-anchored JS predicate — so the implementation normalises underscores
to spaces before matching, or a predicate that fires cleanly on
`displayName`/`desc` silently never fires on `name` at all.)

The hero join is a MECHANISM, not a lookup table: a Valve ability is named
`<heroShortName>_<...>` (`warlock_eldritch_summoning`,
`lone_druid_spirit_bear`, `visage_summon_familiars`), and `HERO_CDN_NAMES`
(`packages/core/src/domain/heroIcons.ts`) is the committed id ↔ short-name
map — live-verified against Valve's CDN on 2026-07-20, parity-tested against
`HERO_NAMES` — that turns the LONGEST matching prefix into a hero id (a
multi-word short name like `lone_druid` must win over any shorter false
candidate a naive first-underscore split would produce).

**Item exclusion rule:** any item name matching `^item_recipe_` is dropped
— a recipe sitting in an end-of-match inventory is not the item itself.
The predicate is expected to find `item_helm_of_the_dominator` (id 164) and
`item_helm_of_the_overlord` (id 635) for the dominator family.

**The asymmetry that governs the predicates' strictness, and why it points
the way it does:** a false positive costs one extra force-included match; a
false negative costs a WHOLE FAMILY. The predicates therefore err toward
inclusion, and every match a family roster produces is printed WITH the
ability or item text that put it there, so a wrong one is visible rather
than silent.

**The known false-positive shape, measured while writing this spec:** the
snapshot's Ringmaster «Spotlight» mentions illusions in its own description
("Illusions hit by the beam fade away…") without creating any — a bare
`/illusion/i` predicate would false-positive on it. This is why the
illusionist predicate is CREATION-shaped (a creation verb within 80
characters of the noun) rather than mention-shaped, and it is what lets
Naga Siren's "Mirror Image" ("Creates multiple images…", which never once
says the word "illusion") still match through the "images" alternative.

### §D The item signal and its undercount, stated where it is used

`item0Id..item5Id` and `backpack0Id..backpack2Id` are the **END-OF-MATCH**
inventory: an item built into another (Helm of the Dominator → Helm of the
Overlord), sold, or lost before the match ended is invisible to this
signal. The item signal may therefore only **ADD** matches to a family's
pool — it may never be read as evidence that a family is ABSENT from a
match or from the corpus. `neutral0Id` is excluded: no dominator, summon or
illusion item is a neutral item.

### §E The tie-break order, fixed for determinism

1. Most new heroes.
2. Already on disk — a replay in `data/replays/` costs zero vendor calls,
   and an equally good paid candidate should never win over a free one.
3. The bracket with the fewest picks so far — D-23's «bracket spread as a
   secondary constraint».
4. Oldest `startDateTime` first, on `postgresReplayStore.listCandidates`'s
   own logic: the match nearest the retention edge is the one a stopped run
   loses forever.
5. Ascending match id, so two runs over an unchanged corpus produce
   byte-identical output.

### §F The reporting contract

The run prints: the achieved coverage as «X of N heroes, Y of 8 brackets»
with denominators the run measured itself, stating explicitly where they
differ from this spec's recorded 127 and 8; which of the two constants
bound; the per-family roster with the ability or item text that produced
each member, alongside the datafeed's own `patch` and `takenAt` (a roster
derived from a snapshot is a fact about that patch — category 2 of
`.claude/rules/analysis-quality.md`); the split between candidates already
on disk and candidates that would need acquiring; and every corpus-coverage
figure as D-22's PAIR through `formatCoveragePair`, never one half alone. A
family with ZERO candidates is reported as «family unmet» with its name —
never omitted, never silently passed.

### §G Acquisition order, if acquisition is ever approved

**Chen first.** Chen exists on exactly TWO in-window matches and is the
canonical dominator; `pnpm replay:reach` measured that reach is BINARY by
CLUSTER (29 hosts served 176/176, four clusters refused 190/190), so a
single unreachable cluster can take the dominator family to zero with no
second chance. Then oldest-first for the remainder — the `--entitled` rule
verbatim, because those are the matches a stopped run loses forever.

This is a deliberate DEPARTURE from pure oldest-first, recorded here so it
is read later as a decision rather than a bug: the two Chen matches may not
be the oldest in the acquisition queue, and they still go first.

## Acceptance criteria (testable)

- [ ] Given an unchanged corpus, when the selector runs twice, then the two
      outputs are byte-identical.
- [ ] Given a hero short name from the snapshot that resolves to no id in
      `HERO_CDN_NAMES`, when the roster is derived, then the run fails
      NAMING that short name rather than skipping it.
- [ ] Given a named family with no in-window candidate, when the run
      reports, then it prints «family unmet» with the family name.
- [ ] Given the greedy trace, when it stops, then the run names which
      constant bound (or that the pool was exhausted, or that the pool was
      empty from the start).
- [ ] Given a family member reachable only by an end-of-match ITEM, when the
      run selects, then that match is force-included and the item text that
      produced it is recorded.

## Fair-play check

Selection reads CACHED post-match payloads the vendor already served us,
touching no live match, no game process, no game file and no input. It is
Green under the founder's own 2026-08-11 test: any player could obtain the
same match list from OpenDota's public match-id discovery, which ADR-0012
keeps for exactly this one purpose.

## Data & dependencies

| Dependency                                                      | Role                                           | Standing today                       |
| --------------------------------------------------------------- | ---------------------------------------------- | ------------------------------------ |
| `matches` (cached STRATZ payload) + `corpus_labels`             | the in-window candidate pool                   | 1,396 matches at authoring time (§A) |
| `REPLAY_WINDOW_DAYS = 57` (`apps/api/src/corpus/replayPlan.ts`) | the in-window predicate, reused not re-derived | current                              |
| `data/mechanics-snapshot.json`                                  | the family predicates' input                   | patch `7.41e`, taken `2026-07-30`    |
| `HERO_CDN_NAMES` / `HERO_NAMES` (`packages/core`)               | the hero-prefix join                           | live-verified 2026-07-20             |
| `formatCoveragePair` (`apps/api/src/corpus/streamManifest.ts`)  | the single renderer for every corpus figure    | current, ADR-0026                    |

**Not a dependency, and it matters:** no `.dem`, no replay parser, no vendor
client. Selection is 0 vendor calls and 0 parses by construction — the only
inputs are already-cached rows and a static datafeed file already on disk.

## Verification protocol (required for any new insight source / detector)

1. **The bar**, phrased as a comparison rather than an absolute: the
   selection is useful only if it beats the sample it replaces. The
   designed sample must cover STRICTLY MORE distinct heroes than the 16
   on-disk replays do on their own, and must place at least one match in
   every named family or report that family unmet.
2. **The kill rule:** if the designed sample cannot beat the on-disk 16 on
   hero coverage, the greedy is not buying anything, and the acquisition
   question is answered **NO without a checkpoint**.
3. **The control**, which is what makes the bar meaningful: a RANDOM sample
   of the SAME SIZE drawn from the same in-window pool with a FIXED SEED,
   whose hero coverage is printed beside the greedy's. Greedy that does not
   beat random is greedy that is only sorting. The control costs 0 vendor
   calls and 0 parses, like everything else here.
4. **The verdict lands** in this document's own Results section (below), in
   the same commit as the number it reports, and is what the implementing
   plan's `checkpoint:decision` is answered from.

## Non-goals / future

- Acquiring anything — a blocking human decision in the implementing plan.
- Parsing anything.
- The D-17 verdicts — SPEC-0088's, applied against the sample this spec
  designs.
- A second selection pass after any acquisition wave.
- Any consumer of the selected sample.

## Results

_Empty at approval, by design. The number this spec's implementing plan
produces is appended below this line in the same commit as the number
itself. Nothing above this line moves after approval, so a single
`git diff <freeze-commit> HEAD -- docs/specs/0089-designed-replay-sample.md`
is the whole proof that the constants and predicates predate their output._

---

### Measured by `pnpm replay:sample-select`, 01.3-15 Task 2 (2026-08-25)

**The run's own denominators, stated where they differ from §A's snapshot.**
The in-window pool measured **1,376** matches (§A recorded 1,396 on
2026-08-23; the 20-match shrink is natural window attrition — no
`corpus:ingest` ran between the two measurements, by this phase's own
0-vendor-call rule, so the pool's oldest edge kept advancing while nothing
new arrived). Hero denominator: **127** — unchanged from §A. Bracket
denominator: the fixed **8**.

**Which constant bound: the CEILING — exactly as §B's falsifiable
prediction called it.** `MAX_GREEDY_MATCHES = 12` picks were exhausted
while every candidate the greedy considered was still adding new heroes;
the stopping rule (`MIN_NEW_HEROES_PER_MATCH = 3`) never fired. The pool is
not more redundant than measured.

**The twelve selected matches, in pick order, each with the heroes it
newly covered:**

| #   | Match id   | New heroes | On disk?   | Bracket  |
| --- | ---------- | ---------- | ---------- | -------- |
| 1   | 8916184747 | +10        | on disk    | guardian |
| 2   | 8916184844 | +10        | on disk    | crusader |
| 3   | 8873552376 | +10        | to acquire | legend   |
| 4   | 8902986771 | +10        | to acquire | archon   |
| 5   | 8916185424 | +10        | to acquire | ancient  |
| 6   | 8916185426 | +9         | on disk    | herald   |
| 7   | 8941414349 | +9         | to acquire | divine   |
| 8   | 8916185263 | +8         | to acquire | legend   |
| 9   | 8916184905 | +7         | to acquire | crusader |
| 10  | 8916185531 | +7         | to acquire | legend   |
| 11  | 8936605246 | +6         | to acquire | guardian |
| 12  | 8936605923 | +5         | to acquire | herald   |

All twelve picks are `reason: "greedy"` — none of the three families needed
a forced pick (see below), so the sample's total size stayed at exactly
the ceiling rather than growing past it.

**Achieved coverage: 101 of 127 heroes, 7 of 8 brackets** (missing bracket:
immortal — no immortal-bracket match ranked into the top 12 by the greedy's
own tie-break order; the pool itself carries immortal-bracket matches, they
simply were not needed to cover a new hero).

**Greedy vs random control (§ Verification protocol, criterion 3):**
greedy **101 of 127 heroes** / a fixed-seed (seed 89) random sample of the
SAME size (12) drew **71 of 127 heroes**. Greedy beats random by 30 heroes
— it is not merely sorting.

**§ Verification protocol, criterion 1/2 — the bar and the kill rule.** The
on-disk 16 replays' OWN hero coverage, measured directly from their
`matches.raw` payloads regardless of the acquisition window (several of the
16 have already aged past the 57-day window and would refuse
re-acquisition, but stay free to re-parse): **79 of 127 heroes** across all 16. The designed sample's 101 heroes beats this bar by 22 heroes.
**The kill rule did NOT fire.** The greedy is buying real coverage the
on-disk 16 do not already carry.

**On-disk / to-acquire split: 3 / 9.** Three of the twelve picks
(8916184747, 8916184844, 8916185426) are already on disk; the other nine
would need acquiring.

**Corpus coverage pair (D-22, `formatCoveragePair`):** `1,141 of 1,376 rows
banked positions / 1,141 of 1,376 in total` — most of that is STRATZ
playback-derived coverage (SPEC-0026), not the local parser; it is printed
as background corpus health, not as evidence about the 16 on-disk `.dem`
files specifically.

**§C — the family rosters, with basis (all three ALREADY covered by the
greedy's own top pick, match 8916184747 — no family needed a forced
pick):**

- **summoners** — covered by match 8916184747, hero **venomancer**
  (`venomancer_snakebite`), matched text `"summons"` (desc field).
- **dominators** — covered by match 8916184747, item
  **item_helm_of_the_dominator** (id 164), matched text `"dominator"`
  (name field, normalised).
- **illusionists** — covered by match 8916184747, hero **spectre**
  (`spectre_haunt`), matched text `"Creates a spectral nemesis to haunt all
enemy Heroes.<br><br>Haunt illusions"` (desc field).

No family reads «unmet» on this run. The datafeed's own patch travels with
this roster: patch `7.41e`, taken `2026-07-30` — a fact about that patch,
per `.claude/rules/analysis-quality.md` category 2.

**Reproduce:** `pnpm replay:sample-select` (0 vendor calls, 0 parses).

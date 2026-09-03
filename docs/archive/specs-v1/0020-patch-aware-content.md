> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0020 — Patch-aware content (knowing when our own writing went stale)

- **Status:** implemented 2026-07-30 in its ADR-0015 form (`f755cb0` snapshot
  - churn + suspicion rules, `f336992` "prose queues, numbers silence",
    `35e011e` amendment) — reconciled 2026-08-02; see the acceptance note below
    for the recorded tail
- **Owner:** founder
- **Related:** ADR-0015 (the three tiers, the predicate rule, the two suspicion
  levels — this spec implements it), ADR-0014 (why the benchmark half is dead),
  ADR-0004 (the LLM phrases, never authors), SPEC-0016 (curriculum),
  SPEC-0005 §2 (matchup cards), `docs/SKILL-CATALOG.md` proposal 6

> **Rewritten twice.** Allocated as "patch-aware benchmarks & content"; the
> benchmark half is impossible (ADR-0014). The 2026-07-29 draft then specified a
> hand-supplied date stamp and explicitly refused auto-suppression. Both are
> reversed here: official Valve sources were found on 2026-07-30 that supply the
> patch automatically, a date proved unable to detect the failure mode we care
> about, and the founder decided that suspect content stays silent. ADR-0015
> records the reasoning; this spec is the contract.

## Problem / why

Two kinds of thing in this product age differently, and only one is handled.

**Measurements age gracefully.** Every number we show is a comparison against the
player's own bracket now, so a patch moves both sides together and the verdict
survives. ADR-0014 records that as a designed property.

**Written knowledge does not.** Curriculum cards, quiz explanations and matchup
cards are prose about how Dota works. Today the patch a card was checked against
lives inside free-text `sourceNote` (`"…checked on 7.41d"`). No code can read it,
so a stale card is indistinguishable from a fresh one.

And a date would not be enough even if it were typed. The failure mode the
founder named is **deletion**: orb effects stopped being mutually exclusive, and
no tooltip ever said so. You cannot notice the absence of a rule by watching the
rule. Content must record **what it rests on**, so the claim can be re-evaluated
instead of re-remembered.

## Scope

- **In:** a typed, machine-checkable provenance on every authored claim; a
  committed snapshot of Valve's own mechanic data and a diff over it; a churn
  index per ability across a 17-month patch window; a keyword watch over the
  general section of patch notes; two levels of suspicion with auto-silence on
  the strong one; an operator queue for the weak one.
- **Out:** LLM extraction of claims from patch-note prose (ADR-0004); a status ×
  ability edge graph (ADR-0015 follow-up, gated on verification capacity); any
  user-visible "may be outdated" badge; patch-scoped benchmarks (ADR-0014);
  reading local game files (fair-play amber, ADR-0015).

## Behaviour (the contract)

### A. Content declares what it rests on

Authored content carries a discriminated provenance, so the discipline is a
compile error rather than a review habit:

```ts
type MechanicTier = "declared" | "derived" | "emergent";

interface MechanicRef {
  kind: "ability" | "item";
  id: number;
  /** Feed field or special-value name, e.g. "damage_per_health", "behavior". */
  field: string;
}

type ContentProvenance =
  | {
      tier: "declared" | "derived";
      /** Re-evaluated against the snapshot on every check. */
      dependsOn: readonly [MechanicRef, ...MechanicRef[]];
      topics?: readonly string[];
      sourceNote: string;
    }
  | {
      tier: "emergent";
      /** No feed observable exists; a human ran a written procedure. */
      verifiedBy: { protocol: string; onPatch: string; by: string };
      /** Required here — the general-section watch is the only signal. */
      topics: readonly [string, ...string[]];
      sourceNote: string;
    };
```

`dependsOn` is non-empty by type: a declared or derived claim that rests on
nothing is not a claim. An emergent claim must name its topics, because the
keyword watch is the only warning it will ever get.

`sourceNote` survives and keeps doing what it does well — recording who authored,
who reviewed, and what was deliberately left out.

### B. The live patch and the mechanic snapshot come from Valve, free

- `datafeed/patchnoteslist` gives the patch list; the newest entry is the live
  patch. **Zero STRATZ calls** — this is not a vendor under budget.
- `datafeed/herodata` and `datafeed/itemdata` give the values. The snapshot is
  **committed to the repo**, so a diff is a git diff and history is free.
- Fetch loops are sequential, never burst-parallel — the same courtesy the
  vendor rule imposes on STRATZ and OpenDota.

Two facts the implementation had to establish rather than assume:

1. **The bit-to-name table for `behavior` is unconfirmed, and blocks nothing.**
   `135176` = 131072+4096+8 is arithmetic and certain; the flag names are
   recalled, not read. That costs us nothing today: `behavior` is stored as a raw
   number and compared as one, so a reclassification is detected without anyone
   knowing what the bits mean. The table would only be needed to write a sentence
   ABOUT a flag, which no card does. _[amended 2026-07-30 — this originally said
   tier `derived` was blocked; it was a gate on a tier with no members.]_
2. **The id spaces.** `itemdata` is addressed by `item_id` while the item section
   of the patch notes carries `ability_id`. _Settled by measurement 2026-07-30:_
   all **68 of 68** patch-note item ids resolve in `itemlist`, whose data key is
   literally `itemabilities` — items are abilities in Valve's model. Item
   `dependsOn` is therefore allowed. The two id sets are still kept **separate**
   in `PatchSignals`, because the ranges overlap numerically (hero ability 1447,
   item 1872) and a merged set could blame an item for a hero's change.

### C. Suspicion is computed, at two strengths

A pure core function takes the content set, the previous snapshot and the current
one, and returns:

- **direct** — a `dependsOn` ref whose **numeric** field changed value;
- **ambient** — a `dependsOn` ref whose **prose** field (`desc`) changed; or the
  ability was touched in the newest patch; or a general-section note matched one
  of the content's `topics`;
- **unverifiable** — a `dependsOn` ref naming an id or field absent from the
  snapshot. Reported distinctly, never silently treated as fresh, per the
  missing-data discipline every detector follows.

### D. Direct suspicion silences; ambient queues

A card under **direct** suspicion is withheld from users until re-verified. A
"this may be outdated" badge is not an option: it teaches nothing and hands our
maintenance problem to the player.

A card under **ambient** suspicion **keeps shipping** and enters an operator
queue. This bound is deliberate and load-bearing: the founder is the only
verifier and verifies rarely, so silencing on the weak signal would let every
letter patch drain the product.

**Unverifiable** behaves like direct — a claim we can no longer evaluate is not a
claim we should be teaching.

**Why prose does not withhold** (founder decision, 2026-07-30). A card depends on
both the tooltip text and the numbers under it, and the two rot differently.
Valve rewrites tooltips for style, so a `desc` diff cannot tell a copy-edit from
a reworked mechanic; withholding on it would hide a correct card because somebody
fixed a comma — and withheld content is invisible to the one person who could
clear it. Numbers do not move for style. So prose queues and numbers silence,
which is an honest statement of what each signal can actually distinguish.

Note what this mechanism is **not** for: it detects a claim going stale, never a
claim that was wrong when written. All three defects found on 2026-07-30 were
birth defects — the Juggernaut card was wrong the day it was authored — and they
were caught by reading the card against the feed, not by any diff.

### E. The general-section watch is a word search, not a model

The 17-month pass collects general-section notes and matches them against content
`topics` by exact keyword. It is deliberately not an LLM: ADR-0004 forbids the
model authoring findings, and that rule applies to content one level up. Its
output is a queue for a human, and nothing it produces reaches a user.

The highest-value note in the whole window is one line in that section — _"Facets
removed from the game"_ (7.41) — which is why the section is in scope despite
carrying no ids.

**Measured hit rates over the 16-patch window (2026-07-30), because a topic that
matches everything is as useless as one that matches nothing:**

| topic         | notes matched | verdict                              |
| ------------- | ------------- | ------------------------------------ |
| `facet`       | 3             | works — catches the system's removal |
| `orb`         | 2             | works                                |
| `tower`       | 41            | noise — almost all map geometry      |
| `aggro`       | **0**         | never appears in seventeen months    |
| `tower aggro` | **0**         | never appears                        |

**So the watch does not protect the tower cards, and structurally cannot.** The
patch-note sections are `general_notes`, `heroes`, `items`, `neutral_items` and
`neutral_creeps` — **there is no buildings section at all**, so a tower change
can only ever surface as general prose, and that prose has not used the word
"aggro" once in the window.

Therefore an `emergent` claim carries a **re-verification interval** in
`verifiedBy` rather than relying on the watch: it is queued after N patches
regardless of whether anything matched. For the tower topic the keyword watch is
a bonus, not the mechanism. This is the honest cost of tier M3 and it is paid in
founder-time, which ADR-0015 already names as the scarce resource.

## Acceptance criteria (testable)

> _[Reconciled 2026-08-02 — the boxes were left untouched when the BACKLOG
> line moved to Done. What shipped and what remains: the snapshot, churn
> index, suspicion predicate and their tests landed (`f755cb0`); §D's
> behaviour was AMENDED before shipping to "prose queues, numbers silence"
> (`f336992`), so the sixth box's "absent from user-facing output" holds only
> for number-backed `dependsOn` changes. The first box is knowingly NOT met:
> the 17 seed matchup cards predate the mechanism and carry no provenance —
> pinned by `contentProvenance.test.ts` and tracked as the BACKLOG [filler]
> backfill item; `CurriculumCard`/`QuizQuestion` carry none at all yet.
> *[updated 2026-08-03: the MatchupCard half of that first box is now MET —
> the seed batch is backfilled, `dependsOn` is required (non-empty tuple) on
> the type, and the count pin is deleted; `CurriculumCard`/`QuizQuestion`
> still carry none and keep their own [filler] line.]*
> *[updated 2026-08-03, later the same day: the curriculum/quiz remainder is
> also MET — see the first box's note. The backlog line's "same recipe
> (lookup in the snapshot)" premise was WRONG for this content and the box
> below says why.]*]_

- [x] Every `MatchupCard`, `CurriculumCard` and `QuizQuestion` carries a
      `ContentProvenance`; a content test enumerates them and fails on any
      `dependsOn` ref whose id or field is absent from the committed snapshot.
      _[2026-08-03: the MatchupCard third of this box is done — all 26 cards
      declare refs and the it.each validates every one against the snapshot;
      the curriculum/quiz thirds remain open.]_
      _[2026-08-03, later the same day: the curriculum/quiz thirds are done,
      and NOT by the recipe the backlog assumed. No towers claim has a
      possible `dependsOn` ref — the snapshot holds hero abilities and items
      only; "tower", "backdoor", "glyph" and "aggro" appear nowhere in it in
      any form — which is exactly the case the `emergent` arm and §E exist
      for. `provenance: ContentProvenance` is required on both types (it
      subsumes the old flat `sourceNote`); all towers content is
      tier-`emergent`, keyed to `docs/protocols/tower-aggro.md` with
      `recheckAfterPatches: 4`; `provenancedCurriculum()` mirrors
      `provenancedMatchupCards()`; and the integration test additionally
      asserts the named protocol document exists on disk — for an emergent
      claim the written procedure IS the observable.]_
- [ ] `pnpm mechanics:snapshot` run twice in a row produces an empty diff both
      times, and prints its vendor-call count as `report:candidates` does.
- [ ] **Mutation check:** altering `damage_per_health` in the snapshot flags
      exactly the Necrophos card and no other. This gate must pass before §D
      auto-silencing is implemented.
- [ ] `pnpm mechanics:volatility` over 7.38 → 7.41d produces an identical table on
      two consecutive runs, and one row is verified by hand against the patch-note
      text.
- [ ] **Golden regression:** the general-section watch over that window finds
      _"Facets removed from the game"_ in 7.41. A watch that misses it does not
      work.
- [ ] A card whose `dependsOn` field changed is absent from user-facing output; a
      card under ambient suspicion is present. Both pinned by tests.
- [ ] A `dependsOn` ref naming an unknown id is reported as unverifiable,
      distinctly from stale — the two are pinned apart.
- [ ] No user-facing string mentions staleness, asserted the way the fair-play
      wording tests assert.

## Fair-play check

Green, and not marginally. Public web endpoints read offline while authoring
content; no live data, no in-match consumption, nothing touching the game client.
Reading local game files would give more and is explicitly out of scope here
(ADR-0015).

## Data & dependencies

- **Valve datafeed:** `patchnoteslist`, `patchnotes?version=`, `herodata`,
  `itemdata`, `itemlist`. No key, no budget, not STRATZ.
- **New in `packages/core`:** `MechanicRef`, `ContentProvenance`, the pure
  suspicion function, and the committed snapshot as data.
- **New in `apps/api/src/scripts`:** the fetching scripts, alongside
  `matchupCardCoverage.ts`. Network never enters `packages/core`.
- **No DB changes.** The snapshot is a file; its history is git's.

## Non-goals / future

Patch-scoped benchmarks (dead — ADR-0014). Automatic content rewriting. A
user-visible staleness indicator. The status × ability edge graph — the structure
that would have caught Break suppressing Borrowed Time's auto-cast — waits on
verification capacity, not on a date.

## What this changes about the CONTENT backlog

`docs/BACKLOG.md` currently tells whoever picks up the remaining curriculum topics
to **order them by patch stability, not by teaching value**, because no
invalidation mechanism exists. That instruction exists only because of this gap.
Once this ships, topics can be ordered by teaching value, and the churn index
answers "is this stable?" with a count instead of a hunch — including the Techies
caution, which is currently the agent's guess.

_[Reconciled 2026-08-02: the mechanism shipped, but the stability ordering
STAYS for curriculum topics — `CurriculumCard` carries no `dependsOn` yet
(the BACKLOG [filler] backfill), so invalidation does not actually function
for that content type until the backfill lands.]_

_[2026-08-03: the backfill landed and the stability-ordering instruction is
LIFTED — with one honest asterisk. Invalidation now functions for curriculum
content, but differently per tier: a future `declared` topic (a neutral-camp
table) gets the full withhold-on-numbers machinery, while `emergent` topics
like towers get only the keyword watch plus the `recheckAfterPatches` age
queue — nothing can ever auto-silence them, a founder lobby run is the only
verifier. Order new topics by teaching value, and let the churn index price
the `declared` ones.]_

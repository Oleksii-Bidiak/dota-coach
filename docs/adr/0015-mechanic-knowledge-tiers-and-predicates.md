# 0015. Mechanic knowledge has three tiers, and content records a predicate rather than a date

- **Status:** accepted
- **Date:** 2026-07-30
- **Deciders:** founder

## Context

ADR-0014 killed the benchmark half of SPEC-0020 and left the content half
standing: our written knowledge about how Dota works rots, and nothing notices.
The founder then asked the question that half was avoiding — **can mechanics be
analysed automatically at all**, and how does that knowledge reach a user with
its currency intact. He brought two examples.

**Orb effects.** They used to be mutually exclusive: Drow Ranger's Frost Arrows
consumed the attack, so Desolator's effect did not apply on the same hit. The
effects still exist; the exclusivity rule is gone. No tooltip ever announced it.

**Tower aggro.** A tower can be pulled onto an allied creep _or_ onto a hero, and
there is a delay of roughly 2.3–3 s before it re-acquires. A community resource
he read states that only a deniable creep can take the aggro. **That is false**,
and he knows it is false because he tested it.

The second example is the load-bearing one: community sources are confidently
wrong about exactly the knowledge worth selling. We cannot launder them.

### What we measured

The two examples turned out to sit on opposite sides of a line.

| Object                           | `behavior`               | Reading                       |
| -------------------------------- | ------------------------ | ----------------------------- |
| Frost Arrows (`ability_id` 5019) | `135176` = 131072+4096+8 | attack modifier with autocast |
| Desolator (`item_id` 168)        | `2`                      | **a plain passive**           |

Desolator today carries no attack-modifier classification at all. The class
inside which the exclusivity rule once operated is simply absent — the removal of
the rule **left a machine-readable trace**. Tower aggro left nothing and never
will: re-acquisition timing is unit AI, present in no tooltip, no feed and no
patch note.

Four official Valve sources were found, all free and none of them STRATZ:

- `dota2.com/datafeed/herodata?hero_id=N` — descriptions, `special_values`,
  `behavior`, `immunity`, `dispellable`, `target_*`, `ability_is_innate`
- `dota2.com/datafeed/itemdata?item_id=N` and `itemlist`
- `dota2.com/datafeed/patchnoteslist` — 112 patches back to 2018; newest `7.41d`
- `dota2.com/datafeed/patchnotes?version=X` — **structured JSON**, keyed by
  `hero_id` / `ability_id` (the same ids the hero feed uses), plus a general
  section carrying no ids

The human-readable pages (`dota2.com/hero/…`, `dota2.com/patches/…`) are
JavaScript shells and are useless to us.

### The mistake that produced the sharpest rule here

Drafting this, the agent saw that `facets_loc` is populated on Hoodwink's
abilities and concluded that facets are live. That is a conclusion **about the
game** drawn from data **about the feed** — the mirror image of the caveat it had
written one paragraph earlier about Desolator. The founder said facets were
removed from the game and that some became innate abilities. The patch notes:

> **7.41, general section: _"Facets removed from the game"_**

and 7.40 had already removed them hero by hero (Phantom Lancer, Riki, Brewmaster,
Lone Druid, Treant Protector, Clinkz, Pugna, Spectre, Slark), converting several
into innate abilities — Brewmaster's Belligerent, Lone Druid's Gift Bearer,
Clinkz's Bone and Arrow. `facets_loc` is dead localisation text left in the files
after the system was deleted.

### The limit none of this reaches

The founder's third example marks the ceiling. Playing Abaddon against Hoodwink,
his Borrowed Time did not auto-trigger, because Sharpshooter applies Break. The
Sharpshooter description does say "break" today. What is written nowhere is that
Borrowed Time's auto-cast is suppressed while Broken. **The gap was an edge
between two documented facts**, not a missing fact — and no source below finds
edges.

## Decision

**1. Mechanic knowledge is classified into three tiers, and every authored claim
names its tier.**

- **M1 declared** — stated in the feed (`special_values`, descriptions).
  Verifiable with no human.
- **M2 derived** — not stated, but implied by feed data under a rule we write
  down (the orb question lives here).
- **M3 emergent** — engine and unit-AI behaviour with no data representation:
  aggro, re-acquisition timings, animation cancels, cast ordering. Demo lobby
  only. **This is where the coaching value is highest and the decay is
  invisible.**

**2. Content records a predicate, not a date.** `"checked on 7.39"` means nothing
two patches later, and — decisively — a date cannot detect a **deletion**. You
cannot notice the absence of a rule by watching the rule. A claim must instead
record the observable it rests on (`{abilityId, field}`), so the claim can be
re-evaluated forever rather than re-remembered.

**3. Presence in the feed is not evidence that a mechanic is live.** The snapshot
gives the values of live mechanics. The birth and death of a _system_ is
announced only in the general section of the patch notes. A snapshot diff will
never show a deletion, because dead data stops changing — silence in the diff
reads as stability and is sometimes a corpse.

**4. Suspicion has two levels, and only the strong one hides content.** The
founder decided that a card under suspicion stays silent until re-verified, and
also that he is the only person who will verify, rarely. Those two together would
let every letter patch quietly drain the product. Therefore:

- **Direct** — the card declared `dependsOn: [{abilityId, field}]` and that exact
  field changed. Rare and precise ⇒ **the card goes silent**.
- **Ambient** — the ability was touched at all, or a general-section note matched
  the topic. Common and weak ⇒ **the card stays**, and it enters an operator
  queue.

**5. Each source answers one question and is not asked others.**

```
values of live mechanics → datafeed snapshot (committed JSON)
existence of a system    → patch notes, general section  ← never inferred from the snapshot
churn per ability        → patch notes keyed by ability_id
truth about M3           → a written demo-lobby protocol
```

## Alternatives considered

- **Community wikis and guides as a source.** Rejected on the founder's own
  evidence: the tower-aggro claim he checked is stated wrongly by a resource that
  sounds authoritative. Borrowing them means shipping their errors under our name,
  and we would have no way to tell which claims we had inherited.
- **A date stamp only** (`checkedOnPatch`, the previous SPEC-0020 §A). Rejected as
  insufficient rather than wrong: it detects "time has passed", never "the thing
  I relied on is gone". It also required the founder to supply the patch number by
  hand; `patchnoteslist` now supplies it, so that cost buys nothing.
- **An LLM reading patch-note prose and emitting claims.** Rejected under
  ADR-0004 — findings are computed, the LLM phrases and never authors. The same
  rule applies one level up, to content. If it is ever built, its output is a
  queue of candidates for human confirmation, never shipped text.
- **Teaching only M1.** Safe, cheap and pointless: it is stat recitation moved up
  a level, and `.claude/rules/analysis-quality.md` already rules that out as a
  product. M3 is precisely what a coach knows and a dashboard does not.
- **Reading the local game files (VPK/KV).** They contain far more than the web
  feed. Deferred, not rejected: reading is not modification, so this is not Red,
  but it is close enough to the wording of the fair-play rule to go through
  `fair-play-reviewer` first — and Dota is installed on another OS, so the payoff
  today is zero.

## Consequences

- **Positive.** Deletions become detectable, which was the actual failure mode.
  The orb rule died invisibly; under this scheme a card resting on
  `item_desolator.behavior` would have been flagged the moment the flag moved.
- **Positive.** "How often has Valve touched this ability" is now an exact
  mechanical count, because patch notes are keyed by `ability_id`. Content policy
  gets a number instead of a hunch — including the Techies caution in
  `docs/BACKLOG.md`, which is currently the agent's guess.
- **Positive.** The founder stops being the source of the patch number, which
  removes the fabrication hazard recorded in
  `packages/core/src/curriculum/topics/towers.ts` and the manual step with it.
- **Negative.** M3 still costs human time in a demo lobby, and there is exactly
  one verifier who does it rarely. The queue must stay short and hard-prioritised
  or it becomes a graveyard.
- **Negative.** Auto-hiding trades availability for correctness. Bounding it to
  direct suspicion limits the bleed but does not eliminate it; the first patch
  after this ships is the measurement.
- **Negative.** Undocumented changes exist by definition — the churn index
  measures what Valve admitted, not what happened.
- **Follow-up, with its trigger.** A status × ability edge graph (Break, silence,
  spell immunity — what each suppresses) is the highest-value structure for a
  coach and the only thing that would have caught the Abaddon case. It is mostly
  empirical, so the trigger is verification capacity: build it when more than one
  person runs lobby protocols, not before.
- **Follow-up, with its trigger.** The bit-to-name table for `behavior` is not
  confirmed from an official source — the arithmetic `135176` = 131072+4096+8 is
  certain, the flag names are recalled, and the Valve developer wiki returned 403.
  _[amended 2026-07-30 after founder pushback: the first version of this bullet
  called that a blocker on tier M2. It is not, and the correction matters because
  the overstatement was about to be carried into three documents. **Detection
  needs no decode at all** — `behavior` is stored as a raw number and the diff
  compares numbers rather than interpreting them, so a future reclassification
  would be flagged either way. The table is needed only to AUTHOR a claim about
  what a particular bit means, and no such claim exists or is queued. The orb
  example that motivated it is an artefact: orb effects were removed, and the
  durable lesson from it is rule 2 above, which does not depend on them. Trigger:
  confirm the table if and when someone writes a card whose sentence is about a
  behavior flag.]_

## Addendum (2026-07-30): the custom game is the planned M3 verifier

Recorded with the tier-3 pivot — an intention with a trigger, not scheduled
work.

The first negative above ("M3 costs human time in a demo lobby, and there is
exactly one verifier who does it rarely") now has its planned counter: the
founder is willing to invest in **our own Dota custom game as a mechanics
lab** — repeatable scenario setups (tower aggro pulls, Break vs. auto-cast,
re-acquisition timing) instead of hand-built demo lobbies, so one verification
run is scripted once and re-run after any patch. The same lobby doubles as a
marketing surface: a shareable "test what you think you know" toy is content,
and it is the one place the fair-play invariant explicitly allows everything
(CLAUDE.md, invariant 2 — the custom-game carve-out; Green by construction).

This does not change the epistemics of rule 5: truth about M3 still comes from
a written lobby protocol with a human running it. What it changes is the cost
per verification and, later, who can run one — a scripted scenario is the
first step toward more than one verifier.

**Trigger to activate** (until then, nothing is built): the M3 queue in
`docs/BACKLOG.md`'s Founder queue exceeds ~5 unverified claims, or a shipped
card / freeze-frame is blocked on an M3 fact. When it fires, the work starts
with a spec and the `fair-play-reviewer` pass the workshop tooling deserves.

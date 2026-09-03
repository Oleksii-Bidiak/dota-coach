> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: item USES from the replay (`DOTA_COMBATLOG_ITEM`)

- **Status:** implemented (2026-08-11) — §A §B done, §C is the next wave.
  Walkthrough queued (`docs/BACKLOG.md`, Founder queue) per the 2026-07-30
  batching rule: sessions append rather than block.
- **Owner:** Oleksii
- **Related:** SPEC-0042 (the purchase stream and its §D source split),
  SPEC-0043 (the finding this stream withdrew), SPEC-0037 (production replay
  parser), ADR-0017 (our corpus as a benchmark source), ADR-0015 (mechanic
  knowledge tiers), `docs/EVENT-SOURCES.md`, `STRATEGY-2026H2.md` §4 Phase A

## Problem / why

**A shipped finding was withdrawn because we counted purchases and called it
possession.** `items.tp-discipline` fired on «zero TP purchases in a ≥30:00
game». Boots of Travel teleport without consuming a charge, and the measurement
that followed (`--dump-combatlog`, 16 replays already on disk, 0 vendor calls)
found something larger than the boots confound: of the 137 hero-slots that own
no travel boots, **56 (40.9%) bought zero scrolls and every one of them used at
least one** — median 7 uses, max 17, **411 teleports on zero purchases**.
Surplus (`used − bought`) is ≥2 on 129 of those 137 slots, which needs a
repeating grant, not a starting scroll.

So a purchase count does not measure whether a player had the item. The stream
that proves it is the one nobody banks: `DOTA_COMBATLOG_ITEM`, ~700 entries per
match, present in every `.dem` we download, read so far only by a dump.

**Why now, and why from the replay.** Phase A's whole thesis is that item
mechanisms are the next teaching source (`STRATEGY-2026H2.md` §4), and the
Phase C trigger's second clause requires that source to be **new and
item-based** — coverage growth on the existing detectors does not clear it.
The vendor cannot supply this: STRATZ models assembled purchases and no
consumption at all, and its deep payload reaches 5 of 521 public-cohort matches
(SPEC-0042 §D). The founder's direction, 2026-08-11: «наша мета відмовлятись
від STRATZ, ми ж реалізовуємо свій парсер». This stream is that direction
applied to the one gap it can actually close.

**The cost of waiting is measured in replays, not in weeks.** A `.dem` is
deleted after a successful parse and expires in under 57 days. Every weekly
`pnpm replay:acquire` that runs before this ships banks rows that can never
carry uses.

## Scope

- **In scope:** a fifth parser stream (item uses), its wire contract, its
  banked shape, the read edge into `ParsedReplay`, and the list of questions a
  probe must settle before any detector is specced.
- **Out of scope, deliberately:**
  - **Any detector, insight, or user-facing line.** That is the next spec and
    it is gated on §C. Building one now would repeat SPEC-0043 exactly: a
    finding shipped over an unmeasured premise.
  - **Re-enabling `items.tp-discipline`.** `TP_ZERO_WITHDRAWN` stays true. This
    stream is a precondition for reopening that question, not the answer to it
    — the boots share and the respawn-grant rule are both still open.
  - **The grant RULE.** Whether the game hands a player a scroll on respawn is
    the existence of a SYSTEM, which ADR-0015 rule 5 assigns to patch notes or
    a demo lobby and never to a datafeed or to a surplus. The queued lobby
    question stands; this stream measures the surplus, which is a lower bound
    on grants and not a description of them.
  - **Re-parsing the banked corpus.** `hasDerived` is not extended, so no
    banked row is re-queued for a download it does not need — the SPEC-0042
    precedent. Coverage grows forward, from the next acquisition on.
  - **Mapping the vendor's `stats.itemPurchases` into core.** Deferred with its
    reason recorded in `BACKLOG.md`: SPEC-0042 §D measured the two streams as
    different quantities (the replay carries components and recipes STRATZ
    never models), so mapping both would build the two-sources-for-one-feature
    defect the founder banned on 2026-08-09.
  - Mapping uses into `PlayerPerformance` / `Match` — that edge belongs to the
    detector spec. Mapping a stream nothing reads is how `findSpaceCreationRuns`
    came to fabricate zeros.

## Behaviour (the contract)

### §A The parser stream

One JSONL line per `DOTA_COMBATLOG_ITEM` entry, written to `--item-uses-out`,
in combat-log order:

| field          | meaning                                                        |
| -------------- | -------------------------------------------------------------- |
| `timeSeconds`  | match clock, 0:00 = the horn (`timestamp − startTime`)         |
| `clockSeconds` | the extractor's pause-corrected clock at the same entry        |
| `item`         | Valve's own key, e.g. `item_tpscroll` — a NAME, never a number |
| `userHeroId`   | the hero that used it, resolved through the shared name map    |

**The fields are the mirror image of a purchase entry, and that is the whole
reason this is written down rather than assumed by analogy.** On a PURCHASE the
buyer is `target_name` and the item is `value` through the name table; on an
ITEM entry the **user is `attacker_name`** and the **item is `inflictor_name`,
already a name**. It was read off a dump, not inferred (`internal/parse/combatlog.go`).

**Nothing may filter on `is_attacker_hero`.** The dump's TP counter does, and
that is acceptable for a census and not for a stream: SPEC-0037 has already
paid twice for treating one of these flags as the question — `is_attacker_hero`
cost 76 hero-matches their summon last-hits, and `is_target_hero` is FALSE on
every purchase entry despite the target being the buying hero. Attribution goes
through the same name map every other stream uses, and an entry that does not
resolve to a hero is **dropped**, never emitted with a zero user. The drop
count travels separately so it is visible rather than silent.

**Clock handling is identical to purchases** and reuses the same machinery:
times are buffered raw with `effectiveTicks` and converted once the horn is
known, because `m_flGameStartTime` is not published during the strategy window.
A negative `clockSeconds` is therefore possible and is kept — an item used
before the horn is a real, if rare, event, and dropping it would be a filter
nobody asked for.

**Same manta pass, same collector.** The case is added to the existing
`creepCollector`, next to the purchase case: a second pass would double a
per-match cost the acquisition loop pays once per replay.

**A withheld creep stream does not withhold this one.** Creep attribution being
ambiguous is a statement about creep attackers and says nothing about who used
an item — the same reasoning that already frees hero deaths and purchases.

### §B The banked row

`match_replay_derived.raw.itemUses`, written by the same edge that writes
`itemPurchases`.

- **Absent ≠ empty.** Every row banked before this spec carries no key at all,
  which is the true statement «nobody looked». `[]` is a different and also
  real answer: the parser looked and nobody used an item. Both survive to the
  reader; neither is defaulted into the other.
- `PARSER_VERSION` bumps to `2026-08-11.item-uses`. The output changes, which
  is exactly the condition that constant documents.
- `hasDerived` is **not** extended (see Scope).
- The read edge validates with zod and returns `ParsedReplay.itemUses`,
  optional for the same reason `heroDeaths` and `itemPurchases` are.

### §C What a probe must settle before any detector spec

The kill rule is stated here, before the numbers exist, so it cannot be argued
backwards: **if no item family shows a mechanism, the next spec ships nothing**
and the measurement is the deliverable. Phase C's item clause then fails
honestly rather than being satisfied by a filler observation.

1. **Is inventory reconstructible?** `bought + granted − used` — what does the
   surplus distribution look like across the corpus, by role and by deaths?
   This is SPEC-0043 §A.4 rung 2, reopened with a real stream.
2. **Which item families have both volume and a candidate mechanism** — TP,
   smoke, dust, sentries, consumable denial.
3. **Does a use-based measure clear the banality gate?** Correlation against
   the tier-1 rows a report already carries, the way `probe:item-decisions`
   did: a measure that restates GPM is not a finding
   (`.claude/rules/analysis-quality.md`).
4. **Reach, on both denominators** — corpus and tier-3-covered. This is the
   number the Phase C trigger consumes, so it is measured here rather than
   assumed in the detector spec.
5. **The comparison axis** — which role×bracket cells clear `ITEM_MIN_SAMPLE`
   (100) on a replay-only frame. **Uses and purchases may never be counted
   across sources** (SPEC-0042 §D): the replay logs components and recipes the
   vendor does not, so a replay-derived rate and a STRATZ-derived rate are
   different quantities wearing one name.

## Acceptance criteria (testable)

- [ ] Given a replay with item uses, when the parser runs with
      `--item-uses-out`, then one JSONL line is emitted per attributed
      `DOTA_COMBATLOG_ITEM` entry with all four §A fields populated.
- [ ] Given an entry whose `attacker_name` resolves to no hero, when the stream
      is flushed, then the entry is dropped and counted, and no line carries
      `userHeroId: 0`.
- [ ] Given an entry where `is_attacker_hero` is false but the name resolves to
      a hero, then the entry IS emitted — pinned by a test, the way
      `TestPurchasesSurviveTheTargetHeroFlag` pins its sibling.
- [ ] Given the item is read from `inflictor_name`, then `item` is a Valve key
      string (`item_tpscroll`) and never a number.
- [ ] `contract.json` gains `streams.itemUse`, and both contract tests (Go and
      TypeScript) fail if either side renames a field.
- [ ] Given a banked row written before this spec, when it is read, then
      `itemUses` is absent — not `[]` — and no consumer treats the two alike.
- [ ] Given a fresh parse, when the row is banked, then
      `readParsedReplay` returns `itemUses` for it, proved **through a route**
      and not only in unit tests (the SPEC-0039 `deps.replays` lesson).
- [ ] `PARSER_VERSION` is bumped in the same commit as the stream.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` and `go test ./...` green.

## Fair-play check

Green, and by the same argument as SPEC-0037/0042. The `.dem` is downloaded
after the match has ended, from Valve's own CDN, with a salt minted by
OpenDota; nothing reads game memory, injects into the client, automates input,
or modifies a game file. A player learning after the game which consumables
they used is information they already had while playing — there is no live
consumer and no live path.

## Data & dependencies

- **manta** `dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_ITEM` via
  `OnCMsgDOTACombatLogEntry`, already hooked by `creepCollector`.
- `services/replay-parser/contract.json` — the wire between the two languages.
- `match_replay_derived.raw` (jsonb) and `parser_version`; no migration — the
  row is a document and gains a key.
- `packages/core/src/domain/replayDerived.ts` — `DerivedItemUse` and the two
  optional fields.
- No vendor call is added anywhere; the stream costs a flag on a parse that
  already runs.

## Non-goals / future

- The detector and its copy — gated on §C.
- Reopening `items.tp-discipline`; that needs the boots decision AND the lobby
  answer, both recorded elsewhere.
- Item cost / gold spent. The combat log has no money field on these entries,
  and SPEC-0037 already measured that its money-shaped fields are not money.
- The vendor purchase mapping, deferred with its reason in `BACKLOG.md`.

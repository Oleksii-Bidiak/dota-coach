# 0013. Tier-3 data without a replay parser

- **Status:** allocated — reconnaissance DONE, decision not yet written
- **Date:** reserved 2026-07-28; premise inverted the same day
- **Deciders:** Oleksii

> This number was reserved for "replay acquisition reconnaissance": how to get
> `.dem` files so a Go/manta parser could produce tier-3 data. The
> reconnaissance answered a different question than it asked, so the stub below
> records the answer rather than the plan it replaces.

## What the reconnaissance was going to ask

The repo records **nothing** about `.dem` acquisition — no salts, no URL
construction, no retention window, no storage sizing. Only the destination
exists (`.gitignore` ignores `data/replays/`, settings deny reading `*.dem`,
SPEC-0004 lists collection as a non-goal). The hard external constraint was
expected to be replay retention: Valve retires replays after roughly two weeks,
which would make a parser a **standing capture job** rather than an on-demand
feature, leave the 2398-match corpus permanently unparseable, and put tier-3
detectors beyond the reach of the twelve frozen eval cases that ADR-0004 uses to
measure quality.

## What was actually found

**STRATZ exposes tier-3 data, and it is perishable.**

> ⚠️ **This section originally read "and it survives replay expiry", on the
> strength of one match. The corpus measurement that followed refuted it.** The
> retention clock is not absent — it is longer. Keeping the error visible
> because the reasoning that produced it (one sample, a convenient conclusion)
> is the failure mode this repo's insight ladder exists to prevent, and it was
> committed about our own data.

`MatchPlayerType.playbackData` carries 25 event streams. Measured on the frozen
WK case — an ordinary ranked pub — one call returned, for all ten players:

```
positions 1616–2083 per player → one sample per ~1.5 s
cs events (with positionX/Y, isNeutral, isAncient, mapLocation)
buyBackEvents · runeEvents · purchaseEvents
```

Per `.claude/rules/analysis-quality.md`, positions over time **are** tier-3:
"replay-derived game state (positions, lane states — Phase 2 parser) → may
identify decision triggers". The parenthetical names the parser as the way to
get there. It is not the only way.

This matters most for the row the catalog calls the product's differentiation
proof: **space creation**, the founder's own WK case, "the metric IMP can't
see". It was 🔴 pending a parser. It is not pending a parser.

## Coverage, measured (39 calls, 2026-07-28)

`pnpm --filter @dotacoach/dota-client probe:playback-coverage`, availability
read from the `playbackData` object being non-null rather than a stream being
non-empty:

| population                                       | full coverage                         |
| ------------------------------------------------ | ------------------------------------- |
| corpus, 20 matches evenly spread oldest → newest | **4/20 (20%)**                        |
| eval golden set, all 12 cases                    | **9/12 (75%)**                        |
| anything older than ~2026-06                     | **0**, with one unexplained exception |

Every covered match is recent; every uncovered corpus match predates 2026-06.
The boundary is **not clean**: 2026-06-24 is covered, 2026-07-01 is not,
2026-07-03 is, and among three public matches from the same day two are covered
and one is not. So STRATZ appears to parse most-but-not-all matches and to drop
playback after roughly two months. The mechanism is not documented and this
measurement does not establish it — only the shape.

**The consequences are the opposite of "the retention clock does not apply".**

- **Backfill is impossible**, for the same reason it was under the OpenDota
  story, just on a longer fuse: 80% of the corpus is past the window. Tier-3
  cannot be measured over 2398 matches the way SPEC-0009 measured farm.
- **A capture-while-fresh job is required**, exactly the standing background
  work this ADR was written to price. Two months is a far kinder deadline than
  Valve's two weeks, but it is a deadline.
- **The golden set is 75% covered today** and will decay as those cases age
  unless their playback is captured now. That is the strongest argument in this
  document for acting soon rather than deciding soon.

## What this does NOT settle

- **Why coverage is patchy inside the window.** Two matches from the same day
  differ. Guessing at "tracked accounts" or "parse queues" would be exactly the
  kind of confident story the analysis-quality rule forbids.
- **Cost.** 576 KB per match against the 28 KB we cache today, and 3.1 s per
  call. A corpus refetch is hours, and the storage question ADR-0006 answered
  for 28 KB rows deserves re-asking at twenty times the size. Streams must be
  selected, not taken wholesale because they exist.
- **Whether tier-3 data alone is enough to say anything.** The ladder is strict:
  tier-4 counterfactuals need tier-3 **plus** an explicit rule or a
  higher-bracket comparison. Having positions does not license "you should have
  rotated"; it licenses building the rule that would.
- **The parser's remaining case**, which the coverage numbers strengthened
  rather than closed. A parser reading our own `.dem` files would have complete
  coverage of whatever it captured, where STRATZ gives ~75% inside a two-month
  window and nothing outside it. It still fails the `docs/ARCHITECTURE.md`
  trigger — "only if we need data beyond STRATZ" — because STRATZ does expose
  the data. But "beyond" now has a second meaning worth naming: not only fields
  STRATZ lacks, but coverage STRATZ does not guarantee. Fair play is unchanged
  either way: reading a `.dem` post-match is Green, and the only gate is the
  Amber "new native module" review.

## Decision (to be written)

Deliberately not ratified, and the shape changed once already when the corpus
measurement contradicted the single-match one. What holds:

1. **Do not build the replay parser now.** STRATZ exposes the data; the trigger
   is not met.
2. **Treat playback as perishable.** Any plan that assumes it can be fetched
   later for a match analysed today is wrong. This is a capture decision, not a
   query decision.
3. **The urgent, cheap piece is the golden set.** Nine of twelve cases are
   covered today and will age out. Capturing their playback now costs 9 calls
   and preserves the only population against which a tier-3 detector could ever
   be validated (ADR-0004). Whatever else is decided, this should not wait for
   it — and it interacts with `eval/cases/README.md`'s "never re-fetch" rule,
   the same tension SPEC-0022 must resolve.

What still needs deciding: which streams, at what storage cost, and whether
capture runs for every user match at report time or as a background job.

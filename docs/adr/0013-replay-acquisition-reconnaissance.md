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

**STRATZ already exposes tier-3 data, and it survives replay expiry.**

`MatchPlayerType.playbackData` carries 25 event streams. Measured on the frozen
WK case — an ordinary ranked pub from July, months past any replay retention
window — one call returned, for all ten players:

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

## What this does NOT settle

- **Availability.** One match is one match. Whether `playbackData` is populated
  for every ranked match, or only sufficiently-parsed ones, is unmeasured — and
  a tier-3 detector that silently dies on half the corpus is worse than none.
- **Cost.** 576 KB per match against the 28 KB we cache today, and 3.1 s per
  call. A corpus refetch is hours, and the storage question ADR-0006 answered
  for 28 KB rows deserves re-asking at twenty times the size. Streams must be
  selected, not taken wholesale because they exist.
- **Whether tier-3 data alone is enough to say anything.** The ladder is strict:
  tier-4 counterfactuals need tier-3 **plus** an explicit rule or a
  higher-bracket comparison. Having positions does not license "you should have
  rotated"; it licenses building the rule that would.
- **The parser's remaining case.** If STRATZ's streams prove thin or patchy, or
  if a future need exceeds them, `docs/ARCHITECTURE.md`'s trigger — "only if we
  need data beyond STRATZ" — is still the right test, and it is still not met.
  Fair play is unchanged either way: reading a `.dem` post-match is Green, and
  the only gate is the Amber "new native module" review.

## Decision (to be written)

The shape is clear enough to state, and deliberately not yet ratified: **do not
build the replay parser; spend the effort on the STRATZ streams instead**, after
sampling availability across the corpus. What needs deciding is which streams,
at what storage cost, and whether the golden set gets re-frozen to cover them
(the same tension SPEC-0022 must resolve).

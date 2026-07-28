# Spec: Ward timing and sentries

- **Status:** allocated — not yet written. **Blocked on one probe.**
- **Owner:** wave 3, detector-catalog owner for that wave
- **Related:** ADR-0012, SPEC-0024, `docs/SKILL-CATALOG.md` §5

> **Number reserved 2026-07-28** — see SPEC-0016's note for why stubs exist.

## Problem / why

`stats.wards` carries `{ time, type }` per ward and is cached for every match.
`mapStratzMatch` reduces the whole array to a single integer —
`observerWardsPlaced` — so every placement **timestamp** is discarded, and so is
every sentry: measured on the frozen cases, `type: 1` accounts for 776 of 1210
ward events, about 64% of the data.

That makes ward cadence, first-ward timing and vision gaps reachable at zero
vendor cost. Heatmaps are not: STRATZ's ward event type carries positions, but
`MATCH_FOR_REPORT_QUERY` does not select them, so those stay tier-3 work.

## The blocker, and why it is not optional

**`type: 0 = observer` is an assumption, not a verified fact.** It is marked
`VERIFY-LIVE` in both `packages/dota-client/src/stratz/schemas.ts` and
`map.ts`, and it has never been checked. The already-shipped `supportVision`
detector rests on it, so this is not only a blocker for new work — if the
encoding is reversed, a live detector has been counting sentries and calling
them observers.

Circumstantial support from the frozen cases: only `{0, 1}` occur, supports
place both while cores place almost none, and one pos4 shows 6 of type 0 versus
21 of type 1. That is consistent with the assumption and proves nothing about
which value is which.

`pnpm --filter @dotacoach/dota-client probe:stratz-stats` introspects the ward
event type; if `type` is an enum, that settles it without a match call.

## Constraint

Same ladder rule as SPEC-0024: timestamps localize, they do not prescribe. "You
warded at 40s and then not until 6:12" is a fact with numbers. "You should have
warded Roshan" needs objective timings we do not have.

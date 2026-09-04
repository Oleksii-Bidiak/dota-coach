---
status: testing
phase: 07-povniy-zapis-matchu-viha-baza-2026-09-03
source: [07-VERIFICATION.md]
started: 2026-09-04T13:50:00Z
updated: 2026-09-04T13:50:00Z
---

## Current Test

number: 1
name: Criterion 6 — the founder opens match `8978267656` and judges whether the record is complete enough to check a coaching claim against
expected: |
A yes/no judgement from the founder himself. A NO redirects Phase 9 per the
roadmap's own wording, rather than being silently absorbed as a detail.

This is the one criterion no automated check can discharge. The checklist
test (`apps/web/src/match/matchRecordCriterionSix.test.tsx`) proves the
record's numbers are mechanically present or named-absent; it explicitly
does not, and must not, stand in for the judgement.
awaiting: user response

## Tests

### 1. Criterion 6 — record completeness on match `8978267656`

expected: The founder opens his Doom pos3 game on «Табло», «Звіт», «Хронологія» and «Шкода», with 07-09-SUMMARY.md's present-vs-named-hole accounting table in hand, and says whether he would check a coaching claim against this record. ROADMAP Phase 7 criterion 6, verbatim.
result: [pending]

**Context he should have before answering.** `matchMetadataPlayers` — the source behind Valve's four scores, `graphNetWorth`, `levelUpTimes`, `inventorySnapshot` and `stunDuration` — is banked by only the newest parser: **39 of 1,185 parsed matches (3.3%)**, 23 of his own. Match `8978267656` DOES carry it (confirmed against the live database, 10/10 rows), as does `8978000115`. So he is judging the record on his best-covered matches. That is not a defect, but generalising a YES from it to his whole history would be.

### 2. Hero-row identity — does `sideIndex()`'s ordinal pairing hold?

expected: Radiant and Dire rows line up with the real roster, and each hero's net worth, K/D/A and item purchases are that hero's own — not a swapped pairing.
result: [pending]

**Why a human.** `sideIndex()` (in `packages/core/src/analysis/matchRecord.ts`, duplicated in `itemisationTimeline.ts`) pairs `matchMetadataPlayers` rows to `Match.players` **ordinally per side**. That is a documented ASSUMPTION about the vendor's player-array ordering, not a proven per-row identity — `.planning/WINDOWS.md` #23, still `open`. No banked stream today carries both `playerSlot` and a hero or account identity, so nothing can verify it automatically. A person looking at a match they remember is the cheapest check that exists. If a row looks wrong, that is a real defect and not a rendering nit.

## Summary

total: 2
passed: 0
issues: 0
pending: 2
skipped: 0
blocked: 0

## Gaps

- **WR-01 (open, non-blocking).** `07-REVIEW.md` flags `apps/web/src/App.routes.test.tsx` for asserting layout containment via `classList.contains("overflow-x-auto")`, which `.claude/rules/frontend.md` forbids. The finding is correct by the rule's letter, but the rule has no carve-out for layout guards, and this property has no accessible-query expression — jsdom has no layout engine. Either accept the finding and lose the phone-floor guard, or amend the rule with an explicit exception. A founder decision, not a cleanup.
- **D4 (07-08), `human_judgment: true`.** The seven-view row at phone width was never machine-confirmed for the same jsdom reason. Worth an eyeball on a narrow window during the same session.

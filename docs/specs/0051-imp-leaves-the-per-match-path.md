# Spec: IMP leaves the per-match path — ADR-0019 gate 5, implemented

- **Status:** approved — founder, 2026-08-11, in-chat («затверджую всі вісім»)
- **Owner:** founder
- **Related:** ADR-0019 gate 5 (decided 2026-08-11: «Зняти IMP»),
  `.claude/rules/analysis-quality.md` (IMP was already barred from being a
  message or evidence), SPEC-0002 (checked — see §A fact 3).

## Problem / why

The founder decided it at the 2026-08-11 sitting: IMP is dropped from the
report headline, and the consequence is the decision's point — the vendor
dependency was held for a number nothing is allowed to use. A field still
FETCHED and then discarded would keep the dependency while losing the number
(the backlog line's own warning), so the query must stop SELECTING it.

## Scope

- **In scope:** remove IMP from the report shape, the detector registry, the
  i18n copy, the mappers, the domain types, and BOTH selecting queries.
  The headline's replacement is **nothing** — decided, «краще за число, яким
  заборонено користуватись».
- **Out of scope:** retiring the per-match STRATZ FETCH itself (serving new
  matches without `MATCH_FOR_REPORT_QUERY` needs gates 1–3 open — a later,
  separate decision); playback capture (stays weekly, confirmed); the
  Immortal ladder (gate 4, retained deliberately).

## Behaviour (the contract)

### §A Facts measured before writing, so nobody re-derives them

1. `imp` is selected in exactly two queries: `MATCH_FOR_REPORT_QUERY`
   (`queries.ts:190`) and `PLAYER_MATCH_HISTORY_QUERY` (`queries.ts:361`).
2. The egress list, complete (Explore sweep 2026-08-11): mappers
   `map.ts:192` and `map.ts:305`; types `domain/match.ts:83`
   (`PlayerPerformance.imp`) and `domain/period.ts:22`; detector
   `detectors.ts:770-…` (`IMP_INSIGHT_ID`, `impHeadline`, registry entry);
   narrator exclusion `llm/coach.ts:59-64`; strength rule
   `analyze.ts:251-258`; coverage-gap note `analyze.ts:622` (`gapImp`);
   i18n keys `i18n/detectors.ts:193-195` + en/uk blocks; web renders it only
   through the generic insight card (no imp-specific component); tests in
   `detectors.test.ts`, `coach.test.ts`, `analyze.test.ts`, `map.test.ts`,
   `groundedness.test.ts`, fixture `fixtures.ts:31`.
3. **No period factor reads imp** — `analysis/period.ts` never touches the
   field (grepped 2026-08-11); `domain/period.ts:22` is carried dead weight.
   So SPEC-0002's pre-registered factor list is untouched by this removal,
   and no SPEC-0002 amendment is needed.

### §B The removal

- Both queries stop selecting `imp`; both mappers, both domain fields, the
  detector + its registry entry + `IMP_INSIGHT_ID`, the narrator exclusion
  (now pointless), the strength-rule carve-out (now pointless), the `gapImp`
  coverage note, and the three i18n key blocks all go. Tests updated to
  assert ABSENCE (a report from a payload carrying imp-like data contains no
  `macro.imp` insight; the query strings contain no `imp` token).
- The headline simply has one fewer possible entry; nothing is added in its
  place.
- Every REMOVED consumer must fail compilation if a stray reference stays —
  the type-field removal is what enforces the sweep, which is why the fields
  go rather than staying deprecated.

## Acceptance criteria (testable)

- [ ] `grep -i imp` over `queries.ts` finds no selected field; a test pins
      that both query strings lack the token (the SPEC-0037 imports-style
      guarantee: the module cannot ask for what its text does not contain).
- [ ] `PlayerPerformance` and the period summary type carry no `imp`;
      `pnpm typecheck` green proves no orphan reader.
- [ ] A regression test: composing a report over a cached payload that STILL
      CONTAINS `imp` in raw jsonb (all 2,436 do) produces no `macro.imp`
      insight and no crash — the cache is immutable history and must keep
      parsing.
- [ ] `pnpm eval` re-run (narrative gates) — no golden case regresses.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` green;
      `pnpm report:candidates` re-run with the delta STATED and explained:
      coaching-rate must be unchanged (the imp insight was an observation
      and its strength role was already removed 2026-07-28); if it moves,
      STOP and put the number in the Founder queue before committing.

## Fair-play check

Green — this removes a vendor signal; nothing new reaches any surface.

## Data & dependencies

Files in §A.2 only. No DB change: cached raw payloads keep their historical
`imp` values untouched (append-only cache; we stop reading, we do not
rewrite).

## Non-goals / future

- Retiring the per-match fetch (`MATCH_FOR_REPORT_QUERY` as a whole) — its
  own decision once gates 1–3 open; this spec only makes the query honest
  about what the product consumes.

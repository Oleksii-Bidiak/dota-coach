> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: IMP leaves the per-match path — ADR-0019 gate 5, implemented

- **Status:** DONE — implemented 2026-08-12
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
   _[implemented as: it was not complete. Five more sites appeared, none of
   them changing the design: `queries.ts:68` `averageImp` (below);
   `packages/dota-client/src/stratz/schemas.ts` (both zod guards);
   `packages/dota-client/scripts/verify-live.ts` (two fill-rate lines);
   `eval/dumpCase.ts`; and the golden set itself (§C). The type removal found
   every one of them, which is the guarantee §B was relying on.]_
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

_[implemented as, 2026-08-12 — four departures, each measured first:]_

1. **`averageImp` went too** (founder, in-chat). It is the match-level average
   IMP, selected by `MATCH_FOR_REPORT_QUERY` and never mapped — the "fetched
   and then discarded" dependency this spec's Problem section exists to end,
   in its purest form. SPEC-0022 and `VENDOR-INVENTORY.md` updated.
   `probeMatchQueryV2.ts` still names it in `MATCH_FIELDS` and that is
   deliberate: the probe sends the SHIPPED query and reports fill rates for
   fields it once measured, `averageRank` and `actualRank` included.
2. **Three i18n keys survive as tombstones**, `gapImp` does not. Measured
   before touching them: stored reports persist REFS, not text, and
   `renderStructuredReport` re-renders them on every read — `renderRef` THROWS
   on a deleted key, which SPEC-0031 calls "a deploy bug, not a silent blank".
   Of the 3 structured rows in `reports`, **2** (matches 8926607048, 8926461233) reference `impTitle*`/`impEvidence`; **0** reference `gapImp`.
   So the three detector keys stay with a comment naming that count, and
   `gapImp` was deleted exactly as §B says. Nothing can emit any of them: the
   detector, the id, the domain field and both queries are gone.
3. **The `causal-imp` groundedness gate and the `prompt.ts` rule are KEPT.**
   §B lists neither, and `analysis-quality.md` still wants a machine backstop
   against a narrative that mentions IMP without having been given it.
   Removing a guard because its input went away is how the guard is missing
   the day the input comes back.
4. **The insight-count floor moved 3 → 2** (founder, in-chat, after the
   measurement below). Not a deviation from this spec's text — a consequence
   of it that the spec did not price. See §C.

### §C What the removal actually cost — measured, not assumed

The spec predicted the coaching-rate would not move, and it did not: **389/1621
(24.0%) before and after**, §1 mechanism 164 (10.1%) unchanged. The
mechanism-rate rose by exactly one report (222 → 223; covered 92/183 → 93/183),
and the cause is visible in the same output: removing an insight freed room
under the 7-insight cap, so findings that used to be trimmed survived
(`rotations` at the cap fell 49 → 30). Reach, not a loosened threshold.

What the spec did NOT anticipate is that IMP was holding up report THICKNESS:

| reports carrying exactly 2 insights | before |           after |
| ----------------------------------- | -----: | --------------: |
| of the 1410-report corpus           |    109 | **195 (13.8%)** |

and two golden cases (8900814909, 8901170402) fell to two insights — one real
finding plus the data-coverage line — failing the eval's `minInsights: 3` hard
check. IMP could not be the message, the evidence, or a strength, so what it
was supplying on those reports was **bulk**. The founder's call: lower the
floor to 2 and log the number as a defect, on the same reasoning that lowered
it 4 → 3 on 2026-07-28 («три чесні краще за чотири з вигаданим»). The fix for
195/1410 is more teaching sources — never a thicker filler.

## Acceptance criteria (testable)

- [x] `grep -i imp` over `queries.ts` finds no selected field; a test pins
      that both query strings lack the token (the SPEC-0037 imports-style
      guarantee: the module cannot ask for what its text does not contain).
      _[`packages/dota-client/src/stratz/queries.test.ts`, case-insensitive
      `/imp/i` — which is why `averageImp` had to go for the pin to be honest.]_
- [x] `PlayerPerformance` and the period summary type carry no `imp`;
      `pnpm typecheck` green proves no orphan reader.
- [x] A regression test: composing a report over a cached payload that STILL
      CONTAINS `imp` in raw jsonb (all 2,436 do) produces no `macro.imp`
      insight and no crash — the cache is immutable history and must keep
      parsing. _[two of them: `map.test.ts` keeps `imp` in the raw fixture and
      asserts the mapped player has no such key, and `routes.test.ts` asserts
      it on the ROUTE, where connectedness is actually proven.]_
- [x] `pnpm eval` re-run (narrative gates) — no golden case regresses.
      _[it DID regress first: two cases fell to two insights and failed the
      `minInsights: 3` hard check. Not fixed by weakening the check quietly —
      measured, taken to the founder, and resolved by his call to lower the
      floor to 2 with the number logged as a defect. See §C.]_
- [x] `pnpm lint && pnpm typecheck && pnpm test` green;
      `pnpm report:candidates` re-run with the delta STATED and explained:
      coaching-rate must be unchanged (the imp insight was an observation
      and its strength role was already removed 2026-07-28); if it moves,
      STOP and put the number in the Founder queue before committing.
      _[coaching-rate 389/1621 (24.0%) before and after — unchanged, as
      predicted. The mechanism-rate moved +1 (222 → 223) and the thickness
      distribution moved a lot; both are stated in §C rather than buried.]_

## Fair-play check

Green — this removes a vendor signal; nothing new reaches any surface.

## Data & dependencies

Files in §A.2 only. No DB change: cached raw payloads keep their historical
`imp` values untouched (append-only cache; we stop reading, we do not
rewrite). _[the same append-only property is what forced the tombstones in
§B.2 — the `reports` table stores refs into the i18n catalogs, so "we stop
reading" is not true of a key a stored row still names.]_

## Non-goals / future

- Retiring the per-match fetch (`MATCH_FOR_REPORT_QUERY` as a whole) — its
  own decision once gates 1–3 open; this spec only makes the query honest
  about what the product consumes.

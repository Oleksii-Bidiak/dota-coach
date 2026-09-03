> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: The laning cs@10 trade-context branch — third hit of the class

- **Status:** draft
- **Owner:** founder
- **Related:** `.planning/ROADMAP.md` Phase 1.2 SC1① (the laning verdict "does
  not fire on a low creep score without accounting for what the player did
  instead"), REPORT-01 (`.planning/REQUIREMENTS.md`), commit `945feda` (the
  withdrawal shape this spec's `withdraw` branch copies), SPEC-0079
  (`docs/specs/0079-trade-outcome.md`, the join that died on its own
  pre-registered bar and is the reason a richer version of this claim is not
  available today).

## Problem / why

`laningLastHits` and `laneCsDiff` (`packages/core/src/analysis/detectors.ts`)
each compute a correct arithmetic comparison — cs@10 against the bracket
average, or against the actual lane opponent — and attach a framing that reads
as a failure verdict, with no term anywhere in either detector for what the
player was doing INSTEAD of farming. The founder's own words, about a real
report:

> «а коли ж добивати крипів, якщо я в цей час добивав ворожих героїв? це не
> економіка, а добивання крипів — яскравий приклад відсутності контексту»

The comparison itself is arithmetically right — the founder was genuinely
behind on cs@10 against the bracket pool cited. The framing is what is wrong:
it tells a player who spent the laning phase trading kills for last hits that
his "economy fell behind," with no way to tell that story apart from a player
who was simply outfarmed by mistake.

**This is the THIRD hit of a known class, and the class has already outlived
two fixes on a different detector.** The first two hits both landed on
`laning.deaths`, not on the last-hits detectors this spec is about:

- **Hit 1 (2026-08-18).** The founder's live catch: `laningDeaths`'s title
  ("Early deaths left the lane playing without you") asserted an OUTCOME
  ("the lane played without you") the trigger — a bare pre-10:00 death count —
  never measured. The lesson landed: a title must not claim more than its
  trigger counted, even when the retitled claim still sounds descriptive
  rather than judgmental.
- **Hit 2 (2026-08-21, commit `945feda`).** The retitled claim from Hit 1 was
  ITSELF still a causal claim ("left the lane playing without you") the
  detector could not support, because the join that would have distinguished
  a deliberate trade (the founder's own worked example — a position-4 trade
  that bought the position-3 farm) from a genuine mistake — `trade-outcome`,
  SPEC-0079 — died on its own pre-registered bar the same session. The lesson
  landed: withdraw to a bare, unembellished count with no causal verb, delete
  the uncalibrated `focus` rather than reword it, and never delete the i18n
  catalog KEY a persisted report might still reference (ADR-0011).

**Hit 3 is this spec.** The class — a report telling a player their numbers
failed without accounting for what they did instead — has now reached the
last-hits detectors. Per `.claude/rules/analysis-quality.md`'s opening claim:
a confidently wrong claim destroys trust faster than an obvious correct fact.
The fix must address the CLASS, not the hero: both `laningLastHits`'s
bracket-benchmark branch (the one that actually fired on the founder's
Undying game — `n=10893`, matching `lastHitsBenchmarkEvidence`'s exact
signature) and `laneCsDiff`'s lane-opponent framing carry the identical gap
and must be resolved by the same verdict.

## Scope

- **In scope:** pre-registering, before any number exists, what would make a
  trade-context branch on `laningLastHits`/`laneCsDiff` honest; measuring that
  bar against the corpus at 0 vendor calls; resolving BOTH detectors by
  whichever verdict the measurement returns.
- **Out of scope:** `killEvents` (unmapped, unvalidated — see Non-goals);
  `CS_AT_TEN`'s fallback thresholds and `MIN_LANE_CS_GAP`/`MAJOR_LANE_CS_GAP`
  (pre-existing calibrated thresholds, untouched by this spec — a separate,
  lower-priority concern per `01.2-RESEARCH.md`); any change to `kind`
  (both detectors are, and remain, `kind: "observation"` — neither ever
  carried a `Lesson`, so this is a title/evidence/focus change, not a gate
  violation to fix).

## Behaviour (the contract)

The predicate under test, exactly:

**`laningKills(subject, match) = |{ e : p ∈ match.players, p ≠ subject, e ∈ p.deathEvents, e.killerHeroId === subject.heroId, e.timeSeconds <= 600 }|`**

— own-side kills the subject scored inside the laning window, derived from the
already-mapped `deathEvents` of the other nine players, downstream of Plan
01/02's self-attribution guard (`packages/dota-client/src/stratz/map.ts`).

**Why this signal, and not another:**

- `kills` / `assists` / `heroDamage` exist only as WHOLE-MATCH totals
  (`packages/core/src/domain/match.ts:89-98`) — no windowed field exists
  anywhere in `packages/core` or `packages/dota-client` (grepped: no
  `killsByMinute` / `assistsByMinute` / `heroDamageByMinute`). Using a
  match-total naively would credit a 35-minute kill as a laning trade.
- The Go-parsed `creepDeaths` / `damage` streams are timestamped and would be
  a richer signal, but they are gated behind a replay parse that covers a
  small minority of matches — `apps/api/src/services/damageService.ts:60-66`
  returns `none("no-parse")` on every match without one.
- `killEvents` (per-kill `time`, `target`, `gold`, `xp`, `isSolo`, `isGank`,
  `isSmoke`, `isTpRecently`) is the richest reachable trade signal and is
  fetched and cached today (`packages/dota-client/src/stratz/queries.ts:231-246`)
  — but it carries no zod schema and no domain field. Reaching for it here,
  before it has a `docs/DATA-VERDICTS.md` verdict of its own, is exactly the
  mistake `01.2-RESEARCH.md` Pitfall 2 names. **No task in this spec maps it.**
- `deathEvents.assist` is fetched by the same GraphQL query
  (`packages/dota-client/src/stratz/queries.ts:222-229`) and cached, but the
  zod boundary schema (`schemas.ts:44-52`) silently drops it. It is therefore
  readable from `matches.raw` at 0 vendor calls, and the measuring probe MAY
  report it descriptively — but no rule in this spec's `context` branch may
  rest on it (see Non-goals).

**Inputs.** `matches.raw` (the STRATZ jsonb cache, ADR-0006), read through
`mapStratzMatch` for the mapped `Match`/`PlayerPerformance` shape, and the
`benchmarks` cache for the bracket comparison already in production. Zero
vendor calls, in every clause.

**Outputs.** A verdict per clause (B1–B4), a one-line overall verdict naming
the deciding clause, all appended below this spec's Results heading; a row in
`docs/ANALYSIS-ROUTES.md` (`killed` if the measurement closes the question,
`gated` if blocked on a condition that can change); a row in
`docs/DATA-VERDICTS.md` for the `laningKills` predicate itself; and a bare
routing token (`context` or `withdraw`) written on a line of its own in
`01.2-03-SUMMARY.md`.

**Failure modes.** Any single failing clause routes to `withdraw` — the token
is derived mechanically from the PASS/FAIL labels, never from preference.

**Edge cases.** A player-slot for which `laningKills` cannot be evaluated
because some other player's `deathEvents` is `undefined` is excluded from
every clause's denominator and the exclusion count is reported beside the
rate — a coverage gap is never counted as "no kills" (the same discipline
`docs/specs/0080-availability-layer.md`'s Behaviour section states for an
absent factor).

## Acceptance criteria (testable)

- [ ] Given a fixture where the subject has a low cs@10 AND `laningKills >= 1`,
      when `context` is the routing token, then `laningLastHits` emits the new
      trade-context title, keeps `kind: "observation"`, keeps its `metric`,
      and emits **no `focus`**.
- [ ] Given the identical fixture but with `laningKills === 0`, when `context`
      is the routing token, then `laningLastHits` is UNCHANGED from its
      pre-spec behaviour (title, evidence and focus all as they were).
- [ ] Given the same two fixtures adapted for `laneCsDiff` (a lane opponent
      resolved, `mine < theirs` by more than `MIN_LANE_CS_GAP`), the same two
      behaviours hold on `laneCsDiff`'s behind branch.
- [ ] Given `withdraw` is the routing token, then BOTH detectors' non-strength
      titles state only the numbers, with no verb of failure, and
      `laningLastHits`'s non-strength `focus` is deleted with a comment naming
      the deciding clause and its number.
- [ ] Given either token, no i18n catalog KEY (`lastHitsTitleMajor`,
      `lastHitsTitleMinor`, `lastHitsFocus`, `laneCsDiffTitleBehind`) is
      deleted — only values and call sites change (ADR-0011).
- [ ] `pnpm --filter @dotacoach/core exec vitest run src/analysis/detectors.test.ts`
      passes with at least three new cases: the changed behaviour on
      `laningLastHits`, the changed behaviour on `laneCsDiff`, and one negative
      pinning the shape that must NOT change.

## Fair-play check

Post-match analysis of the player's own already-finished match, from data
(`deathEvents`, `lastHitsAtTen`, the bracket benchmark) the player can read
out of their own replay or STRATZ's own match history. No live path, no GSI
consumer, no in-match surface of any kind. Clean pass under
`.claude/rules/fair-play.md`.

## Data & dependencies

`docs/DATA-VERDICTS.md` was read before any field below was named.

| field / claim                                         | role here                                                                                                                                          | standing today                                                                                                                                                                           |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Match.players[].deathEvents` (post Plan 01/02 guard) | the predicate's population                                                                                                                         | mapped, guarded — this spec is sequenced behind Plan 02 for exactly this reason (T-01.2-07)                                                                                              |
| `Match.players[].lastHitsAtTen`                       | B1's population filter                                                                                                                             | mapped, already the input `laningLastHits` reads today                                                                                                                                   |
| `benchmarks` cache (bracket-scoped `HeroBenchmark`)   | drives whether `laningLastHits` actually fires (major/minor)                                                                                       | already the production benchmark path, read-only here                                                                                                                                    |
| `stats.killEvents`                                    | named ONLY to exclude — richest reachable trade signal, fetched and cached, **zero zod schema, zero domain field, no `docs/DATA-VERDICTS.md` row** | out of scope this spec (see Non-goals)                                                                                                                                                   |
| `stats.deathEvents[].assist`                          | descriptive only                                                                                                                                   | fetched, cached, zod-dropped, **no verdict row** — reportable, never a rule's basis                                                                                                      |
| `stats.deathEvents` array LENGTH vs `deaths` scalar   | the field this predicate's population sits downstream of                                                                                           | `docs/DATA-VERDICTS.md` Corpses table: necessity floor FAILED (34/19,840), so the length arm was REFUSED — the self-attribution guard alone is what this spec's population reads through |

No field this spec proposes to measure carries a corpse row of its own today.

## Verification protocol (required for any new insight source / detector)

- [x] **The bar and the kill rule, pre-registered** — all four clauses below,
      each a single number, committed before `laningTradeProbe.ts` produces
      any output.
- [x] **At least one control, matched to the claim's failure shape** — B4 is a
      **placebo window**: the identical predicate computed over
      `600 < timeSeconds <= 1200`, a window in which "traded during laning"
      cannot be what is being measured. If the placebo discriminates as well
      as the real window, the predicate is measuring "this player gets kills"
      rather than "this player traded during laning."
- [x] **The referee is not a subset of the population under test** — B4's
      placebo population is drawn from the SAME player-slots as B2/B3's
      firing population; it changes only the WINDOW, never the population, so
      it cannot pass by construction.
- [ ] **The verdict lands in `docs/DATA-VERDICTS.md` and `docs/ANALYSIS-ROUTES.md`**
      in the same commit as the probe report — pass or fail. Unchecked here
      because it is discharged by Task 2, which runs the probe; this spec
      measures nothing itself.

**The four clauses, in the order they are checked. Each is stated as a single
pre-registered number; no bar is phrased as a range.**

| #      | Clause                                                                                                                            | Threshold                                                               | Kill rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------ | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **B1** | base rate — share of core-role player-slots with a `lastHitsAtTen` reading that carry `laningKills >= 1`                          | fires below **0.70**                                                    | **B1 fires at or above 0.70:** the binary predicate describes the game rather than a decision, and the direction dies HERE, before anyone asks whether it is right. Precedent: disable presence sat at 69.7% at 5 s and 75.4% ACTIVE and killed three separate attempts (`docs/ANALYSIS-ROUTES.md`); SPEC-0080's §C chose a 0.50 ceiling over 0.90 for exactly the reason that a ceiling the known corpses would have cleared is not a ceiling — 0.70 is stated here as the SAME kind of ceiling, sized for a binary (has-at-least-one) rather than SPEC-0080's continuous fire rate. |
| **B2** | usefulness, floor — share of `laningLastHits`'s firing major/minor insights whose slot carries `laningKills >= 1`                 | must be **>= 5.0%**                                                     | Below 5.0% the predicate is a rare special case wearing the clothes of a class fix, and ROADMAP SC1① demands a CLASS fix.                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **B3** | usefulness, ceiling — the same share                                                                                              | must be **<= 50.0%**                                                    | Above 50.0% the predicate is not discriminating — it would silence half of a comparison that is usually correct, which is a worse product than the defect it repairs.                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **B4** | the placebo control — the identical predicate recomputed over `600 < timeSeconds <= 1200`, on the SAME firing population as B2/B3 | must sit **more than 5.0 percentage points** from B2/B3's pooled figure | If the placebo's share sits within **5.0 percentage points** of the laning window's, the predicate is measuring "this player gets kills" rather than "this player traded during laning," and the direction dies.                                                                                                                                                                                                                                                                                                                                                                      |

**Kill rule, explicit:** B1 fires (rate `>= 0.70`), OR B2 misses (`< 5.0%`),
OR B3 fires (`> 50.0%`), OR B4's placebo sits within **5.0 percentage points**
of B2/B3's pooled figure ⇒ routing token `withdraw`. All four clean ⇒
`context`. The outcome is banked in `docs/ANALYSIS-ROUTES.md` and in this
spec's Results section, whichever way it falls.

## Non-goals / future

- **`killEvents`.** The richest reachable trade signal and completely
  unvalidated — no task in this phase maps it or adds a zod schema for it.
  `01.2-RESEARCH.md` Pitfall 2 and this spec's own Data & dependencies both
  name reaching for it here as the mistake to avoid.
- **`deathEvents.assist`.** Fetched, cached, zod-dropped. The measuring probe
  reports it descriptively (a count, labelled "not a basis") — no rule in
  this phase may rest on it, since it carries no `docs/DATA-VERDICTS.md`
  verdict of its own.
- **`CS_AT_TEN`'s fallback thresholds, `MIN_LANE_CS_GAP`, `MAJOR_LANE_CS_GAP`.**
  Pre-existing calibrated thresholds, untouched by this spec.
- **A richer `trade-outcome`-style join.** SPEC-0079 already tried the
  statistically-refereed version of this question and died on its own
  pre-registered power bar (`docs/DATA-VERDICTS.md`, `MDE_lift 0.193` vs
  margin `0.10`). This spec's predicate is deliberately the CHEAPEST reachable
  signal, not a second attempt at that join.
- **Deleting either detector.** Two prior fixes of this class (Hits 1 and 2)
  both chose downgrade over deletion. A full kill is the least consistent
  option with that precedent and is not on the table here.

## Results

_Empty at pre-registration, by design. Every clause this spec measures is
appended BELOW this line, labelled PASS or FAIL against its own number, by
`01.2-03-PLAN.md` Task 2 — the task that runs `laningTradeProbe.ts`. Nothing
above this line moves after this spec's first commit; `git log --oneline --
docs/specs/0082-laning-trade-context.md` read AFTER that commit exists is the
whole evidence that the bars predate their numbers._

---

### Measured 2026-08-23 by `01.2-03-PLAN.md` Task 2

**Reproduce with `pnpm probe:laning-trade`** over the whole banked `matches`
cache (3,175 matches, 11,904 core-role player-slots carrying a
`lastHitsAtTen` reading). 0 vendor calls. `git log --oneline -1 -- docs/specs/0082-laning-trade-context.md`
confirms this spec's pre-registering commit (`01b89da`) is an ancestor of the
probe-report commit.

| #      | Threshold                                                             | Measured                                                                                                | Kill rule                                |
| ------ | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| **B1** | fires at `>= 0.70`                                                    | **73.1%** (8,701/11,904)                                                                                | **FIRES** — 73.1% >= 70.0%               |
| **B2** | must be `>= 5.0%`                                                     | **69.0%** (2,848/4,130 pooled; major 66.2% (1,385/2,093), minor 71.8% (1,463/2,037))                    | does NOT fire (passes)                   |
| **B3** | must be `<= 50.0%`                                                    | **69.0%** (same pooled figure as B2)                                                                    | **FIRES** — 69.0% > 50.0%                |
| **B4** | placebo must sit `> 5.0 percentage points` from B2/B3's pooled figure | placebo (600–1200 s) **77.4%** (3,198/4,130) vs laning-window **69.0%** — signed difference **+8.5 pp** | does NOT fire (passes) — `\|8.5\| > 5.0` |

**Overall verdict: `withdraw`.** Two of the four clauses fire (B1 and B3), and
per the spec's own kill rule, any one failing clause is sufficient. The
`laningKills >= 1` predicate is **not a rare, discriminating signal on this
corpus — it is closer to the median outcome.** 73.1% of ALL core-role
player-slots with a cs@10 reading score at least one own-side kill before
10:00, and — read narrowly at the exact population `laningLastHits` fires
on — 69.0% of the players it currently tells "your economy fell behind" ALSO
scored at least one kill in the same window. A predicate that reclassifies
more than two in three of the detector's own firing population is not
discriminating a special case; it is describing how laning phases usually go.

**The placebo (B4) makes the shape of the failure sharper, not softer.** The
identical predicate computed on minutes 10–20 fires at **77.4%** — HIGHER
than the real laning window's 69.0%, not merely comparable to it. The
pre-registered kill rule is symmetric by design (`\|gap\| <= 5.0 pp` fires,
regardless of sign), and an 8.5 pp gap in EITHER direction clears it — so B4
alone does not kill this direction. But the direction of the gap is worth
recording plainly: `laningKills >= 1` is not even the MOST common shape of
"got a kill in a 10-minute window" restricted to the laning phase specifically
— minute 10–20 produces it slightly more often, consistent with kill counts
rising as items and levels come online. This corroborates, rather than
rescues, B1's finding: the binary predicate is closer to "this player is
active in fights" than to "this player traded a specific lane for a specific
lull in farm."

**`laneCsDiff` coverage — the CLASS reading, not assumed to transfer.**
`laneCsDiff` fires non-strength (behind) on 2,523 core-role slots; of those,
**62.2%** (1,569/2,523) also carry `laningKills >= 1`. This sits BELOW the
`laningLastHits` pooled figure (69.0%) but is still far above B3's 50.0%
ceiling on its own terms — the class-level conclusion holds on both
detectors independently, not by assumption.

**Clause 5, `deathEvents.assist` — descriptive, and its own finding.**
33,089 deathEvents entries carry a non-null `assist` inside the laning
window corpus-wide. The header comment's working hypothesis — that `assist`
is shaped like its sibling `attacker` (a nullable heroId) — is **REFUTED,
not merely unconfirmed**: 0 of the 33,089 non-null values match ANY of the
match's own ten heroIds. This rules out the cheapest guess about the field's
shape; its actual encoding is undetermined, and per this spec's Non-goals,
nothing above rests on it. Reported because the check cost nothing.

**Kill rule applied mechanically, per the spec's own text:** B1 fires
(`73.1% >= 70.0%`) and B3 fires (`69.0% > 50.0%`) ⇒ routing token
**`withdraw`**. B2 and B4 do not change this — a single failing clause is
sufficient, and this measurement has two.

---
gsd_state_version: 1.0
current_phase: 01.1
current_phase_name: The Availability Layer (INSERTED 2026-08-21)
status: executing
stopped_at: "01.1-04-PLAN.md Task 1 — checkpoint:decision (blocking-human), NOT answered"
last_updated: "2026-08-21T23:44:00.373Z"
last_activity: 2026-08-22
last_activity_desc: 01.1-04 HALTED at the Tier-B decision — B4 falsified the build option headline; screen built and awaiting the founder
state_head: 3559017054908db890819470dab71297e96bbf68
progress:
  total_phases: 7
  completed_phases: 0
  total_plans: 14
  completed_plans: 10
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-08-20)

**Core value:** A player who reads a report learns the mechanism behind a mistake and a concrete way to fix it — never just a stat, and never a guess dressed as advice («урок або мовчання», SPEC-0003).
**Current focus:** Phase 01.1 — The Availability Layer (INSERTED 2026-08-21)

## Current Position

Phase: 01.1 (The Availability Layer (INSERTED 2026-08-21)) — EXECUTING
Plan: 4 of 7
Status: Wave 2 measured. `01.1-03` ran SPEC-0080 §§A and B against the bars frozen at `0c89253` and banked four verdicts in `docs/DATA-VERDICTS.md`: **`m_fCooldown` IS seconds remaining** (A4 96.6%, both named alternatives at 0/2,696), **`m_iHealth`/`m_iMaxHealth` VERIFIED** (88.0 pp ±1.1 pp of seeded-placebo separation), **`m_flCooldownLength` NARROWED** (A2b missed 0.99 at 94.0%; a `0` length is not «no cooldown»), and **`m_flMana` a CORPSE for the referee job** (B4 fired at 64.8% — by the silence rule that closes the whole «he had a stun, it was up, and he had the mana» shape, not just the mana half). Nothing above `## Results` moved in the spec.
**⛔ HALTED at `01.1-04` Task 1** — the Tier-B `checkpoint:decision`, `gate="blocking-human"`. **0 of 3 tasks done**; no code written, no branch chosen. `01.1-04-SUMMARY.md` exists at `status: halted` with an empty `requirements-completed` and **no routing token** — Task 1's `<automated>` verify fails by design until the founder answers. **Wave 4 must not start** and **AVAIL-03 stays `Pending`** until Task 3 gives it a terminal disposition.

What the halt is waiting on: `build`, `reshape` or `defer` for Tier B (item possession + cooldown state). The screen re-derived its own numbers and one of them moved the question — **Plan 03's B4 falsified the `build` option's written headline**: «there was no out» is possession ∧ readiness ∧ affordability, and the affordability leg is a banked corpse, so full Tier B does NOT deliver the founder's canonical example for anything that costs mana. Measured boundary: **120 of 179 active items on 7.41e cost ZERO mana** (Blink 0/15 s, Satanic, Linken's, Ghost, Aeon Disk, Greaves) — for that class possession + readiness IS complete. The ability leg is dead twice: **zero owner-ish keys across all 170 `CDOTA_Ability_*` classes** (no falsifier) and only **47 of 530** active abilities cost zero mana. Recommendation given: **`reshape` — items only, claim boundary at the datafeed's zero-mana line**; counter-argument stated (a sunk spend if Plan 06's §C bar reads it as a base rate).

Last activity: 2026-08-22 — 01.1-04 halted at its founder checkpoint (decision screen built on re-derived measurements; gates green)

Progress: [░░░░░░░░░░] 0%

## Performance Metrics

**Velocity:**

- Total plans completed: 7
- Average duration: N/A
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
| ----- | ----- | ----- | -------- |
| 1     | 7     | -     | -        |

**Recent Trend:**

- Last 5 plans: N/A
- Trend: N/A (no plans executed yet)

_Updated after each plan completion_
**Per-Plan Metrics:**

| Plan           | Duration                                 | Tasks   | Files    |
| -------------- | ---------------------------------------- | ------- | -------- |
| Phase 01 P06   | n/a (see SUMMARY for bounded accounting) | 3 tasks | 7 files  |
| Phase 01.1 P01 | ~35 min                                  | 3 tasks | 14 files |
| Phase 01.1 P02 | ~35 min (2 sessions, halted between)     | 3 tasks | 5 files  |
| Phase 01.1 P03 | ~59 min                                  | 3 tasks | 9 files  |

## Accumulated Context

### Decisions

Full decision log (24 locked ADRs) is in PROJECT.md "Key Decisions" table.
Recent decisions affecting current work:

- Roadmap horizon: founder explicitly chose the widest of three offered scopes ("full H2 strategy") over "path to closed beta" or "forward SPEC queue".
- ADR-0018 (rebrand before beta) stays open and is scheduled as Phase 4 (BRAND-01) — the working name «DotaCoach» is not final anywhere in this document set.
- REQUIREMENTS.md derivation followed the founder's explicit classification: SPEC-0060/0074/0076/0078 = forward work (phase-mapped v1 requirements); SPEC-0003/0018-cheap-half/0068/0069/0073/0075-Phases-1-2/0077 = protected existing behaviour (not phase-mapped).
- [Phase 01]: 01-06: laningDeaths withdraws its trade-blind causal title and bare-count focus (D-03/D-08); report:candidates delta measured ZERO on all four figures (title/focus withdrawn, kind/lesson.source untouched).
- [Phase 01]: 01-06 Task 3 (blocking-human): founder accepted the recommendation ("приймаю твою рекомендацію") -> shape-b-own-round. Swing two (level investment) scoped as its own future planning round, not run inside Phase 1; 1 of 2 swings used (D-07).
- [Phase 01.1]: 01-01: the hero-resource stream is a PARALLEL `resourceSample` stream rather than four more fields on `Sample` — `Sample` is the shape SPEC-0033 pinned against STRATZ playback (P95 1.20 grid units) and `pnpm replay:compare` still diffs, so widening it would change what a comparison is comparing. — Reversible: it can be folded into `Sample` later with a PARSER_VERSION bump and a free re-parse of the files that stay on disk.
- [Phase 01.1]: 01-01: Pitfall 3 SETTLED by measurement, not assumption — manta delivers a hero resources on the same tick as position on this build: positions 25778 vs resources 25778 on 8916184747, exact. The reads still sit ABOVE the position early-return and a Go test fails if they move below. — Research Open Question 1 asked for this before the Tier-A code shape was finalised; the counts are equal today, but the ordering is what keeps the stream safe if a future build changes that.
- [Phase 01.1]: 01-01: docs/REPLAY-INVENTORY.md hero-key count set to 12, not 9 — the old "5 hero keys" was already an undercount (`m_iTeamNum`, `m_hReplicatingOtherHeroModel` and `m_iPlayerID` were being read when it said 5). Twelve is enumerable from source, so the next reader can check it rather than trust it.
- [Phase 01.1]: 01.1-02: SPEC-0080's base-rate ceiling is 0.50, not 0.90 — a ceiling of 0.90 would have been CLEARED by disable presence at 75.4% (SPEC-0049 §B.2), a direction already killed twice. A bar the known corpses would have passed is not a bar.
- [Phase 01.1]: 01.1-02: §C's usefulness floor is 0.005, ~3x BELOW the BKB counterfactual's 1.4% (21 deaths) — so a rule genuinely narrower than the only comparable refereed run this repo has still has room to exist. The spec states in its own text that a 1–2% fire rate is the EXPECTED shape, not a null.
- [Phase 01.1]: 01.1-02 Task 3 (blocking-human): founder FROZE SPEC-0080 unchanged («approved — заморозити», 2026-08-22, freeze point `0c89253`). He declined the offered amendment on all three surfaced questions: §C's fire-rate gate stays as written («Так, планка лишається як є»), a «поле не те, що обіцяє ім'я» verdict on `m_fCooldown` is a RESULT TO BANK rather than a failure to route around («Результат, який банкуємо» — so Plan 03 may stop on the negative), and «talents measured but never named» is an acceptable shipped state («Так, прийнятно»). — The three were surfaced rather than decided because auto-approving the convenient option is the failure mode a pre-registration exists to prevent. The freeze hash was re-derived from `git log` AFTER the approval commit existed; one commit earlier the same command answers `0db0862`, the authoring commit and the WRONG freeze point — the class of error Phase 1 made and only its verifier caught.
- [Phase 01.1]: 01.1-02: m_nHeroFacetKey does NOT live on the hero unit entity — it is on ABILITY entities and absent from every CDOTA_Unit_Hero_* class. The ROADMAP Phase 1.1 text lists it as though it were a hero-entity read; a facet read is Tier-B-shaped work, not a Tier-A hero-field addition. Recorded in SPEC-0080 §D before §D runs.
- [Phase 01.1]: 01.1-03: m_fCooldown IS seconds remaining — A4 96.6% (2,604/2,696) with absolute-ready-tick 0/2,696 and elapsed-since-use 0/2,696; slope p50 -1.003/s, r with the clock -0.0263 over 7,108,050 readings, max 480 s against a clock reaching 3,725 s. The purchase-and-use heuristic agrees 112/112. — Criterion 3 named this pair as the next trap; it is now refereed against Valve's datafeed on four independent anchors and cannot be read as a plausible name any more.
- [Phase 01.1]: 01.1-03: m_flMana is a CORPSE for the referee job — B4 fired at 64.8% (1,962/3,026) against 0.75, which by SPEC-0080's silence rule closes the whole «he had a stun, it was up, and he had the mana» shape, not just the mana half. — Banked under the founder's freeze ruling («Результат, який банкуємо»). The drops are close rather than absent and item_tpscroll is 40.8% of the denominator, but this run cannot say whether the datafeed or the field is the wrong side, and regen was already priced into choosing 0.75 over 0.95.
- [Phase 01.1]: 01.1-03: m_flCooldownLength is NARROWED rather than verified — the duration only where the wire publishes one. A2b missed its 0.99 threshold at 94.0% and 98.5% of the misses sat against a wire-0 length, so a rule may not read a 0 length as «no cooldown». — A2b carries a threshold but no fires clause of its own (its cell reads «Folded into A2»), and A2's own kill rule cleared at 99.8% — both readings are recorded together and neither may be quoted alone.

### Pending Todos

See `.planning/todos/pending/root-docs-triage.md` — pre-existing, not created this session.

### Blockers/Concerns

- VEND-02 (Phase 3): replay-acquisition GC-route migration is blocked on a founder decision about which Steam account performs GC requests (per ADR-0023 Stage C).
- BETA-01 (Phase 5): SPEC-0005 and SPEC-0006, cited by ADR-0008's closed-beta gate, were not part of this ingest's manifest — their current implementation status is unverified and must be checked directly against the codebase before Phase 5 is planned.
- VEND-05 (Phase 3): SPEC-0076 and SPEC-0078 carry `Status: approved` in their own source despite `.planning/codebase/CONCERNS.md` measuring that code already exists under both names — this status ambiguity must be resolved as part of Phase 3, not assumed either way.
- ~~Phase 01.1 Wave 2 is BLOCKED: 01.1-02 halted at Task 3...~~ **CLEARED 2026-08-22.** The founder took the freeze checkpoint; `docs/specs/0080-availability-layer.md` reads `Status: approved`, frozen at `0c89253`, with no bar moved. Plan 03's «frozen by Plan 02» reading of §§A and B is now true, so Wave 2 may start.

## Deferred Items

Items acknowledged and deferred at milestone close, most recent first:

| Category | Item | Status | Deferred At | Milestone |
| -------- | ---- | ------ | ----------- | --------- |
| _(none)_ |      |        |             |           |

## Session Continuity

Last session: 2026-08-21T23:29:35.446Z
Stopped at: Completed 01.1-03-PLAN.md (§A and §B measured; m_fCooldown VERIFIED, m_flMana a corpse)
Resume file: None

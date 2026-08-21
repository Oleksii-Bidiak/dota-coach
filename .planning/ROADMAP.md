# Roadmap: DotaCoach (working name)

## Overview

This roadmap covers the **full H2 strategy horizon** — the widest of three
scopes the founder was offered, chosen deliberately over a narrower "path to
closed beta" or "forward SPEC queue" cut. It picks up right after SPEC-0077
(fights on the chronology, shipped as a working version 2026-08-20) and
carries the product through to an actual closed beta with real testers under
a real name. Six phases: first, settle whether this is a product worth
shipping at all, by giving the report a mechanism it structurally cannot
teach today (Phase 1); then make the product deployable and safe to expose
(Phase 2); industrialise M3 mechanics verification so emergent content stops
depending entirely on the founder's own time (Phase 3); reduce structural
risk from two community vendors that have already gone down together once
(Phase 4); confirm the product is honestly ready to show a stranger — a name
and a measured quality gate, not a vibe (Phase 5); and launch the closed beta
itself (Phase 6). Phases 1–4 are largely independent of each other and could
run in parallel; Phase 5 needs a live deploy target from Phase 2; Phase 6
needs both Phase 2 and Phase 5.

**Phase 1 was added after this roadmap was first generated**, on 2026-08-20,
when the founder read it and said the deploy phase was not what he needed
because he does not yet know whether he can build a product he likes. The
original five phases all answer "can this ship"; none answers "is it worth
shipping". The generator had ordered by dependency — deploy needs nothing, so
it came first — and dependency order is not importance order. Deploy is head
row 10 of `docs/BACKLOG.md`, parked three times knowingly.

Phase IDs use the sequential convention (no `phase_id_convention` override
was found in `.planning/config.json` at generation time — this file does not
yet exist in this fresh `.planning/` setup).

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

- [ ] **Phase 1: A Sixth Teaching Source** - Ship a mechanism the report structurally cannot teach today — or kill the route on its own pre-registered evidence and name the next one
- [ ] **Phase 2: Deploy & Security Readiness** - Ship a real deployment artifact, choose hosting, and harden the request path so the app can safely run outside a developer's machine
- [ ] **Phase 3: Mechanics Verification Ledger** - Industrialise M3 mechanic-claim verification with a scripted custom-game lab and a queryable ledger, replacing memory and ad-hoc protocols
- [ ] **Phase 4: Vendor Independence (ADR-0023 Stages B–E)** - Reduce dependence on STRATZ/OpenDota one measured, rollback-able stage at a time
- [ ] **Phase 5: External-Contact Readiness** - Choose the beta name and re-confirm the Phase C quality gate is genuinely open, not just once-crossed
- [ ] **Phase 6: Closed Beta Launch** - Satisfy the ADR-0008 gate in full and put the renamed product in front of 5–10 real testers

## Phase Details

### Phase 1: A Sixth Teaching Source

**Goal**: The report can teach something it structurally cannot teach today. `LessonSource` in `packages/core/src/domain/report.ts` is a closed union with five members, last extended by `episode-rule` on 2026-08-15; this phase either adds a sixth that fires on real reports, or kills its chosen route on the route's own pre-registered evidence and names the next candidate. A kill is a result, not a failure (SPEC-0064…0067 closed three of four that way). **The phase carries TWO swings, not one** (founder ruling, 2026-08-20): if the first join dies on its own bar, the pre-authorised second — level investment (skill build / talents / facets) — runs without a new approval round, and the ceiling is hard at two. Reason: three of the four prior probe waves killed their route, and a kill on swing one would leave this phase's actual question unanswered.
**Depends on**: Nothing (first phase)
**Requirements**: SOURCE-01, SOURCE-02, SOURCE-03
**Why this leads**: The founder's stated open question is not "can this ship" but "will this be a product I like" (2026-08-20). No other phase in this roadmap answers that — Phases 2–6 all assume the answer is already yes. Per `.claude/rules/analysis-quality.md`, the only admissible ways to raise the floor are new teaching sources or higher data tiers, so a new source is the only honest instrument available.
**Success Criteria** (what must be TRUE):

1. **A route is chosen, and a "route" here is a JOIN across banked signals — not one row of the `open` set** (founder ruling, 2026-08-20, amending this criterion's original "One route is chosen from the `open` set"). His reason, verbatim: «One route is chosen from the open set — не відкриє всього контексту гри. потрібно комплексний аналіз і навчання бази даних для максимально точних висновків». The `open` set in `docs/ANALYSIS-ROUTES.md` is the supply catalogue the join draws from, not a menu to pick one item off. The join's own reach — the **intersection**, i.e. which signals actually co-exist on the same match — is **measured at today's numbers before the choice is committed**, because that file's maintenance rule 4 says its figures are cited at their measurement dates (2026-08-08…08-15) and are not maintained as current. The chosen join is `trade-outcome` («розмін»): a lesson that exists only when a discrete event that already cost something is joined to what it bought or failed to buy (`.planning/phases/01-a-sixth-teaching-source/01-CONTEXT.md`, D-01…D-03).
2. A spec exists in `docs/specs/` carrying a **pre-registered bar and an explicit kill rule, both written before any number exists**, plus at least one control matched to the claim's failure shape (`docs/specs/TEMPLATE.md`).
3. The probe runs and the bar is answered. Either: a sixth member is added to the `LessonSource` union and its `LESSON_SOURCES` runtime mirror, and it fires on real corpus reports; or the route is recorded in `ANALYSIS-ROUTES.md`'s `killed` table with what killed it, and the next candidate is named. **On a kill, the second swing runs before the phase closes** (see Goal); the phase closes when a source lands or when both swings are answered, whichever comes first.
4. `pnpm report:candidates` is re-run and the coaching-rate and mechanism-rate delta is stated in the phase's Done entry — **including when the delta is zero**.
5. Neither number moved because a threshold was loosened or an observation reclassified. A rising floor bought by a weaker gate is the founding defect wearing a metric as a disguise.

**Post-close note** (planted 2026-08-21, founder direct instruction): when this phase closes — ship or kill — re-read this roadmap against measured evidence that criterion 1's lever (a sixth `LessonSource` union member) may not be the one that actually moves the floor: what crossed the Phase C 60% gate for the first time was widening the closed episode-rule condition vocabulary with new RULES on the existing `episode-rule` source (covered mechanism-rate 51.9%→64.7%), not a new SOURCE. See `docs/BACKLOG.md` head-table row 13 and `.claude/rules/analysis-quality.md` §Deductive lane. This does not change criterion 1 — it is a question for AFTER the phase closes, not an edit to it.

**Plans**: 7 plans, branching at three points — never all seven execute. By path: **2** on a coverage kill (01, 06); **4** on a bar kill (01–03, 06); **5** on ship with Option A (01–05); **6** on ship with Option B (01–05, 07). Plan 06 depends on `01-01`, not `01-03`, so the coverage kill — the cheapest honest outcome — is reachable without Plans 02 and 03 ever running.

Plans:
**Wave 1**

- [ ] 01-01-PLAN.md — Wave 1, tracer: measure the intersection at today's numbers, capture the pre-change metric baseline into `01-BASELINE.md`, and refresh the populations table (SOURCE-01)

**Wave 2** _(blocked on Wave 1 completion)_

- [ ] 01-02-PLAN.md — Wave 2: `docs/specs/0079-trade-outcome.md` with the pre-registered bar, kill rule and control, written before any number exists (SOURCE-02)

**Wave 3** _(blocked on Wave 2 completion)_

- [ ] 01-03-PLAN.md — Wave 3: run the bar and its control, bank the verdict, route the phase SHIP or KILL (SOURCE-02, SOURCE-03)

**Wave 4** _(blocked on Wave 3 completion)_

- [ ] 01-04-PLAN.md — Wave 4, SHIP branch: bank «what the death bought» as `EpisodePayoffFactor` at `EPISODE_FACTS_VERSION` 3 (SOURCE-03)
- [ ] 01-06-PLAN.md — Wave 4, KILL branch (both flavours): bank the killed row and its transferable rule, withdraw the trade-blind causal claim, authorise swing two (SOURCE-02, SOURCE-03)

**Wave 5** _(blocked on Wave 4 completion)_

- [ ] 01-05-PLAN.md — Wave 5, SHIP branch: the sixth `LessonSource` member fires on `laning.deaths`; state the floor delta with both halves (SOURCE-03)

**Wave 6** _(blocked on Wave 5 completion)_

- [ ] 01-07-PLAN.md — Wave 6, SHIP branch and Option B only: extend the closed episode-rule condition vocabulary to the `payoff` factor and ship one knowledge-base rule against it, so ADR-0020 §9's «plus a knowledge-base rule» clause has a rule id (SOURCE-03)

### Phase 2: Deploy & Security Readiness

**Goal**: The product can run as a live, reachable service outside a developer's own machine, safely enough to eventually expose to real traffic.
**Depends on**: Nothing (independent of Phase 1)
**Requirements**: DEPLOY-01, DEPLOY-02
**Success Criteria** (what must be TRUE):

1. A deployment artifact (container image or equivalent) builds from `develop` and boots successfully against a real Postgres, serving `/api/health` — not just `pnpm build` exiting green.
2. A hosting target is chosen and documented, with the artifact actually deployed to it (parked/staging is fine — "live to the public" is Phase 5's decision, not this one's).
3. Every request path is protected by per-IP rate limiting; the unauthenticated `/api/auth/steam/return` endpoint specifically rejects abusive traffic cheaply.
4. CORS and baseline security headers are configured, so the API is safe once it stops being same-origin-only in dev.
   **Plans**: TBD

### Phase 3: Mechanics Verification Ledger

**Goal**: Every M2/M3 mechanic claim the product makes has a recorded, queryable verification state instead of living only in a person's memory or a hand-run protocol.
**Depends on**: Nothing (independent of Phases 1 and 2; can run in parallel)
**Requirements**: MECH-01, MECH-02, MECH-03
**Success Criteria** (what must be TRUE):

1. A `mechanic_claims` table exists and is populated for the claims currently made in content, including tier, provenance, and status — with `unverifiable-by-lab` rendering as a real, visible terminal state rather than an error or a gap.
2. The `#admin` console shows a «Механіки» section: counts per status, an oldest-first awaiting queue, the unverifiable-by-lab list, and when the lab last ran.
3. At least one M3 protocol has been run end-to-end as a scripted custom-game scenario, and its ledger row reflects that verdict.
   **Plans**: TBD

### Phase 4: Vendor Independence (ADR-0023 Stages B–E)

**Goal**: The product's core read paths keep working when STRATZ or OpenDota is unavailable, with each further step of independence taken as a deliberate, numbered decision rather than a default.
**Depends on**: Nothing (independent track; Stage C is blocked on a founder account decision, not on prior phases)
**Requirements**: VEND-01, VEND-02, VEND-03, VEND-04, VEND-05
**Success Criteria** (what must be TRUE):

1. Discovering a new (uncached) match works through the official Valve Web API as the primary path, with the STRATZ list query no longer required for it.
2. Replay-acquisition salting works through the GC route rather than OpenDota's `POST /request`, once the founder's account decision lands.
3. A written, numbered decision exists (with corpus sample sizes stated) for whether and when benchmarks move to being recomputed from the own corpus — this ships only alongside that decision, never silently.
4. A written, numbered decision exists for whether and when weekly playback capture stops — the accepted, permanent loss is stated explicitly, never discovered after the fact.
5. SPEC-0076 and SPEC-0078's vendor-down fallback behaviour is verified correct against current code, with their `Status:` lines corrected to match reality.
   **Plans**: TBD

### Phase 5: External-Contact Readiness

**Goal**: Nothing structural stands between "we could show this to a stranger" and doing so — a real name exists, and the gate that says the product's advice is trustworthy enough is re-confirmed open, not assumed from a past measurement.
**Depends on**: Phase 2 (a live deploy target must exist before "external contact" is a meaningful question)
**Requirements**: BRAND-01, GATE-01, GATE-02
**Success Criteria** (what must be TRUE):

1. A new product name is chosen (candidates evaluated, domain availability checked) and ready to replace "DotaCoach" on any surface that becomes externally visible.
2. The Phase C external-contact gate (mechanism-rate ≥60% of covered reports; ≥1 new episode-class teaching source per ADR-0020 §9; the unchanged clause 3, including Room v0's friends-checkpoint readiness) is re-measured at execution time and confirmed open, not read off a stale prior number.
3. The SPEC-0060 navigation/surfaces route-grammar contract is confirmed actually shipped and matching the spec, closing the doc/code status ambiguity flagged in the codebase map.
   **Plans**: TBD
   **UI hint**: yes

### Phase 6: Closed Beta Launch

**Goal**: 5–10 real testers are using the renamed product post-match, with the minimum instrumentation in place to learn from them honestly.
**Depends on**: Phase 2, Phase 5
**Requirements**: BETA-01, BETA-02
**Success Criteria** (what must be TRUE):

1. The ADR-0008 closed-beta gate is fully satisfied: `pnpm eval` green on ≥10 golden-set cases, SPEC-0005 (§1, §3) and SPEC-0006 shipped and verified (not assumed — they were outside this ingest's manifest), and the app deployed with activation/return-within-48h/focus-set-or-held instrumentation plus a feedback channel.
2. The renamed app is live at its hosting target and reachable by invited testers.
3. 5–10 testers are recruited and actually using the product under the new name.
   **Plans**: TBD

## Progress

**Execution Order:**
Phases 1, 2, 3 and 4 have no dependency on each other and can be worked in any order or in parallel; Phase 5 requires Phase 2; Phase 6 requires Phases 2 and 5. Numeric order (1 → 2 → 3 → 4 → 5 → 6) is the default sequencing absent a reason to reorder. **Phase 1 leads deliberately**: it answers whether the product is one the founder wants to ship at all, and every later phase is an investment that assumes the answer is yes.

| Phase                                        | Plans Complete | Status      | Completed |
| -------------------------------------------- | -------------- | ----------- | --------- |
| 1. A Sixth Teaching Source                   | 0/7            | Not started | -         |
| 2. Deploy & Security Readiness               | 0/TBD          | Not started | -         |
| 3. Mechanics Verification Ledger             | 0/TBD          | Not started | -         |
| 4. Vendor Independence (ADR-0023 Stages B–E) | 0/TBD          | Not started | -         |
| 5. External-Contact Readiness                | 0/TBD          | Not started | -         |
| 6. Closed Beta Launch                        | 0/TBD          | Not started | -         |

# Roadmap: DotaCoach (working name)

## Overview

This roadmap covers the **full H2 strategy horizon** — the widest of three
scopes the founder was offered, chosen deliberately over a narrower "path to
closed beta" or "forward SPEC queue" cut. It picks up right after SPEC-0077
(fights on the chronology, shipped as a working version 2026-08-20) and
carries the product through to an actual closed beta with real testers under
a real name. Five phases, in dependency order: make the product deployable
and safe to expose (Phase 1); industrialise M3 mechanics verification so
emergent content stops depending entirely on the founder's own time (Phase
2); reduce structural risk from two community vendors that have already gone
down together once (Phase 3); confirm the product is honestly ready to show
a stranger — a name and a measured quality gate, not a vibe (Phase 4); and
launch the closed beta itself (Phase 5). Phases 1–3 are largely independent
of each other and could run in parallel; Phase 4 needs a live deploy target
from Phase 1; Phase 5 needs both Phase 1 and Phase 4.

Phase IDs use the sequential convention (no `phase_id_convention` override
was found in `.planning/config.json` at generation time — this file does not
yet exist in this fresh `.planning/` setup).

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

- [ ] **Phase 1: Deploy & Security Readiness** - Ship a real deployment artifact, choose hosting, and harden the request path so the app can safely run outside a developer's machine
- [ ] **Phase 2: Mechanics Verification Ledger** - Industrialise M3 mechanic-claim verification with a scripted custom-game lab and a queryable ledger, replacing memory and ad-hoc protocols
- [ ] **Phase 3: Vendor Independence (ADR-0023 Stages B–E)** - Reduce dependence on STRATZ/OpenDota one measured, rollback-able stage at a time
- [ ] **Phase 4: External-Contact Readiness** - Choose the beta name and re-confirm the Phase C quality gate is genuinely open, not just once-crossed
- [ ] **Phase 5: Closed Beta Launch** - Satisfy the ADR-0008 gate in full and put the renamed product in front of 5–10 real testers

## Phase Details

### Phase 1: Deploy & Security Readiness

**Goal**: The product can run as a live, reachable service outside a developer's own machine, safely enough to eventually expose to real traffic.
**Depends on**: Nothing (first phase)
**Requirements**: DEPLOY-01, DEPLOY-02
**Success Criteria** (what must be TRUE):

1. A deployment artifact (container image or equivalent) builds from `develop` and boots successfully against a real Postgres, serving `/api/health` — not just `pnpm build` exiting green.
2. A hosting target is chosen and documented, with the artifact actually deployed to it (parked/staging is fine — "live to the public" is Phase 5's decision, not this one's).
3. Every request path is protected by per-IP rate limiting; the unauthenticated `/api/auth/steam/return` endpoint specifically rejects abusive traffic cheaply.
4. CORS and baseline security headers are configured, so the API is safe once it stops being same-origin-only in dev.
   **Plans**: TBD

### Phase 2: Mechanics Verification Ledger

**Goal**: Every M2/M3 mechanic claim the product makes has a recorded, queryable verification state instead of living only in a person's memory or a hand-run protocol.
**Depends on**: Nothing (independent of Phase 1; can run in parallel)
**Requirements**: MECH-01, MECH-02, MECH-03
**Success Criteria** (what must be TRUE):

1. A `mechanic_claims` table exists and is populated for the claims currently made in content, including tier, provenance, and status — with `unverifiable-by-lab` rendering as a real, visible terminal state rather than an error or a gap.
2. The `#admin` console shows a «Механіки» section: counts per status, an oldest-first awaiting queue, the unverifiable-by-lab list, and when the lab last ran.
3. At least one M3 protocol has been run end-to-end as a scripted custom-game scenario, and its ledger row reflects that verdict.
   **Plans**: TBD

### Phase 3: Vendor Independence (ADR-0023 Stages B–E)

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

### Phase 4: External-Contact Readiness

**Goal**: Nothing structural stands between "we could show this to a stranger" and doing so — a real name exists, and the gate that says the product's advice is trustworthy enough is re-confirmed open, not assumed from a past measurement.
**Depends on**: Phase 1 (a live deploy target must exist before "external contact" is a meaningful question)
**Requirements**: BRAND-01, GATE-01, GATE-02
**Success Criteria** (what must be TRUE):

1. A new product name is chosen (candidates evaluated, domain availability checked) and ready to replace "DotaCoach" on any surface that becomes externally visible.
2. The Phase C external-contact gate (mechanism-rate ≥60% of covered reports; ≥1 new episode-class teaching source per ADR-0020 §9; the unchanged clause 3, including Room v0's friends-checkpoint readiness) is re-measured at execution time and confirmed open, not read off a stale prior number.
3. The SPEC-0060 navigation/surfaces route-grammar contract is confirmed actually shipped and matching the spec, closing the doc/code status ambiguity flagged in the codebase map.
   **Plans**: TBD
   **UI hint**: yes

### Phase 5: Closed Beta Launch

**Goal**: 5–10 real testers are using the renamed product post-match, with the minimum instrumentation in place to learn from them honestly.
**Depends on**: Phase 1, Phase 4
**Requirements**: BETA-01, BETA-02
**Success Criteria** (what must be TRUE):

1. The ADR-0008 closed-beta gate is fully satisfied: `pnpm eval` green on ≥10 golden-set cases, SPEC-0005 (§1, §3) and SPEC-0006 shipped and verified (not assumed — they were outside this ingest's manifest), and the app deployed with activation/return-within-48h/focus-set-or-held instrumentation plus a feedback channel.
2. The renamed app is live at its hosting target and reachable by invited testers.
3. 5–10 testers are recruited and actually using the product under the new name.
   **Plans**: TBD

## Progress

**Execution Order:**
Phases 1, 2, and 3 have no dependency on each other and can be worked in any order or in parallel; Phase 4 requires Phase 1; Phase 5 requires Phases 1 and 4. Numeric order (1 → 2 → 3 → 4 → 5) is the default sequencing absent a reason to reorder.

| Phase                                        | Plans Complete | Status      | Completed |
| -------------------------------------------- | -------------- | ----------- | --------- |
| 1. Deploy & Security Readiness               | 0/TBD          | Not started | -         |
| 2. Mechanics Verification Ledger             | 0/TBD          | Not started | -         |
| 3. Vendor Independence (ADR-0023 Stages B–E) | 0/TBD          | Not started | -         |
| 4. External-Contact Readiness                | 0/TBD          | Not started | -         |
| 5. Closed Beta Launch                        | 0/TBD          | Not started | -         |

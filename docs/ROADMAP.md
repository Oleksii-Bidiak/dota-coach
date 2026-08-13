# Roadmap

Phase-gated plan. Each phase ships **vertical slices** (DB + API + UI end-to-end),
not horizontal layers, so there's something usable at every gate. Every gate has
tests (unit + integration + e2e for user-facing flows).

MVP scope (chosen): **post-match analytics + AI coach report + statistics
dashboard + progress tracking + draft trainer**, plus the extra features below.
Custom games are explicitly **out** of MVP (existing trainers cover the basics).

---

## Where we are — status 2026-08-12

The one-screen answer to "what's the current state"; update this section on
every phase-level shift instead of growing more update blocks below.

> Two phase vocabularies exist on purpose and this line is their bridge: the
> numbered **Phases 0–5 below are the BUILD plan** (what exists in code),
> while `docs/business/STRATEGY-2026H2.md` §4 runs **Phases A–D as the H2
> DIRECTION** (mechanisms → patch resilience → external contact → retention).
> A–D sequence work ACROSS the build phases; neither renames the other.

- **Phases 0–1 are built**, except two named leftovers: the **deploy**
  (Phase 0 gate; parked by the founder, twice and knowingly — report quality
  - hosting cost) and the Phase 1 **e2e test** over the real UI.
- **The tier-3 pivot (2026-07-30, ADR-0013) ran ahead of Phase 1.5**, and its
  wave table is fully closed (waves 0–13, 2026-08-02 — see BACKLOG Done):
  weekly playback capture + mapping at the edge, decision freeze-frames, the
  dead-map and rotation-death coaching detectors, the space-creation
  positional strength, the player's story (cheap half), and structured
  reports rendered at display in the viewer's locale (ADR-0011). Covered
  reports now carry tier-3 «why» mechanisms — the differentiation thesis is
  in the product, not only in the docs.
- **The floor the founder steers by:** coaching-rate **24.0%** (389/1621,
  measured 2026-08-11; §1 mechanism 164, 10.1%) — up from the **21.2%**
  pivot baseline, which stays the fixed reference point, via the two
  assertive tier-3 detectors. The moves since (23.4% → 23.7% → 24.0%) are
  the corpus and playback coverage growing, not new teaching sources. Only
  new teaching sources or higher data tiers may move it
  (`.claude/rules/analysis-quality.md`). **Second steering number since
  2026-08-12: report THICKNESS** — two-insight reports are **195/1410
  (13.8%)**, the defect IMP's bulk was hiding (SPEC-0051 §C); the eval floor
  moved 3 → 2 by founder call, and the fix is more teaching sources, never a
  thicker filler.
- **The Opus queue is CLOSED — 11 rows, all resolved by 2026-08-13.** The
  three added at the 2026-08-12 sitting landed after the text below was
  written: the ownership census could not narrow anything (0055 §B) but its
  knowledge survives as REPLAY-INVENTORY Part 3; the damage-type enum decode
  FAILED against its own 99% referee bar and both fields stay numbers (0056);
  and the 9.6% disable tail met its confound and lost (0057 — §D (iii), and
  §C closed the direction because the tail GROWS with bracket). **Four of the
  eleven ended in a measured NO, and none of the four was allowed to ship
  anything** — which is the queue working, not failing. The paragraph below
  is the state as of 2026-08-12 and is kept for its gate detail.
- **The Opus queue (8 specs, approved 2026-08-11) is 7/8 resolved in two
  days:**
  display names + datafeed facts (0047), the ownership join that made the
  damage view agree with the client on 8/10 heroes (0048), disable measured
  as a LENGTH (0049), the replay's own rank banked per slot (0050), IMP out
  of the per-match path (0051), and the coverage wave (0052). **ADR-0019
  gates:** 3 and 5 CLOSED; 1 MEASURED, one wave short of «stable» — reach is
  BINARY and its unit is the CLUSTER (29 hosts serve 176/176, four refuse
  190/190); 2 MEASURED, not opened (16 matches, one cohort, all 7
  disagreements one-sided). **SPEC-0053 is resolved NEGATIVE and closed by
  founder decision** — its own control stopped the composition→purchase form
  (every lift negative under a bar sweep, a duration match and a hero match),
  so no item detector and no cards shipped and the measurement is the
  deliverable. Remaining row: SPEC-0054 (uncalibrated report). All six quiz
  blocks accepted at the 2026-08-12 sitting.
- **The next block is SPECCED, APPROVED, and running.** The last
  strong-model week (Fable ends ~2026-08-09) was spent authoring the
  **tier-3 track v2** specs — SPEC-0032 (story-claim engagement), SPEC-0033
  (Go/manta parser probe), SPEC-0034 (gifted-space mirror), SPEC-0035 (npcId
  probe) — so that weaker-model sessions implement them mechanically
  (`docs/WORKFLOW.md` §Model capacity). _[updated 2026-08-04: the sitting
  RAN on 2026-08-03 and cleared its whole agenda — all four specs approved,
  SPEC-0034 on the «ship» branch. SPEC-0033 then FIRED by founder decision
  and closed with **ADR-0016: GO in substance**. Wave **v2.1** (npcId probe)
  shipped 2026-08-04: the gate failed, the ban stays as a probed ban.]_
  _[updated 2026-08-05: the parser track then OVERTOOK v2.2–v2.6 on the
  perishability argument — replays die in under 57 days while v2 reads data
  already banked. **SPEC-0038 and SPEC-0037 both closed on 2026-08-05**: a
  second salt route exists (the Game Coordinator serves matches OpenDota
  reports as `has_gcdata: false`), and the production parser shipped with
  149/149 acquired, 0 expired. The npcId ban v2.1 left standing was LIFTED for
  101 ids — not by re-running that gate, but by reading unit names off the
  replay's own combat log.]_
  _[updated 2026-08-06: **SPEC-0039 shipped the first detector fed by the
  parser** — the lane ranged-creep duel, built on denies and unit identity no
  vendor carries. Coaching-rate 380/1606 → **381/1606 (23.7%)**: one report,
  because only 9.3% of corpus reports have a parse at all. The wave's real
  finding is that the parser's value is NOT wider coverage of the vendor's
  streams (playback is complete on the banked corpus — 145 matches,
  1450/1450 players) but the streams the vendor lacks. The lever on the floor
  is therefore parse coverage and more parser-only detectors.]_
  _[updated 2026-08-10: **wave v2.2 landed SPEC-0034 Stage A, and it reopened
  the «ship» answer recorded above.** Re-measured on the region model the spec
  itself mandates, «подарований простір» is **41.8–51.8%** of covered matches,
  not the 16.8% the deferral note assumed — 2.5–3× — which puts it in the band
  SPEC-0030's own calibration comments call too common to be a fact. Nothing
  was loosened: 16.8% was the rejected proximity model's number. So Stage B is
  **blocked on the founder**, ship-or-tighten plus four rules, and it is the
  `DECISION ×5` item in `docs/BACKLOG.md`. The same wave closed the
  fabricated-zero precondition SPEC-0037 §E named; coaching-rate 383/1615
  (23.7%) unchanged, as an observation must leave it.]_
  _[updated the same day, 2026-08-10: **the sitting ran and Stage B SHIPPED.**
  The founder chose TIGHTEN over ship-or-park against a measured ladder, and
  `macro.gifted-space` fires on **34 of 141 matches (24.1%)** while reaching
  the reader on **26 of 145 (17.9%)** — the gap is the 7-insight cap trimming a
  context insight, and the harness now prints both because a detector's rate
  and its reach are different facts. coaching-rate 383/1615 (23.7%) unchanged.
  The sitting also produced the thing worth carrying forward: a founder
  question re-opened the parser's ceiling — `DOTA_COMBATLOG_GOLD` is its own
  entry type, so per-event gold may be on the wire after all, queued with a
  method and a referee (347 matches carry both sources).]_
  _[updated 2026-08-10, later the same day: **an acquisition wave ran** — 6 new
  matches, playback captured on 15 of 37 attempted (22 came back empty), 6
  replays parsed, all three generated tables rebuilt — and **SPEC-0032 wave E1
  shipped PARTIALLY**: the story-claim classifier over all seven classes,
  serving C3 and C7, rendered through a new `story` catalog. coaching-rate
  383/1615 → **389/1621 (24.0%)**, and the movement is playback coverage
  reaching 15 more games rather than a new teaching source — neither wave
  shipped one. **The gold thread closed NEGATIVE**: a payout cannot be tied to
  a creep kill by clock and amount, and no offset rescues it (swept ±150 s, the
  landscape is flat), so §F's order-based alignment is the route left.]_
  _[updated 2026-08-11: **SPEC-0032 wave E2 shipped** — C1, the largest claim
  class in the frozen set (3 of 12 stories are lane verdicts), now answers with
  a NUMBER instead of «цей звіт такого не міряє»: last hits against the lane
  opponent, else against the bracket, else the laning-death count, every rung
  read from the cap-independent `measuredFacts`. **coaching-rate 389/1621
  (24.0%), §1 mechanism 164 (10.1%) — unchanged**, as a presentation wave must
  leave it; the prediction was recorded before the run. Founder call worth
  carrying: the core/support gate stops the WHOLE class rather than only its
  creep-score rungs, so a support gets a sentence naming the limit instead of a
  death count that answers a different question.]_
  _[updated 2026-08-11, later the same day: **wave E3 shipped and SPEC-0032 is
  CLOSED.** C4 restates the space-creation runs and C6 states the net-worth
  swing (peak lead with its minute, and the finish) — every claim class with a
  mechanism now answers with a number, and C2/C5 stay honestly «не міряємо»
  until their own specs. **coaching-rate 389/1621 (24.0%), §1 mechanism 164
  (10.1%) — unchanged**, the third presentation wave in a row to leave it
  alone. Two things worth carrying: a pre-flight probe replaced the planned
  ten-series sum with one match-level field (the two vendor sources cover the
  same rows and agree bit for bit on 1 792 of 1 793), and the story block turned
  out to be computed OUTSIDE `composeReport`, so no offline harness had ever
  seen it — the flagship claim of the spec had never been exercised end to end
  in eval since approval.]_ The
  live options are unchanged: first external contact (friends checkpoint
  with no deploy, or the deploy + closed beta), the rest of the v2 track, or
  the M3 custom-game lab (Phase 5 trigger).
- **Standing operator duty:** `pnpm playback:capture` weekly — the vendor
  window is ~2 months and backfill is impossible (ADR-0013). **And since
  2026-08-05, `pnpm replay:acquire` weekly too** (RUNBOOK §1c) — the same
  argument, sharper: the replay window is (14, 57) days, shorter than
  playback's.

## Phase 0 — Foundation (repo + rails)

- Monorepo (pnpm + turbo), `core` / `dota-client` / `config` packages,
  `apps/web` + `apps/api` skeletons. (`packages/ui` was created with the first
  shared component — no empty shells — on 2026-07-28, when `Card` reached its
  third duplication.)
- Postgres + Drizzle; caching lives in Postgres for the MVP (ADR-0006, Redis
  deferred). CI (lint + typecheck + test). Token auth lands with spec 0001
  **v1b** (the v1a tracer slice shipped deliberately auth-less — see the spec's
  slicing note).
- Claude Code config (this `.claude/` setup) wired and verified with `/hooks`,
  `/context`, `/memory`.
- Docs scaffolding in place: `WORKFLOW.md`, `adr/` (ADR-0001), `specs/TEMPLATE`,
  `business/GO-TO-MARKET.md` — docs are the single source of truth from day one.
- **Gate:** `pnpm dev` runs web+api; a stub endpoint round-trips; CI green.

## Phase 1 — MVP (the core loop)

> **Status (2026-07-05):** slices 1 & 3 shipped as spec 0001 **v1a** — auth-less
> Steam ID entry → ranked match list → deterministic coach report. The trends
> half of slice 2 shipped as spec **0002** (period analysis: best/worst-stretch
> comparison → habit findings + development focus; STRATZ queries are now
> live-verified). **v1b shipped 2026-07-05**: bearer sessions on all data
> routes + local-LLM narrative behind the groundedness gate (template
> fallback) + the eval harness over frozen cases (`pnpm eval`; anthropic
> adapter deferred — no API budget).
>
> **Update (2026-07-12, ADR-0008 launch-first):** the order to first external
> users is SPEC-0003 (lesson gate) → deathEvents verify → SPEC-0005 §1+§3 →
> SPEC-0006 (progress) → deploy → closed beta (Phase 1.5 below). SPEC-0004
> runs cohort (a) in the background; 0005 §2/§4 and 0004 cohorts (b)/(c)
> land post-beta-start. _(0005 §2/§4 in fact landed 2026-07-27, before the
> beta start — see the update below; 0004 cohorts (b)/(c) remain P1.)_
>
> **Update (2026-07-13):** SPEC-0003 (`b971a2c`), SPEC-0005 §1+§3
> (`a4b0be7`) and SPEC-0006 progress tracking (`9023182`, `7e59554`,
> `c36bd8d`) are shipped — teaching sources plus a closed loop: reports
> persist, the next report shows follow-through on the last focus, and the
> web has a progress block. Slice 4 below is delivered; the Phase 1 gate now
> only lacks its e2e test.
>
> **Update (2026-07-14):** SPEC-0004 cohort (a) is shipped — an operator CLI
> (`pnpm corpus:ingest -- --account <steam32>`) fills the match cache in bulk,
> paced and capped so it can't trip STRATZ's unverified per-minute/hour limits,
> resumable because matches are immutable, with provenance in `corpus_labels`.
> The founder's ranked history is 1 535 games; collecting it is now a matter of
> running the tool, not of writing one. Next on the critical path (BACKLOG P0):
> growing the golden set, deploy + CI. Cohorts (b)/(c) stay P1.
>
> Caveat found while shipping 0006: the eval judge scored the SAME unchanged
> code 3.00 then 4.20 on the single frozen case — the PASS/FAIL gate can't
> separate a regression from noise until the golden set grows.
>
> **Update (2026-07-18):** SPEC-0007 language switch shipped — the product
> speaks Ukrainian by default (first beta users), English via a web toggle;
> typed formatter catalogs in core (no i18n framework), quality gates
> bilingual always, eval re-baselined in uk. The corpus was topped up to
> 1 549 games; the golden set grew 1 → 12 cases from it (candidate finder:
> `pnpm report:candidates`, 0 vendor calls) and immediately caught a real
> pre-horn-timestamp bug. The judge's noise is now measured (±1.5/case on
> identical code), so PASS/FAIL comes from the deterministic layer only and
> the judge is a reported signal. Corpus stats: the §1 rotation lesson fires
> in ~2% of games — expanding "why + what to change" coverage means new
> teaching sources (SPEC-0005 §2/§4), not looser thresholds. Next P0:
> deploy + CI.
>
> **Update (2026-07-27):** SPEC-0005 is now COMPLETE — §2 matchup cards and
> §4 cross-match death patterns shipped (`35ab5cb`, `b28711b`, `33086c5`),
> so the coverage bet above is settled with numbers: measured over the
> founder's 1 089 parsed matches, a laning lesson now fires in 112 games
> (10.3%) versus 13 (1.2%) before, and 99 of those carry hero-specific
> knowledge instead of one generic rule. §4 adds a cross-match block to the
> progress page (rotation share, modal killer position, first-death
> attribution) reading cached payloads only. Widening it further is a
> CONTENT track (more cards, P2), not new code. Next P0 is unchanged:
> deploy + CI.

Vertical slices, in order:

1. **Connect + import.** Sign in, link Steam ID, pull recent matches
   (STRATZ/OpenDota → mapped to `core` types) → list view.
2. **Stats dashboard.** Per-role/hero stats + bracket benchmarks + trends.
3. **Coach report.** Pick a match → phase-split analysis → `CoachInsight[]`
   (coaching or observation) + at most one machine-checkable focus — absent
   when nothing measurable exists (SPEC-0003; skill `coach-report`, subagent
   `replay-analyst`).
4. **Progress tracking.** Track the next-game focus across matches; show whether
   the user is improving on their chosen goal. _(Shipped 2026-07-13, SPEC-0006:
   persisted reports, focus follow-through with a ≥5-game floor, stat deltas.)_
5. **Draft trainer.** Scenario pick/ban + composition audit with bracket-aware
   scoring (skill `draft-trainer`).

- **Gate:** a new user can link account → get a real report → set a focus → see
  progress next game. The path works end-to-end since SPEC-0006 (covered by API
  integration tests); the **e2e** test over the real UI is still owed.

## Phase 1.5 — Closed beta (5–10 testers)

The first external contact (ADR-0008). Everything here is deliberately
small — the goal is feedback, not features.

- **Deploy** from `develop` (Railway/Fly + managed Postgres with PITR); CI
  (lint + typecheck + test on push) closes here — the Phase 0 leftover.
- **Minimal instrumentation:** activation (Steam ID → first report), return
  within 48h of a match, focus set/held; a feedback channel (Discord or a
  simple form link in the UI).

> **Update (2026-07-20):** minimal instrumentation shipped as SPEC-0008
> (`a334e5c`) — server-side event log + in-app feedback form (founder chose
> the in-app form over external channels) + `pnpm beta:stats` funnel. Only
> Deploy + CI remains before this phase's gate can be attempted.

> **Update (2026-08-02):** CI closed 2026-07-28 (SPEC-0010 gave it a Postgres
> service + migrate step), so the deploy is the LAST piece — and it stays
> parked by the founder (2026-07-28 behind P2, 2026-07-30 behind the tier-3
> pivot; his stated blockers: report quality + hosting cost). The recorded
> no-deploy alternative for first external contact is the ADR-0013
> friends-checkpoint (Founder queue) — its named condition has been met since
> wave 9.

- **Gate:** ≥5 external testers each complete the loop report → focus →
  progress at least once, and their feedback is collected. (Tester
  recruiting is founder work outside the BACKLOG; this gate names the
  criterion, not the tasks.)

## Phase 2 — Depth + extra features

Prioritised additions (pick by user feedback):

- **Replay auto-tagging:** flag missed last hits, deaths to repeated ganks, bad
  rotations, missed Roshan — with jump-to-timestamp. _Partially arrived early:
  SPEC-0028 (2026-07-31, wave 9) ships dead-map deaths — the player's deaths
  with zero allied observers alive and a cross-map killer approach — as the
  first assertive tier-3 detector, on captured playback instead of replays;
  SPEC-0029 (2026-08-01, wave 10) adds rotation deaths (the killer's measured
  lane dwell → departure → arrival) with named map regions; SPEC-0030
  (2026-08-01, wave 11) adds space-creation pressure runs — the flagship
  positional strength SKILL-CATALOG §5 named, delivered without the parser._
- **Decision quizzes:** ~~freeze-frames from the user's own matches ("what
  now?")~~ — shipped early as SPEC-0021 **decision freeze-frames**
  (2026-07-31, wave 8 of the tier-3 pivot): reveal-only «де були вороги?»
  on the player's laning deaths, no scoring. What remains for this phase is
  widening it past laning deaths (teamfight frames, rotation-stem captions).
- **Vision/warding review:** ward placement heatmaps and uptime. _Half
  arrived early: SPEC-0025 (2026-07-30, wave 3) ships ward timings + sentries
  in the vision line and `macro.vision-gap` (longest team-wide darkness).
  Heatmaps and per-ward uptime remain here._
- **Item-timing benchmarking:** key item timings vs bracket. _A narrower
  slice arrived early and did not survive: SPEC-0043 (2026-08-09) shipped
  TP-scroll discipline as a replay-only observation, then it was WITHDRAWN
  2026-08-10 — travel boots teleport without consuming a charge and 56/56
  zero-buyers still teleported, so purchase count does not measure TP
  possession; the detector ships silent and the route runs through
  `DOTA_COMBATLOG_ITEM` uses. Key-ITEM timing stays here — it needs a
  banked cost/components
  source and a pooling design that survives ~50–60 samples per band; probe
  factor 8 already banked the assembled-entry answer for it._
- **"Shadow a pro":** compare the user's match to a pro on the same hero.
- **Mental game:** detect tilt patterns from match _cadence_ (post-hoc), suggest
  breaks. (No clinical claims; supportive nudges only.)
- **Drill generator:** outputs a Training-Polygon / demo-mode routine or
  deep-links to the right existing custom game, tied to detected weaknesses.
- **Local replay parsing** (`services/replay-parser`, Go/manta) — **probed and
  adopted 2026-08-04 (ADR-0016, SPEC-0033)**. The probe answered the "only if"
  from ADR-0013 in both readings: manta reproduces STRATZ positions to
  P95 1.20 grid units (rule ≤18), and a parsed replay covers 100% of what it
  captured against playback's patchy ~75%. What the probe also inverted: the
  `.dem` window is **>14 and <57 days** — SHORTER than playback's ~60 — so the
  parser buys coverage at the price of a much faster capture cadence, and the
  ~56 MB file is transient by construction.
  **SHIPPED 2026-08-05 (SPEC-0037), all 15 acceptance criteria.** `pnpm
replay:acquire` is a weekly operator duty (RUNBOOK §1c): 149/149 of the first
  production corpus acquired with 0 expired, positions and creep deaths banked
  in `match_replay_derived`, and the npcId ban SPEC-0035 could not lift is now
  lifted for 101 ids by reading unit names off Valve's own combat log.
  **The first detector fed by it shipped 2026-08-06 (SPEC-0039)** — the lane
  ranged-creep duel, on denies and unit identity STRATZ does not carry. The
  remaining 🔴 creep-wave rows in `docs/SKILL-CATALOG.md` need creep
  POSITIONS, which the parser does not bank today (hero samples only), so
  they cost another extraction and another re-parse.
  **That last sentence is too strong, and `pnpm probe:lane-equilibrium`
  measured how much (2026-08-08, 0 vendor calls).** Where the WAVE stands does
  not need creep positions: a lane creep's death is a position of the wave, and
  the killer's own hero sample places it — the join `laneCreepDuel` already
  ships. Over 480 parsed matches that fills **14,313 of 14,400 possible
  (lane × minute) cells, 99.4%**, at a median of 10 events per cell. So the
  wave's POSITION is banked already; what still needs an extraction is creep
  STATE the wave's position cannot stand in for (aggro, individual creep HP,
  camp occupancy).
  The same run priced the signal honestly: equilibrium is **not** a retelling
  of cs@10 (r = 0.044 across 1,350 laners, against the duel's 0.801), and it
  does **not** predict dying in either direction — deaths sit on the base rate
  when the lane is pushed into the enemy half (16.0% against 16.2%) and 1.25×
  above it when pushed onto one's own tower, which is a correlate whose
  causality runs at least as plausibly backwards (a player who dies is not
  there to hold the wave).
- **Local-LLM hosting** (recorded intention, tier-3 pivot 2026-07-30): the
  founder is willing to fund a server able to host the narrative model when
  the time comes. ADR-0002's provider abstraction is already the code-side
  decision; this line is the ops half. **Trigger:** the deploy lands, or
  narrative quality measurably blocks the coaching-rate floor
  (`.claude/rules/analysis-quality.md`).

## Phase 3 — Teams

- Shared VOD review, role-discipline tracking, synergy/draft analysis, scrim
  notes, team goals. Multi-user permissions.

## Phase 4 — New shells (when demand is real)

- **Desktop (Tauri):** same web UI + read-only GSI listener for post-match
  capture. **Fair-play reviewer must sign off.**
- **Mobile (Expo):** reuse `core` + `ui`; review-on-the-go, dashboards, quizzes.

## Phase 5 — Custom game (separate track; purpose rewritten 2026-07-30)

- **Primary purpose now: the M3 mechanics lab** (ADR-0015 addendum) — scripted,
  repeatable verification scenarios for engine/unit-AI truths (tower aggro,
  Break interactions, timings) that today cost the founder a hand-built demo
  lobby each. Doubles as marketing: a shareable "test what you think you know"
  toy. Trigger: the M3 queue exceeds ~5 unverified claims, or shipped content
  is blocked on an M3 fact.
- The original trainer idea (adaptive last-hit/under-tower drills scored into
  progress tracking) stays secondary: only if we can beat existing trainers.
- Either way: a `dota-custom/` workshop project (Lua + Panorama), its own
  sub-project and toolchain, and the one place the fair-play invariant allows
  everything (CLAUDE.md invariant 2).

---

## Cross-cutting quality gates (every phase)

- Fair-play review on anything touching GSI/native/the client.
- `pnpm lint && pnpm test` green before merge (enforced by the Stop hook).
- Commit per task step for easy rollback.
- Keep CLAUDE.md < ~150 lines; move procedures to skills, conventions to rules.

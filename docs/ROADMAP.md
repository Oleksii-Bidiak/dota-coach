# Roadmap

Phase-gated plan. Each phase ships **vertical slices** (DB + API + UI end-to-end),
not horizontal layers, so there's something usable at every gate. Every gate has
tests (unit + integration + e2e for user-facing flows).

MVP scope (chosen): **post-match analytics + AI coach report + statistics
dashboard + progress tracking + draft trainer**, plus the extra features below.
Custom games are explicitly **out** of MVP (existing trainers cover the basics).

---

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
- **Vision/warding review:** ward placement heatmaps and uptime.
- **Item-timing benchmarking:** key item timings vs bracket.
- **"Shadow a pro":** compare the user's match to a pro on the same hero.
- **Mental game:** detect tilt patterns from match _cadence_ (post-hoc), suggest
  breaks. (No clinical claims; supportive nudges only.)
- **Drill generator:** outputs a Training-Polygon / demo-mode routine or
  deep-links to the right existing custom game, tied to detected weaknesses.
- **Local replay parsing** (`services/replay-parser`, Go/manta) **only if** we
  need data beyond STRATZ — where "beyond" reads two ways since ADR-0013's
  ratification (2026-07-30): fields STRATZ lacks, and coverage STRATZ does not
  guarantee (~75% in-window, 0% outside). Probe-first when the trigger fires:
  replay-salt/retention probe, one manta parse, exit = position diff against
  captured playback of the same match.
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

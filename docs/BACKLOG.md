# Backlog

The task queue that survives AI sessions. One home for "what's next" —
sessions pick from the top, ROADMAP holds the phase-level plan, specs hold
the contracts.

**Conventions:**

- Priorities: **P0** = next up, **P1** = after P0s, **P2** = when it hurts.
- A session picks the top unblocked task it can finish, works spec-first
  (write-spec skill for the non-trivial ones), and moves the line to Done
  with the commit hash — in the same commit as the work when practical.
- Adding/reordering is cheap: edit this file, one-line rationale in the
  commit message. Anything phase-sized goes to `ROADMAP.md` instead.

## P0 — next up

- [ ] **Persist reports** now that the LLM is in the loop (LLM output is not
      deterministic → a report becomes user data; also needed for progress
      tracking). Backup becomes mandatory (`pnpm db:backup` exists; consider
      a scheduled dump).
- [ ] **v1b live smoke (founder):** load a model in LM Studio, set
      `LLM_PROVIDER=local` + `LLM_MODEL=<name>` in `.env.local`, request a
      report end-to-end, then `pnpm eval -- --label <prompt-version>` with the
      same env. First real LLM-narrative baseline.
- [ ] **Grow the golden set to 15–20 matches** across brackets/roles
      (`pnpm --filter @dotacoach/eval freeze -- --match <id> --account <id>`,
      ≤2 STRATZ calls each; fill in each case's `knownIssues` + md).

## P1 — high value, not blocking v1b

- [ ] **UI polish pass** (founder: "UI супер сирий"): hero **names/icons**
      instead of `Hero #42` (static id→name map, committed JSON — no quota
      cost), readable dates, loading skeletons, empty states, mobile-ish
      layout. Consider extracting shared bits to `packages/ui` (rule of
      three).
- [ ] **Web component tests** (carry-over from the v1a review): SteamIdForm
      parsing, ReportView/PeriodReportView rendering, error states.
- [ ] **Role-filtered benchmarks** via STRATZ `positionIds` (ADR-0005
      follow-up; cache key gains a role dimension).
- [ ] **Honest farm benchmark**: derive cs/min from heroStats `cs`/`time`
      (same-aggregate division, not fabrication) to restore the farm
      comparison the missing gpm broke; extend `HeroBenchmark` metrics.
- [ ] **Progress tracking (Phase 1 slice 4).** Track `developmentFocus`
      across the next games ("did deaths stay ≤5?"); builds on SPEC-0002
      output. Needs persisted reports first.
- [ ] **CI on GitHub Actions**: lint + typecheck + test on push (remote
      exists; Phase 0 gate never closed).

## P2 — when it hurts / Phase 2 seeds

- [ ] **OpenDota time-series source** (probe-verified fields: `lh_t`,
      `purchase_log`, `obs_log`, `teamfights`, `lane_efficiency_pct`) →
      tier-2 detectors: item timings vs bracket, farm flatline windows,
      ward-timing quality. Needs `POST /request/{id}` + polling flow and its
      own call budget vendor key.
- [ ] **Skill catalog detectors** — work through `docs/SKILL-CATALOG.md`
      top-to-bottom as data tiers unlock.
- [ ] **New-player curriculum ("знання гри")** — SKILL-CATALOG §6 as a
      sequenced quiz/cards onboarding track (founder aim 2026-07-05: lower
      the entry barrier); static game data only, needs its own spec when
      prioritized.
- [ ] **Patch-aware benchmarks & content** — patch dimension on benchmarks
      and matchup tables + per-pool patch digest (SKILL-CATALOG proposal 6).
- [ ] **Decision quizzes** (Phase 2): freeze-frames from the user's own
      matches; the honest format when detector certainty is low.
- [ ] **Deploy pipeline** (Railway/Fly + managed Postgres with PITR) — when
      the first external tester needs a URL.
- [ ] Per-minute rate limiter with interactive-priority queueing (ADR-0007
      deferred trigger: background ingest contends with live traffic).

## Done

- [x] SPEC-0001 v1b — LLM narrative (local-only, groundedness-gated,
      template fallback) + bearer sessions + eval harness with frozen WK
      case — `6616057..d0dc30d` (2026-07-05; anthropic adapter deferred —
      no API budget)
- [x] SPEC-0001 v1a — tracer slice (Steam ID → matches → deterministic
      report) — `d06812f..ce477c6` (2026-07-04)
- [x] STRATZ live verification + `verify:live` script — `293075d`
- [x] `pnpm db:backup` + Postgres host port 5433 — `e269c1e`
- [x] SPEC-0002 period analysis (windows, factors, budget, web) —
      `89ce857..6fe7386` (2026-07-04)
- [x] Vendor call budget (ADR-0007) — `0ce8ec1`
- [x] Eval case seed: founder's WK match 8879735392 frozen + v1a baseline
      recorded (2026-07-04)
- [x] (founder, manual) `.env.local` + `.env.example` DATABASE_URL port →
      5433 — done 2026-07-05
- [x] Skill catalog expanded: laning cluster, ganks/diving, знання-гри
      entry-barrier track, patch adaptation (2026-07-05)

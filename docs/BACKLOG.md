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

- [ ] **v1b live smoke (founder):** load a model in LM Studio, set
      `LLM_PROVIDER=local` + `LLM_MODEL=<name>` in `.env.local`, request a
      report end-to-end, then `pnpm eval -- --label <prompt-version>` with the
      same env. First real LLM-narrative baseline.
- [ ] **Quality gate «урок або мовчання»** (founder decision 2026-07-05) —
      **spec written: `docs/specs/0003-lesson-or-silence-gate.md` (draft,
      awaiting founder approval)**. Report shape v2: coaching insights carry
      a complete lesson (why + concrete action + source) or downgrade to
      fact-only observations; structured machine-checkable focus; rubric
      hard-fails; golden-set pass = criterion for first external showing.
- [ ] **Dev-corpus ingestion — fill the DB during development** — **spec
      written: `docs/specs/0004-dev-corpus-ingestion.md` (draft, awaiting
      founder approval)**. `pnpm corpus:ingest` CLI, three approved cohorts
      (founder history / public batches / high-MMR etalon), sequential,
      budgeted (ADR-0007), raw-first (ADR-0006), resumable, provenance in
      `corpus_labels`.
- [ ] **Grow the golden set to 15–20 matches** across brackets/roles
      (`pnpm --filter @dotacoach/eval freeze -- --match <id> --account <id>`,
      ≤2 STRATZ calls each; fill in each case's `knownIssues` + md).
- [ ] **Persist reports + progress tracking** — **spec written:
      `docs/specs/0006-progress-tracking.md` (draft, awaiting founder
      approval)**. Immutable `reports` rows, focus follow-through
      (`computeFocusProgress`, ≥5 games before any verdict) and founder's
      stat deltas ("останні 10 vs попередні 10: медіана смертей 7 → 5") —
      sample sizes always, no causal claims. Absorbs the former separate
      "Persist reports" and P1 "Progress tracking" lines.

## P1 — high value, not blocking v1b

Teaching sources — these three feed the «урок або мовчання» gate (each turns
a bare fact into fact → why → lesson). **Spec written for all three:
`docs/specs/0005-teaching-sources.md` (draft, awaiting founder approval;
includes the cross-match death-pattern extension):**

- [ ] **Death attribution (teaching source #1).** Per-death events: killer
      hero, timestamp, likely-rotation flag — verify STRATZ death/kill event
      fields via `stratz-schema-explorer` first, else OpenDota `kills_log`
      (P2 flow). Unlocks "всі 3 смерті на лінії — від мідера, що приходив
      після 4:00", and aggregated cross-match patterns (founder's ask:
      "у 7 з 10 останніх ігор перша смерть — ротація міда; у цих іграх
      обсів до 10:00 було X проти Y") — correlate-phrased per statistical
      hygiene, never "бо не було віжена" as a cause.
- [ ] **Matchup knowledge cards + scenario quizzes (teaching source #2).**
      Static per-hero/matchup lessons attached to findings from the real
      draft of the game ("проти Zeus не стій у хвилі на низькому HP — ульт
      дістає по всій карті"); scenario quizzes as the honest low-certainty
      format. Content seed: top-30 most-played heroes at target brackets.
- [ ] **Higher-bracket comparison (teaching source #3).** Same benchmarks
      table, one bracket pair up: "Legend на цьому герої вмирає ~1.8 до
      10:00, у тебе 3" — cheap (cache already keyed by bracket), gives
      direction without inventing causes.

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

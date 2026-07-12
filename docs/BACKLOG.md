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

## P0 — next up (order per ADR-0008: 0003 → verify → 0005 §1+§3 → 0006 → deploy → beta)

- [ ] **Quality gate «урок або мовчання»** (founder decision 2026-07-05) —
      **spec: `docs/specs/0003-lesson-or-silence-gate.md` (approved
      2026-07-07)**. Report shape v2: coaching insights carry
      a complete lesson (why + concrete action + source) or downgrade to
      fact-only observations; structured machine-checkable focus; rubric
      hard-fails. Gates coaching insights, not showing (ADR-0008).
- [ ] **deathEvents verify-first probe** (≤5 calls via
      `stratz-schema-explorer`, record in `query-patterns.md`) — pulled
      forward from SPEC-0005 §1 because beta timing depends on it. If
      STRATZ lacks killer identity, the fallback (OpenDota `kills_log`,
      P2 flow) is a founder decision.
- [ ] **Teaching sources §1 + §3** — **spec:
      `docs/specs/0005-teaching-sources.md` (approved 2026-07-07)**: death
      attribution + higher-bracket comparison — the two cheap, high-value
      lesson sources. §2/§4 → P1 (ADR-0008 phasing).
- [ ] **Persist reports + progress tracking** — **spec:
      `docs/specs/0006-progress-tracking.md` (approved 2026-07-07)**.
      Immutable `reports` rows, focus follow-through
      (`computeFocusProgress`, ≥5 games before any verdict) and founder's
      stat deltas ("останні 10 vs попередні 10: медіана смертей 7 → 5") —
      sample sizes always, no causal claims.
- [ ] **Dev-corpus ingestion — cohort (a) only** — **spec:
      `docs/specs/0004-dev-corpus-ingestion.md` (approved 2026-07-07)**.
      `pnpm corpus:ingest --account` over founder history (feeds 0005
      threshold tuning + golden-set growth), sequential, budgeted
      (ADR-0007), raw-first (ADR-0006), resumable, provenance in
      `corpus_labels`. Cohorts (b)/(c) → P1 (ADR-0008 phasing).
- [ ] **Grow the golden set to ≥10 matches pre-beta** across brackets/roles
      (`pnpm --filter @dotacoach/eval freeze -- --match <id> --account <id>`,
      ≤2 STRATZ calls each; fill in each case's `knownIssues` + md). 15–20
      stays the quality goal, no longer the show blocker (ADR-0008).
- [ ] **Deploy pipeline + CI** (moved up from P2/P1 per ADR-0008):
      Railway/Fly + managed Postgres (PITR), env with STRATZ token, deploy
      from `develop`; GitHub Actions lint + typecheck + test on push
      (closes the Phase 0 gate).
- [ ] **Closed-beta instrumentation (minimal):** event log (activation,
      report viewed, focus set, return-within-48h) + feedback link in the
      UI. Small enough for a mini-spec or a trivial `events` table — decide
      at implementation.
- [ ] **Hero names/icons** (pulled from the UI-polish line): static id→name
      map, committed JSON — no quota cost; first-impression critical for
      beta testers.

## P1 — high value, not blocking closed beta

- [ ] **Teaching sources §2 + §4** — **spec:
      `docs/specs/0005-teaching-sources.md` (ADR-0008 phasing:
      post-beta-start)**: matchup knowledge cards (human-curated, seed
      top-30 most-played heroes at target brackets, 1–3 cards each;
      scenario quizzes as the honest low-certainty format) + cross-match
      death patterns ("у 7 з 10 останніх ігор перша смерть — ротація міда"
      — correlate-phrased per statistical hygiene, never "бо не було
      віжена" as a cause).
- [ ] **Dev-corpus cohorts (b) + (c)** — **spec:
      `docs/specs/0004-dev-corpus-ingestion.md`**: `--public` batches
      across brackets + `--high-mmr` etalon (ADR-0008 phasing).
- [ ] **GDPR-lite data deletion** (from SPEC-0006 non-goals): delete-my-data
      endpoint + privacy note — required before **public** beta.
- [ ] **UI polish pass, rest of it** (founder: "UI супер сирий"): readable
      dates, loading skeletons, empty states, mobile-ish layout (hero
      names/icons moved to P0). Consider extracting shared bits to
      `packages/ui` (rule of three).
- [ ] **Web component tests** (carry-over from the v1a review): SteamIdForm
      parsing, ReportView/PeriodReportView rendering, error states.
- [ ] **Role-filtered benchmarks** via STRATZ `positionIds` (ADR-0005
      follow-up; cache key gains a role dimension).
- [ ] **Honest farm benchmark**: derive cs/min from heroStats `cs`/`time`
      (same-aggregate division, not fabrication) to restore the farm
      comparison the missing gpm broke; extend `HeroBenchmark` metrics.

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
- [ ] Per-minute rate limiter with interactive-priority queueing (ADR-0007
      deferred trigger: background ingest contends with live traffic).

## Done

- [x] v1b live smoke: LM Studio qwen3.5-9b (thinking off) → web report
      with `narrativeSource: llm` → first LLM eval baseline, judge avg
      4.80/5 (`eval/results/report-v1b-qwen3_5-9b.md`) — `e20aa52`
      (2026-07-12; en route: sessions migration applied, test-gate hook
      fix `8053db9`)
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

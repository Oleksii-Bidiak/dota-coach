> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0001 — First coach report (link → import → report)

- **Status:** implemented — v1a 2026-07-04, v1b 2026-07-05. _[Reconciled
  2026-08-02: the v1b session contract below was later superseded —
  `POST /api/sessions` was REMOVED by SPEC-0014 (2026-07-28); Steam OpenID
  (SPEC-0012) is the only issuer, operator lookup via SPEC-0011.]_
- **Owner:** founder
- **Related:** ROADMAP Phase 1 (slices 1 & 3); ADR-0002 (LLM port), ADR-0003
  (grinder-first), ADR-0004 (valid-advice grounding + eval), ADR-0006 (Postgres
  cache for MVP); skills `coach-report`, `dota-domain`, `stratz-graphql`

## Slicing (agreed 2026-07): v1a first, v1b next

- **v1a (shipped):** manual Steam ID entry, **no auth** (single local user);
  deterministic findings only — insights and narrative are produced by pure
  template functions in `packages/core`. No LLM in the loop yet.
- **v1b (this slice):** bearer-token session; the LLM port (ADR-0002) phrases
  the _same_ computed findings into the narrative (local LM Studio/Ollama
  adapter first, Anthropic via config). Groundedness checks per ADR-0004 and
  the eval harness land here.
- Rationale: the tracer bullet must prove auth-less data flow end-to-end before
  we invest in session plumbing and prompt quality; findings are the product's
  substance (ADR-0004 — the LLM phrases, it never authors).

## Problem / why

The wedge user (a frustrated ranked improver, ~Archon–Divine) wants to know _why_
they lost and _what to do next_ — without paying for a human coach. This is the
aha-moment slice: link account → see a real, specific report for one of their
matches. It's the thinnest vertical tracer bullet that crosses every layer (auth
→ dota-client → core → LLM port → api → web) and proves the architecture.

## Scope

- **In:** link a Steam account; fetch the user's recent ranked matches (list);
  generate **one** coach report for a single selected match; render it.
- **Out:** progress tracking, draft trainer, drills, vision heatmaps, batch/
  multi-match analysis, desktop/GSI, payments. (All later phases.)

## Behaviour (the contract)

- **Link (v1a):** user enters their Steam account ID (32-bit account ID) by
  hand; we resolve it to a player and confirm at least one parsed ranked match
  exists.
- **Session (v1b):** _[superseded by SPEC-0014 — this endpoint no longer
  exists; the paragraph is kept as the record of the v1b slice]_
  `POST /api/sessions { steamAccountId }` issues an opaque
  bearer token bound to that account (stored server-side; Postgres when
  `DATABASE_URL` is set, in-memory fallback for dev — same pattern as the
  vendor cache). All data routes require `Authorization: Bearer <token>`
  (401 `UNAUTHORIZED` without it) and reject requests for a **different**
  `steamAccountId` than the session's (403 `FORBIDDEN`). This is session
  _plumbing_ so native clients work later — it does **not** verify Steam
  identity yet (Steam OpenID is a future slice; a solo local install has
  nothing to protect).
- **Narrative (v1b):** the deterministic analyzer stays the author — the LLM
  port only rephrases its insights + focus into the 3–5 sentence narrative.
  The payload is the report's insights **minus match context**
  (`narratableInsights` in core) — the model cannot misuse what it never
  receives. _(2026-07-28: prompt-level prohibition alone was measured too weak
  — six of twelve narratives in the judged run were rejected for weaving the
  then-live IMP headline into a causal claim, costing half the reports their
  LLM phrasing. That measurement is why withholding, not instructing, is the
  mechanism.)_ _[2026-08-12, SPEC-0051: the IMP headline this clause was
  built around no longer exists — the insight, the domain field and both
  selecting queries are removed, and nothing replaced it.]_
  Every LLM narrative passes a **groundedness gate** (pure function in
  `packages/core`): any number in the narrative must trace to the findings,
  banal filler phrases are rejected, length is bounded. _(Extended
  2026-07-27, judge-experiment find: a sentence that mentions IMP AND a
  causal connective is rejected — «IMP is a headline, never evidence»;
  number-tracing alone cannot see causality. Scoped to IMP sentences so
  legitimate lesson mechanisms keep their "why". **Retained after SPEC-0051**
  as the backstop against a model that mentions IMP without being given
  it.)_ A narrative that
  fails the gate — or any provider error/timeout — **falls back to the v1a
  template narrative** and the report ships anyway; `Report.narrativeSource`
  (`"llm" | "template"`) says which one the user got. _(Deliberate change
  from the earlier "LLM failure → typed error" line: the findings are the
  product's substance and are always available, so failing the whole report
  over phrasing would be self-inflicted downtime.)_
- **List:** user sees their N most recent ranked matches (hero, result, date,
  duration) to choose from.
- **Report request:** user selects one match → we generate a `Report`.
- **Persistence (SPEC-0006, 2026-07-13):** a served report is **user data**, not
  a derived view — the LLM narrative is non-deterministic, so regenerating must
  not silently change what the user saw. `POST /api/reports` stores every report
  it serves (`reports` table, append-only) and returns the **stored** row on a
  repeat request for the same match (cache semantics, 0 LLM calls). The optional
  `regenerate: true` re-runs the pipeline and inserts a NEW row; both remain
  readable, and the newest row wins for display. The response also carries
  `focusProgress` — follow-through on the focus set by the previous report.
- **Inputs:** `steamAccountId`, `matchId`, resolved `role` + `bracket`.
  _(Amended by SPEC-0054, 2026-08-12: the `bracket` is no longer a hard
  input. An uncalibrated player — one whose rank is not on record, which
  happens to REAL players — used to be refused with `BRACKET_UNRESOLVED`;
  the report now composes without its comparison half, states «no rank on
  record» in place of the bracket, and never substitutes a neighbouring
  bracket. `role` is still required.)_
- **Output:** a `Report` (core type): bracket+role-aware, phase-split, 4–7
  `CoachInsight[]` (≥1 strength), exactly one `nextGameFocus`. See
  `.claude/skills/coach-report/references/report-schema.md`. _(Amended by
  SPEC-0003, 2026-07-12: report shape v2 — every insight carries
  `kind: "coaching" | "observation"` (lesson or facts-only; `suggestion`
  removed), and `nextGameFocus: string` became `focus?: GameFocus` — at most
  one machine-checkable goal, absent when nothing measurable exists.)_
- **Errors / failure modes:**
  - Steam ID invalid / private profile → clear, actionable error.
  - Match not parsed yet by the data source → message + retry guidance.
  - LLM/provider failure or a narrative that fails the groundedness gate →
    report still ships with the deterministic template narrative
    (`narrativeSource: "template"`); never a partial/garbled LLM narrative.
  - Vendor rate limit (429) → graceful backoff message.
  - Benchmark unavailable → report still generates; metric comparisons are
    omitted (never fabricated), evidence stays match-local.
- **Edge cases:** unranked/Turbo match selected (reject for v1 — ranked only);
  abandoned/very short match (report notes insufficient data rather than faking
  insights); player not the local user in the match (reject).

## Acceptance criteria (testable)

- [ ] Given a valid Steam ID with ≥1 parsed ranked match, when the user links,
      then their recent ranked matches list renders within the loading budget.
- [x] Given a selected ranked match, when a report is requested, then a `Report`
      is returned with: 4–7 insights, ≥1 `severity:"strength"`, exactly one
      `nextGameFocus`, and every insight has non-empty `evidence` referencing that
      match (timestamps or a real metric). The 4-insight floor applies to fully
      parsed matches; a thin-data match returns fewer real insights plus a
      data-coverage note — it is **never** padded with invented insights.
      _(verified: `packages/core/src/analysis/analyze.test.ts`)_
      _(Amended by SPEC-0003, 2026-07-12: "exactly one `nextGameFocus`" is now
      "at most one `focus: GameFocus`" — a thin-data report with no measurable
      target honestly ships without a focus; the rest stands as verified.)_
      _(Amended 2026-07-28, founder call: the floor is **3**, not 4. SPEC-0003
      already accepted in writing that dropping insights can leave a report
      below this floor because honesty beats padding; SPEC-0009's role-aware
      minute benchmarks made it routine — an average player in an unremarkable
      game genuinely has three things worth saying, and the two frozen cases
      that now sit at three are both correct reports. Core's `MIN_INSIGHTS`
      is untouched: at 4 it still triggers the data-coverage note, which is a
      prompt to explain thinness, not a gate. `eval/rubric.ts` carries the
      gate.)_
- [x] Benchmarks compare the player to their **own bracket-pair, hero, role and
      match minute** (a Legend pos3 at 35:00 vs the Legend+Ancient pos3 pool on
      the same hero at minute 35 — per-medal granularity doesn't exist upstream,
      see the ADR-0005 addenda). A role pool under 100 games falls back to the
      all-roles series and drops the role label. _(verified: `analyzeMatch`
      rejects cross-bracket/cross-hero benchmarks; SPEC-0009 for the role and
      minute dimensions)_
- [ ] No output is framed as live/in-match guidance (fair-play assertion test on
      report text + a `fair-play-reviewer` pass).
- [x] Numbers are never fabricated: if a metric is absent from the data, the
      report omits it or states it's unavailable (test with a stripped fixture).
      _(verified: stripped-fixture tests in core and api)_
- [x] **Groundedness (per ADR-0004):** insights ARE the computed findings
      (grounded by construction); the LLM narrative passes an automated gate —
      every number it contains traces to a finding, no banned filler phrases —
      or the report falls back to the template narrative. The LLM phrases
      findings — it does not author new facts or advice. _(verified:
      `packages/core/src/llm/groundedness.test.ts` + the v1b describe block in
      `apps/api/src/routes/routes.test.ts` — pass, invented-number fallback,
      provider-failure fallback)_
- [x] **Auth (v1b):** data routes answer 401 without a bearer token, 403 for a
      token bound to a different account, 200 with the session's own account.
      _(verified: "bearer-token sessions" describe block in
      `apps/api/src/routes/routes.test.ts`)_
- [x] **Eval harness (ADR-0004 T1/T2):** `pnpm eval` runs the SAME report
      pipeline production uses (parity rule) over the frozen cases in
      `eval/cases/`, applies deterministic hard checks (schema constraints,
      groundedness, banned phrases) and an optional LLM judge, and fails on
      regression vs the previous run. Every prompt change → eval run.
      _(verified: `eval/run.ts` calls `composeReport`; baseline PASS recorded
      in `eval/results/report-v1b-baseline-template.md`)_
- [x] Findings are produced by pure functions in `packages/core` (phase split,
      benchmark deltas, event tagging) and unit-tested independently of the LLM.
      _(verified: core vitest suite, no I/O in the package)_
- [ ] Provider is swappable: the same report flow runs against the Local
      (Ollama) adapter in test and the Anthropic adapter via config (per
      ADR-0002). _(v1b)_

## Fair-play check

Post-match only. Read-only consumption of the user's own finished-match data via
STRATZ/OpenDota. No live data, no memory/automation/file-mod. Real-time GSI is not
involved in this slice.

## Data & dependencies

- **Source:** STRATZ `match(id)` + `match.players` (GPM, XPM, last hits, deaths,
  role — IMP was here until SPEC-0051 removed it), match average rank for
  `bracket`; benchmarks from bracket-filtered
  `heroStats` aggregates (ADR-0005 + its 2026-07-04 addendum: STRATZ aggregates
  by bracket PAIR and carries no per-minute gold/XP, so farm/XP comparisons
  degrade). Request only needed fields (skill `stratz-graphql`). OpenDota
  fallback is deferred past v1a. STRATZ responses are zod-validated at the edge
  in `packages/dota-client`; all field names were live-verified 2026-07-04
  (re-check anytime with `pnpm --filter @dotacoach/dota-client verify:live`).
- **Core types:** `Match`, `PlayerPerformance`, `Report`, `CoachInsight`,
  `Role`, `Bracket`; port `LlmCoach` + `verifyNarrativeGrounded` (v1b).
- **LLM providers (ADR-0002):** selected by env — `LLM_PROVIDER=none` (default;
  template narrative only) `| local` (OpenAI-compatible `LLM_BASE_URL` +
  `LLM_MODEL`, works with LM Studio and Ollama — model swaps are config-only).
  The `anthropic` adapter is **deliberately deferred** (no API budget yet;
  founder decision 2026-07-05) — the port makes it a small, isolated addition
  later. One shared prompt builder — a provider changes the transport, never
  the prompt.
- **Infra:** Postgres — raw finished-match `jsonb` cached immutably, hero
  benchmarks cached with `fetched_at` staleness (ADR-0006; Redis deferred);
  `sessions` table (v1b). `apps/api` endpoints, `apps/web` views.
- **Auth:** bearer-token session (v1b) — see Behaviour; Steam identity
  verification is out of scope.

## Non-goals / future

Multi-match trends, progress tracking against the next-game focus (now
`Report.focus` — SPEC-0006, approved), drills, draft trainer, BYOK UI,
payments. These build on this slice; don't pull them forward.

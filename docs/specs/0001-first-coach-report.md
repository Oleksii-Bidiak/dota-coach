# Spec: 0001 — First coach report (link → import → report)

- **Status:** draft
- **Owner:** founder
- **Related:** ROADMAP Phase 1 (slices 1 & 3); ADR-0002 (LLM port), ADR-0003
  (grinder-first), ADR-0004 (valid-advice grounding + eval); skills
  `coach-report`, `dota-domain`, `stratz-graphql`

## Problem / why
The wedge user (a frustrated ranked improver, ~Archon–Divine) wants to know *why*
they lost and *what to do next* — without paying for a human coach. This is the
aha-moment slice: link account → see a real, specific report for one of their
matches. It's the thinnest vertical tracer bullet that crosses every layer (auth
→ dota-client → core → LLM port → api → web) and proves the architecture.

## Scope
- **In:** link a Steam account; fetch the user's recent ranked matches (list);
  generate **one** coach report for a single selected match; render it.
- **Out:** progress tracking, draft trainer, drills, vision heatmaps, batch/
  multi-match analysis, desktop/GSI, payments. (All later phases.)

## Behaviour (the contract)
- **Link:** user authenticates and provides their Steam ID; we resolve it to a
  player and confirm at least one parsed ranked match exists.
- **List:** user sees their N most recent ranked matches (hero, result, date,
  duration) to choose from.
- **Report request:** user selects one match → we generate a `Report`.
- **Inputs:** `steamAccountId`, `matchId`, resolved `role` + `bracket`.
- **Output:** a `Report` (core type): bracket+role-aware, phase-split, 4–7
  `CoachInsight[]` (≥1 strength), exactly one `nextGameFocus`. See
  `.claude/skills/coach-report/references/report-schema.md`.
- **Errors / failure modes:**
  - Steam ID invalid / private profile → clear, actionable error.
  - Match not parsed yet by the data source → message + retry guidance.
  - LLM/provider failure → typed error; no partial/garbled report shown.
  - Vendor rate limit (429) → graceful backoff message.
- **Edge cases:** unranked/Turbo match selected (reject for v1 — ranked only);
  abandoned/very short match (report notes insufficient data rather than faking
  insights); player not the local user in the match (reject).

## Acceptance criteria (testable)
- [ ] Given a valid Steam ID with ≥1 parsed ranked match, when the user links,
      then their recent ranked matches list renders within the loading budget.
- [ ] Given a selected ranked match, when a report is requested, then a `Report`
      is returned with: 4–7 insights, ≥1 `severity:"strength"`, exactly one
      `nextGameFocus`, and every insight has non-empty `evidence` referencing that
      match (timestamps or a real metric).
- [ ] Benchmarks compare the player to their **own bracket and role** (a Legend
      carry vs other Legend carries), verified by a unit test on the benchmark fn.
- [ ] No output is framed as live/in-match guidance (fair-play assertion test on
      report text + a `fair-play-reviewer` pass).
- [ ] Numbers are never fabricated: if a metric is absent from the data, the
      report omits it or states it's unavailable (test with a stripped fixture).
- [ ] **Groundedness (per ADR-0004):** every insight maps to a computed finding
      from the deterministic analysis layer; an automated check rejects any claim
      not backed by a finding. The LLM phrases findings — it does not author new
      facts or advice.
- [ ] Findings are produced by pure functions in `packages/core` (phase split,
      benchmark deltas, event tagging) and unit-tested independently of the LLM.
- [ ] Provider is swappable: the same report flow runs against the Local
      (Ollama) adapter in test and the Anthropic adapter via config (per ADR-0002).

## Fair-play check
Post-match only. Read-only consumption of the user's own finished-match data via
STRATZ/OpenDota. No live data, no memory/automation/file-mod. Real-time GSI is not
involved in this slice.

## Data & dependencies
- **Source:** STRATZ `match(id)` + `match.players` (GPM, XPM, last hits, deaths,
  IMP, role), player `bracket`; OpenDota as fallback. Request only needed fields
  (skill `stratz-graphql` + `stratz-schema-explorer`).
- **Core types:** `Match`, `PlayerPerformance`, `Report`, `CoachInsight`, `Role`,
  `Bracket`; port `LlmCoach`.
- **Infra:** Postgres (user ↔ steamAccountId link), Redis (cache finished-match
  data hard), `apps/api` endpoints, `apps/web` views.
- **Auth:** bearer-token session; Steam ID linking flow.

## Non-goals / future
Multi-match trends, progress tracking against `nextGameFocus`, drills, draft
trainer, BYOK UI, payments. These build on this slice; don't pull them forward.

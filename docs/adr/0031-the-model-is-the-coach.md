# 0031. The model is the coach; metrics are evidence

- **Status:** accepted
- **Date:** 2026-10-15
- **Deciders:** founder

## Context

Through 2026-09 the report was produced by 17 threshold detectors, 18 episode
rules and 26 matchup cards rendered through templates, then filtered by the
lesson gate (`validateReportLessonGate`), banned-phrase lists and the
coaching-rate / mechanism-rate floor. The LLM only rephrased decided findings;
ADR-0004 and ADR-0027 forbade it from authoring claims. The output was thin
(~27% "coaching" cards, "die less"), and the founder judged the project dead in
that form: «правила коучингу просто ламають проект… це просто метрики і вони
повинні слугувати метриками, а не правилами… кінечна ціль продукту — ші
коучинг, а не дороге генерування типових речень».

## Decision

1. **The model makes the judgement.** Triage, interpretation, counterfactuals,
   analysis of allies / enemies / pairs / teams, and dialogue are the model's
   job.
2. **Computation supplies evidence.** Parser → per-second state → metrics,
   mechanics (Valve datafeed) and referees for the checkable part of a
   counterfactual. A metric returns numbers; it never decides whether to speak.
3. **Honesty rests on citation, not on gates.** Every claim cites an evidence id
   (dossier item or tool result); a pure verifier checks the ids exist and the
   numbers and times match; failing claims are cut. Uncertainty is stated as a
   hypothesis. Mechanics come from the datafeed, never from model memory.
4. **The statistics base stays and ships** as a paid layer (Dota Plus /
   Dotabuff Plus equivalent), rendering metrics without verdicts.
5. **Model choice is measured** — a blind bake-off on the founder's matches
   (local model vs 2–3 Claude models), with cost and latency per match.
6. **Coaching-rate, mechanism-rate and "covered %" are retired.** Development
   metrics are factual-error rate (target ≈ 0), blind usefulness rating, and
   cost per match.

Route: dossier + one call (v0) → agent with tools (v1) → dialogue on the match
page. Rationale and the paths considered: `docs/COACH.md`.

**Supersedes:** ADR-0004 (LLM phrases, never authors), ADR-0008 (launch show
gate), ADR-0020 (episodes → rules → composition), ADR-0027 (dialogue over a
closed intent union). ADR-0024 (`.planning/` as entry point) is withdrawn with
the GSD-heavy process. These files were deleted at the reset; their text is in
git under tag `pre-reset-2026-10-15`. ADR-0002's port and adapters stand.

## Alternatives considered

- **Keep rules, add more of them** — the eleven routes tried in 2026-08/09 died
  on their own bars; a rule decides before anyone looks at the game.
- **Fine-tune our own model** — no labelled corpus of expert analyses exists.
- **Local model only** — kept as a bake-off contestant, not assumed; a 9B model
  on 8 GB is unlikely to reason about Dota, but that is for the bake-off to say.

## Consequences

- Positive: the product can say what the founder asked for — what could have
  been done and what it would have cost, about anyone in the match.
- Negative: a per-match LLM cost appears; a confidently wrong model claim is
  the new top risk, which is why the verifier and the factual-error metric
  exist from v0.
- Follow-ups: once the coach path replaces the report, delete the lesson gate,
  `EPISODE_RULES`, `MATCHUP_CARDS`, detector templates and the banned-phrase
  lists; detectors become metric functions (`.planning/ROADMAP.md`).

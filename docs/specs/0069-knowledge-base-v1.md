# Spec: Knowledge base v1 — hero/phase rules that turn episode facts into verdicts

- **Status:** draft (direction approved at the 2026-08-15 strategic session,
  ADR-0020; this document awaits the founder's «затверджую» after the
  retelling)
- **Owner:** founder (verdicts/wording) + session (drafting/validation)
- **Related:** ADR-0020, SPEC-0068 (episode facts — the input), SPEC-0005 §2
  (matchup cards — the authoring pattern this copies), SPEC-0016 §D (no
  patch-volatile numbers in user-facing text), ADR-0015 (mechanic knowledge
  tiers), `.claude/rules/analysis-quality.md` (the ladder)

## Problem / why

An episode's facts alone answer «що». The «чому і що робити» half needs
explicit knowledge: what is good play for THIS hero in THIS phase at THIS
position. The founder's constraint, stated at the session: he is an average
player and cannot be the truth oracle — so the base's truth must be layered
(datafeed/lobby for mechanics, the Immortal etalon corpus for behavior), with
his eye on plausibility and wording only. Matchup knowledge is already the
largest живе lesson source (150 lessons); this generalises that pattern from
«enemy hero» to «your hero × phase × position».

## Scope

- In scope: the rule schema and store; the new `LessonSource` member; the
  validation probe against the etalon corpus; the v1 content batch (founder's
  hero pool + the golden-12 heroes); a glossary content type (terms like
  «спайк» explained for the ~10-games-a-week player).
- Out of scope: rendering (composition v2 consumes verdicts), rules for
  heroes outside the v1 batch, team-level rules, drafting-phase knowledge.

## Behaviour (the contract)

- **A rule** is data, not code: `{ id, heroScope (hero ids or archetype tag),
positionScope, phasePredicate (match-relative, e.g. before-own-spike),
factorPredicates (typed predicates over SPEC-0068 EpisodeFacts),
verdict (i18n REFS: why + what-to-change, rendered at display per
ADR-0011), provenance { sourceNote, patch, verifiedBy:
datafeed | demo-lobby | etalon-corpus }, status: draft | validated |
shipped }`.
- **A rule fires** only when its scopes match and every factor predicate
  evaluates on PRESENT factors — an absent factor never satisfies a
  predicate, so partial episodes get fewer (or no) verdicts, never guessed
  ones. When no rule fires, the episode renders facts + a question (the quiz
  format) downstream; that fallback is composition's job, but this contract
  guarantees silence is always available.
- **Key-item spike table**: per hero in scope, the item(s)/level that define
  the phase boundary — consumed by SPEC-0068's `phase` factor. Part of this
  spec's content, patch-named.
- **Glossary entries**: `{ term, short definition (refs), usedByRules[] }` —
  every term a rule's verdict text uses must have an entry (testable).
- **Truth layering (the founder-is-not-the-oracle rule):**
  - a MECHANICS claim inside a rule (cooldowns, interactions) must cite the
    Valve datafeed or a `docs/protocols/` demo-lobby run (ADR-0015);
  - a BEHAVIORAL rule must pass etalon validation (below) before `status:
validated`;
  - the founder's review gates wording and plausibility («чи сказав би так
    тренер»), recorded per batch like the matchup-card reviews — his
    approval cannot substitute for either layer above.
- **New `LessonSource` member** (e.g. `episode-rule`): structural, so the
  mechanism-rate can only move by rules actually shipping — the same closed-
  union honesty the metric already relies on.
- No patch-volatile numbers in user-facing verdict text (SPEC-0016 §D);
  numbers live in evidence (the episode's own facts), patch-sensitive
  knowledge lives in `provenance.patch`.

## Acceptance criteria (testable)

- [ ] Rule schema typed in `packages/core` with zod validation at load; a
      rule referencing an unknown factor, hero, or i18n ref fails CI.
- [ ] Every shipped rule has provenance and a validation record; `pnpm
    probe:episode-rules -- --list` prints all rules with status and the
      validation numbers; draft rules are listed, never silently hidden.
- [ ] Every term used by a shipped rule's verdict has a glossary entry
      (structural test).
- [ ] Firing is pure and deterministic: fixture tests per rule for fire /
      no-fire / missing-factor.
- [ ] The v1 batch covers the founder's hero pool + the golden-12 heroes;
      the batch review protocol (founder verdicts) is recorded in QUIZZES/
      Founder queue like matchup-card batches.
- [ ] `pnpm report:candidates` re-run in the wave that first SHIPS verdicts
      into reports (that is composition v2's Done entry, not this spec's —
      this spec alone must leave the floor unchanged and says so).

## Fair-play check

Post-match content over post-match facts. No live surface. Demo-lobby
verification happens in our own custom lobby (the sanctioned exception).

## Data & dependencies

SPEC-0068 `EpisodeFacts` (the only runtime input), Valve datafeed snapshot
(`data/mechanics-snapshot.json`), `docs/protocols/` for lobby-verified
claims, the Immortal etalon corpus (300 matches banked) + the account corpus
for validation denominators. Checked against `docs/DATA-VERDICTS.md`.

## Verification protocol (required)

- **Bar, pre-registered per behavioral rule:** on episodes computed over the
  etalon corpus vs the target bracket, the rule's condemned behavior must be
  measurably LESS frequent in the etalon (direction fixed in the rule before
  the numbers run; minimum cell sizes stated; a rule whose cells are too
  small stays `draft` and says so — the duel-benchmark minimum trap).
- **Control:** a scrambled rule (same predicates, hero scope shuffled within
  position) must NOT pass the same bar — the SPEC-0055 shuffle shape. A rule
  the scramble also satisfies is measuring the game, not the hero.
- **Kill rule:** a rule failing bar or control cannot reach `validated` by
  threshold adjustment — it is redrafted from knowledge or dropped; the
  failure lands in the rule's record.
- Verdicts of the validation runs land in `docs/DATA-VERDICTS.md` (batch-
  level row) in the same commit as the probe report.

## Non-goals / future

Team-level and drafting knowledge; auto-generation of rules from corpus
mining (rules come from knowledge and are validated by corpus — never mined
post-hoc, which is the metric-fishing move the hygiene rules ban); expansion
past the v1 batch by corpus hero frequency — its own content waves.

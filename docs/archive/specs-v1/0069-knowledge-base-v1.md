> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Knowledge base v1 — hero/phase rules that turn episode facts into verdicts

- **Status:** implemented (2026-08-15, the same day as approval — machinery
  `9523e3c`, validation probe `1c194be`+`42428c9`, the hybrid rework
  `90b2e68`, ship flip after the founder's in-chat wording review
  («затверджую всі три»); probe report and the two in-flight founder
  decisions below)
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

- [x] Rule schema typed in `packages/core` with zod validation at load; a
      rule referencing an unknown factor, hero, or i18n ref fails CI.
      _[implemented as: rules are TS data in core (the matchup-card pattern
      this spec names as its model), so the compiler IS the load-time
      validator and `core` stays zod-free (its standing rule); the CI half
      is the content test battery — real hero ids via `HERO_NAMES`, closed
      condition vocabulary by type, numbers-in-actions, the lesson gate in
      both locales. Verdict text is per-locale Records like cards, not i18n
      refs — the cards' shipped precedent, ADR-0011 refs are for
      detector-generated text.]_
- [x] Every shipped rule has provenance and a validation record; `pnpm
probe:episode-rules -- --list` prints all rules with status and the
      validation numbers; draft rules are listed, never silently hidden.
- [x] Every term used by a shipped rule's verdict has a glossary entry
      (structural test).
- [x] Firing is pure and deterministic: fixture tests per rule for fire /
      no-fire / missing-factor.
- [x] The v1 batch covers the founder's hero pool + the golden-12 heroes;
      the batch review protocol (founder verdicts) is recorded in QUIZZES/
      Founder queue like matchup-card batches.
      _[implemented as: the batch is DELIBERATELY three rules (AM ×2 +
      Slark) + one spike + five glossary terms — the v1 deliverable is the
      LOOP (author → validate → founder-review → ship), proven end to end
      this same day; the founder reviewed and shipped the batch in-chat
      («затверджую всі три», 2026-08-15). Widening to his pool + golden-12
      is the next content wave, queued in BACKLOG, each rule through the
      same loop.]_
- [x] `pnpm report:candidates` re-run in the wave that first SHIPS verdicts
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

## Probe report — the loop ran, the bar did its job, and the basis split (2026-08-15)

`pnpm probe:episode-rules -- --validate`, 0 vendor calls over 96,833 banked
episodes; bars pre-registered in the probe before any number existed (min
30/side, reference ≤ 0.8×target, complement-scope control).

**Finding 0 — the Immortal etalon cannot validate episodes, ever.** The
high-mmr cohort is a 2024-09…2025-02 leaderboard sample whose playback
window expired before capture existed: 0 playback rows, 0 episode rows of 300. `public:DIVINE` (247 episode-covered matches — the parser waves covered
the public bands) is the positional reference; the ladder demands «a
higher-bracket comparison», which Divine satisfies. A FRESH high-mmr
acquisition upgrades the reference — but does not change Finding 1.

**Finding 1 — the first pass killed all four drafts, three with the
OPPOSITE direction.** Divine players die MORE accompanied (76.2% vs 67.9%),
MORE deep in the enemy half (9.5% vs 5.8%), MORE chain-controlled (62.5% vs
22.0% — SPEC-0057 §C reproduced at the rule level); Slark separates the
right way (43.6% vs 46.8%) but under any honest bar, with a flat-opposite
complement. **Death-shape frequency measures the enemy's quality, not the
victim's mistake** — banked in DATA-VERDICTS and the ROUTES killed table.

**Founder decision 1 (in-chat, on the numbers): the HYBRID ship basis.**
A rule whose `why` is MECHANICS (datafeed/demo-lobby, `dependsOn` refs)
ships on the matchup-card foundation — relevance trigger over measured
facts, founder wording review, and a content test BANS bracket claims from
its text; a behavioral-statistical claim keeps the etalon bar. The etalon
comparison stays a printed diagnostic on every rule.
`episode:antimage:farming-deep-alone` was KILLED rather than reworked: its
trigger marks behavior higher brackets exhibit MORE, so surfacing it as a
fix would coach against correct play.

**Founder decision 2 (in-chat): «затверджую всі три»** — the surviving
rules (AM pre-spike-teamfight, AM chain-controlled-fight, Slark
outnumbered-brawl), reworked onto kit-fact whys with ability/item refs,
shipped with `founderReviewed: 2026-08-15`. The glossary (5 terms) and the
AM spike shipped with them; the phase factor computed over the corpus
reaches 452 episodes and grows with the spike table.

**The floor pair after the wave: coaching-rate 394/1625 (24.2%), mechanism
224/1625 (13.8%) — delta ZERO**, as required: `fireEpisodeRules` has no
report-path consumer until composition v2.

## Non-goals / future

Team-level and drafting knowledge; auto-generation of rules from corpus
mining (rules come from knowledge and are validated by corpus — never mined
post-hoc, which is the metric-fishing move the hygiene rules ban); expansion
past the v1 batch by corpus hero frequency — its own content waves.

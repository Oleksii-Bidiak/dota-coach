> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Report engages the player's story

- **Status:** the CHEAP half implemented 2026-08-01 (approved same day
  in-chat, wave 12; probe `eval/storyProbe.ts`, commit `b8e0ea4`): D1
  narrator never sees the story, D2 acknowledgment in the narrative +
  byte-exact gate strip, D3 persisted inside the stored report, D4 cap 500
  chars — all four as recommended. The expensive half (claim-confirming
  detectors) stays future work — see non-goals
- **Owner:** Oleksii
- **Related:** ADR-0004 (the LLM phrases, never authors — the rule this
  feature stress-tests), SPEC-0007 (locale), SPEC-0006 (stored reports are
  what the user saw), SPEC-0008 (event vocabulary), SPEC-0010/0013 (erasure/
  export — the story is user free text), `eval/cases/README.md`
  (`playerStory` as hypothesis, not ground truth)

## Problem / why

With `playerStory` in the judge context, the judge systematically penalizes
reports that ignore the player's own hypothesis — 3 of 4 score drops in the
first judged run (2026-07-27). The pipeline never sees a story today. The
founder's original motivation for the whole product is this exact gap: «не
розумію, чому гра йде/не йде». The cheap half ships now: the player can
SAY how the game felt, the report visibly answers with its numbers, and
nothing anywhere judges the hypothesis. The expensive half — detectors that
confirm or refute specific claims — stays future work.

## What the probe measured first (2026-08-01, pre-spec)

`eval/storyProbe.ts`: three variants × 12 frozen cases × 2 passes, local
narrator + judge (noise ±1.5/case — direction, not decimals):

- **V0 (today):** judge avg **3.53**, 1 gate kill.
- **V1 (narrator receives the story** with explicit acknowledge-don't-adopt
  rules)**: 3.59**, 2 gate kills — and disqualified on quality, not score:
  in half the narratives the model **verdicts the hypothesis** («не
  підтверджується даними», «дані підтверджують, що саме…»), including
  refuting a buyback claim the data says nothing about (8900814909) —
  authored tier-4 causality that number-tracing cannot catch. A confidently
  wrong refutation of the player's own memory is the exact trust-killer the
  analysis-quality rule names.
- **V2 (deterministic acknowledgment sentence, narrator untouched): 3.75**,
  0 gate kills, zero authorship risk by construction. Per-case: the
  engagement effect is real (8890274107: 3.10 → 5.00/4.70 both passes).
- Digit audit: 1/12 stories carries a number (the WK case's «3») — the
  `allowedNumberTokens` trap is real but small on the golden set; the cap
  below keeps it bounded.

## Scope

- In scope (the cheap half): an optional self-assessment input on the web
  report flow; the story as a field of the served/stored `Report`; a
  deterministic acknowledgment; groundedness-gate handling; eval parity
  (cases feed their `playerStory` into the pipeline).
- Out of scope: the expensive half (claim-confirming/refuting detectors —
  each claim class needs its own mechanism and spec); any detector or
  analyzer reading the story (**analysis never sees it** — it is
  presentation context, so the insight ladder stays untouched); narrator
  access to the story (D1); story editing/versioning UI.

## Behaviour (the contract)

### Input

- Web: an optional multiline input «Як тобі ця гра? (не обов'язково)» in
  the report flow, captured when the report is requested for a selected
  match. Empty/whitespace ⇒ absent.
- API: `POST /api/reports` body gains `playerStory?: string` — trimmed;
  length capped at `PLAYER_STORY_MAX_CHARS` (D4); zod-rejected above the
  cap (400, standard envelope). Absent story ⇒ the pipeline is
  byte-identical to today.
- A STORED report is served as-is with whatever story it was generated
  with (SPEC-0006 semantics). _[amended 2026-08-03 — the late-story drop
  is surfaced, closing the wave-12 review gap:_ the response is now the
  envelope `{ report, stored, storyAttached? }`. `storyAttached` is present
  only when THIS request sent a story: whether that story rides the served
  report verbatim (a re-send of the exact story the row was generated with
  counts as attached — the user sees their words; a story-less re-view
  leaves the field absent so it is never misread as a drop). On
  `storyAttached: false` the web shows one inline note (role=status, not
  an error) with a «Згенерувати заново з нотаткою» button — the regenerate
  escape hatch, wired through the web for the first time: the original
  text here claimed "regenerate resends whatever is in the input" while
  the web had NO regenerate control at all; the API flag existed since
  SPEC-0006. The web drives it as a one-shot MUTATION whose success is
  written into the read query's cache — never as query state: `regenerate`
  spends an LLM call and inserts a row, and a flag inside an
  auto-revalidated query would re-fire on window focus or a locale toggle
  with no user action (caught in review before shipping). Events are
  deliberately untouched: no new type, no payload key — a web regenerate
  lands as an ordinary `report_generated` with `stored: false`, which the
  funnel already counts honestly._]_

### Report

- `Report` gains `playerStory?: string` — the player's text verbatim,
  echoed for the UI and the judge. Persisted inside the stored report row —
  `reports` is already covered by GDPR export (SPEC-0013) and erasure
  (SPEC-0010), so the story inherits both with no schema change and no
  migration (D3).
- The narrative acknowledges the story deterministically (D2): a
  locale-owned sentence prepended to the (template or LLM) narrative —
  uk: «Твоя версія гри: „{story}“ — нижче те, що показують цифри цього
  матчу.» The acknowledgment is built in core i18n; it quotes, it never
  paraphrases, and it renders ONLY when a story is present.
- The UI shows the story block with the report (labeled as the player's own
  words), and the narrative carries the acknowledgment.

### The narrator and the gate (the two traps, resolved)

- **The narrator never receives the story** (D1, measured): the story is
  absent from `buildNarrativeMessages` input — a hypothesis the model
  cannot see is a hypothesis it cannot verdict. The wave-10 precedent
  applies verbatim: prohibiting a misuse is weaker than removing its input.
- `NarrativeRequest` gains `playerStory?: string` for GATE symmetry only:
  `verifyNarrativeGrounded` strips the byte-exact acknowledgment sentence
  (recomputed from the same core builder) before scanning, so the quoted
  story's digits and phrases can never fail the shipped narrative — and
  ONLY the exact acknowledgment is stripped, so the gate is not weakened
  for any other text.
- **Story tokens never enter `allowedNumberTokens`** — the trap this spec
  was reserved for: a player writing «мене вбили 8 разів через пінг» must
  not license the narrator's «8». Regression-tested explicitly.
- The byte-exact builder/strip pair has ONE home: `attachPlayerStory`
  builds the acknowledgment from the catalog, `stripStoryAcknowledgment`
  strips the same catalog output, and eval `hardChecks` exercises the pair
  on the served narrative. _[implemented as: `sanitizeReportLessons` runs
  BEFORE the story is attached and never sees an acknowledged narrative —
  safer than the draft wording, which claimed it applied the strip too.]_

### Events

- `report_generated` payload gains `hasStory: boolean` (SPEC-0008 vocabulary
  table updated in the same commit) — the beta funnel can see whether the
  input is used at all.

## Founder decisions (D1–D4, approved 2026-08-01 — all as recommended)

- **D1 — narrator NEVER sees the story.** V1's measured verdict-authoring
  (6/12 narratives, incl. refuting an un-measured buyback claim)
  disqualified narrator access; a hypothesis the model cannot see is one
  it cannot judge. Rejected: V1 with a verdict-word gate rule (~half the
  LLM narratives would degrade to template), both layers (3.59 < 3.75).
- **D2 — acknowledgment in the narrative, byte-exact gate strip.** The
  judge's engagement signal (3.75) was measured WITH the sentence in the
  narrative. Rejected: UI-only block (unmeasured effect).
- **D3 — persisted inside the stored report row.** GDPR export/erasure
  inherit for free, no migration; a re-viewed report replays with the
  context it was generated in (SPEC-0006).
- **D4 — cap `PLAYER_STORY_MAX_CHARS` = 500.** Fits the longest real story
  (the WK case, ~400). Rejected: 280 (the WK story would not fit), 1000.

## Acceptance criteria (testable)

- [x] Core: acknowledgment builder both locales; gate strips the byte-exact
      acknowledgment and still fails a narrative whose OTHER sentences echo
      story numbers (the «8 разів» regression test); story tokens never in
      `allowedNumberTokens`; absent story ⇒ byte-identical narrative and
      request. A paraphrased acknowledgment is NOT stripped (tested).
- [x] API route: story roundtrip (body → report.playerStory → stored row,
      replayed on a story-less re-view); cap enforced with a 400; blank
      collapses to absent; `report_generated` carries `hasStory`; the
      prompt builder stays blind to `request.playerStory` (tested).
- [x] Web: accessible-query tests — labeled optional textarea, snapshot at
      match pick rides the request, empty field sends nothing, the story
      block renders as the player's own labeled words and is absent
      otherwise.
- [x] Late-story feedback _[added 2026-08-03]_: a late story answers with
      `stored: true, storyAttached: false` and stays out of the served
      report (SPEC-0006 direction unchanged); regenerate with the story
      attaches it to a new row (`storyAttached: true`); a story-less
      re-view carries NO `storyAttached`; the web shows the drop note only
      when a typed story didn't attach, hides it on ordinary re-views, and
      its button re-requests with `regenerate` — all via accessible
      queries. _(api "drops a late story but says so"; web "surfaces the
      late-story drop and regenerates on request" + "shows no drop note on
      an ordinary story-less re-view")_
- [x] Eval: cases feed `playerStory` into `composeReport`; `pnpm eval`
      PASS 12/12 hard ok over all 12 real stories (incl. the WK story's
      digit) — judge signal 3.57, level with the wave-11 baseline; the
      controlled 2-pass probe comparison (3.75 vs 3.53) remains the
      engagement measurement.
- [x] `pnpm report:candidates` twice: coaching-rate unchanged at 23.4%
      (372/1591) — corpus matches have no stories; the analyzer never sees
      stories.
- [x] `pnpm lint && pnpm test` green (554 core / 241 api / 114 web — the
      241st pins the late-story silent drop, review 2026-08-02).

## Fair-play check

Post-match only: free text the player writes about a FINISHED match,
attached to a post-match report. No live input, no in-match advantage, no
game-client interaction.

## Data & dependencies

- No vendor calls, no new tables, no migration. `reports.report` JSON gains
  an optional field; old rows stay valid (field absent).
- Core: `Report`, `NarrativeRequest`, groundedness gate, analyze i18n
  catalog. API: reports route + service, prompt module untouched under D1.
  Web: report flow input + story block. Eval: `run.ts` case wiring.

## Non-goals / future

- The expensive half: detectors that confirm/refute story claims with
  numbers (per-claim mechanisms; the probe's V1 narratives are the measured
  warning of what shortcutting this looks like).
- Narrator access to the story (revisit only with a stronger model AND a
  verdict-word gate — both, not either).
- Story-driven detector routing («перевір мій ленінг») — a different
  feature entirely.

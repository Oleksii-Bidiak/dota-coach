> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0032 — Player-story claim engagement (the expensive half of SPEC-0018)

- **Status:** **CLOSED 2026-08-11** — all three waves shipped (E1 2026-08-10,
  E2 and E3 2026-08-11) and every acceptance criterion is ticked. C2 and C5
  remain TAGGED and unmeasured by design, each waiting on its own mechanism
  spec; that is the recorded non-goal below, not an open end.
  Originally approved — founder sitting 2026-08-03, as written, INCLUDING
  the story→class table for the 12 golden cases (the hand-labels the eval
  pin rests on). (Authored 2026-08-03, the Fable→Sonnet handoff week; every
  judgment is fixed in this text so implementation needs none.) Unblocks
  v2.4–v2.6.
- **Owner:** founder
- **Related:** SPEC-0018 (cheap half — shipped; this spec is its recorded
  non-goal), SPEC-0031 (render-at-display — the output rides it), SPEC-0024 /
  0029 / 0030 (the detectors whose numbers speak to claims), ADR-0004 (the LLM
  phrases, never authors), ADR-0011. ROADMAP: tier-3 track v2.

## Problem / why

SPEC-0018 lets the player tell their version of the game and guarantees the
report _acknowledges_ it. Nothing **engages** it: the report never puts its
numbers next to the player's claims, so the founder's original grievance is
half-answered — «я сказав, у чому була проблема, а звіт це проігнорував».

The measured danger of shortcutting this is already on record (SPEC-0018
probe, 2026-08-01): a narrator handed the story VERDICTED it in 6/12
narratives — «не підтверджується даними» about a buyback claim no detector
measured (case 8900814909). Authored tier-4 causality that number-tracing
cannot catch. So engagement must be **deterministic selection of already
computed numbers**, never generated judgment.

## Scope

- In scope: a pure, deterministic **claim classifier** (story → claim tags); a
  **per-tag evidence selector** (claim tag → the already-computed insights
  whose numbers speak to it); a `storyEngagement` block in the served report
  that JUXTAPOSES claim and numbers; the pre-registered claim taxonomy below;
  eval coverage over the 12 frozen stories.
- Out of scope: any new detector (C2/C5 below need mechanisms — each is its
  own spec change); narrator access to the story (stays closed — SPEC-0018
  non-goals: reopen only with a stronger model AND a verdict-word gate, both);
  story-driven detector routing («перевір мій ленінг» — a different feature);
  any change to what the analyzer sees.

## Design invariants (each inherited, none renegotiated here)

1. **Analysis never sees the story** (SPEC-0018 §Scope). The classifier and
   selector run at the presentation seam, after `composeReport`, on outputs
   the analyzer already produced. The insight ladder is untouched.
2. **No verdict vocabulary, ever.** The block never says
   підтверджується/спростовується/насправді/помиляєшся or synonyms — it
   places numbers next to the claim and stops. The numbers ARE the verdict;
   prose verdicts are the V1 failure mode. Machine-enforced (AC below), same
   posture as the IMP `causal-imp` gate.
3. **Precision over recall.** A wrong tag manufactures a wrong juxtaposition —
   worse than silence. The classifier fires only on unambiguous markers;
   an untagged story degrades to today's behaviour (V2 acknowledgment) with
   zero loss. Silence beats guessing (analysis-quality rule).
4. **The LLM phrases, never authors** (ADR-0004): the block is
   template-rendered from the SPEC-0031 `story` catalog by DIRECT lookup —
   locale-neutral args, no `RenderRef`, because these strings take no args a
   ref could carry and a ref would hold a key and nothing else. See the `story`
   entry in `domain/renderRef.ts`, which names this by hand precisely because
   three comments once claimed the ref path was in use and it never was; this
   sentence was the fourth. The narrator never receives the block.
5. **Story numbers never enter `allowedNumberTokens`** (SPEC-0018, «The
   narrator and the gate (the two traps, resolved)» — regression-tested
   there; this spec adds no path around it).

## The pre-registered claim taxonomy (N=12 founder stories, 2026-08-03)

Derived from every `playerStory` in the golden set — the only story corpus
that exists (match corpus carries none; stories are user input). Adding,
merging or re-scoping a class is a **spec change in the same commit** — no
post-hoc taxonomy fishing, same rule as SPEC-0002 factors.

| Class                           | Claim shape (markers are examples, the code lists them exhaustively)                | Evidence that speaks to it (already computed)                                                                                                        | Golden stories                                                                 |
| ------------------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **C1 lane-verdict**             | «лінія неграбельна», «слабше стояли лінію», «задомінував (лінію/мід)»               | SPEC-0024 lane-opponent CS diff + laning deaths + cs@10 vs bracket                                                                                   | 8714787112, 8901170402, 8898385147                                             |
| **C2 deaths-as-trades**         | «я розмінююсь», «зловили — вбили»                                                   | none yet — needs a trade mechanism (death ↔ nearby team gain). **Tagged but unmeasured**                                                             | 8215687652, 8901261840                                                         |
| **C3 gank-negative**            | «проблема не в ґанках» and other rotation mentions                                  | SPEC-0029 rotation-death count + isolation evidence                                                                                                  | 8890274107                                                                     |
| **C4 self-strategy / space**    | «спліт-пушив», «відтягував увагу», «нав'язував гру»                                 | SPEC-0030 space-creation runs (fires twice on the WK case — the flagship confirmable claim)                                                          | 8879735392                                                                     |
| **C5 event-claims**             | «лишились без байбека», «вмирали на хайграунді»                                     | tier-3 playback only (buybackEvents, death positions vs regions). **Tagged but unmeasured** until a mechanism spec; playback coverage caveat applies | 8900814909                                                                     |
| **C6 closeness / не дотиснули** | «близька гра», «не змогли дотиснути»                                                | net-worth-per-minute team diff (cached since SPEC-0022; needs only selection, no new fetch)                                                          | 8900951296                                                                     |
| **C7 unmeasurable**             | opponent skill («сильніші/слабші суперники»), internet, драфт, «не знав, що робити» | none by construction — the block says, in one honest template sentence, that this claim is not measurable from match data                            | 8576582862, 8842816425, 8865035960, 8890274107 (partial), 8898385147 (partial) |

A story may carry several tags (8890274107 = C3 + C7). Classes C2 and C5
ship TAGGED from day one but render as C7-style «не міряємо цього поки»
until their mechanism specs exist — an honest gap named in the output, never
a fabricated number.

## Behaviour (the contract)

- **Inputs:** the served report structure (SPEC-0031) including its insights;
  the analyzer's cap-independent `Report.measuredFacts`; the viewer's `role`
  (required — C1's answer depends on it and a default would be a guess); the
  stored `playerStory` (≤500 chars, uk free text). No vendor calls, no DB reads
  beyond what serving already does.
- **Processing:** `classifyStoryClaims(story): ClaimTag[]` — pure, exhaustive
  marker lists per class, lowercased substring/lemma matching, deterministic;
  `selectClaimEvidence({ tags, insights, role, measuredFacts })` — pure
  selection of already-measured numbers per the table above, never computation.
- **Output:** the served report gains optional
  `storyEngagement: { heading?, claims: [{ tag, insightId?, fact?, note?, text? }] }`
  — a short block under the story acknowledgment: the selected number restated,
  then nothing. `fact` is a DISCRIMINATED union (`rotation-deaths`,
  `lane-cs-vs-opponent`, `lane-cs-vs-bracket`, `laning-deaths`), each variant
  carrying the locale-neutral arguments of its own sentence; `insightId` links
  the insight that also carries the number, when it survived the display cap;
  `note` names why there is no number and has three values (below). `heading`
  and `text` are rendered at display and stripped from the stored row, so a
  locale switch rebuilds them without a regenerate.
  `renderStoryEngagement` returns `undefined` when NO claim in the row can be
  phrased — a claim this version cannot interpret is dropped rather than given a
  default sentence, because a stored row is a shape from whenever it was written.
  _[The block carries no per-claim QUOTE, though the paragraph above once
  promised one: SPEC-0018's acknowledgment quotes the whole story directly
  above it, so nothing is lost while a story carries one claim. Named in wave
  E1 rather than left implied.]_
- **Errors / failure modes:** no story ⇒ no block (field absent). Story with
  zero tags ⇒ no block — today's behaviour exactly. A tag whose evidence
  insight did not fire in this match ⇒ the block states the number that WAS
  computed (e.g. «ротаційних смертей у цій грі: 0») when the detector ran and
  was silent, or the C7 sentence when data coverage excluded it — the two are
  distinguished, because «0» and «не виміряно» are different facts.
  _[wave E2 — the vocabulary of «no number» grew from two values to THREE, and
  that is a contract change rather than an implementation detail. `not-measured`
  = no mechanism exists for the class at all; `not-covered` = a mechanism exists
  and this match lacks its data, and the sentence NAMES which data (playback for
  C3, the match's own lane numbers for C1 — one sentence covering both would be
  wrong about one of them); `not-applicable` = mechanism and data both exist and
  the player's ROLE excludes the comparison. The third value was added rather
  than folded into `not-measured`, because «this report does not measure that»
  is false about a thing three detectors measure: a sentence that stays
  literally true inside a wrong frame is the defect class that cost this repo
  the TP-discipline finding two days earlier.]_
- **Edge cases:** multiple tags render in taxonomy order, capped at
  `MAX_ENGAGED_CLAIMS = 2` (the story is ≤500 chars; more than two
  juxtapositions turns engagement into a lecture — cap pre-registered here);
  a story re-sent on regenerate re-classifies identically (determinism);
  locale switching re-renders the block from refs (SPEC-0031 — no stored
  prose).

## Implementation waves (each Sonnet-sized, strictly in order)

1. **Wave E1:** classifier + taxonomy + `storyEngagement` structure + C7 +
   C3 (single existing number). Eval: `expect.claimTags` added to case.json.
2. **Wave E2:** C1 lane-verdict (three existing evidence sources). **SHIPPED
   2026-08-11** — see the wave section below.
3. **Wave E3:** C4 space + C6 closeness (closeness = the one new pure
   computation). **SHIPPED 2026-08-11** — see the wave section below.
   _[The parenthesis above said «max |team networth diff| over minutes». That
   is not what shipped: the absolute maximum conflates «we led» with «they
   led», so it cannot answer «не дотиснули» at all. The founder chose the
   viewer team's PEAK LEAD with its minute plus the FINAL lead — two numbers
   that define the claim together.]_
4. C2 and C5 wait for their own mechanism specs — listed in non-goals.

## Wave E1 — SHIPPED 2026-08-10, and what it does NOT yet close

`packages/core/src/analysis/storyClaims.ts` (classifier + selector + the
COMPLETE C1–C7 marker table, per the wave boundary the BACKLOG fixed),
`packages/core/src/i18n/story.ts` + the `story` catalog registered in
`domain/renderRef.ts` and `analysis/render.ts`, `Report.storyEngagement`, and
computation at the presentation seam in `apps/api/src/services/reportService.ts`.
The classifier reproduces all 12 hand-labels exactly; a route test proves the
block reaches the served report, because in this repo a unit test has twice
failed to prove wiring.

_[implemented as, and each of these is a gap rather than a decision:_

- _CLOSED same day: `expect.claimTags` is written into all 12 story-carrying
  case files and `eval/claimTags.test.ts` reads THEM — AC1 named the case
  files, so the pin now lives where it can only be satisfied by the
  classifier. It sits in `eval` rather than `core` because core may not touch
  `node:fs`, and the core test dropped its duplicate table so there are not
  two places to "fix" a failing classifier;_
- _CLOSED same day: the block renders. `renderStoryEngagement` is the only
  place it becomes prose, the stored row keeps tags and notes with every
  sentence stripped, and `renderStructuredReport` rebuilds the text per
  locale — so a language switch needs no regenerate, pinned both ways;_
- _`selectClaimEvidence` takes `playbackCovered` as an explicit input rather
  than deriving it from the report. The served `Report` has no coverage field
  — coverage lives in a note INSIGHT — and this spec requires «0» and
  «не виміряно» to stay different sentences, so the caller passes the fact it
  already has. **The measured zero the spec names («ротаційних смертей у цій
  грі: 0») is NOT shipped, and code-reviewer is why**: `report.insights` is
  already capped at seven and a single rotation death is a `minor`, the first
  thing trimmed — so «covered, no insight» cannot be told from «fired and did
  not fit», and saying «таких не було» would be a false, specific zero. The
  claim is DROPPED instead (silence beats guessing), and the zero returns when
  the pre-cap fact is threaded to this seam;_
- _**AC4 CLOSED 2026-08-10 by founder decision: the block STATES the count.**
  The alternative was to point at the insight and say nothing, which is what
  shipped first; he chose repetition. Two copies of one number are accepted
  because both read the same computed `ctx.rotationDeaths` array and therefore
  cannot drift — unlike a restatement that re-derives._
  _This forced the honest fix underneath it: the count comes from a new
  `Report.measuredFacts`, published by the analyzer and independent of the
  display cap. Reading it off `insights` — which is trimmed to seven, minors
  first — is what once made the block report a zero that was false. So the
  measured zero the spec named IS shipped, and it is a real zero;_
- _the block carries NO per-claim quote. The spec asks for the claim quoted
  verbatim; SPEC-0018's acknowledgment already quotes the whole story above
  it, so nothing is lost while a story carries one claim — with two, the
  reader cannot tell which sentence each line answers. The unused
  `claimQuote` template was deleted rather than left looking like the gap was
  covered;_
- _the shipped shape is `{ heading?, claims: [{ tag, insightId?, note?, text? }] }`
  while §Behaviour above still describes `{ tag, quote, evidenceRefs, note? }`.
  `evidenceRefs` collapsed to a single `insightId` because the block caps at
  two claims and no class selects more than one insight; `heading` is rendered
  copy rather than structure, and is stripped from the stored row._]_

## Wave E2 — SHIPPED 2026-08-11: C1 answers with a number

`engageLaneVerdict` in `storyClaims.ts`, four templates in `i18n/story.ts`, and
the three lane facts in `Report.measuredFacts`. No new detector, no new
threshold, no vendor call — the wave is entirely about SAYING what three
detectors already measured.

**The ladder — one number, in the order ADR-0014 argues for.** Last hits
against the LANE OPPONENT (same game, same patch) → else last hits against the
BRACKET average → else the LANING-DEATH count. Each rung reads
`measuredFacts`, never `insights`, which is the point: `laneCsDiff` is silent
under a 15-creep gap, `laningLastHits` inside the benchmark band and
`laningDeaths` at exactly one death, and not one of those three silences is a
fact about the lane. The insight is still LINKED when it survived the display
cap, so the reader can find the fuller version.

Only ONE number is stated. The block caps at two CLAIMS precisely so it does
not become a lecture, and three numbers on one line would restore what the cap
removes.

**Founder decisions taken at planning, 2026-08-11, all three as recommended:**

1. **The role gate stops the WHOLE class, not just the two creep-score rungs.**
   C1 is a verdict about who won the lane; a support's death count answers a
   different question, and putting it beside «вороги слабше стояли лінію» is
   the wrong juxtaposition design invariant 3 exists against. Consequence, named
   rather than discovered later: golden case **8901170402** (Jakiro pos5) renders
   the `not-applicable` sentence instead of «смертей на лінії: 1». The other two
   C1 stories are pos1 (8714787112) and pos3 (8898385147) and are untouched.
2. **A third note value** — see the `_[wave E2]_` note in §Behaviour.
3. **The SPEC-0039 ranged-creep duel does NOT join as a fourth source.** It is
   the strongest lane comparison this repo has, and it is still out: the
   evidence table above is pre-registered, adding a source is a spec change, it
   reaches 9.3% of reports, and it is core-vs-core too — so it would not close
   the case that motivated the question. Recorded as a non-goal with its reason,
   not left as a silent omission.

_[implemented as, and each of these is a departure worth naming:_

- _`EngagedClaim.count` became a DISCRIMINATED `fact`. With C1 and C3 both
  carrying numbers, a bare `count` cannot say which sentence to render, and the
  render dispatched on exactly that. Each variant carries the locale-neutral
  arguments of its own sentence — the opponent as a `heroId`, because a hero
  NAME is already a rendering;_
- _`renderStoryEngagement` now returns `undefined` when nothing can be phrased,
  and DROPS a claim it cannot interpret instead of defaulting it. A stored row
  is a shape from whenever it was written, and rendering an unreadable one as
  «this report does not measure that» would be a lie about a match we did
  measure. This also covers the E1 rows written hours earlier, whose `count`
  field this wave replaced;_
- _`selectClaimEvidence` takes `role` as a REQUIRED input. Optional-with-a-default
  would be this seam guessing, which is the one thing the module exists not to
  do;_
- _`measuredFacts` is SERVER-SIDE only: `outwardShape` in `reportService`
  removes it from the API response, the way `refs` are removed. It carries
  numbers that did not survive the 7-insight cap, and that cap is a product
  decision about what a reader is shown — so the pre-cap set is not something to
  hand a renderer. The spec asks for `storyEngagement` on the served report and
  never for these, so the outward shape is what it was before this wave plus the
  one field the wave set out to change. It stays in the stored row and in the
  GDPR export, which ships what we HOLD rather than what we displayed;_
- _`measuredFacts` is now PERSISTED in the v2 structure (jsonb, no migration).
  Not planned, and the round-trip test found it: without it a re-viewed report
  answered differently from the first view — the same inconsistency SPEC-0031
  removed for language. It is locale-neutral numbers, so it needs no rendering;_
- _the verdict-vocabulary sweep became EXHAUSTIVE over `StoryMessages` instead
  of a hand-list of three keys. This wave added four templates; a hand-list is a
  promise that silently stops covering the thing it names the moment someone
  adds a fifth, and this AC has already been caught being prose once._]_

**A named gap rather than a hidden one: rung 2's sentence does not frame its
pool.** The block says «63 — середнє у твоєму бракеті», while the detector's own
evidence says «vs ~63 for the Legend+Ancient pool on this hero (all roles,
n=4000, −49%)» — the pool, whether it is role-filtered, and the sample. Both
numbers are the same number and neither sentence is false, but the block's is
thinner, and it stands alone exactly when the insight lost its slot to the
display cap. Kept as shipped for the reason §Behaviour gives — the block
restates the selected numbers «then nothing», and a claim line that grows a
methods clause stops being a juxtaposition — and recorded here so the choice is
visible if a reader ever mistakes the thin sentence for the whole comparison.
Rung 1 does not have this problem: a lane opponent needs no pool.

## Wave E3 — SHIPPED 2026-08-11: C4, C6, and the spec closes

`engageSpace` and `engageCloseness` in `storyClaims.ts`, four templates in
`i18n/story.ts`, `Match.radiantNetworthLeads` mapped in `dota-client`, and one
new pure finder `packages/core/src/analysis/networthSwing.ts`. C6 is the only
class in the taxonomy whose number no detector computes, which is why it is the
only wave that added a computation rather than only a selection.

**The probe rewrote this wave's design before it was written** — full report
appended at the end of this spec. The plan mapped `networthPerMinute` onto ten
players and summed the teams; the two vendor fields cover the same rows, so the
source is `radiantNetworthLeads` (one match-level field, already the signed
lead) and the per-player series stays a cross-check that does not ship. That is
SPEC-0042 constraint (a) — two sources for one feature is a defect — applied
before it could be violated rather than after.

**C4** states the run count and the total enemy-attention seconds. The count
answers «нав'язував гру»; the seconds are «відтягував увагу» measured directly
rather than intent inferred, which is SPEC-0030's own honesty rule. The
per-run line already exists in the insight beside it, so the block aggregates
instead of repeating. On the flagship case 8879735392 it renders «Ти сам тримав
лінію 2 рази; вороги провели там 109 секунд.»

**C6** states the viewer team's peak lead with its minute AND the final lead.
Both, because the peak alone does not say whether the game was close and the
finish alone does not say whether it ever was. A team that never led gets a
sentence saying so instead of a lead of zero, and the peak reports the FIRST
minute of a plateau — a lead held for ten minutes turned at its start.

**Absence rules, which is where this class of feature lies if it is going to.**
C4: nothing to judge ⇒ `not-covered`; a judged empty result ⇒ a measured zero.
Collapsing those would tell a player they created no space in a match nobody
looked at. C6: no series ⇒ `not-covered` on ~39% of matches, never a level game.

**And that rule was written before the code obeyed it** — see the last bullet
below. The absence of playback was handled; the finder's own «I read this and
could not judge it» was not, and it wore the same `[]` as a measured zero.

_[implemented as:_

- _**the seam MOVED from `generateReport` into `composeReport`.** It was found
  by writing AC3, not by running it: every offline harness composes reports
  directly, so none of them ever saw the block, and the acceptance test would
  have had to re-derive the seam by hand — the SPEC-0043 §D divergence exactly.
  Both paths now share one implementation;_
- _the eval harness had never loaded the captured `*.playback.json` fixtures,
  so every tier-3 finder was silent in eval and this spec's flagship claim had
  never been exercised end to end. `eval/storyEngagement.test.ts` loads them;_
- _**C6 carries no `insightId`** — no detector reads the net-worth curve, so
  the block is the only place the number is said. Honest state, not a gap;_
- _gold is rounded to the hundred and the minute prints as a clock. A
  minute-resolution series does not justify the last two digits, and Ukrainian
  ordinals for «хвилина» decline (1-ша, 2-га, 3-тя) so a generated «43-й» would
  be wrong as often as right;_
- _the note dispatch became a TABLE keyed by (tag, note). `not-covered` names
  WHAT is missing and is therefore per-class — playback for C3 and C4, lane
  numbers for C1, the vendor's curve for C6 — and four classes was the point
  the if-chain became the third copy of «resolve a sentence by tag». An
  unmapped pair still drops the claim;_
- _**the stored row shape did NOT change.** E2 changed it the day before, and
  E2's own rule drops a claim this version cannot read — so two shape changes
  in two days would have quietly emptied the block in every report stored in
  between;_
- _**the absence rule above was written before the code obeyed it, and review
  caught the difference.** `findSpaceCreationRuns` folded FIVE «cannot judge»
  paths — a lobby that is not ten players, the viewer without positions, the
  viewer without `csEvents`, any player without positions, any player with
  missing death data — into the same `[]` it returns for «judged, nothing
  qualified». Harmless while the only consumer was a detector, which is silent
  either way; a false statement the moment C4 turned `[]` into a measured zero.
  **Measured on the corpus after the fix: 4 of 160 playback-covered matches
  (40 of 1 600 viewer slots, 2.5%) are unjudgeable by that finder** and now
  render `not-covered` instead of «you never held a lane alone».
  `findRotationDeaths` carried the same shape for C3, shipped in E1 — 0 slots
  today, and the guard stays because `mapStratzPlayback` nulls a whole player
  past the vendor window, so the population is not fixed. Both finders now
  return `undefined` for a match they could not read; the coaching-rate is
  unchanged, because detectors were already silent on both answers._]_

## Acceptance criteria (testable)

- [x] Given the 12 frozen stories, when the classifier runs, then the tags
      equal each case's hand-labeled `expect.claimTags` exactly (precision
      pin; labels authored with this spec, founder-reviewed at approval).
      _Closed by wave E1 (`eval/claimTags.test.ts` reads the case files); the
      box was left unticked by mistake and is ticked here rather than in a
      commit of its own._
- [x] Given a story with no unambiguous marker, when classified, then zero
      tags and the served report is byte-identical to pre-0032 output.
      _Closed by wave E3 in `eval/storyEngagement.test.ts`: the unmarked story
      adds no block, and the report equals the story-less one field for field._
- [x] Given the WK case 8879735392, when served, then `storyEngagement`
      carries C4 with the space-creation run numbers already in the report —
      and no verdict word (the banned list asserted the way fair-play wording
      tests assert). _Closed by wave E3. The assertion is on the REAL frozen
      payload plus its captured playback, which the previous eval harness never
      loaded — without it every tier-3 finder is silent and the flagship claim
      cannot be tested at all. The run numbers are asserted as present and
      non-zero rather than pinned to values, because a re-capture may
      legitimately move them and the criterion is about engagement, not about
      a frozen count._
- [x] Given case 8890274107 («не в ґанках»), when served, then the C3 line
      restates the rotation-death count from THIS match, and the C7 sentence
      covers «сильніші противники і драфт». _Closed by wave E3's docs review,
      2026-08-11: E1 ticked this box on `claimTags.test.ts`, which pins the
      TAGS and not one rendered number — the criterion is about the number.
      The assertion now composes the real payload WITH its captured playback
      and requires `note` to be absent, so a harness that walks past the
      fixture fails here instead of passing as `not-covered`. It also asserts
      the printed count equals `measuredFacts.rotationDeaths` — restating the
      analyzer's number is the criterion; recomputing one would satisfy the
      words and miss the point._
- [x] Given case 8900814909 (buyback claim), when served, then the block
      contains the C5 «не міряємо» sentence and NO buyback judgment — the
      exact V1 failure, now a pinned regression. _Closed by wave E3; the sweep
      covers the narrative as well as the block, since the measured V1 failure
      happened in the narrative._
- [x] Given any served report, when the narrator prompt is built, then the
      story and the engagement block are absent from it (existing D1 pin
      extended). _Closed by wave E3 with a route test that captures the
      request the narrator actually received. It pins the ORDER rather than a
      rule: `composeReport` phrases the narrative BEFORE the block exists, so
      there is nothing to leak — and the test is non-vacuous because it also
      asserts the block did render on that same report._
- [x] Given a mutation that adds a verdict word to any engagement template,
      then a test fails (banned-vocabulary sweep over the catalog keys this
      spec adds). _Wave E2 made the sweep exhaustive over `StoryMessages`
      rather than a hand-list, so the criterion now holds for templates nobody
      has written yet._
- [x] `pnpm report:candidates` coaching-rate unchanged — presentation
      context, not a teaching source (stated delta in the Done entry).
      _Measured after wave E2, 0 vendor calls: **389/1621 (24.0%), §1 mechanism
      164 (10.1%)** — identical to the E1 run. The prediction was recorded
      before the run, because a metric that moves on a presentation wave is a
      bug and «unchanged» has to be falsifiable to mean anything._

## Fair-play check

Green. Post-match presentation over already-cached data; no live component,
no GSI, no vendor calls at request time beyond what serving already does.
Engagement never advises during a match — it re-reads a finished one.

## Data & dependencies

Core: new pure module `packages/core/src/analysis/storyClaims.ts` (classifier

- selector + taxonomy constants); SPEC-0031 catalog keys for the block's
  templates (en/uk); `Report.measuredFacts`, published by the analyzer
  independently of the 7-insight display cap and persisted in the v2 structure
  (jsonb — no migration), because a re-viewed report must not answer differently
  from the first view. API: `storyEngagement` computed at serve time in
  `reportService`, which also strips `measuredFacts` from the outward response
  (`outwardShape`) — those are pre-cap numbers, and the cap is a decision about
  what a reader is shown. The stored row and the GDPR export keep them
  (SPEC-0013 exports for Art. 15 completeness, not as a mirror of the display).
  Eval: `expect.claimTags` in case.json + the verdict-word sweep, which is
  exhaustive over `StoryMessages` rather than a hand-list of keys. No new vendor
  fields; C6 reads `networthPerMinute` already cached by SPEC-0022.

## Non-goals / future

C2 trade mechanism (death ↔ team gain window) — own spec. C5 event-claim
mechanisms (buyback state at last fight, highground death positions) — own
spec, tier-3-gated, playback-coverage-capped. Narrator story access — closed
(SPEC-0018 non-goals, both conditions). Story-driven detector routing — a
different feature. Classifier growth beyond N=12 taxonomy — re-derive when
beta stories exist (`hasStory` events are already counted; revisit at ≥50
real stories).

## Probe report — the net-worth series, before wave E3 (2026-08-11)

`pnpm probe:networth`, **0 vendor calls**, 2 958 cached matches. Run before a
line of E3 code, because C6 is the only claim class whose evidence no detector
computes, and the field it needs is requested by our query and mapped nowhere —
so its coverage was an assumption, not a fact.

**It changed the design.** The plan was to map `networthPerMinute` onto
`PlayerPerformance` and sum the two teams. The measurement says the two vendor
fields cover **the same matches**, so the ten-series sum buys nothing and costs
an all-ten rule, a summation and a derived offset. **The source is
`radiantNetworthLeads`** — one match-level field, already the signed lead.
`networthPerMinute` stays a cross-check in this probe and does NOT ship, which
is the founder's SPEC-0042 constraint (a) applied before it could be violated:
two sources for one feature is a defect, not a workaround.

| Cohort   | Matches | All ten `networthPerMinute` | `radiantNetworthLeads` |
| -------- | ------- | --------------------------- | ---------------------- |
| account  | 1 621   | 1 142 (70.5%)               | 1 143 (70.5%)          |
| high-mmr | 300     | 300 (100%)                  | 300 (100%)             |
| public   | 1 037   | 351 (33.8%)                 | 351 (33.8%)            |

**So C6 states a number on ~60.6% of cached matches and stays honestly silent
on the rest** — 70.5% of the founder's own, 100% of the etalon, 33.8% of the
public draw. That is the reach, and the Done entry quotes it rather than the
flattering row.

**Both shape assumptions held, and one of them would have been a silent
disaster.** `networthPerMinute` carries LEVELS, not increments: 1 793 matches
pass the check and **0** look like increments. The tempting analogy is
`lastHitsPerMinute`, which IS increments and gets cumulated in `map.ts` — and
following it would have turned every net-worth curve into a meaningless running
total that no test without a real payload would catch. The **+1 offset** between
the two series is likewise universal (1 793 of 1 793), not a quirk of the frozen
case, so `nw[t] ↔ leads[t + 1]` and `leads` is indexed by minute.

**The two sources agree EXACTLY on 1 792 of 1 793 — bit for bit.** One match
(`6470079088`) differs by 7 067 gold at its worst minute; it is structurally
ordinary (28:00, ten players, all series present), so this is the vendor's own
two views disagreeing once rather than a shape we misread. **Consequence: the
shipped mapping needs NO reconciliation guard**, and that is a measured claim
rather than a hope — unlike `lastHitsByMinute`, which earned its guard by
reconciling on only 75 of 120. An empty or absent array is still treated as
absent; that is a shape check, not a threshold.

**Scale, so the copy is written against a distribution rather than one case**
(n = 1 794, and read it for what it is — the largest gap in EITHER direction,
not the viewer team's own peak lead, which needs a viewer this probe has not
picked): peak |gap| p10 14 334 · p50 25 094 · p90 36 436; final |gap| p10
10 022 · p50 24 146 · p90 36 237. **Most games are not close**, so C6 will more
often sit awkwardly beside «була близька гра» than confirm it — which is the
product working, not a defect. The frozen case is the other kind and worth
keeping in view: `8900951296` peaked at **+11 241 for the player's team at
minute 43** and ended **−14 521**, so there the claim is not just true, it is
localised.

# Spec: 0032 — Player-story claim engagement (the expensive half of SPEC-0018)

- **Status:** approved — founder sitting 2026-08-03, as written, INCLUDING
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
   template-rendered through the SPEC-0031 catalog (render refs +
   locale-neutral args). The narrator never receives it.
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

- **Inputs:** the served report structure (SPEC-0031) including its insights
  and their evidence args; the stored `playerStory` (≤500 chars, uk free
  text). No vendor calls, no DB reads beyond what serving already does.
- **Processing:** `classifyStoryClaims(story): ClaimTag[]` — pure, exhaustive
  marker lists per class, lowercased substring/lemma matching, deterministic;
  `selectClaimEvidence(tags, report): StoryEngagement` — pure selection of
  existing insight refs + their numeric args per the table above.
- **Output:** the served report gains optional
  `storyEngagement: { claims: [{ tag, quote, evidenceRefs, note? }] }` —
  rendered (per SPEC-0031) as a short block under the story acknowledgment:
  the claim quoted verbatim (player's own words, never paraphrased), then the
  selected numbers restated, then nothing. C7/unmeasured render one template
  sentence naming the limit.
- **Errors / failure modes:** no story ⇒ no block (field absent). Story with
  zero tags ⇒ no block — today's behaviour exactly. A tag whose evidence
  insight did not fire in this match ⇒ the block states the number that WAS
  computed (e.g. «ротаційних смертей у цій грі: 0») when the detector ran and
  was silent, or the C7 sentence when data coverage excluded it — the two are
  distinguished, because «0» and «не виміряно» are different facts.
- **Edge cases:** multiple tags render in taxonomy order, capped at
  `MAX_ENGAGED_CLAIMS = 2` (the story is ≤500 chars; more than two
  juxtapositions turns engagement into a lecture — cap pre-registered here);
  a story re-sent on regenerate re-classifies identically (determinism);
  locale switching re-renders the block from refs (SPEC-0031 — no stored
  prose).

## Implementation waves (each Sonnet-sized, strictly in order)

1. **Wave E1:** classifier + taxonomy + `storyEngagement` structure + C7 +
   C3 (single existing number). Eval: `expect.claimTags` added to case.json.
2. **Wave E2:** C1 lane-verdict (three existing evidence sources).
3. **Wave E3:** C4 space + C6 closeness (closeness = the one new pure
   computation: max |team networth diff| over minutes, from cached series).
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

## Acceptance criteria (testable)

- [ ] Given the 12 frozen stories, when the classifier runs, then the tags
      equal each case's hand-labeled `expect.claimTags` exactly (precision
      pin; labels authored with this spec, founder-reviewed at approval).
- [ ] Given a story with no unambiguous marker, when classified, then zero
      tags and the served report is byte-identical to pre-0032 output.
- [ ] Given the WK case 8879735392, when served, then `storyEngagement`
      carries C4 with the space-creation run numbers already in the report —
      and no verdict word (the banned list asserted the way fair-play wording
      tests assert).
- [x] Given case 8890274107 («не в ґанках»), when served, then the C3 line
      restates the rotation-death count from THIS match, and the C7 sentence
      covers «сильніші противники і драфт».
- [ ] Given case 8900814909 (buyback claim), when served, then the block
      contains the C5 «не міряємо» sentence and NO buyback judgment — the
      exact V1 failure, now a pinned regression.
- [ ] Given any served report, when the narrator prompt is built, then the
      story and the engagement block are absent from it (existing D1 pin
      extended).
- [ ] Given a mutation that adds a verdict word to any engagement template,
      then a test fails (banned-vocabulary sweep over the catalog keys this
      spec adds).
- [ ] `pnpm report:candidates` coaching-rate unchanged — presentation
      context, not a teaching source (stated delta in the Done entry).

## Fair-play check

Green. Post-match presentation over already-cached data; no live component,
no GSI, no vendor calls at request time beyond what serving already does.
Engagement never advises during a match — it re-reads a finished one.

## Data & dependencies

Core: new pure module `packages/core/src/analysis/storyClaims.ts` (classifier

- selector + taxonomy constants); SPEC-0031 catalog keys for the block's
  templates (en/uk). API: `storyEngagement` computed at serve time in
  `reportService`, persisted in the v2 structure (jsonb — no migration). Eval:
  `expect.claimTags` in case.json + the verdict-word sweep. No new vendor
  fields; C6 reads `networthPerMinute` already cached by SPEC-0022.

## Non-goals / future

C2 trade mechanism (death ↔ team gain window) — own spec. C5 event-claim
mechanisms (buyback state at last fight, highground death positions) — own
spec, tier-3-gated, playback-coverage-capped. Narrator story access — closed
(SPEC-0018 non-goals, both conditions). Story-driven detector routing — a
different feature. Classifier growth beyond N=12 taxonomy — re-derive when
beta stories exist (`hasStory` events are already counted; revisit at ≥50
real stories).

# 0027. The report becomes a dialogue; the LLM routes and phrases, never authors

- **Status:** accepted
- **Date:** 2026-08-25
- **Deciders:** founder (concept and the answer-boundary ruling), assistant (shape)

## Context

**The report's own metric says what the founder says.** Measured 2026-08-25:
coaching **432/1,633 (26.5%)** corpus / **139/195 (71.3%)** covered; mechanism
**258/1,633 (15.8%)** / **128/195 (65.6%)**; **§1 lesson 165 (10.1%)**. The gap
between "26.5% coaching" and the lived experience is not a perception problem —
`.claude/rules/analysis-quality.md` already names it: everything above §1 is
"a bracket comparison restated as an imperative". The founder's own reading,
2026-08-25: «більшість зводиться до "помирай менше" і подібного, немає
конкретики в конкретних випадках». That is the same file's canonical defect
(«Died 3 times before 10:00 → die less»), stated from the outside.

**The report form has a ceiling by construction.** A report decides in advance
what is worth saying and shows two or three findings. That curation is also
concealment: it hides how little was looked at. It is structurally opposed to the
founder's stated goal — «витягати із ігор максимум знань» (2026-08-21, PRODUCT.md
§1) — because the reader cannot ask.

**Phase 1.3 changed what is answerable.** Combat-log reads went from 9 of 20
observed types to 20 of 20; `ABILITY` carries what was cast and when,
`PLAYERSTATS` carries control duration, and `m_fCooldown` is VERIFIED as
seconds-remaining (96.6%, `01.1-03`). After Phase 1.1 the deductive lane's
question «виходу не було» was recorded INEXPRESSIBLE with 17 condition knobs;
after 1.3 it is expressible for the first time. Phase 1.3 shipped no rule and
moved the floor by zero — by design — so this capacity is currently unspent.

**The founder named two ingredients, and they are two different engines.**
«конкретика в конкретних випадках» is episode-level and mechanics-refereed (one
match, one episode). «виявлені патерни гравця» is cross-match aggregation over
one player. The report does the first thinly and the second barely.

**What makes this hard to reverse.** A dialogue surface RAISES the floor
requirement rather than lowering it: a chat cannot curate, so thin findings
become visible immediately and repeatedly. And it is the strongest possible pull
toward letting the model author — the user asks something uncomputed, and the
natural move is to generate. ADR-0004 §2 ("The LLM writes; it does not author")
explicitly rejected "let the LLM be the coach", and `narratableInsights()`
(`packages/core/src/llm/coach.ts:60`) records why prompt rules are not the
enforcement: in the judged run of 2026-07-27, **six of twelve narratives wove IMP
into a causal claim despite an explicit prompt rule**.

## Decision

**We will replace the fixed post-match report with a dialogue over the same
computed findings.** The LLM resolves intent and phrases answers. It never
authors a claim, and it never receives match data.

**1. A turn has four steps, and only step 3 is generative.**

| Step                 | What runs                                                                                                      | LLM?                                      |
| -------------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| 1. Intent resolution | question + the closed intent union → a structured intent, or `unsupported`                                     | yes — structured output only, never prose |
| 2. Computation       | the finder for that intent, over banked data                                                                   | **no**                                    |
| 3. Phrasing          | phrases ONLY step 2's payload                                                                                  | yes                                       |
| 4. Gate              | every numeral in the answer must appear in step 2's payload; `BANNED_GENERIC_PHRASES`; adjacent-preamble check | **no**                                    |

**2. Intents are a closed union**, extended only by commit — the same
construction as `LessonSource`. A question that does not map to a member
resolves to `unsupported`; the resolver never invents a member.

**3. Exactly three answer classes exist. There is no fourth.**

- **Direct** — step 2 returned findings for the requested intent.
- **Adjacent** — step 2 returned findings for a DIFFERENT intent than requested.
  The resolver returns `requested` and `served` separately; when they differ the
  answer carries a **fixed preamble written in code, never generated**, saying
  plainly that no direct answer exists. The gate fails an adjacent answer that
  lacks it.
- **Refusal** — nothing was computed. «Ми цього не міряли» is a first-class
  answer, not a failure state.

An adjacent answer is still a **computed row** with a `matchId` and a timestamp.
An authored answer would have neither. These are not two ends of a spectrum; they
are different sources.

**4. Enforcement is by withholding, not by instruction.** The model receives a
findings payload, never `matches.raw` and never the composed derived payload.
This extends the `narratableInsights()` precedent rather than inventing a
mechanism.

**4a. The coverage metric is the DIRECT-answer rate, quoted as a pair with the
refusal rate** (founder ruling, 2026-08-25 — he accepted the refusal rate; the
pairing is the assistant's correction, taken in the same exchange). The three
answer classes partition every turn, so `direct + adjacent + refusal = 100%`.

The refusal rate alone is **buyable by loosening**: the cheapest way to lower it
is not a new finder but a looser resolver that serves an ADJACENT answer where it
would have refused. Refusals fall, coverage does not move, and the number
flatters. That is precisely the shape `analysis-quality.md` names — «a rising
floor bought by a weaker gate is the founding defect wearing a metric as a
disguise». Quoting the pair defeats it: loosening the resolver moves adjacent and
refusal in opposite directions while **direct stays flat**, so the disguise is
visible in the same line that would have hidden it. Only a new finder raises
`direct`.

This mirrors the standing rule for the report's own metrics — quote the pair,
never the flattering half alone (`analysis-quality.md`, coaching-rate and
mechanism-rate). Never report a refusal rate without the direct rate beside it.

**4b. Step 1 runs on the local adapter already configured** (founder ruling,
2026-08-25: «поки та, що є зараз») — `LLM_PROVIDER=local`, `LLM_BASE_URL`
defaulting to `http://127.0.0.1:1234/v1`, `LLM_MODEL` from env
(`apps/api/src/env.ts:125-151`). No new vendor dependency is introduced by this
ADR, and the `LlmCoach` port (ADR-0002) gains a second method rather than being
replaced. The revisit trigger below stands unchanged: if that model cannot do
reliable structured output for intent resolution, the answer is a non-LLM
fallback or a re-priced vendor decision, not a quietly loosened step 1.

**5. Metrics are not the fallback.** When the dialogue is thin, the honest answer
is a refusal, not a chart. `analysis-quality.md`'s first paragraph stands: stat
dashboards are free from Dotabuff/STRATZ/OpenDota, and a product that recites
them «has no future». A table may never occupy the place where a refusal belongs.

**5a. ПОДРОБИЦІ / ЕФЕКТИ ship BOTH as browsable tables and as the evidence layer
under dialogue answers** (founder ruling, 2026-08-25: «і там, і там… мені самому
цікаво в клієнті доти після гри потикати у великій таблиці і подивитись. а у
діалозі ці факти будуть під рукою»). This resolves the `[Post-1.2]` item STATE
deliberately left UNDECIDED, and it does so on the founder's stated reason: he
wants them **as a user**, not as the differentiator.

That distinction is what keeps §3 of `.planning/reference/screens/README.md`
intact. That file — which he corrected on 2026-08-20 — says «Anything we build
that duplicates ПОДРОБИЦІ or ЕФЕКТИ is competing against a Valve feature bundled
into a subscription players may already own… **Matching it is not a plan.**» That
sentence is a rule about STRATEGY, not a ban on the feature: the tables are not
what the product competes on. The differentiator stays where §4 of that same file
puts it — «why a fight was lost, what decision preceded a death, what to do
differently next game», which is on no Valve tab, free or paid.

The economics make "both" cheap rather than double work: **the evidence layer is
computed for the dialogue anyway**, so the tables are a second rendering of the
same payloads, not a second pipeline. If that ever stops being true — if a table
needs a finder the dialogue does not — that table has become a separate product
and must clear §3 on its own.

**6. Both engines are in scope, because the questions span both.** Episode-level
specificity and cross-match player patterns are separate finders behind the same
intent union. **They rest on different data, and the asymmetry is the opposite of
what was assumed** — measured 2026-08-25 on the founder's own cohort:

| Layer                                                     | His matches | Feeds                               |
| --------------------------------------------------------- | ----------- | ----------------------------------- |
| Vendor scalars (`players[].stats`)                        | **1,633**   | cross-match patterns, whole history |
| Vendor time-series (`radiantNetworthLeads`, `laneReport`) | **1,154**   | per-minute curves, lane outcomes    |
| Replay-derived, any parser version                        | **170**     | episode-level findings              |
| Replay-derived on the CURRENT parser                      | **0**       | ПОДРОБИЦІ / ЕФЕКТИ content          |
| Still inside the 57-day replay window                     | **139**     | what can still be recovered         |

The pattern engine is RICH and the episode engine is EMPTY on the current parser.
`0` is the number that shapes sequencing: the streams Phase 1.3 made readable
(`HEAL`, `ABILITY`, `PLAYERSTATS`) exist on 16 `public:HERALD_GUARDIAN` matches
and on none of the founder's own. Any slice claiming "one of YOUR matches" needs
a re-parse first, and `hasDerived` currently refuses it because those matches
already carry a stale derived row.

**1,494 of his matches are past the replay window permanently** (ADR-0013,
newest 2026-08-19, oldest 2021-08-10). The evidence layer therefore works
**FORWARD ONLY** — founder acknowledged 2026-08-25 («гаразд, прийнято, я це
розумію»). History gets the pattern half; only newly acquired matches get the
episode half.

**7. Fair play is unchanged.** Post-match only. The dialogue reads banked data
from finished matches; it gains no live edge, touches no game process, and
answers nothing during a match. The Red list in `.claude/rules/fair-play.md`
applies to this surface exactly as to the report.

## Alternatives considered

- **Keep the report, add findings until it is good.** Pros: no new surface, no
  new failure mode, the floor metric keeps working unchanged. Cons: does not
  address the ceiling — a better report still decides for the reader what is
  worth saying, and the founder's own verdict is on the FORM, not only the
  content. Why not: it answers the thinness and not the question he actually
  raised.
- **A full LLM coach — let the model answer from its own Dota knowledge.**
  Pros: answers everything immediately; no finder work. Cons: ADR-0004 rejected
  it on the grounds that "an LLM's own Dota opinions are unreliable", and the
  2026-07-27 measurement shows prompt rules do not hold it. Why not: one
  confidently wrong counterfactual costs more trust than a hundred honest
  refusals — the exact failure `analysis-quality.md` opens with.
- **Dialogue with retrieval over the raw match payload (RAG).** Pros: highest
  apparent coverage; every question gets something. Cons: it hands the model the
  data to author from, which is precisely the input `narratableInsights()` was
  written to withhold. The withholding precedent exists because the alternative
  was measured and failed. Why not: it is the third answer class wearing a
  retrieval costume.
- **A metrics dashboard as the thin-coverage fallback.** Pros: always has
  something to show. Cons: free elsewhere; recited stats are the founding defect.
  Why not: rejected in §5 above.

## Consequences

- **Positive:** the reader can ask, so the product stops capping itself at what a
  report author guessed was interesting. Thinness becomes measurable rather than
  concealed — the refusal rate is a real coverage metric the report never had.
  Post-match dialogue is unoccupied competitive ground (`STRATEGY-2026H2.md`:
  competitors are live-first). The 1.3 read capacity gets a consumer, which the
  ROADMAP currently does not schedule in any phase.
- **Negative / trade-offs:** thin coverage becomes visible immediately and
  repeatedly, so this makes the product feel WORSE before it feels better, and
  the finder work is the real cost — the surface is the cheap half. The intent
  union is a maintenance burden. A local model must do reliable structured
  output for step 1; if it cannot, step 1 needs a non-LLM fallback. The existing
  floor metrics (coaching-rate, mechanism-rate) measure REPORTS and do not
  transfer unchanged to turns — the successor is defined in §4a (direct rate
  quoted with refusal rate), and like its predecessors it may not be bought by
  loosening anything. It is a NEW metric beside the report metrics, not a
  replacement: the report's own floor figures stay the fixed reference points
  they already are.
- **Follow-ups:** this ADR is a decision, not a plan. It is proved or killed by a
  deliberately thin vertical slice on the founder's own account — one match, its
  episode-level findings from the newly-read streams, two or three cross-match
  patterns, and a minimal dialogue over them. The test is ten real questions
  scored on whether the answers are specific, correct, and honest about the
  unknown; not on how the surface looks. The findings survive the test either
  way, which is why they are built first.
- **Revisit trigger:** if the slice's refusal rate is high enough that the honest
  answer is «не міряли» to most real questions, the concept is not wrong but its
  ORDER is — return to finder work and re-cut the surface later. Revisit also if
  step 1 cannot be made reliable on a local model, since a vendor dependency for
  intent resolution is a cost this ADR did not price.

> ADRs are append-only. To change a decision, write a new ADR that supersedes
> this one and set this one's status to "superseded by ADR-XXXX".

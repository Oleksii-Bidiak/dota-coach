# Roadmap: DotaCoach (working name)

## Overview

This roadmap covers the **full H2 strategy horizon** — the widest of three
scopes the founder was offered, chosen deliberately over a narrower "path to
closed beta" or "forward SPEC queue" cut. It picks up right after SPEC-0077
(fights on the chronology, shipped as a working version 2026-08-20) and
carries the product through to an actual closed beta with real testers under
a real name. Six phases: first, settle whether this is a product worth
shipping at all, by giving the report a mechanism it structurally cannot
teach today (Phase 1); then make the product deployable and safe to expose
(Phase 2); industrialise M3 mechanics verification so emergent content stops
depending entirely on the founder's own time (Phase 3); reduce structural
risk from two community vendors that have already gone down together once
(Phase 4); confirm the product is honestly ready to show a stranger — a name
and a measured quality gate, not a vibe (Phase 5); and launch the closed beta
itself (Phase 6). Phases 1–4 are largely independent of each other and could
run in parallel; Phase 5 needs a live deploy target from Phase 2; Phase 6
needs both Phase 2 and Phase 5.

**Phase 1 was added after this roadmap was first generated**, on 2026-08-20,
when the founder read it and said the deploy phase was not what he needed
because he does not yet know whether he can build a product he likes. The
original five phases all answer "can this ship"; none answers "is it worth
shipping". The generator had ordered by dependency — deploy needs nothing, so
it came first — and dependency order is not importance order. Deploy is head
row 10 of `docs/BACKLOG.md`, parked three times knowingly.

Phase IDs use the sequential convention (no `phase_id_convention` override
was found in `.planning/config.json` at generation time — this file does not
yet exist in this fresh `.planning/` setup).

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

**Visible consequence — every phase declares one (founder ruling, 2026-08-22).**

Every phase must state, in its own entry, EITHER what the founder will see on
screen when it closes, OR plainly that it is under-the-hood work with **zero**
visible output. Both are legitimate; only silence is not. A phase that turns out
invisible must have said so at planning time, so it is a chosen trade rather
than a surprise discovered at the end.

**What produced this rule, measured rather than felt.** Phase 1.1 passed
verification at `status: passed` with **zero commits** touching `apps/web` or
`packages/ui`. That was correct for its goal — and nothing anywhere required it
to be said out loud beforehand. On 2026-08-22 a database check found **2 web
sessions total, the newest 2026-07-28**: the product had gone **25 days without
a single sign-in**, developed entirely through CLIs and tests. No success
criterion in any phase of this roadmap is checked BY EYE, so no gate could have
caught that. The founder found it, not the process.

This rule does NOT require UI work where none is earned — Phase 1.1 shipping no
screen was right, because both its rule routes closed on their own pre-registered
bars and there was nothing to show. It requires only that the answer be stated
in advance.

**No phase may be INSERTED before a met gate — the second rule (founder ruling,
2026-09-03).** Once a gate is MET, the next unit of work is a lesson on the
founder's own match, or a written kill saying what the data cannot carry. It is
not another phase. Insertion after a met gate needs his word, and today it does
not have it: phase insertion is FROZEN until three lessons fire on his own
matches.

**Checked 2026-09-04 — LIFTED ONCE, for Phase 7.1 only.** The automatic
discharge has NOT arrived: the last teaching source is still `episode-rule`
(2026-08-15), so the three-lesson condition is unmet and this freeze stands for
every other phase. The founder lifted it for one insertion by name («знімаю
заморозку для цієї фази»), after being shown that the freeze applied and that
the phase as first proposed — «readability» — failed rule 1 below on its own
terms. What he approved is the reframed phase, named by a sentence the product
could not say before. Re-check the automatic condition with:

```
grep -n "episode-rule" .planning/ROADMAP.md .planning/STATE.md | head
```

This lift is not a precedent: the next insertion needs its own word.

**What produced the second rule, measured rather than felt.** Phase C's clause-1
gate was met on **2026-08-18**, at covered mechanism-rate
**64.7% (121/187)** against a 60% bar. **Seven phases were then INSERTED** — 1.1
through 1.9 — and across those fifteen days the product gained **no new teaching
source**; the last one is still `episode-rule`, 2026-08-15. `packages/core/src/analysis`
took **0 commits in week 35** and **1 in week 36**, against **233** and **155**
commits repo-wide. Insertion is how a met gate quietly stops producing lessons
without anyone deciding that it should. The first rule catches a phase that shows
nothing; this one catches a phase that should never have been opened. Full
numbers: `.planning/STATE.md` § Current Position.

The declaration is the `**Visible:**` line in each phase entry below.

**Two structural rules added 2026-09-03 (founder approved), after seven phases
were inserted in fifteen days while the product gained no new source of
teaching (last one: `episode-rule`, 2026-08-15).**

1. **A phase is named by what the product can SAY that it could not before.**
   "Read stream X" is not a sentence the product says; reading is Task 1 of the
   phase that consumes it, never a phase of its own. Phases 1.1, 1.3, 1.4 and
   1.7 were all named after data that got read, and all four declared
   `Visible: NO`.

2. **A success criterion carries a real example from a real match, with its
   id** — the sentence the product produces — not a threshold to clear.

3. **A phase is chosen by what it lets the product COMPUTE, not by what it
   puts on a screen** (founder ruling 2026-09-11). His words: «треба
   орієнтуватись не на те, що ми показуємо зараз, а як виймаємо інформацію з
   реплею… як ми нею оперуємо зараз. наразі ui — непоганий робочий варіант,
   який, звісно, обов'язково буде дороблятись. в цьому і суть.» The UI is a
   working draft on purpose; refining it is continuous and is never the
   reason a phase exists. **A UI/UX look is not a gate and is not brought to
   him** — see `CLAUDE.md` § How we work here.

**What the product may build TODAY, and where that ruling lives (2026-09-10).**
Founder: «сервіс ще не вміє навчати… загалом як концепти мені подобаються —
залиши їх на майбутнє… зараз треба тільки факти і статистика». The advice-card
layer is therefore a HORIZON, not a phase, and its full statement with the
measurement that parked it is **`docs/PRODUCT.md` § «Шар уроку на екрані
матчу»** — read it before proposing any lesson/coaching work.

This paragraph exists because the ruling was recorded only inside a wave note
of an executing phase (Wave 6.11, far below) and in `PRODUCT.md`, and neither
is where a session decides what comes next. On 2026-09-11 a session read
`STATE.md` and this file, did not read `PRODUCT.md`, and recommended exactly
the parked direction. A rule kept where it is not read is a rule that does not
govern.

**Premise:** `report:candidates` produces zero `kind: "coaching"` cards whose
`why` cites a banked number from the same match.
**Verify:** `pnpm report:candidates` — the horizon opens on the first such card.

**What this does NOT freeze.** The freeze above is on INSERTING phases. A phase
already committed to a milestone — Phase 8 onward — is not an insertion and
needs no lift. That distinction was also misread on 2026-09-11.

- [x] **Phase 1: A Sixth Teaching Source** - Ship a mechanism the report structurally cannot teach today — or kill the route on its own pre-registered evidence and name the next one (completed 2026-08-21)
      **Visible:** NONE, and that was correct — the route closed on its own pre-registered bar, so there was nothing earned to show. Declared retroactively 2026-08-22.

- [x] **Phase 1.1: The Availability Layer** (INSERTED 2026-08-21) - Widen the closed episode-rule condition vocabulary from «what happened» to «what was available», so swing two has a vocabulary to be expressed in (completed 2026-08-22 — vocabulary 13→17 knobs and banked; BOTH rule routes closed on their own pre-registered bars, SC4 struck in place by founder ruling, AVAIL-05 stays Pending)
      **Visible:** NONE — 0 commits in `apps/web`/`packages/ui`. Correct for the goal (both rule routes closed on their bars), but it was never stated in advance. This phase is why the rule above exists. Declared retroactively 2026-08-22.

- [x] **Phase 1.2: The Report Worth Returning To** (INSERTED 2026-08-22) - Fix the three defects that make the report untrustworthy, then rebuild its information architecture mobile-first and platform-neutral (completed 2026-08-30)
      **Visible:** YES — the report itself, which IS the product. First real use of the visibility rule above.

- [x] **Phase 1.3: The Complete Read** (INSERTED 2026-08-23) - Read everything the replay carries that answers a named question, make the inventory a generated and enforced source of truth, and redesign storage so the payload stops being a crash risk (completed 2026-08-25)
      **Visible:** NO — and declared so in advance, which is the point. The founder chose this shape with the cost stated to him («жодної видимої зміни… максимальний удар по payload»), because conclusions drawn on a fraction of the data «майже нівелює більшість роботи». The visible consequence lands in the phase AFTER this one, and this roadmap now says so rather than discovering it retroactively the way Phase 1.1 did.

- [x] **Phase 1.4: The Own-Corpus Door** (INSERTED 2026-08-25) - Open a door to re-parse matches whose derived row is stale but whose replay is still reachable, and put the founder's 30 most recent matches on the current parser (completed 2026-08-29)
      **Visible:** NO, declared in advance — a precondition, not a feature. Measured 2026-08-25: **0 of his matches carry the current parser**, so the streams Phase 1.3 made readable (`HEAL`, `ABILITY`, `PLAYERSTATS`) exist on 16 `public:HERALD_GUARDIAN` matches and on none of his own. Everything below is talking about someone else's games until this closes.

- [x] **Phase 1.5: ПОДРОБИЦІ and ЕФЕКТИ** (INSERTED 2026-08-25) - ~~Compute the damage, mitigation, healing and control-duration evidence layer, and render it as a browsable per-match surface~~ **SPLIT 2026-09-01** — Open the messages and game-events streams, preserve the corpus, and render the DAMAGE half of the evidence layer end to end. The other three finders are **Phase 1.9**. (completed 2026-09-02)
      **Visible:** YES — the big table the founder wants to poke at after a game. Deliberately ordered BEFORE the dialogue: a table is a deterministic render of computed data with no LLM in the path, so a thin evidence layer becomes visible here rather than after a conversational surface is built on top of it.

- [x] **Phase 1.7: Replay Field Audit** (INSERTED 2026-08-30) - Describe every field the replay carries, measured rather than guessed, and what each can be processed into against the project goal (completed 2026-08-31 — all six success criteria satisfied; SITTING 3's own ruling adds a named precondition to Phase 1.5, recorded there, not a phase failure)
      **Visible:** NO, declared in advance — a described inventory, an analysis table and a gate that keeps them honest. Nothing changes on a screen; what changes is what Phases 1.5 and 1.6 have to compute FROM. Planned BEFORE 1.5 (see the Order line in its entry) — the decimal is 1.7 only because 1.5 and 1.6 were already reserved.

- [~] **Phase 1.9: ЕФЕКТИ, Мітигація and Хіл** (INSERTED 2026-09-01) - ~~Answer the three probe swings, then ship the remaining three finders and their views~~ **DISSOLVED 2026-09-03 by founder ruling into Phase 7 Tasks 1-3.** Struck in place rather than deleted: the WORK survives verbatim (three pure functions over streams that are already banked — `HEAL` 1,041,794 entries and `PLAYERSTATS` 58,671 are read and in the bank today), only its status as a phase does not. A phase is now named by what the product can SAY, and "answer three probe swings" is not a sentence the product says.
  **Visible:** YES — three more views on the match page. Runs BEFORE Phase 1.6 (`Depends on` orders it, not the decimal — Phase 1.7's precedent); the number is 1.9 because 1.8 is reserved by the founder's own words for the whole-message-layer phase.
  **Paused:** 2026-09-03 (founder) — see STATE.md

---

### Віха «База» — parity with what competitors already have

_Added 2026-09-03, founder approved. Post-match statistics, drafts and meta are
the BASE of the product and ship as a matter of course — the founder's own
words: they «і так лежатимуть в основі». They are table stakes, not the
differentiator, and they are built FIRST because they make every judgement
claim in «Судження» checkable by the reader against a table on the same page._

- [ ] **Phase 7: Повний запис матчу** - All ten players at Dota Plus parity: damage, mitigation, healing and control-duration tables, the itemisation timeline, and per-minute economy
      **Visible:** YES — the match page stops being partial. Absorbs dissolved Phase 1.9 as Tasks 1–3.
      **Depends on**: nothing new. The streams are banked; `pnpm replay:streams` already prints most of the inputs.

- [x] **Phase 7.1: Запис називає кого і чим** (INSERTED 2026-09-04 — freeze lifted by the founder for this phase only, see the stamp above) - Every number carries its ability, its caster and its target: an ability × hero matrix instead of one collapsed total (completed 2026-09-11 — all 13 plans executed; THREE matrices ship, one form, on «Ефекти», «Шкода» and «Лікування». What is open is named in § Phase 7.1: three browser checks — REASSIGNED to the implementer 2026-09-11, never a gate and never his — and two computations parked in `packages/core` by his own rulings)
      **Visible:** YES — the page says «Spectral Dagger Spectre був на 8 героях» instead of «контроль: 51с». The founder could not judge Phase 7's criterion 6 («не можу судити через подання»), and this is why: the record holds the attribution and throws it away on the way to the screen.
      **Depends on**: Phase 7. Nothing is re-parsed — `sourceHeroId` is already banked on **10,901 of 11,780** `add` events (92.5%) on match `8978267656`; the other 7.5% are fountain, towers, creeps and Roshan, i.e. genuinely not heroes.

- [ ] **Phase 8: Драфт і мета** - What the draft asked of each player: matchups, lane assignments, power-spike windows, and the patch's meta context
      **Visible:** YES — a draft view on the match page.
      **Depends on**: Phase 7 (the same page), the datafeed with its patch stamp. No new parsing.

### Віха «Судження» — the product

_Each phase is ONE class of counterfactual carrying its consequence, and each is
about all ten players rather than only the requesting one — «не лише про себе»,
founder 2026-08-21. A phase here may only be opened by naming the sentence the
product will be able to say when it closes._

- [ ] **Phase 9: Реконструкція стану + економічна книга** (SPLIT 2026-09-11, founder ruling) - Per-second game state for all ten players, and the gold ledger the wire already carries decomposed by SOURCE — facts and statistics, no judgement
      **Visible:** YES — «між 12:00 і 18:00 Doom узяв X золота: з лісу A, з лінії B, за вбивства C; Drow за те саме вікно — Y, з них з лісу D».
      **Depends on**: Phase 7 (the reference tables these numbers reconcile against).

- [ ] **Phase 9.1: Планувальник економіки** (SPLIT out of Phase 9, 2026-09-11) - The first judgement finder: how much was REACHABLE in a window, at what exposure, and what route was better at equal risk
      **Visible:** YES — «на карті лежало X доступного золота, ти взяв Y; ось маршрут на Z при тій самій експозиції».
      **Depends on**: Phase 9 (the state substrate and the ledger), and a NAMED source for camp and wave timings — see its own criterion 2.
      **Not an insertion, and needs no freeze lift.** The planner was already committed inside Phase 9; splitting a committed phase in two is the same case the freeze note above makes for «Phase 8 onward». The decimal marks a SPLIT here, not an insertion.

- [ ] **Phase 10: Здійсненність епізодів** - For deaths and fights: was there an out, what would it have cost, and does the finder stay silent on the matched case where the out was taken
      **Visible:** YES — «вихід був / виходу не було», with the enumerated alternatives.
      **Depends on**: Phase 9 (the state substrate).

- [ ] **Phase 11: Простір і роль** - Where each of the ten players was against where their role needed them: stacks, pulls, rotations, and lane presence
      **Visible:** YES — the support-function answer the founder asked for on his Jakiro pos5 game.
      **Depends on**: Phase 9. Note, measured 2026-09-03: `NEUTRAL_CAMP_STACK` and `PICKUP_RUNE` are declared-only and never appear in a replay — stacks and runes are DERIVED from creep and hero positions, not read from the combat log.

- [ ] **Phase 12: Пари і команди** - Who enabled whom: combinations that appear in no stat line, coordination windows, and the pairwise structure of a fight
      **Visible:** YES — the founder's own canonical example (Earth Spirit + SF, game of 2026-08-20) becomes expressible. This is the clause «союзники, вороги, ПАРИ гравців, команди» closing.
      **Depends on**: Phase 10 (episode structure), Phase 11 (positional roles).

### Віха «Доставка»

_Existing phases, re-grouped. Phase 1.6 moves out of the 1.x block: a dialogue
answers FROM computed findings, and «Судження» is what computes them._

- [ ] **Phase 1.6: The Dialogue** (INSERTED 2026-08-25) - Replace the fixed report with a dialogue over computed findings (ADR-0027), add cross-match player patterns, and answer the founder's ten questions
      **Visible:** YES — and it is the first surface where the product answers a question it was not asked in advance.
      **Order (revised 2026-09-03; re-pointed 2026-09-11 when Phase 9 split):** runs **immediately after Phase 9.1**, not after all of «Судження». It is the COUNTERFACTUAL this order depends on, and that half is now 9.1 — running after Phase 9 alone would put the dialogue over facts and tables, which is precisely the case this note rejects. One real counterfactual is enough to make this a product; over Phase 7's parity tables ALONE it would be a chat interface on top of restated statistics, which is the single thing the founder named as what this must not become. Phases 10–12 then extend a LIVE intent union instead of a planned one — ADR-0027 §"Intents are a closed union" already makes commit-by-commit growth the designed path, and this phase's own criterion 1 forbids the resolver inventing a member. Its criterion 5 anticipated exactly this question: a high refusal rate «says the ORDER was wrong and returns the work to finders».

- [ ] **Phase 2: Deploy & Security Readiness** - Ship a real deployment artifact, choose hosting, and harden the request path so the app can safely run outside a developer's machine
      **Visible:** YES — a URL the founder can open from any device, that stays up, without local port archaeology. Staging/parked, not public. This is the phase that answers «нема де подивитись».

- [ ] **Phase 3: Mechanics Verification Ledger** - Industrialise M3 mechanic-claim verification with a scripted custom-game lab and a queryable ledger, replacing memory and ad-hoc protocols
      **Visible:** PARTIAL — a «Механіки» section in the `#admin` console (counts per status, oldest-first awaiting queue, unverifiable-by-lab list, last lab run). The lab itself and the ledger table are under the hood. Nothing changes on any player-facing surface.

- [ ] **Phase 4: Vendor Independence (ADR-0023 Stages B–E)** - Reduce dependence on STRATZ/OpenDota one measured, rollback-able stage at a time
      **Visible:** NEARLY NONE by design — the point is that nothing changes for the reader when a vendor dies. The one visible artifact is the existing `source: live|cache` sentence (SPEC-0076) appearing more often, which is the feature working, not a defect.

- [ ] **Phase 5: External-Contact Readiness** - Choose the beta name and re-confirm the Phase C quality gate is genuinely open, not just once-crossed
      **Visible:** YES — the product carries its beta NAME everywhere the old working name appears. A rename is visible on every surface by construction.

- [ ] **Phase 6: Closed Beta Launch** - Satisfy the ADR-0008 gate in full and put the renamed product in front of 5–10 real testers
      **Visible:** YES — and for the first time, visible TO SOMEONE ELSE: 5–10 real testers reach the product. This is the only phase whose visible consequence is not the founder looking at his own screen.

## Phase Details

### Phase 1: A Sixth Teaching Source

**Goal**: The report can teach something it structurally cannot teach today. `LessonSource` in `packages/core/src/domain/report.ts` is a closed union with five members, last extended by `episode-rule` on 2026-08-15; this phase either adds a sixth that fires on real reports, or kills its chosen route on the route's own pre-registered evidence and names the next candidate. A kill is a result, not a failure (SPEC-0064…0067 closed three of four that way). **The phase carries TWO swings, not one** (founder ruling, 2026-08-20): if the first join dies on its own bar, the pre-authorised second — level investment (skill build / talents / facets) — runs without a new approval round, and the ceiling is hard at two. Reason: three of the four prior probe waves killed their route, and a kill on swing one would leave this phase's actual question unanswered.
**Depends on**: Nothing (first phase)
**Requirements**: SOURCE-01, SOURCE-02, SOURCE-03
**Why this leads**: The founder's stated open question is not "can this ship" but "will this be a product I like" (2026-08-20). No other phase in this roadmap answers that — Phases 2–6 all assume the answer is already yes. Per `.claude/rules/analysis-quality.md`, the only admissible ways to raise the floor are new teaching sources or higher data tiers, so a new source is the only honest instrument available.
**Success Criteria** (what must be TRUE):

1. **A route is chosen, and a "route" here is a JOIN across banked signals — not one row of the `open` set** (founder ruling, 2026-08-20, amending this criterion's original "One route is chosen from the `open` set"). His reason, verbatim: «One route is chosen from the open set — не відкриє всього контексту гри. потрібно комплексний аналіз і навчання бази даних для максимально точних висновків». The `open` set in `docs/ANALYSIS-ROUTES.md` is the supply catalogue the join draws from, not a menu to pick one item off. The join's own reach — the **intersection**, i.e. which signals actually co-exist on the same match — is **measured at today's numbers before the choice is committed**, because that file's maintenance rule 4 says its figures are cited at their measurement dates (2026-08-08…08-15) and are not maintained as current. The chosen join is `trade-outcome` («розмін»): a lesson that exists only when a discrete event that already cost something is joined to what it bought or failed to buy (`.planning/phases/01-a-sixth-teaching-source/01-CONTEXT.md`, D-01…D-03).
2. A spec exists in `docs/specs/` carrying a **pre-registered bar and an explicit kill rule, both written before any number exists**, plus at least one control matched to the claim's failure shape (`docs/specs/TEMPLATE.md`).
3. The probe runs and the bar is answered. Either: a sixth member is added to the `LessonSource` union and its `LESSON_SOURCES` runtime mirror, and it fires on real corpus reports; or the route is recorded in `ANALYSIS-ROUTES.md`'s `killed` table with what killed it, and the next candidate is named. ~~**On a kill, the second swing runs before the phase closes** (see Goal); the phase closes when a source lands or when both swings are answered, whichever comes first.~~ **Amended 2026-08-21 by founder ruling** at `01-06-PLAN.md` Task 3 (`checkpoint:decision`, `blocking-human`, resolved `shape-b-own-round`): swing two — level investment — is authorised in shape but runs as its **own planning round**, not inside this phase. So this phase closes when a source lands, **or when swing one is answered and swing two is scoped**, whichever comes first. His verbatim answer was «приймаю твою рекомендацію» to a recommendation whose Shape B text stated plainly that the phase closes on the `trade-outcome` kill plus the `laningDeaths` correction — he accepted a recommendation rather than independently naming a shape, and `01-06-SUMMARY.md` records both halves. The swing budget is unchanged: D-07's ceiling is hard at two, and **1 of 2 is spent**. The struck clause is struck rather than deleted because a success criterion that silently changes after the work is done is indistinguishable from one that was never met. Swing two is now **Phase 1.1**, re-aimed — see below.
4. `pnpm report:candidates` is re-run and the coaching-rate and mechanism-rate delta is stated in the phase's Done entry — **including when the delta is zero**.
5. Neither number moved because a threshold was loosened or an observation reclassified. A rising floor bought by a weaker gate is the founding defect wearing a metric as a disguise.

**Post-close note** (planted 2026-08-21, founder direct instruction): when this phase closes — ship or kill — re-read this roadmap against measured evidence that criterion 1's lever (a sixth `LessonSource` union member) may not be the one that actually moves the floor: what crossed the Phase C 60% gate for the first time was widening the closed episode-rule condition vocabulary with new RULES on the existing `episode-rule` source (covered mechanism-rate 51.9%→64.7%), not a new SOURCE. See `docs/BACKLOG.md` head-table row 13 and `.claude/rules/analysis-quality.md` §Deductive lane. This does not change criterion 1 — it is a question for AFTER the phase closes, not an edit to it.

**Plans**: 7/7 plans complete, branching at three points — never all seven execute. By path: **2** on a coverage kill (01, 06); **4** on a bar kill (01–03, 06); **5** on ship with Option A (01–05); **6** on ship with Option B (01–05, 07). Plan 06 depends on `01-01`, not `01-03`, so the coverage kill — the cheapest honest outcome — is reachable without Plans 02 and 03 ever running.

Plans:
**Wave 1**

- [x] 01-01-PLAN.md — Wave 1, tracer: measure the intersection at today's numbers, capture the pre-change metric baseline into `01-BASELINE.md`, and refresh the populations table (SOURCE-01)

**Wave 2** _(blocked on Wave 1 completion)_

- [x] 01-02-PLAN.md — Wave 2: `docs/specs/0079-trade-outcome.md` with the pre-registered bar, kill rule and control, written before any number exists (SOURCE-02)

**Wave 3** _(blocked on Wave 2 completion)_

- [x] 01-03-PLAN.md — Wave 3: run the bar and its control, bank the verdict, route the phase SHIP or KILL (SOURCE-02, SOURCE-03)

**Wave 4** _(blocked on Wave 3 completion)_

- [x] 01-04-PLAN.md — Wave 4, SHIP branch: bank «what the death bought» as `EpisodePayoffFactor` at `EPISODE_FACTS_VERSION` 3 (SOURCE-03)
- [x] 01-06-PLAN.md — Wave 4, KILL branch (both flavours): bank the killed row and its transferable rule, withdraw the trade-blind causal claim, authorise swing two (SOURCE-02, SOURCE-03)

**Wave 5** _(blocked on Wave 4 completion)_

- [x] 01-05-PLAN.md — Wave 5, SHIP branch: the sixth `LessonSource` member fires on `laning.deaths`; state the floor delta with both halves (SOURCE-03)

**Wave 6** _(blocked on Wave 5 completion)_

- [x] 01-07-PLAN.md — Wave 6, SHIP branch and Option B only: extend the closed episode-rule condition vocabulary to the `payoff` factor and ship one knowledge-base rule against it, so ADR-0020 §9's «plus a knowledge-base rule» clause has a rule id (SOURCE-03)

### Phase 1.1: The Availability Layer (INSERTED 2026-08-21)

**Goal**: The knowledge base can express «what was AVAILABLE», not only «what HAPPENED». `EpisodeRuleConditions` (`packages/core/src/analysis/lessons/episodeRules.ts:31-57`) is a closed set of thirteen knobs — enemies/allies in region, nearest-ally distance, region, map half, union disabled seconds, visibility, gold lost, downtime — and **every one of them describes an event, none describes a resource**. There is no HP term, no possession term, no cooldown-state term. The founder's own canonical example, «340 HP, 2.1 s of enemy disable in range, there was no out», is not expressible today; nor is its mirror, «correct, because you had an out and took it». This phase widens that vocabulary and ships rules against it.

**Why this phase exists, and why it absorbs swing two.** Phase 1's post-close re-read (2026-08-21, founder instruction) asked whether this roadmap wants new SOURCES or new RULES. The measured answer is neither, exactly: **it wants a wider condition vocabulary**, and both of the roadmap's pending "next" items turn out to be that same work.

- Swing two as originally framed — level investment (skill build / talents / facets) — is blocked on the parser reading `m_iCurrentLevel`, `m_iCurrentXP`, `m_iAbilityPoints`, ~~`m_nHeroFacetKey`~~ **`m_iHeroFacetKey`** and the ability entities. All are present in `docs/generated/replay-schema.json`; the parser reads **none** of them. — _spelling struck 2026-08-22 by `01.1-07`: `m_nHeroFacetKey` is a real key but it lives on 344 ability/item classes and on **zero** hero units, so the hero's is `m_iHeroFacetKey`. Left visible rather than overwritten because reading the wrong one banks an empty column with a clean exit code, which is the failure this line would have caused._
- The availability-layer BACKLOG row is blocked on the parser reading `m_iHealth`, `m_flMana`, `m_hItems.NNNN`, `m_fCooldown`, `m_flCooldownLength`. Same file, same absence.
- A hero entity carries roughly 250 keys in the dump (252–256 measured across four heroes). The census extractor reads **5** (`internal/parse/positions.go:749`) — none of them health, mana, possession or cooldown. **Nothing is missing from the replay; the parser simply does not look.**

Merging them is not tidiness: it prices the parser extension **once**, as work, instead of twice, hidden inside two separate probes. Phase 1 measured what hiding it costs — a source route consumed four plans, three checkpoints and five pre-registration amendments before dying on power, and that was the design's _cheap_ outcome.

**What the re-read established, for the record** (all verified 2026-08-21, not recalled):

1. **A sixth `LessonSource` member is not required by any gate in this roadmap.** ADR-0020 §9 rewrote Phase C gate clause 2 to «≥1 NEW teaching source of the EPISODE class — an episode verdict on measured tier-3 factors plus a knowledge-base rule — reaching readers on forward-covered reports». `episode-rule` satisfies that and has since 2026-08-15. Phase 1's criterion 3 was stricter than the gate Phase 5 re-measures; nothing downstream depended on it.
2. **The roadmap asked for new sources because one validation leg is dead.** ADR-0020 clause 4 gave knowledge-base rules two: the Valve datafeed / M3 demo lobby for mechanics facts, and the Immortal etalon corpus for behavioural rules. The etalon leg is a logged corpse — the etalon holds zero positional episodes, permanently (`docs/DATA-VERDICTS.md`). **18 of 18 shipped `EPISODE_RULES` carry `verifiedBy: "datafeed"`; zero carry `"etalon-corpus"`** (`packages/core/src/analysis/lessons/episode-rules/index.ts`). That ratio is not a preference — it is the only passable lane.
3. **Eighteen rules is roughly what the current vocabulary can carry.** They took covered mechanism-rate 51.9% → 64.7%, crossing the Phase C 60% gate for the first time. The next move does not come from a nineteenth rule on the same thirteen knobs.

**Depends on**: Phase 1 (its kill and its re-read are what scoped this). Independent of Phases 2–4.
**Requirements**: AVAIL-01, AVAIL-02, AVAIL-03, AVAIL-04, AVAIL-05, AVAIL-06 — derived 2026-08-22 at planning time, one per numbered Success Criterion below plus the Tier-A/Tier-B split criterion 1 carries. They inherit SOURCE-03's intent (a teaching mechanism reaching real reports) without inheriting criterion 3's «sixth union member» framing, which finding 1 above retired.
**Success Criteria** (what must be TRUE):

1. The parser reads at least the resource keys the founder's canonical example needs — health, mana, item possession, cooldown state — and `pnpm replay:reparse-local` re-banks the `.dem` files still on disk against them. **Retroactivity is near zero and must be stated as such, not assumed**: 16 `.dem` files remain on disk (855.6 MB, measured 2026-08-21); everything else is forward-only on replays that die inside 57 days, so weekly ops discipline IS the data strategy here, not a chore.
2. `EpisodeRuleConditions` gains availability terms, and **the legs land together** — «he had a stun» teaches nothing without «and it was up, and he had the mana». A partial availability read is worse than silence («урок або мовчання»).
3. Before any availability term enters a rule, the field it rests on carries a corpus-scale verdict in `docs/DATA-VERDICTS.md`. ~~`m_fCooldown` / `m_flCooldownLength` are the named next trap: … whether the value is remaining-time, absolute-ready-time or last-started must be refereed against a known case — the datafeed already pins BKB at 95 s.~~ — **SATISFIED for all four keys 2026-08-22 by `01.1-03`** (`pnpm probe:cooldown-referee -- --all`, 0 vendor calls, bars frozen at `0c89253` before any number existed). The trap did NOT close the way it was feared: `m_fCooldown` **is** seconds remaining, at 96.6% (2,604/2,696) with absolute-ready-tick and elapsed-since-last-use both at exactly **0/2,696**, and the datafeed's BKB pin of 95 s is met by a post-use median of 94.900. `m_iHealth`/`m_iMaxHealth` are verified at 88.0 pp of seeded-placebo separation. Two verdicts are narrower than hoped and are the ones that bind: `m_flCooldownLength` is the duration **only where the wire publishes one** (a `0` length is not «no cooldown»), and **`m_flMana` is a corpse for the referee job** — B4 fired at 64.8% (1,962/3,026) against 0.75, which by the silence rule closes the whole «he had a stun, it was up, and he had the mana» shape, not just the mana half. Criterion 2 must be read against that. The standing warning stays: this repo has twice read a field as the thing its name suggested and been wrong.
4. ~~At least one shipped rule fires on an availability condition~~, and `pnpm report:candidates` is re-run with the coaching-rate and mechanism-rate delta stated in both halves, corpus and covered, **including when the delta is zero**. — **The first clause is STRUCK 2026-08-22 by founder ruling; the second was SATISFIED.** Struck in place with its reason rather than deleted, because a success criterion that silently changes after the work is done is indistinguishable from one that was never met (the same discipline Phase 1 applied to its own criterion 3).

   **What struck it: both candidate routes closed on bars frozen before their numbers existed, and neither can be reopened by more work.**

   - **§C** (`01.1-06`): the candidate fired at **59.6% (31/52)** against a frozen ceiling of **0.50** — C1 closed the direction at the first gate, so no user-facing text was ever written. It is a BASE-RATE failure and **more coverage cannot lower it**; the identical condition over every other hero fires at **59.0% (819/1,388)**, 0.6 pp away, so the hero scope bought nothing. Each leg alone: `hp≤0.50` is 96.3% corpus-wide (health at a death is near-tautological — §B2's 88.0 pp read correctly, not contradicted), and `onCd≥1` is 73.7%, the **fourth** number in the 69.7%/75.4% band that killed disable presence twice. C2 is independently unmeetable today: `|E| ≤ 1,474` against a frozen floor of **5,000**, and it opens only on the calendar (forward-only acquisition, ADR-0013).
   - **§D** (`01.1-07`): D0/D1/D2 pass; **D3 is UNREADABLE** — `Match.radiantNetworthLeads` is absent on **16/16** covered matches, so 0 episodes land in either stratum. A control that cannot be read is not a control that failed.
   - Three sweep cells sat inside the passing band (26.9%, 9.6%). **They were named in writing and refused** — taking one would be a threshold moved after its number.
   - Both are filed **`gated`, not `killed`** (founder ruling, «не вбивати на покритті»): «напрям мертвий» and «напрям ще не вимірюваний» are different records. But the gate is on COVERAGE only — reopening on coverage alone does not rescue §C's C1, which needs a different condition SHAPE.

   **Floor delta, both halves of both metrics: ZERO** — coaching 428/1,633 (26.2%) and 139/195 (71.3%); mechanism 258/1,633 (15.8%) and 128/195 (65.6%); by-source identical, denominators unchanged. Correct, because no rule was authored. **Nothing was reclassified and no threshold was loosened** — `.claude/rules/analysis-quality.md` is deliberately untouched, since neither rate moved.

   **AVAIL-05 therefore stays `Pending`, not `Complete`.** A `gated` row is a deferral, and `docs/ANALYSIS-ROUTES.md` defines `killed` as «measured and closed» against `gated` as «blocked on a named condition», with «a gate is not a queue position» as its standing sentence. The candidate CONDITION closed; the DIRECTION did not.

5. Swing two's own question — level investment — is answered against this vocabulary, closing D-07's hard ceiling of two. **Talents may be MEASURED but not NAMED** until the naming precondition clears: `data/mechanics-snapshot.json` at patch 7.41e holds 734 abilities and **zero** `special_bonus_*` entries, and hand-written class→name tables are forbidden (D-17, SPEC-0035, ADR-0015). The twelve `CDOTA_Ability_Special_Bonus_*` classes in the dump are all generic (`Armor_5`, `HP_175`, `Attack_Damage_253`, `Attributes`…), none hero-specific. — **SATISFIED 2026-08-22 by `01.1-07`, and D-07's ceiling of two is now SPENT: both swings are gone and no third exists.** What swing two answered, in one clause: **level investment clears every gate that measures the SIGNAL and fails the one that measures the CLAIM** — D0 (742/97,677 evaluable ≥ 500), D1 (26.0% < 0.50) and D2 all pass, while D3's control is unreadable because its stratum source is absent on **16/16 (100.0%)** covered matches, so the direction is filed `gated` in `docs/ANALYSIS-ROUTES.md` — its **first row ever** — and no user-facing text was written. _(Figures RE-READ 2026-08-22 with `pnpm probe:cooldown-referee -- --level-investment` after `b976649` unblocked the parser on 3 replays and the covered population grew **13 → 16 matches**; superseded 13-match reading: 606/97,677, 25.9%, 13/13. The DATA grew, the verdict did not move, and it is STRONGER for being unreadable on the larger population.)_ The naming ban held at zero cost and is now enforced by `apps/api/src/corpus/talentsAreNeverNamed.test.ts` rather than remembered; the datafeed counts above were re-derived, not quoted. **Nothing here reopens the budget**: D3 failed on the CONTROL's coverage, which is a `gated` route awaiting a specific ingest, not an unspent swing.

**⛔ Fair play**: every field above is Green post-match and **Red live**. A deductive «you could not have survived this» during a running match is the Red list's central case and is _more_ dangerous than a statistical claim, because it is instant and certain. This phase adds no live path and no route.
**Plans**: **7/7 plans executed**, and the count is literal on all seven: `01.1-01` … `01.1-07` each carry a `status: complete` SUMMARY. The progress table below still reads **In Progress**, and that is correct rather than stale — the phase has not been VERIFIED, and ~~`01.1-07` carries one genuinely unmet acceptance criterion (the re-bank reached 13 of 16; Windows Application Control blocked the rest)~~ — **struck 2026-08-22: `b976649` fixed the launch mode and the re-bank reached 16 of 16, verified by direct query (`parser_version` on 16 rows, `resourceSamples[0].level` present on 16/16), so that criterion is MET and this is no longer the reason the phase is unverified**. All plans run ≠ phase verified, and this line says so rather than letting a 7/7 imply it. Both of the phase's founder checkpoints have been answered: `01.1-02`'s freeze on 2026-08-22 (spec `approved` at `0c89253`, no bar moved) and `01.1-04`'s Tier-B routing decision on the same day (**`build`** — the full Tier B, both arrays). The «honest count is 3½» caveat that stood here while `01.1-04` was halted is retired, not deleted from the record: it lives in that plan's SUMMARY and in the git history of this line. Wave 1 runs two in parallel — the tracer and the pre-registration — and Waves 2–6 are strictly sequential, because each is gated on the verdict or the decision the one before it produced. Plans 04 and 06 each carry a branch, and **both branches of both plans write a SUMMARY**: every branch here is terminal, and Phase 1 measured both halves of the alternative trap (a SUMMARY on a non-terminal halt retires a branch permanently and silently; its absence on a terminal halt pins a shared requirement at `Pending` forever).

Plans:
**Wave 1**

- [x] 01.1-01-PLAN.md — Wave 1, tracer: the hero-resource stream end to end, `.dem` → Go → contract → TypeScript → zod → banked, re-banked on all 16 replays on disk and read by nothing (AVAIL-02)
- [x] 01.1-02-PLAN.md — Wave 1: mint AVAIL-01…AVAIL-06, then `docs/specs/0080-availability-layer.md` with four bars, four kill rules and four controls written before any number exists; founder-approved freeze (AVAIL-01, AVAIL-05, AVAIL-06). **Frozen 2026-08-22 at `0c89253`** — the founder approved §§A–D unchanged («approved — заморозити») and declined the offered amendment, so the bars Plan 03 runs against are byte-identical to the commit that wrote them before any number existed.

**Wave 2** _(blocked on Wave 1 completion)_

- [x] 01.1-03-PLAN.md — Wave 2: the `m_fCooldown` referee and the health/mana referee, run against the frozen bars; both verdicts banked in `docs/DATA-VERDICTS.md` in the same commit as the measurement (AVAIL-01, AVAIL-02)

**Wave 3** _(blocked on Wave 2 completion)_

- [x] 01.1-04-PLAN.md — Wave 3, `checkpoint:decision`: Tier B — build, reshape or defer, taken on Plan 03's banked verdict; then the possession stream with its join proven by two independent derivations (AVAIL-03). **Resolved 2026-08-22: the founder answered `build`** — the full Tier B, both handle arrays, items AND abilities — after being shown the 1.4% yield prior, the B4 falsification of the `build` option's own headline, and the ability leg's missing falsifier. All 3 tasks complete. The item leg's join is PROVEN by two independent derivations (99.8%, 137,284/137,556, one-to-one mapping); the ability leg is banked as **UNFALSIFIED** in `docs/DATA-VERDICTS.md` under a heading opened for it, because no ability entity carries an owner property (0 of 170 classes, searched exhaustively) and no measurement can currently fix that. AVAIL-03 is `Complete`.

**Wave 4** _(blocked on Wave 3 completion)_

- [x] 01.1-05-PLAN.md — Wave 4: `EpisodeFacts.resources` and the availability knobs, with a partial availability read made unrepresentable by the type rather than discouraged by a comment; re-banked at `EPISODE_FACTS_VERSION` 3 (AVAIL-04)

**Wave 5** _(blocked on Wave 4 completion)_

- [x] 01.1-06-PLAN.md — Wave 5: measure the candidate condition's fire rate against its base-rate gate FIRST, then one `datafeed`-ladder rule or a route row; the floor delta stated in both halves including zero (AVAIL-05). **COMPLETE 2026-08-22 — and the direction is `gated`, NOT `killed`, by the founder's ruling at the `gate="blocking-human"` checkpoint** («Не вбивати на покритті — рядок має бути `gated`, не `killed`», `9b266e7`). The candidate (Ogre Magi, `hp<=0.25` ∧ >=1 item on cooldown, frozen in `dd32dec` before it was counted) fires **31/52 — 59.6%** against §C's frozen ceiling of 0.50, so **C1 closed the CANDIDATE at the first gate** and no user-facing text was written; the complement over every other hero is **819/1,388 (59.0%)**, 0.6 pp away, so the condition is a property of dying. The row banked in `docs/ANALYSIS-ROUTES.md` § Routes — `gated` (`71cf026`, 1 insertion / 0 deletions) **separates the two failures**: C2/coverage IS the gate (1,474 evaluable against a floor of 5,000, forward-only, opens on the calendar), while **C1 is not a gate and more coverage cannot lower 59.6%**. Task 2 did not run — its `<precondition>` is false. Floor delta **ZERO in both halves of both metrics**, re-confirmed on a third run. **⚠ AVAIL-05 stays `Pending`**: its headline demand is a shipped rule, and its escape clause needs the direction to CLOSE — a `gated` route is blocked, not closed.

**Wave 6** _(blocked on Wave 5 completion)_

- [x] 01.1-07-PLAN.md — Wave 6: swing two — level, XP, ability points and facet key on the same stream; answered against the §D bar, given the direction's first-ever route row, talents pinned as unnameable, D-07's budget recorded as spent (AVAIL-06). **COMPLETE 2026-08-22.** The four keys ride the `resourceSample` rows that already existed — four columns, not a fifth stream — and `facetKey` is banked as the decimal DIGITS of a `uint64` rather than as a number (SPEC-0066's lesson applied before it cost anything). Both §D candidates were frozen at `6bd4d99` in a commit containing no fire count, mirroring §C's discipline. **D0/D1/D2 PASS for both; D3 is UNREADABLE** — `Match.radiantNetworthLeads` is absent on **16/16 (100.0%)** covered matches, so 0 of 742 episodes land in either stratum and §D's frozen «survives only if the two strata sit within 10 pp» is not met by two rates that do not exist. Filed `gated` (coverage of the CONTROL), the direction's **first-ever** `docs/ANALYSIS-ROUTES.md` row, with the absence itself recorded. The base rate is the number a reopening must answer: the pooled condition separates a death from a random alive second of the same victim by only **3.7 pp**, the unspent-point half by **6.1 pp** _(RE-READ 2026-08-22 with `pnpm probe:cooldown-referee -- --level-investment`; superseded 13-match pair 2.2 pp / 4.6 pp — both came out WIDER on the bigger population, so the old pair would hand a reopening a bar 40–70% too easy)_. ~~**⚠ The re-bank is 13 of 16, not 16 of 16** — Windows Application Control blocked the freshly linked parser mid-run and still does; 3 matches (288 episodes, 0.3%) hold pre-bump rows and are re-parsable while their `.dem` remain on disk.~~ **STRUCK 2026-08-22: the re-bank is 16 of 16.** `b976649` found the diagnosis incomplete — Smart App Control's verdict is not stable across time and had inverted, so `go run` (the mode the parser used) is refused while a `go build` binary runs — and now picks the launch mode by measurement. All three re-parsed; `parser_version` on 16 rows and `resourceSamples[0].level` present on 16/16, by direct query. **This is also why every §D figure above moved: the population grew 13 → 16 matches and the evaluable set 606 → 742. The data grew; the verdict did not.** That failure is also what exposed a real bug, now fixed: the read schema had made the four columns REQUIRED, which would have thrown on any row an expired replay left un-upgradable forever.

### Phase 1.2: The Report Worth Returning To (INSERTED 2026-08-22)

**Goal**: The report a founder would open again without being asked. Two things are wrong with it and they are not the same kind of wrong: it is **untrustworthy** in three named places, and its information architecture does not hold what it already knows. This phase fixes the first, then rebuilds the second — mobile-first and platform-neutral, because the founder reads reports on a phone and intends React Native later.
**Depends on**: Nothing. Deliberately ordered BEFORE Phases 2 and 3 — both serve a report that currently misfires.
**Requirements**: REPORT-01, REPORT-02, REPORT-03, REPORT-04, REPORT-05, REPORT-06, REPORT-07
**Visible**: YES — the report itself, which IS the product.

**Why this exists, and why now.** On 2026-08-22 the founder walked the live app for the first time in 25 days (measured: `sessions` held 2 rows, newest 2026-07-28) and dictated a defect list. One finding outranks the rest: on an Undying game the report said **«Економіка лайнінгу відстала — 24 cs@10 проти ~34»**, and his answer was _«а коли ж добивати крипів, якщо я в цей час добивав ворожих героїв?»_. The detector read a low creep score as a farm failure without asking what he was doing instead. That is the **third** hit of the same class — `laning.deaths` trade-blindness was caught 2026-08-18 and again 2026-08-20 — and `.claude/rules/analysis-quality.md` opens by saying a confidently wrong claim destroys trust faster than an obvious correct fact.

**The finding that reframed the plan.** That defect is an ANALYSIS defect, but it was discoverable only by LOOKING. The orchestrator had framed «make the product usable» and «make the product say more» as competing tracks; the Undying case shows they are not. **Looking is how analysis defects are found.** 25 days without a sign-in were 25 days of these accumulating invisibly.

**THE DESIGN ALREADY EXISTS AND WAS NEVER TAKEN — read it before planning anything (found 2026-08-22).**

Phase 1.2's largest apparent unknown — «rebuilt into WHAT?» — is mostly already answered, in a place the planner cannot see: the **Claude Design project «DotaCoach — Screens»** (`2bda625e-ea42-49a7-9413-1010b4111926`), with its design system at `1dddff03-01c8-4698-9ef1-4c261f43555c`. These are NOT in the repo. `docs/BACKLOG.md` row 8 has said since 2026-08-18 that they were never implemented; that is still true.

| artifact                          | status  |                      size | what it holds                                                                                                                                                           |
| --------------------------------- | ------- | ------------------------: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Shell.dc.html`                   | live    | not measured this session | shell chrome — rail, surfaces row, 1080 container (README, «Структура макетів (перемальовано 2026-08-13)»)                                                              |
| `Match.dc.html`                   | live    |                  80,961 B | the match screen — the largest artifact in the project                                                                                                                  |
| `Entry and Matches.dc.html`       | live    | not measured this session | entry surface + match list                                                                                                                                              |
| `Progress and Focus.dc.html`      | live    | not measured this session | progress/focus surface                                                                                                                                                  |
| `Subscription.dc.html`            | live    | not measured this session | subscription surface                                                                                                                                                    |
| `Match Phone.dc.html`             | live    | not measured this session | the phone «Звіт» artboard drawn and ruled 2026-08-30 (`01.2-09`, founder ruling `approve`) — see `docs/specs/0083-report-information-architecture.md` § Mobile contract |
| `study-Report-Directions.dc.html` | archive |                  28,557 B | report directions, incl. the canonical «Хронологія матчу» — README's own «Архів (не чинні екрани, лишені як референс)»; direction 1c was taken into «Хронологія»        |
| `sketch-Overview.dc.html`         | archive |                  19,817 B | overview surface — README's own «Архів (не чинні екрани, лишені як референс)»; «NOT implemented (Overview also not computed)»                                           |
| `sketch-Match-Room.dc.html`       | archive |                  18,448 B | room sketch — README's own «Архів (не чинні екрани, лишені як референс)»; read against the 2026-08-22 re-scope, since the room now only SHARES                          |
| `ux-audit.md`                     | doc     |                   4,227 B | numbered UX directions with measurements                                                                                                                                |
| `cleanup-checklist.md`            | doc     |                   6,587 B | —                                                                                                                                                                       |

**Corrected 2026-08-30 (`01.2-09-PLAN.md` Task 3), against the canonical
project's own `README.md` («Структура макетів (перемальовано 2026-08-13)»)
rather than this ROADMAP's prior citation of it.** The table above previously
cited two of the three ARCHIVED files (`study-Report-Directions.dc.html`,
`sketch-Overview.dc.html`) as live material and named none of the four other
live surfaces (`Shell`, `Entry and Matches`, `Progress and Focus`,
`Subscription`) at all. The `status` column now reads directly off the
README's own live/archive split rather than being inferred from which files
this ROADMAP happened to cite before.

**`ux-audit.md` (2026-08-12) already answers questions this phase was about to re-ask.** Its own framing is «напрями для екранів, НЕ вимоги; продукт вирішується в коді й спеках» — so it is a seed, not a contract, and it does not override anything decided since. But it holds four things that bear directly on the criteria above:

- **§D — the damage expander is already designed, INCLUDING the corpse.** «Рядок героя → розгортається в список джерел (`bySource` вже є в даних). ВАЖЛИВО: фіз/магія/чиста ПОКИ НЕ малювати як дані — enum типу урону ще не декодований (спершу проба); можна закласти МІСЦЕ під нього з плейсхолдером.» Written **2026-08-12, one day BEFORE** SPEC-0056 ran the probe and its decode failed. The design independently reached the same verdict criterion 5 above reaches, and it already prescribes the honest shape: a placeholder holding the space, never numbers pretending to be a damage type. **This is the answer to the founder's Dota Plus comparison** — the reachable half was designed, and never built.
- **§A — the thin-report state is designed.** «Чесно тонкий звіт не має виглядати зламаним»: 195 of 1,410 reports carry exactly 2 insights (13.8%) and read as «щось не завантажилось». Directly relevant to «все навалено на кучу» — the opposite failure, same missing hierarchy.
- **§B — the no-rank state is designed** (SPEC-0054): missing benchmarks get their OWN dataCoverage-style line rather than silently vanishing.
- **§C — the current page order is recorded WITH its reasons**, including two deliberate decisions a rebuild must not casually undo: frames sit ABOVE damage («кадр ставить питання, урон лише показує числа»), and the report header is EMPTY by founder decision after IMP was removed («ніщо краще за число, яким заборонено користуватись»).

**Consequence for planning.** Do NOT generate a fresh UI-SPEC before reading these — `gsd-ui-researcher` would re-derive a design that already exists and was already paid for, which is the third time this material would be produced and dropped. The honest sequence is: read the existing artifacts → identify what the 2026-08-22 inventory INVALIDATES (mobile-first is new; the room re-scope is new; «Подробиці» over «розгортка» is new) → then decide whether a contract is still missing. `docs/BACKLOG.md` row 8 item ③ — the founder's standing order for a competitor UI analysis and an app-wide correction — is the same track, not a separate one.

**Success Criteria** (what must be TRUE):

1. **The three trust defects are closed, each with a diagnosis before a fix.**
   - **①** The laning verdict does not fire on a low creep score without accounting for what the player did instead. A kill is acceptable: if the detector cannot be made context-aware honestly, it stays silent — «урок або мовчання». Third hit of a known class, so the fix must address the CLASS, not this hero.
   - **②** «Tinker — від Tinker» — self-attributed deaths in the chronology (`screens/2.png`). **MEASURED after the founder reported it, and it is NOT a display bug.** On match `8958140383` hero 34 (Tinker) carries **140 `deathEvents`** where every other player carries 10–14, in a 49-minute game — independently reproduced by the orchestrator. Corpus-wide: **1,878 of 168,821 death events are self-attributed (1.11%), and 1,485 of those (79.1%) are Tinker.** Two distinct populations print the same line and they need different fixes:
     - **Tinker (hero 34)** — 23 players affected, `deathEvents` length wrong on ALL 23, max excess 186. **These are not hero deaths at all** — a FIELD-SHAPE defect.
     - **Meepo (hero 82)** — 39 players, length CORRECT on 38 of 39. Real deaths carrying the wrong attacker — an ATTRIBUTION defect.
     - **Neither is the banked «deliberate suicide-to-creeps» item**, which is an INTERPRETATION defect on a genuine death. Same surface line, three different roots. The honest answer here turned out to be measurable rather than «unknown» — it just required asking the database instead of squinting at the PNG.
     - **The blast radius is not the chronology.** `deathAttribution.ts:161` feeds the shipped `death-attribution` `LessonSource`, and the same events reach `rotations.ts`, `giftedSpace.ts`, `deadMapDeath.ts`, `rotationDeath.ts`, `roomTeamLayer.ts` and `episodeFacts.ts`. A field-shape defect is therefore reaching TEACHING, not just rendering, which is why this sits in Tier 0 rather than with the shell work.
     - **This is the third time this repo has read a field as the thing its name suggested** (`packages/core/src/domain/replayDerived.ts:238` carries the standing warning; `value`-is-not-gold and `is_target_hero` are the prior two). CLAUDE.md's «generated facts are not written facts» rule exists for exactly this shape.
     - _Timestamp correction: the first draft of this criterion listed the sixth occurrence as 8:32, read off the screenshot by the orchestrator. Banked data says **8:34 (t=514)**; t=512 carries attacker 74 (Invoker). The count of six is right, that timestamp was not — recorded rather than silently fixed, because a criterion quietly corrected after the fact is indistinguishable from one that was never wrong._
   - **③** «Повні дані по цьому матчу / Джерело даних віддало всі відстежувані метрики» is presented as a finding. It is a statement about the report's own completeness, not about the match. It must not occupy the place a lesson occupies.

2. **The report's information architecture is rebuilt, not patched** (founder ruling 2026-08-22, chosen over targeted fixes with the 5× cost difference stated). His words: «все навалено на кучу, неінформативно». Three symptoms, one cause:
   - content piled without hierarchy;
   - topic-shaped lessons that «про щось говорять, але ні про що конкретно» — the reader cannot tell what knowledge they gained;
   - in-report navigation that is broken by construction: the expander opens at the END of the page, so following a link means scrolling back.

3. **Mobile-first, and platform-neutral by construction** (founder ruling 2026-08-22). Not «also works narrow» — a phone-shaped report is a different design, not a different breakpoint. Report components land in `packages/ui`, platform-neutral per `.claude/rules/frontend.md` (no `window`/`document` in shared components), because the founder intends iOS/Android via React Native and `CLAUDE.md` already records `apps/mobile/` as an Expo/RN seam reusing `packages/core` + `packages/ui`. **This does NOT mean building React Native now** — that would be the speculative abstraction the repo's rules forbid. It means not erecting a new web-only barrier during a rewrite that would otherwise have to happen twice.

4. **«Хронологія» survives.** It is the ONE thing the founder praised — «сама задумка мені подобається, треба тільки довести аналіз до ідеалу». The rebuild carries it forward; only its analysis improves.

5. **Vocabulary, and the damage view — with one half of it already known to be DEAD.** «Розгортка» is not a word anyone uses; the founder's instruction is to take «Подробиці» from Dota Plus. That half is a wording fix and it is free.

   **The damage half was written as a trap and is corrected here, before planning.** The first draft of this criterion said the damage view «must not be poorer than Dota Plus». Parity with Dota Plus requires naming the damage TYPE — and that is a **banked corpse**: SPEC-0056 shipped 2026-08-13 with its decode FAILED at its own pre-registered bar, «both enums stay numbers», and `damageCategory` carries **382 distinct values including `uint32 −1`** — «either not an enum or read off a wrong shape» (`docs/DATA-VERDICTS.md`). An unconditional deliverable standing in front of a gate that has ALREADY refused is the same defect as Phase 1.1's SC4 and Phase 3's criterion 3. **Third occurrence; this one was caught by the founder asking what the criterion meant.**

   The founder's request decomposes into three halves in three different states, and the criterion binds only what is reachable:

   - **Damage TYPE — DEAD, and stays dead here.** No wording, threshold or framing reopens it. Reopening needs a different instrument, not a different bar.
   - **The contribution of DOMINATED CREEPS — REACHABLE and verified.** `damage_source_name` names the owning hero on every damage entry and illusions credit their owner (`docs/DATA-VERDICTS.md`); SPEC-0058 implemented it 2026-08-13. **This is what must replace the shrug** currently printed as «Шкода, яку Valve не зараховує жодному герою» — a bucket that names its own ignorance where an owner is in fact known.
   - **«Не тільки нанесена шкода» — REACHABLE, unbuilt.** The founder's parenthetical points at the dealt-vs-mitigated row already in `docs/BACKLOG.md`; `m_flPhysicalArmorValue` and `m_flMagicalResistanceValue` are in the dump. Whether it lands in THIS phase is a scoping decision, not a promise made here.

   **What this criterion therefore requires:** the shrug bucket is replaced wherever ownership is actually known, and wherever it is NOT known the report says what it does not know instead of implying Valve is at fault. The founder asked for a separate brainstorm on this — it is scoped there, not decided here.

**Explicitly OUT of scope, by founder decision 2026-08-22 — each with its reason, because a deferral without one decays into a gap nobody re-opens:**

- **Кімнати — SCOPE CHANGED, not merely deferred.** His ruling: «всі дані і аналіз буде в самому звіті, а не розширюватись кімнатою». This CONFIRMS and sharpens the 2026-08-20 re-scope of Room to «просто посилання»: a room is a way to SHARE a report, never a place where extra analysis lives. Consequence for this phase: any temptation to put a finding «in the room instead» is now closed — if it is worth saying, it belongs in the report. Consequence for SPEC-0073: the room's own surface shrinks rather than grows.
- **Прогрес і фокус — needs a JOINT BRAINSTORM before it can be planned at all.** His words: «поки не бачу, як розвивати цей напрямок… можливо окремий сумісний брейншторм допоможе», and earlier «поки не знаю, що я там хочу бачити». Planning it now would mean inventing a destination for him. It is a session of its own, and possibly a phase of its own, but it is NOT designable from the outside.
- **Підписка — deferred to a named moment, not indefinitely.** His words: «буде видно перед справжньою бетою, перед деплоєм для користувачів». That places it against Phase 5 (external-contact readiness) and Phase 6 (closed beta), not against a vague later.
- **The damage brainstorm.** Named separately because the founder flagged his own requirement as possibly imprecise («можливо я неточно виразив свою вимогу»). Criterion 5 above records what is dead, what is reachable and what is unbuilt, so the brainstorm starts from measured ground rather than from a wish.

**One shell defect is NOT purely UI, found while banking (2026-08-22):** `apps/api/src/routes/players.ts:13` caps the match list at `.max(20).default(10)`. **A paginating UI cannot reach 1,638 matches without changing the route contract**, so «missing pagination» is a server change first. Recorded here so the shell wave is not planned as a frontend-only task.

**The SHELL defects** — header, personal cabinet, pagination, filtering, footer, the misplaced feedback box with no submit button, the «вікно» concept that shows 10 of 1,638 matches — are real and banked in `docs/BACKLOG.md` row 8, but they are a separate wave. The report is what the founder attacked hardest and what the product IS.

**Plans:** 10/10 plans complete

- [x] 01.2-08-PLAN.md
- [x] 01.2-09-PLAN.md
- [x] 01.2-10-PLAN.md

**Wave 1**

- [x] 01.2-01-PLAN.md
- [ ] `01.2-01-PLAN.md` — wave 1 · tracer: drop the self-attributed death entries the vendor's own `deaths` scalar says are extra; mint REPORT-01…07; pre-register the length arm's bar
- [ ] `01.2-02-PLAN.md` — wave 2 · measure the array shape corpus-wide (0 vendor calls), ship or refuse the length arm against that frozen bar, pin `TeamChronology` against the defect
- [ ] `01.2-03-PLAN.md` — wave 3 · the laning cs@10 trade-blindness, third hit of the class: a pre-registered bar with a placebo-window control, then a context branch or the `945feda` withdrawal, on BOTH `laningLastHits` and `laneCsDiff`
- [ ] `01.2-04-PLAN.md` — wave 2 · the completeness note out of the lesson band; «Подробиці»; the damage shrug names what WE do not know; founder checkpoint on dealt-vs-mitigated scope
- [ ] `01.2-05-PLAN.md` — wave 2 · the founder decides the target information architecture in front of the already-built `#/design` lens, then it becomes SPEC-0083 and is frozen
- [ ] `01.2-06-PLAN.md` — wave 3 · rebuild the report to SPEC-0083: bands, findings that open in place, a phone-first base layout, scroll reset on a view change
- [ ] `01.2-07-PLAN.md` — wave 4 · founder-scoped `packages/ui` extraction, «Хронологія» verified end to end, every REPORT id's disposition read from its own body

**Wave 2** _(blocked on Wave 1 completion)_

- [x] 01.2-02-PLAN.md
- [x] 01.2-04-PLAN.md
- [x] 01.2-05-PLAN.md

**Wave 3** _(blocked on Wave 2 completion)_

- [x] 01.2-03-PLAN.md
- [x] 01.2-06-PLAN.md

**Wave 4** _(blocked on Wave 3 completion)_

- [x] 01.2-07-PLAN.md

**Gap closure (planned 2026-08-30, `--gaps`).** `01.2-VERIFICATION.md` closed the phase at 5/7 must-haves with two gaps, REPORT-02 and REPORT-05. The founder's 2026-08-30 directive splits them: REPORT-02 gets **zero code** and is formalized as an accepted non-completion citing `docs/specs/0081-death-events-shape.md` § Results; REPORT-05 is **the only real work**, and the phone layout is its own layout rather than a breakpoint. Measured this session over the canonical design channel and shaping the plans: the phone layout does not exist in the canon either — `Match.dc.html` carries zero `@media` rules and a 1080 px container — so it is DRAWN, not transcribed, and drawn from the main session because the design channel is absent in every executor.

- [ ] `01.2-08-PLAN.md` — wave 1 · REPORT-02 closed as an accepted non-completion, documentation only: the 2026-08-23 and 2026-08-30 rulings reconciled in writing and append-only, the measurement refreshed or its staleness named, and the standing `pnpm probe:death-events` obligation given an operational home in `docs/RUNBOOK.md` §1
- [ ] `01.2-09-PLAN.md` — wave 1 · the phone report DRAWN against the canon and ruled on by the founder, answering all three questions SPEC-0083 § Mobile contract names UNDESIGNED; the answers written into the spec as an implementable contract, and the ROADMAP's design inventory corrected against the project's own README
- [ ] `01.2-10-PLAN.md` — wave 2 · the phone report BUILT as its own named layout selected by one root parameter, with the viewport measured in a single web-only wrapper, walkable at 375 px on `#/design` without a database, and REPORT-05's disposition read from its own body

### Phase 1.3: The Complete Read (INSERTED 2026-08-23)

**Goal**: The product stops reasoning on a fraction of the data it already owns. Everything the
replay carries is INVENTORIED — generated, not remembered — the parser reads everything that
answers a named question, a mechanism detects when a Dota patch changes the picture, and storage
is redesigned so adding a stream is no longer a database risk.

**Depends on**: Nothing. Deliberately ordered before Phases 2–6, all of which serve analysis
built on the fraction this phase closes.

**Requirements**: READ-01, READ-02, READ-03, READ-04, READ-05, READ-06,
READ-07, READ-08, READ-09, READ-10, READ-11, READ-12, READ-13, READ-14,
READ-15

**Visible**: NO, declared in advance. See the list entry above for why that was accepted.

**Why this exists.** The founder has been saying for months that «постійно ігнорується загально
можлива картина даних і висновки на ній не робляться, а лише на частині цих даних». On
2026-08-23 it was measured instead of debated, at 0 vendor calls, against
`docs/generated/replay-schema.json` and `services/replay-parser/contract.json`:

| Layer                  | The replay carries | The parser reads | Never read |
| ---------------------- | -----------------: | ---------------: | ---------: |
| Combat-log event types |                 20 |                9 |     **11** |
| Hero-entity properties |                272 |               19 |    **253** |
| Class×property pairs   |             45,920 |         43 names |          — |

He is right, and the unread half is not marginal — it is his own feature list. `HEAL` (26
fields, unread) is the healing matrix Dota Plus sells, and it separates `heal_from_lifesteal`
from `heal_from_regen`. `ABILITY` (20, unread) is every cast with level, toggle state and
charges — the foundation for MICROCONTROL and for how items were USED rather than bought.
`PLAYERSTATS` (13, unread) carries `stun_duration` and `slow_duration`, the raw source behind
Dota Plus's ЕФЕКТИ tab. `heroDeath` emits 7 fields where `DEATH` carries 35, including
`event_location`. `ownedUnit` emits an aggregate census, not the time-aware attribution that
«вплив задомінованих кріпів» needs.

**The counter-example that removes the difficulty excuse:** the `damage` stream emits 32 fields
against 29 available. Where a stream was designed against a question, coverage is already
complete. The gap is not difficulty — it is that most streams were never designed against one.

**«Хто і як резистив» is a DERIVATION, not a read.** No combat-log event carries a mitigation
field. Dota Plus's «ШКОДУ ЗНИЖЕНО» is expected-versus-landed damage against the target's armour
and resistance at that instant. Every input exists unread on the hero entity
(`m_flPhysicalArmorValue`, `m_flMagicalResistanceValue`, `m_nTotalDamageTaken`,
`m_iRecentDamage`, `m_iBaseDamageMin`/`Max`, `m_iDamageBonus`). The first two are the pair
`01.2-04` deferred on the founder's `defer` the same day — so that deferral, not a decode and
not a vendor, is what stands between the product and a mitigation view.

**Success Criteria** (what must be TRUE):

1. **The inventory is COMPLETE and GENERATED, and it is the source.** Every field the replay
   carries is recorded by a tool, not by a person — extending today's `pnpm replay:schema-dump`
   past its one-replay snapshot. «Зафіксувати УСЕ, що несе в собі реплей. Генерувати документ і
   зробити його джерелом» (founder, 2026-08-23). `pnpm docs:field-audit` already enforces «not
   in the dump = does not exist»; this criterion makes the dump itself complete rather than a
   sample of one build.

2. **A drift mechanism detects when the client changes the picture.** «Побудувати механізм
   перевірки, щоб контролювати зміни в клієнті.» Today the dump's freshness is a REMEMBERED
   obligation — `CLAUDE.md` says re-run it after a patch, and nothing fails if nobody does. A
   patch that adds, removes or renames a field must be surfaced by a check, not discovered by a
   wrong answer. This is the same defect class `.claude/rules/frontend.md` records about its own
   colour rule: a rule with nothing to fail it is not enforced.

3. **Every unread event type is either read or carries a written reason.** Silence is not an
   answer; «we never got to it» is not a reason. A type left unread names what question it would
   have answered and why that question is not being asked yet.

4. **Entity-property selection is made BY QUESTION and recorded as such.** 45,920 class×property
   pairs exist and banking them is not a plan — Phase 1.1 ended with a widened stream whose knobs
   no rule read and said so in its own SUMMARY. Each property added names the question it answers
   BEFORE it is added (`docs/REPLAY-INVENTORY.md` § «The rule this section must not be read as
   licensing»).

5. **Storage is redesigned and broken window 2 is CLOSED.** Founder ruling 2026-08-23:
   «Перепроєктувати зберігання в тій же фазі.» The Tier-B payload is ~21 MB per jsonb row, 337 MB
   over 16 matches, and it has already crashed the Postgres backend mid-reparse. Adding five
   streams to that shape multiplies a known failure. The phase closes with a storage design that
   makes adding a stream ordinary.

6. **The floor delta is stated in both halves of both metrics, and is expected to be ZERO.** This
   phase ships no teaching source and no detector by construction. A non-zero delta here means
   something was changed that should not have been.

**What this phase does NOT decide.** What to BUILD on the completed read. The founder was
explicit: «і тільки після цього планувати наступний крок: можливо отримані дані перевернуть усю
роботу.» Candidate consumers already named and deliberately NOT scoped here — the damage/
mitigation matrix, the healing matrix, microcontrol, dominated-creep impact, meta heroes and item
builds, hero/item/talent compatibility, a retention dashboard, and SPEC-0084's damage-type decode
(approved, frozen `e9f012f`, unstarted).

**Plans:** 18/17 plans complete

- [x] 01.3-01-PLAN.md
- [x] 01.3-02-PLAN.md
- [x] 01.3-03-PLAN.md
- [x] 01.3-04-PLAN.md
- [x] 01.3-05-PLAN.md
- [x] 01.3-06-PLAN.md
- [x] 01.3-07-PLAN.md
- [x] 01.3-08-PLAN.md
- [x] 01.3-09-PLAN.md
- [x] 01.3-10-PLAN.md
- [x] 01.3-11-PLAN.md
- [x] 01.3-12-PLAN.md
- [x] 01.3-13-PLAN.md
- [x] 01.3-14-PLAN.md
- [x] 01.3-15-PLAN.md
- [x] 01.3-16-PLAN.md
- [x] 01.3-17-PLAN.md

ordering constraint that precedes Plans 08 and 09 — otherwise the phase would
bank new streams into the very payload shape it came to fix (D-18).

- [ ] `01.3-01-PLAN.md` — wave 1 · falsifiable audit gate for the 25 declared-but-unseen combat-log types, mint READ-01…15 in both homes, ADR-0025 (the read model) recorded before any code implements it
- [ ] `01.3-02-PLAN.md` — wave 1 · ADR-0026 (storage) plus SPEC-0085 (derived replay storage) and SPEC-0086 (the read floor), written before either line of code exists
- [ ] `01.3-03-PLAN.md` — wave 1 · the three OOM probes (`probe:attribution`, `duel:benchmarks`, `item:benchmarks`) converted to the memory-safe streaming pattern already proven by `damageEnumProbe.ts`
- [ ] `01.3-04-PLAN.md` — wave 2 · `goParserLauncher.ts` extracted and reused by the schema dump, a `question` field lands on every existing `contract.json` stream entry, armour/resistance fields ride the existing `resourceSample` rows
- [ ] `01.3-05-PLAN.md` — wave 2 · SPEC-0087 (D-09's drift signature bar) and SPEC-0088 (D-17's universal/common/rare verdict rule) frozen before any number that could bend them exists
- [ ] `01.3-06-PLAN.md` — wave 3 · `itemStates` re-encoded into a static descriptor plus a volatile delta, with the measured before/after payload stated; `checkpoint:decision` on the concrete encoding shape
- [ ] `01.3-07-PLAN.md` — wave 4 · the storage schema change lands on `match_replay_derived` (per-stream jsonb columns + `stream_manifest`), on the shape Plan 06's checkpoint decided
- [ ] `01.3-08-PLAN.md` — wave 5 · the eleven observed-but-unread combat-log types (`HEAL`, `ABILITY`, `ABILITY_TRIGGER`, `CRITICAL_DAMAGE`, `PLAYERSTATS`, `TEAM_BUILDING_KILL`, `KILLSTREAK`, `MULTIKILL`, `BUYBACK`, `FIRST_BLOOD`, `GAME_STATE`) read
- [ ] `01.3-09-PLAN.md` — wave 6 · `heroDeath` widened 7 → 35 fields, `ownedUnit` turned time-aware
- [ ] `01.3-10-PLAN.md` — wave 7 · the census folded into the single extraction pass; the combat-log layer of the inventory emitted with all three columns (`declared` × `observed` × `read`) real
- [ ] `01.3-11-PLAN.md` — wave 8 · the entity-property layer of the inventory answered with three columns, and D-03's sampling-step contribution to the gap settled by measurement
- [ ] `01.3-12-PLAN.md` — wave 9 · the third layer closed — manta's 282 message callbacks and `OnGameEvent` inventoried at parity with the other two, plus the generated index summarising all three
- [ ] `01.3-13-PLAN.md` — wave 10 · the drift mechanism's static and live legs (`declared.go`, `replayDriftCheck.ts`, `pnpm replay:drift`) make a client/patch change FAIL instead of silently drifting
- [ ] `01.3-14-PLAN.md` — wave 10 · D-06's read-model semantics land in `docsFieldAudit.ts` and `CLAUDE.md` in the same commit
- [ ] `01.3-15-PLAN.md` — wave 11 · the designed sample selected (`replaySampleSelect.ts`) and run, answering the 25 types' verdicts against SPEC-0088
- [ ] `01.3-16-PLAN.md` — wave 12 · the field description layer — provenance-tagged prose per distinct field name, `pnpm replay:describe --coverage`
- [ ] `01.3-17-PLAN.md` — wave 13 · phase close on its own numbers: the criterion-6 floor delta, requirement dispositions read clause-by-clause, RUNBOOK synced to every changed CLI

**Phase 1.3 closed 2026-08-25, all six Success Criteria CLOSED, verdict quoted with its
own number, never an adjective** (`01.3-17-PLAN.md` Task 3):

1. **CLOSED.** The inventory is generated and is the source. Four generated artifacts exist —
   `docs/generated/replay-inventory-{combatlog,entities,messages,index}.json` — three layer
   files split by layer plus a generated index, cross-pinned by `replayInventoryIndex.test.ts`.

2. **CLOSED.** `pnpm replay:drift` (three legs: static CI, live census-vs-artifact,
   patch-identity) HALTS on real, measured drift against the current 16-replay corpus and
   requires `--acknowledge` to clear — verified live, not merely wired.

3. **CLOSED.** All eleven observed-but-unread combat-log types are read; the remaining 25
   declared-but-unseen types each carry a verdict in
   `docs/specs/0088-declared-but-unseen-verdicts.md` § Results, none silent.

4. **CLOSED for what shipped.** Every field this phase banked (the eleven floor types,
   `heroDeath`'s widening, `ownedUnitSample`, the armour/resistance pair) carries its own
   written question in `contract.json` (READ-09). The remaining 253 hero-entity properties
   and the wider 45,920 class×property universe stay UNBANKED by the same rule — named, not
   silently skipped.

5. **CLOSED, after an undisclosed regression was found at phase close and fixed the same
   day.** Per-stream jsonb columns + `stream_manifest` replace the single Tier-B blob;
   `itemStates` re-encoded (−61.5% measured); the three OOM tools stream under the default
   heap. Broken window 2 (`.planning/WINDOWS.md` id 2) is substantially mitigated by the
   decomposition, though a narrower, related risk remains open (`.planning/WINDOWS.md` id 5,
   `derivedPayload()`'s full-composed-row read) — named there, not claimed fixed here.
   **The miss, named rather than smoothed over:** the phase-close code review (`01.3-REVIEW.md`
   CR-01) and the independent verification pass (`01.3-VERIFICATION.md`) each found the SAME
   undisclosed defect — six call sites across five scripts (`deathStateProbe.ts`,
   `rankAgreementProbe.ts`, `itemMatchupProbe.ts`, `saveItemWindowProbe.ts` twice, and the
   already-logged `episodesProbe.ts`, `.planning/WINDOWS.md` id 4) still tested `raw` for a
   stream key with the pre-decomposition predicate, silently returning zero/near-zero rows for
   any match parsed by the current parser — none of this phase's 17 plans caught it or
   disclosed it. Closed the same day by a gap-closure task, verified live against the corpus
   (every fixed predicate recovers the same 16 matches the old one silently missed) and pinned
   by `rawStreamKeyPin.test.ts` (forbidden-key list derived from `streamManifest.ts`, watched
   to fail before landing). Commits `c6bf45c`, `523ff21`, `fd055e3`;
   `01.3-GAP-SUMMARY.md` has the full account, including that
   `.planning/WINDOWS.md` id 5's OOM was reproduced live during this fix's own verification and
   stays open.

6. **CLOSED, delta ZERO.** Same-session `pnpm report:candidates` before/after: coaching
   432/1,633 (26.5%) / 139/195 (71.3%) covered; mechanism 258/1,633 (15.8%) / 128/195 (65.6%)
   covered — byte-identical to Plan 01's BEFORE reading on every figure, by-source line, and
   §1. Predicted and confirmed: this phase shipped no `LessonSource` member and no detector.

**What did NOT close, named plainly.** The entity-layer census (layer 2, SC1/SC4) covers 11
of 16 on-disk replays, not 16 — Plan 11's own 6 MB per-artifact byte bound, a documented
ceiling. Description coverage (D-14, a SEPARATE completeness from existence) stands at 183 of
964 minted names (~19.0%), an honest starting rate the requirement itself says cannot close
in one phase. SPEC-0089's designed sample (READ-04) was approved by the founder for
acquisition but the `hasDerived` reuse-avoidance guard defeated it net-zero — the 22/30-hero
coverage gain it predicted was never realised in the corpus (`docs/BACKLOG.md` § Parser-version
drift). None of these three block any Success Criterion above; each is filed as its own open
line so it is not mistaken for closed.

### Phase 1.4: The Own-Corpus Door (INSERTED 2026-08-25)

**Goal**: The founder's own recent matches carry the streams Phase 1.3 made readable, reached through a door that does not exist today and without weakening the guard that protects the weekly loop.

**Depends on**: Phase 1.3 (the read floor and the current `PARSER_VERSION`).

**Requirements**: TBD

**Visible**: NO, declared in advance. It is a precondition: without it, Phases 1.5 and 1.6 render and discuss `public:HERALD_GUARDIAN` games.

**The measured problem** (2026-08-25, direct query, 0 vendor calls):

| Layer                                                     | His matches | Feeds                               |
| --------------------------------------------------------- | ----------- | ----------------------------------- |
| Vendor scalars (`players[].stats`)                        | 1,633       | cross-match patterns, whole history |
| Vendor time-series (`radiantNetworthLeads`, `laneReport`) | 1,154       | per-minute curves, lane outcomes    |
| Replay-derived, any parser version                        | 170         | episode-level findings              |
| Replay-derived on the CURRENT parser                      | **0**       | ПОДРОБИЦІ / ЕФЕКТИ content          |
| Still inside the 57-day replay window                     | 139         | what can still be recovered         |

`hasDerived` skips any match that already has a derived row, so his 170 stale-parser matches are unreachable by `replay:acquire`; `replay:reparse-local` needs a `.dem` that is not on disk. The same guard defeated the founder-approved 9-match acquisition on 2026-08-25 (net zero, `01.3-15-SUMMARY.md`).

**Success Criteria** (what must be TRUE):

1. A door re-parses an EXPLICIT list of match ids whose derived row is stale — as a separate, named path, **never by loosening `hasDerived` for the weekly loop** (founder ruling, 2026-08-25: «згоден»). The guard's behaviour on every other path is byte-unchanged, proven by test.
2. The 30 most recent in-window account matches carry the current `parser_version` with `HEAL`, `ABILITY` and `PLAYERSTATS` present — verified by direct query against the database, never from a run's own claim.
3. `goParserLauncher.ts`'s build-first-then-smoke-test choice is preserved. No launch mode is hardcoded anywhere, in either caller. SAC's verdict inverted once already (2026-08-05 → 2026-08-22); code that assumes one mode is one policy refresh from a dead parser.
4. **The founder looks at his own match's newly-read streams and says whether they carry what he wanted.** A NO is a result: it redirects Phase 1.5's scope rather than being absorbed as a detail.
5. The remaining in-window matches are counted with their expiry horizon named, oldest-first — those are the ones a stopped run loses forever (ADR-0013). Acquiring them is an operational run, not a phase (founder ruling, 2026-08-25: «погоджуюсь»).

**Plans**: 12/12 plans executed (5 waves)

- [x] 01.4-12-PLAN.md

- [x] 01.4-10-PLAN.md
- [x] 01.4-11-PLAN.md

- [x] 01.4-09-PLAN.md

- [x] 01.4-08-PLAN.md

- [x] 01.4-07-PLAN.md

**Wave 1**

- [x] 01.4-01-PLAN.md — SPEC-0091 and the `--refresh-stale` door, end to end: a `staleDerived` port method, its Postgres and memory implementations, `refreshStale` threaded to `planExplicitMatchIds` only, and D-02's fail-loud mode guard (wave 1, SC1)

**Wave 2** _(blocked on Wave 1 completion)_

- [x] 01.4-03-PLAN.md — the urgent two: `8879647795` and `8879735392`, acquired through the new door before criterion 2's thirty, verified by direct query (wave 2, D-01)

**Wave 3** _(blocked on Wave 2 completion)_

- [x] 01.4-04-PLAN.md — the thirty most recent in-window account matches, acquired in bounded sequential batches and closed with `landed + terminal = 30` from the database (wave 3, SC2)
- [x] 01.4-05-PLAN.md — `pnpm replay:streams`, the 0-vendor-call stream dump, and the founder's verdict on his own match's HEAL/ABILITY/PLAYERSTATS — a NO is a result (wave 3, SC4 / D-03)

**Wave 4** _(blocked on Wave 3 completion)_

- [x] 01.4-06-PLAN.md — `pnpm replay:horizon`, the oldest-first expiry report, plus the `acquire-designed-sample` corpse row's follow-up (wave 4, SC5)

**Wave 5** _(blocked on Wave 4 completion)_

- [x] 01.4-02-PLAN.md — the launch-mode grep-pin: the build-then-smoke-test chooser asserted intact, a directory-derived caller scan, and an honest allowlist for the three pre-existing direct-spawn probes — recorded with the full debt, that all three spawn only through `go run`, measured refused 16/16 on 2026-08-22, so they may not run at all today (wave 5 — LAST, so its directory scan covers the files Plans 01/05/06 add, and so nothing unrelated stands between the tracer and D-01's expiring ids; SC3)

### Phase 1.5: ПОДРОБИЦІ and ЕФЕКТИ (INSERTED 2026-08-25)

**Goal**: ~~The damage, mitigation, healing and control-duration evidence exists as computed findings, and is browsable for one match — the layer that later sits under every dialogue answer.~~ **Re-scoped 2026-09-01 by the split below**: the messages and game-events streams are read and banked, the `.dem` corpus is preserved, and the DAMAGE evidence exists as a computed finding browsable for one match — the tracer that proves the template the other three finders are then built on.

**Depends on**: Phase 1.4 (without it the surface renders someone else's matches).

**SPLIT 2026-09-01, founder ruling.** Planning this phase returned `PHASE SPLIT RECOMMENDED` at ~15 plans across 8 waves, and the founder ruled «розділити». The seam is **D-23's own arrow** — «precondition → preservation pass in background → ONE complete slice → **the other three on the proven template**» — so the shape he approved on 2026-09-01 survives the split intact rather than being re-cut. Two reasons, neither of them "this is hard":

1. **The second half's referee cannot exist at planning time.** The third of the three frozen ties in `docs/REPLAY-FIELD-BARS.md` § "The message-layer bar" is a **rung-1 referee for `stun_duration`** — the very field whose `undecidable` verdict blocks ЕФЕКТИ. The message census holds ONE replay against a ≥5-replay minimum and carries no per-player/per-match keying, so that number is structurally unbuildable until this phase's preservation pass has run. Authoring the ЕФЕКТИ plans now would fit a bar to a measurement that does not yet exist — precisely what D-17's separate-commit rule and Phase 1.7's D-06 («git тоді свідок») exist to prevent.
2. **This seam, and only this seam, costs no corpus.** The phase's own arithmetic — 116 in-window today, 23 in a month, «deferring costs corpus, not compute» — is dissolved by D-05 landing HERE. Once the `.dem` files are retained, everything in Phase 1.9 is `pnpm replay:reparse-local`: 0 vendor calls, 0 transfer. Splitting anywhere earlier keeps the loss.

D-23's «видимий результат мусить прийти рано» is honoured: this phase still ships the six-view match page and «Урон».

**Precondition (added 2026-08-31, founder ruling at Phase 1.7 Sitting 3, D-18 — `docs/REPLAY-FIELD-BARS.md` § "Sitting 3 — messages and game events (D-18)", Q4): widening the messages parser from a census to a real banked per-instance stream — the same shape of work Phase 1.3 did for HEAL/ABILITY/PLAYERSTATS — MUST be this phase's FIRST task, not one item among many.** Phase 1.7 audited the messages layer (524 names) and the game-events layer (364 names) but could grade neither: the census artifact holds one replay with no per-player/per-match keying, so none of the 13 candidate routes it surfaced (client-scoreboard: `role-balance-view`, `support-utility-view`, `relative-performance-view`, `mvp-accolade-view`; decisions/communication: `ping-communication-view`, `unit-order-decision-view`, `chat-announcement-view`, `courier-death-view`, `gesture-speech-view`, `projection-ability-cast-view`, `projectile-flight-view`, `hero-chase-callout-view`, `misc-gameplay-event-log-view` — all `docs/BACKLOG.md` § "Phase 1.7 sittings") can be measured today. The founder was asked whether Phase 1.7's output was enough to plan this phase from and answered **NO** — this precondition, not "planning can start anywhere," is his ruling. It does **NOT** retract the five routes Phase 1.7 already pre-registered with a bar (`purge-attribution`, `buff-debuff-source-attribution`, `structure-damage-attribution`, `ultimate-kill-attribution`, `playerResource-live-hero-pick`, `docs/REPLAY-FIELD-BARS.md` § "Route bar — …") — those remain ready to implement on VERIFIED fields, independent of this precondition.

**Requirements**: TBD

**Visible**: YES — the table the founder wants to poke at after a game (founder ruling, 2026-08-25, recorded in ADR-0027 §5a: «і там, і там»).

**Why before the dialogue.** A table is a deterministic render of computed data with no LLM in the path. If the evidence layer is thin, that is visible HERE, before a conversational surface is built on top of it — and a chat cannot curate, so discovering thinness there is far more expensive.

**The boundary this phase must not cross.** `.planning/reference/screens/README.md` §3, corrected by the founder on 2026-08-20: «Matching it is not a plan.» ПОДРОБИЦІ and ЕФЕКТИ are paid Valve features drawn with the game's own data inside the client. They ship here because the evidence layer is computed for the dialogue anyway and the table is a second rendering of the same payloads — **not** because the product competes on them. The differentiator stays where §4 of that file puts it: why a fight was lost, what preceded a death, what to change.

**Success Criteria** (what must be TRUE):

1. ~~Four finders exist as pure functions over banked streams, no LLM in any path: damage by ability / per target / over time; mitigation attributed by source; healing by source; disable and buff durations per hero pair.~~ **NARROWED 2026-09-01 by the split: ONE finder — damage by ability / per target / over time — exists as a pure function over banked streams, no LLM in any path, and it is the TEMPLATE the other three are built on.** The remaining three (mitigation attributed by source; healing by source; disable and buff durations per hero pair) move to **Phase 1.9 criterion 1** verbatim, so the clause is relocated rather than dropped. Struck in place rather than rewritten, because a success criterion that silently changes after the work is scoped is indistinguishable from one that was never met — the same discipline Phase 1 applied to its criterion 3 and Phase 1.1 to its criteria 4 and 5.
2. A surface renders them for one match, and ~~**every number on it traces to a banked row**~~ **every number on it traces to a banked row, OR to a NAMED pure function over banked rows plus the datafeed with its patch stamp** — the renderer computes nothing of its own, proven by test. — _Widened 2026-09-01 by discussion decision D-18, before any of this phase's work ran, not after: `.claude/rules/analysis-quality.md` category 2 already licenses a game constant from a named authority carrying its patch stamp, and D-11 routes classification through `modifier_ability` against `data/mechanics-snapshot.json` (7.41e) precisely because the replay's own classification booleans are all `undecidable`. What the widening must NOT become is a licence for a number with no referee at all — every computed value still names each of its inputs and each input's own verdict._ The criterion is closed HERE by the damage surface and again in **Phase 1.9** by the other three; neither closes it alone.
3. Per-stream coverage is stated honestly through `formatCoveragePair`, the single renderer — how many corpus matches can answer each question, never one flattering figure.
4. A table never occupies the place where a refusal belongs (ADR-0027 §5). Where a stream is absent, the surface says so rather than rendering an empty chart.
5. If any table needs a finder the dialogue does not, it is recorded as such — that table has stopped being a second rendering and must clear README §3 on its own (ADR-0027 §5a). — _Discharged in advance by discussion decision D-24 as a recorded CONDITION, not a task: every finder is assumed dialogue-needed by default, and if Phase 1.6's intent union turns out to have no intent for one of them, THAT is when the table has become a separate product._
6. **Added 2026-09-01 by the split** — the three frozen ties from `docs/REPLAY-FIELD-BARS.md` § "The message-layer bar" are each answered as a pair with its denominator against the pre-registered ≥90% two-sided bar. This is the precondition's real acceptance criterion (D-03): «the parser now reads it» is not one. It is a criterion of THIS phase and not of 1.9, because 1.9's own duration referee is what it unblocks.

**Plans**: **7 plans across 5 waves**, planned 2026-09-01 after the split. Waves 1 and 4 each run two plans in parallel; Waves 2, 3 and 5 run one, because the bank chain touches eight shared files (`contract.json`, `replayDerived.ts`, `readDerivedPlayback.ts`, `schema.ts`, `streamManifest.ts`, `derivedPayload.ts`, `replayParse.ts`) and two plans editing the same file in one wave is a merge conflict dressed as parallelism. The ordering is FORCED rather than chosen: `replay:acquire` skips any match that already has a derived row, so the preservation pass can only reach the in-window corpus via `--refresh-stale --match` (SPEC-0091), which needs the `PARSER_VERSION` bump the parser widening carries — and the retention change must land before the pass, or 6.5 GB of transfer is downloaded and then deleted. One plan is non-autonomous: `01.5-05` carries a `checkpoint:decision` because the pass is one-way.

Plans:
**Wave 1**

- [x] 01.5-01-PLAN.md — Wave 1: stop deleting the `.dem` after a successful parse (D-05 first half), add a `preserved` counter distinct from `retained`, and ship `pnpm replay:preserve-plan` to price the pass at 0 vendor calls before it spends anything
- [x] 01.5-02-PLAN.md — Wave 1, tracer: the typed `OnCDOTAMatchMetadataFile` per-player decoder (D-01/D-04) — ten scoreboard rows per replay, with the `_x16` scaling claim and the four name collisions refused in source. PATTERNS.md flags this as having no analog

**Wave 2** _(blocked on Wave 1 completion)_

- [x] 01.5-03-PLAN.md — Wave 2: the metadata stream's whole bank chain in one commit — contract, domain type, zod, column, migration `0020`, manifest, payload map, parser wiring — plus the `PARSER_VERSION` bump

**Wave 3** _(blocked on Wave 2 completion)_

- [x] 01.5-04-PLAN.md — Wave 3: the game-events layer (D-02), under a payload budget frozen in its OWN commit before the decoder exists; the harder no-analog decoder (runtime-declared keys, not a static struct), then its bank chain and the final `2026-09-01.message-layer` version

**Wave 4** _(blocked on Wave 3 completion)_

- [x] 01.5-05-PLAN.md — Wave 4: `checkpoint:decision` (one-way), then the preservation pass over the in-window corpus, oldest-first and sequential in gated batches — and a report of what LANDED, read off the disk and the database rather than off the run's own summary (the 01.3-15 precedent)
- [x] 01.5-06-PLAN.md — Wave 4, TRACER: the Damage slice end to end — `getStreams` narrows the read to one column and takes the recorded Postgres OOM off this path, «Подробиці» becomes «Урон», `formatCoveragePair`'s computation moves to `packages/core` with two renderers (D-21), and criterion 2 is proven by a test that fails if the renderer computes anything. Runs in PARALLEL with the pass, which is D-23's «preservation pass in the background → ONE complete slice» read literally

**Wave 5** _(blocked on Wave 4 completion)_

- [x] 01.5-07-PLAN.md — Wave 5: criterion 6 — the three frozen ties answered as pairs with their denominators against the ≥90% two-sided bar, with `UNBUILDABLE` as a third outcome so a `0/0` pair can never read as a pass

**One consequence of the split, recorded here rather than left to drift.** D-20 names SIX match views. Three of them render finders that now live in Phase 1.9, and `apps/web/src/routing.ts`'s own «Кімната» precedent forbids shipping a tab that does nothing. So `01.5-06` ships THREE views and records the six-view target in that file's doc comment with Phase 1.9 named as where the rest arrive. The SET is unchanged; its delivery is split, exactly as the phase was.

### Phase 1.6: The Dialogue (INSERTED 2026-08-25)

**Goal**: The reader can ask, and the product answers from computed findings — or says plainly that it did not measure that.

**Depends on**: Phase 9.1 (the first computed counterfactual is what it answers from), Phase 9 (the ledger and substrate), Phase 7 (the parity tables an answer is checked against), ADR-0027 (accepted 2026-08-25). _Revised 2026-09-03: was Phase 1.5. A dialogue over the evidence tables alone restates statistics; it needs at least one finder that says what could have been done instead. Re-pointed 2026-09-11 from Phase 9 to Phase 9.1 when Phase 9 split — the counterfactual is what this depends on._

**Order**: after Phase 9.1, before Phases 10-12 — they add intents to a surface that already runs.

**Requirements**: TBD

**Visible**: YES — the first surface that answers a question nobody chose in advance.

**Success Criteria** (what must be TRUE):

1. A turn runs ADR-0027's four steps with a CLOSED intent union extended only by commit; an unmappable question resolves to `unsupported`, and the resolver never invents a member.
2. Exactly three answer classes exist — direct, adjacent, refusal. The adjacent preamble is written in code, never generated, and the gate fails an adjacent answer that lacks it.
3. The model receives a findings payload and never `matches.raw` or the composed derived payload — enforcement by withholding, pinned by a test, per the `narratableInsights()` precedent.
4. Cross-match player patterns ship as finders over VENDOR data (1,633 scalars / 1,154 time-series), not over replay data — the pattern half covers the whole history precisely because it does not depend on replays that expired.
5. **The founder asks ten real questions.** Direct rate and refusal rate are quoted as a pair (ADR-0027 §4a); the answers are scored on being specific, correct, and honest about the unknown — never on how the surface looks. A high refusal rate does not kill the concept; it says the ORDER was wrong and returns the work to finders.

**Plans**: TBD

### Phase 1.7: Replay Field Audit (INSERTED 2026-08-30)

**Goal**: Every field the replay carries has a MEANING that was measured rather than guessed, and an analysis of what it can be processed INTO against the project goal — each one naming its data tier and WHO it describes.

**Depends on**: Phase 1.3 (the generated inventory is the field authority since D-06) and Phase 1.4 (without it the audit characterises `public:HERALD_GUARDIAN` payloads, not his own).

**Order**: planned BEFORE Phase 1.5. The number is 1.7 only because 1.5 and 1.6 were already reserved when this was inserted; the `Depends on` line is what orders it, not the decimal. It runs first because it decides what the evidence layer has to compute FROM — building the surface first is how the last three attempts each collapsed into a single-field probe.

**Requirements**: TBD

**Visible**: NO, declared in advance — the deliverable is a described inventory, an analysis table and a gate that keeps them honest. Nothing changes on any screen. What it changes is the input to Phases 1.5 and 1.6, which are the phases that show something.

**Why this phase exists — his words, and the measurement that finally backed them.** Asked across several sessions and narrowed to a one-field probe every time: «а я вже яку сесію прошу перевірити усі ключі і дані, що дає реплей... аудит даних від реплеїв і аналіз, як їх можна обробляти для досягнення мети» (2026-08-30). Measured the same day: `docs/REPLAY-INVENTORY.md` describes **37 of 82 combat-log fields (45%) and 2 of 45 event types (4%)**. The generated inventory knows the NAMES; nothing says what 45 of them MEAN. Unnamed and squarely on the feature list he keeps naming: `assist_players`, `attacker_hero_level`, `gpm`, `event_location`, `inflictor_is_stolen_ability` (Rubick), `attacker_has_scepter`, `building_type`, `hidden_modifier`, `attacker_team`, `assist_player0..3`.

**Two obligations, and the second is the one that keeps getting dropped**: (1) the audit — everything the replay carries, not what we currently read; (2) the analysis — what each field could be processed into against «витягати із ігор максимум знань»: right / wrong / **what could have been done and its consequences** — and **not only about himself**: allies, enemies, PAIRS of players, teams.

**The trap that makes a mapped read worthless here.** No zod schema on the replay path carries `passthrough()`, `.strict()` or `catchall` — verified 2026-08-30, zero matches — so every schema STRIPS unknown keys silently. A mapped type can only ever show what we already knew, which is exactly how a field nobody has read stays invisible. Same finding from the other direction in ADR-0028 Follow-up 1: the mapper was the limit, not the feed.

**Success Criteria** (what must be TRUE):

1. Every combat-log field name and event type in `docs/generated/replay-inventory-*.json` resolves to either a described meaning or an explicit `undecidable` record naming what was measured and why it did not settle. Enforced as an INVARIANT by a tool reading the generated inventory (outside the write zone) against the docs — the mirror of `pnpm docs:field-audit`, which today only checks the other direction (no doc may claim a field the inventory lacks). Not a coverage counter over a file this phase writes.
2. **Every meaning traces to a MEASUREMENT over banked rows, never to the field's name.** This parser has twice read a field as the thing its name suggested and been wrong (`value` on a death entry is not gold — 1.1% agreement; `is_target_hero` false on a purchase whose target IS the buyer). A name that reads like the answer is a claim to check; agreeing with it is the defect this phase exists to prevent.
3. The audit half reads the **RAW payload**, pinned by test — because every replay-path schema strips unknown keys, a mapped read cannot discover an unread field by construction.
4. Each described field carries what it can be processed INTO, its **data tier** (`.claude/rules/analysis-quality.md`, the insight ladder) and **WHO it describes** — the player, an ally, an enemy, a PAIR of players, a team. A field with no processing route is recorded as having none; an empty cell is a finding, not an omission.
5. What the FROZEN entity inventory caps is stated in numbers rather than skipped: how many `m_*` names the audit could and could not speak to, and what unfreezing would cost. Entity properties carry no declared column at all (manta does not export the serializer), so they stay observed-only.
6. **The founder reads the analysis table and names the routes worth building.** At least one leaves this phase as a spec or a BACKLOG row with its bar pre-registered. The deliverable is knowledge, so his verdict is the gate — and a «нічого цінного» is a result that redirects Phase 1.5, not a failure to absorb quietly.

**Plans**: 15/15 plans executed, one per wave — the write surface is a single generated artifact plus one
`package.json` pair, so the waves are sequential by construction rather than by choice. Phase CLOSED
2026-08-31.

Plans:
**Wave 1**

- [x] 01.7-01-PLAN.md — TRACER: the bars ledger, one combat-log family measured end to end, and the new gate

**Wave 2** _(blocked on Wave 1 completion)_

- [x] 01.7-02-PLAN.md — the FAMILY as the unit: the collapse module + pinning test, `pnpm replay:families`, SPEC-0090 amended, the `subject` enum ruled

**Wave 3** _(blocked on Wave 2 completion)_

- [x] 01.7-03-PLAN.md — the gate hardened (new-build drift, acknowledgement reuse) and wired into `pnpm lint` with a measured cost

**Wave 4** _(blocked on Wave 3 completion)_

- [x] 01.7-04-PLAN.md — the entity census widened in named tiers under a pre-registered budget, printing what each tier cost

**Wave 5** _(blocked on Wave 4 completion)_

- [x] 01.7-05-PLAN.md — combat log: the `modifierEvent` duration and purge/identity families re-refereed

**Wave 6** _(blocked on Wave 5 completion)_

- [x] 01.7-06-PLAN.md — combat log: the damage booleans, the death/heal/ability/creep group, and `event_location` measured on its content

**Wave 7** _(blocked on Wave 6 completion)_

- [x] 01.7-07-PLAN.md — SC3's raw-payload pin, the population restatement, the `damage_type` correction and one deductive attempt on `damage_category`

**Wave 8** _(blocked on Wave 7 completion)_

- [x] 01.7-08-PLAN.md — the generated analysis table + filtering CLI, then SITTING 1 (combat log)

**Wave 9** _(blocked on Wave 8 completion)_

- [x] 01.7-09-PLAN.md — entities: the 139 `m_pGameRules` families, on the entity-layer batch bar

**Wave 10** _(blocked on Wave 9 completion)_

- [x] 01.7-10-PLAN.md — entities: the 87 `CDOTA_PlayerResource` families, behind a measured slot→player join

**Wave 11** _(blocked on Wave 10 completion)_

- [x] 01.7-11-PLAN.md — entities: the hero-unit families, and the guarded batch close of everything the census could not reach

**Wave 12** _(blocked on Wave 11 completion)_

- [x] 01.7-12-PLAN.md — SITTING 2 (entity families) and pre-registered bars for the picked routes only

**Wave 13** _(blocked on Wave 12 completion)_

- [x] 01.7-13-PLAN.md — messages: layer-3 minting, the inherited 67, and the client's own post-match scoreboard payload

**Wave 14** _(blocked on Wave 13 completion)_

- [x] 01.7-14-PLAN.md — messages: the remaining callbacks, the game-events layer, and total gate coverage

**Wave 15** _(blocked on Wave 14 completion)_

- [x] 01.7-15-PLAN.md — `REPLAY-INVENTORY.md` trimmed to narrative, SITTING 3, D-19's output and the closing numbers

**Success criteria coverage** (no `AUDIT-*` requirement IDs exist on disk; plans map to the six criteria above):

| Criterion                                                                                  | Plans that satisfy it                  |
| ------------------------------------------------------------------------------------------ | -------------------------------------- |
| 1 — every name resolves to a meaning or a numbered `undecidable`, enforced as an invariant | 01, 03, 05, 06, 07, 09, 10, 11, 13, 14 |
| 2 — every meaning traces to a measurement, never to the field's name                       | 01, 05, 06, 07, 09, 10, 11, 13, 14     |
| 3 — the audit half reads the RAW payload, pinned by test                                   | 07                                     |
| 4 — each described field carries its processing route, data tier and subject               | 01, 02, 08, and every authoring plan   |
| 5 — the frozen entity inventory's cap stated in numbers                                    | 04, 11, 12                             |
| 6 — the founder reads the table and names the routes worth building                        | 08, 12, 15                             |

**Success criteria dispositions** (each disposed against the artifact or command that shows it, at phase close 2026-08-31):

- **SC1 — SATISFIED.** Every name across the three generated inventories resolves to a described meaning or a numbered `undecidable` record, enforced as an INVARIANT on every `pnpm lint` run (not a one-off count). Shown by: `pnpm docs:meaning-audit` — `meaning: 1945/1945 of the whole inventory carry a meaning`, 26 covered groups, 0 forward violations, 0 ratchet violations.
- **SC2 — SATISFIED.** Every `undecidable` record carries a mandatory four-field evidence object (`refereeAttempted`, `rung`, `number`, `recordedIn`) naming the actual measurement run, never the field's own name — enforced structurally by `apps/api/src/scripts/inventoryMeaningAudit.ts`, which fails a record missing any of the four fields. Shown by: `docs/generated/replay-field-descriptions.json`'s own schema plus the `docs:field-audit` third fatal mode (an `inferred` reading cited in an evidence position).
- **SC3 — SATISFIED.** The raw-payload pin landed at `01.7-07`. Shown by: `apps/api/src/corpus/rawPayloadReach.test.ts` and `discoverLeafNames`/`AUDIT_PATH_MODULES` (`apps/api/src/corpus/rawPayloadReach.ts`).
- **SC4 — SATISFIED.** Every described name's route, tier and subject is readable in one generated document; an empty `routes: []` is a stated finding with a required non-empty `subjectNote`, never a silent omission. Shown by: `docs/generated/replay-field-analysis.md` (`pnpm replay:field-table`), 239/1945 names carrying at least one route, `pnpm replay:fields`'s by-tier and by-subject summaries.
- **SC5 — SATISFIED.** The frozen entity census cap is stated in numbers with a reproducing command. Shown by: `docs/REPLAY-FIELD-BARS.md` § "The unscoped full-signature classes (01.7-11)" — **812/929** families the widened census could speak to, **117/929** it could not, closed `undecidable` naming the census itself as referee.
- **SC6 — SATISFIED.** All three sittings held (`docs/REPLAY-FIELD-BARS.md` §§ "Sitting 1 — combat log", "Sitting 2 — entity families", "Sitting 3 — messages and game events"); the founder named the routes worth building at every one. D-19's count is **5** routes with a pre-registered bar (well past "at least one") plus **19** BACKLOG rows and **2** killed — stated honestly, not a manufactured «нічого цінного». Sitting 3 additionally produced a named PRECONDITION on Phase 1.5's own planning (see that phase's entry above), recorded as its own kind of result rather than folded into the D-19 count.

### Phase 1.9: ЕФЕКТИ, Мітигація and Хіл (INSERTED 2026-09-01)

> **DISSOLVED 2026-09-03 (founder approved).** Its three finders are Phase 7
> Tasks 1-3, relocated verbatim rather than dropped. Everything below is kept
> for the decisions it records (D-06...D-18, D-22) and is read as history, not
> as an open phase. Nothing here needed a phase: the streams it was going to
> "open" are already banked and read — `HEAL` 1,041,794 entries,
> `PLAYERSTATS` 58,671, and `PHYSICAL_DAMAGE_PREVENTED` does not exist in
> any replay at all (measured 2026-09-03).

**Paused:** 2026-09-03 (founder) — see STATE.md

**Goal**: The mitigation, healing and control-duration evidence exists as computed findings — each one's amount either measured against a bar it registered first, or standing as a named hole — and all three are browsable on the match page beside «Урон».

**Depends on**: Phase 1.5 (its tracer is the template these three copy; its preservation pass is what makes the duration referee buildable at all; its `PARSER_VERSION` bump is what the re-parse reads).

**Order**: runs BEFORE Phase 1.6, which needs the whole evidence layer to answer from. The decimal is 1.9 only because **1.8 is reserved by the founder's own words** for the whole-message-layer phase — «варіант "увесь шар" просто стане фазою 1.8» (`.planning/phases/01.5-…/01.5-CONTEXT.md` § Deferred Ideas). As with Phase 1.7, the `Depends on` line orders this, not the number.

**Origin**: the second half of the **Phase 1.5 split of 2026-09-01** (founder ruling «розділити»). Every decision it executes was already taken in that phase's discussion — D-06…D-18 and D-22 — and none is re-opened here. Read `.planning/phases/01.5-podrobitsi-and-efekti-inserted-2026-08-25/01.5-CONTEXT.md` and `01.5-PATTERNS.md` before planning: this phase has no separate discussion, by design, because re-discussing settled decisions is how a split leaks scope.

**Requirements**: TBD

**Visible**: YES — «Мітигація», «Хіл» and «Ефекти» join «Урон» on the six-view match page Phase 1.5 built.

**Why it costs no corpus.** Phase 1.5's D-05 stops the `.dem` delete and preserves the 116 in-window matches. Everything here therefore runs on `pnpm replay:reparse-local`: **0 vendor calls, 0 transfer**. That is the entire reason this deferral is safe, and it stops being true if Phase 1.5 ships without its preservation pass.

**Success Criteria** (what must be TRUE):

1. **Relocated verbatim from Phase 1.5 criterion 1** (struck there on 2026-09-01, landed here — not dropped): three finders exist as pure functions over banked streams, no LLM in any path — mitigation attributed by source; healing by source; disable and buff durations per hero pair. They are built on the template Phase 1.5's damage tracer proved, in `packages/core/src/analysis/` (D-19).
2. Each of the three probe swings (D-15 mitigation, D-16 healing, D-08 durations) has its bar and kill rule **committed in its own commit BEFORE its measurement runs** (D-17, on Phase 1.7 D-06's precedent — «git тоді свідок: зміна планки після виміру видна в діфі»), and each is answered with a measured pair and a stated disposition. **One swing each, no second attempt.** A swing that fails is a result: the amount becomes a named hole in `DamageTypePlaceholder`'s shape (D-09) and only the WHY ships.
3. Durations render **with an explicit label carrying their verdict number** (D-06 — the founder took «і тривалості теж, із явною міткою» over the safer verified-half option), and the unverified value is fenced STRUCTURALLY — a field in the type, not a comment — so a test fails if it reaches a `CoachInsight` or a Phase 1.6 answer payload (D-07). When the referee clears its bar, the flag is removed in ONE place and the number opens everywhere.
4. `disableKind()` has ONE home, rewritten onto the datafeed route via `modifier_ability` (D-11/D-22), and the replay's own classification booleans are not read at all. **The resulting shift in SPEC-0049's and SPEC-0057's published numbers is MEASURED and PRINTED, never silently overwritten** — SPEC-0057's own gate is that it reproduces SPEC-0049's figures before quoting a new one.
5. The 10×10 matrices are rendered for BOTH teams (D-10/D-13), hero→hero only (D-14), showing declared and actual duration side by side plus `modifier_purged_duration` (D-12) — the declared-vs-actual delta being the one thing no Valve tab shows, «стан тривав 2.4 заявлених, 0.8 фактичних».
6. **Phase 1.5 criterion 2 is closed for these three surfaces too** — every number traces to a banked row, or to a named pure function over banked rows plus the datafeed with its patch stamp; the renderer computes nothing of its own, proven by test. Coverage stays a pair through the single `formatCoveragePair` source (criterion 3 there), and D-25's overflow floor applies to every new wide table.

**Plans**: TBD

### Phase 7: Повний запис матчу (Віха «База», 2026-09-03)

**Goal**: The match page shows, for all ten players, everything the Dota client's
own post-match screen shows and more — so that no later judgement claim is the
first place a number appears.

**Depends on**: nothing new. Absorbs dissolved Phase 1.9 as Tasks 1-3.

**Success Criteria**:

1. Mitigation, healing and control-duration finders exist as pure functions over
   banked streams in `packages/core/src/analysis`, no LLM in any path — the
   three relocated verbatim from Phase 1.9.

2. The itemisation timeline and per-minute economy render for all ten players.
3. Every number traces to a banked row, or to a named pure function over banked
   rows plus the datafeed with its patch stamp; the renderer computes nothing.

4. Coverage prints as a pair with its denominator, never a bare percentage; a
   value the parser could not read is absent, never zero.

5. **Control durations carry their verdict number as a visible label, and an
   unverified duration is fenced STRUCTURALLY — a field in the type, not a
   comment — so a test fails if it reaches a `CoachInsight` or a Phase 1.6
   answer payload.** When a referee for `stun_duration` exists, the flag is
   removed in ONE place and the number opens everywhere. _Recovered 2026-09-03:
   this is dissolved Phase 1.9's criterion 3 (founder's own «і тривалості теж,
   із явною міткою», taken over the safer verified-half option), and it was
   dropped by accident when 1.9's three finders were relocated. Unlike 1.9's
   criterion 2 — the pre-registered bar and kill rule — this one is a
   requirement on the RESULT and survives the doctrine change intact._

6. **The founder opens match `8978267656` and confirms the record is complete
   enough that he would check a coaching claim against it.** A NO redirects
   Phase 9 rather than being absorbed as a detail.

**Plans**: 9/9 plans executed, 6 waves
**Wave 1**

- [x] 07-01-PLAN.md — D-01: measure the record's per-field source ledger before any scope is cut, and take the founder's ruling on the two live stream pins
- [x] 07-02-PLAN.md — TRACER: «Табло» end to end at the Dota-client parity floor, the seventh view and first in the row

**Wave 2** _(blocked on Wave 1 completion)_

- [x] 07-03-PLAN.md — «Табло» above parity: counters, Valve's four scores, the ten-player coverage pair, and the «—» vs «0» convention
- [x] 07-04-PLAN.md — Tasks 1-3: the mitigation, healing and control-duration finders in packages/core, with criterion 5's structural unverified fence

**Wave 3** _(blocked on Wave 2 completion)_

- [x] 07-05-PLAN.md — D-13: the economy curve tab, ten lines with death and purchase markers, and the workspace's first charting library
- [x] 07-06-PLAN.md — three session-scoped endpoints over the three finders, API-only

**Wave 4** _(blocked on Wave 3 completion)_

- [x] 07-07-PLAN.md — D-09: the itemisation timeline on one shared time axis, one row per player

**Wave 5** _(blocked on Wave 4 completion)_

- [x] 07-08-PLAN.md — the three finder views and sections, seven view ids, and criterion 5's visible verdict label

**Wave 6** _(blocked on Wave 5 completion)_

- [x] 07-09-PLAN.md — D-20's three summary columns on «Табло» and criterion 6's coverage checklist for match 8978267656

### Phase 7.1: Запис називає кого і чим (INSERTED 2026-09-04)

**Goal**: Every number on the match page carries its ability, its caster and
its target — an ability × hero matrix instead of one collapsed total — so the
page says «Spectral Dagger Spectre був на 8 героях» instead of «контроль: 51с».

**Depends on**: Phase 7. Nothing is re-parsed — `sourceHeroId` is already banked
on **10,901 of 11,780** `add` events (92.5%) on match `8978267656`; the other
7.5% are fountain, towers, creeps and Roshan, i.e. genuinely not heroes.

**Success Criteria** (every number measured on match `8978267656`, 2026-09-04):

1. The ability × hero matrix renders: **105 abilities × 10 heroes, 443 of 1,050 cells non-empty (42.2%)**. The `drow_ranger_trueshot` row reads 4,773.1s total, of which 3,458.1s on Drow herself.
2. Each cell names WHO applied it, not only who bore it. The **self / ally / enemy** split is 100% structural (`bearerHeroId` vs `sourceHeroId`: self 1,931, ally 964, enemy 1,689, no hero source 879 of 5,463) and it — not polarity — is what colour encodes.
3. **Polarity is NOT claimed.** Only **865 of 5,463 (15.8%)** hero-bearer adds carry a direction-pure typed flag; `auraModifier` splits self:188/ally:851/enemy:338 and is uninformative. No negative/positive colour ships until a per-ability polarity table exists, and its absence is named on screen rather than hidden.
4. **«Захисні вікна» is deleted, not renamed.** Measured: of the top-12 rows (2,070 of 4,111 windows) **53.7% are ordinary buffs, 29.7% are debuffs the bearer is SUFFERING**, and ≤14% are protective. The founder's own screen, 2026-09-04, is the shortest proof: `/mitigation` listed **`lion_impale` on Doom, 0:14–0:16, as a protection window** — Doom was STUNNED by it — and `drow_ranger_trueshot` on Rubick, Shadow Fiend and Lion, which is Drow's aura. A name is not the defect when the number is not the thing.
5. Illusions are not conflated with the hero: **853 of 5,463 adds (15.6%)** land on an illusion and `bearerHeroId` does not distinguish them.
6. The unnameable remainder is a named hole with its denominator: **1,318 of 5,463 adds (24.1%)** carry no `modifierAbility` and cannot be a row.
7. `disableKind` stops counting self-casts as applied control: **80 of 173** `motionControllerModifier` events are self-applied (Eul's, Force Staff on oneself), and today's «Контроль» column sums them as control the hero applied.
8. **Time is a filter, not a fixed whole-match total** (founder ruling 2026-09-04). Valve's «ПОДРОБИЦІ» carries a `-2:00 … 45:00` window slider and every number below it answers for that window. A matrix that can only answer «for the whole match» answers the least interesting question. This also builds the substrate Phase 9 needs for «між 12:00 і 18:00» — the window is the same control.

**Criteria 9–11 were ADDED 2026-09-07; 10 and 11 were WITHDRAWN 2026-09-10 and 9 was re-written THREE TIMES (09-10 twice, 09-11 once), all by founder ruling — every rewrite after he looked at the built screen rather than at a drawing.**

9. **«Ефекти» state FACTS and no conclusion about them.** RE-WRITTEN A THIRD TIME 2026-09-11, and the rewrites are the record of one thing being learned: what the founder wants on this screen is not a ranking, and it was not a table of totals either. 09-07 asked for a stat band that RANKS the player; he approved it on the canvas only on his own condition, looked at it built, and said «приховай» (09-10) — so the criterion became «facts that add up», resting on the split table «куди пішли його секунди». On 09-11 that table went too: «вся таблиця йде з екрана. код не видаляти, а просто прибрати ui. я просто не бачу цінності поки. можливо, як коучрейт суттєво підніметься, тоді буде видно». What remains, and what this criterion now asks for, is the GRID and nothing above it: three stacked relation panels, each totalling its own blocks, in the mono register this design language reserves for figures — never the serif it reserves for conclusions — with no sentence anywhere saying whether a number is good. **Both withdrawn computations stay in `packages/core` with their tests**, because each encodes a measurement that is the reason its screen was ever offered: `abilityMatrixRelationSplit` holds the identity `applied === self + ally + enemy` (the mockup printed «усього 7 067» beside «на себе 5 586 · на ворогів 311», a whole beside one of its own parts, and the founder caught it before any code did — measured on `8978267656`: self 5 586, ally 1 481, enemy 311, applied 7 378), and `abilityMatrixStandings` holds D-11's — **29 of 145 matrix rows carry a `disableKind`** (stun 16, motion 10, silence 3), by which reading Doom is 1st of 10 in control applied and 1st in control received where total-effect-seconds puts him 6th. Neither reaches a screen today. **Verify:** `pnpm --filter @dotacoach/core test src/analysis/abilityMatrixStandings src/analysis/abilityMatrixLens` and `pnpm --filter @dotacoach/web test src/components/EffectMatrixSection`.
10. ~~A coaching card cites a referee from the SAME match, or it degrades to an observation.~~ **WITHDRAWN 2026-09-10 to `docs/PRODUCT.md` § 7.** The exemplar stands as the measurement that withdrew it: Doom's ultimate is **12 casts, 77.6s** — 41.0s on Shadow Fiend, 3rd on his own team by damage to heroes (**41 547**), while Drow Ranger, 1st with **63 224**, took 4.9s once. Both figures are banked; nothing in `packages/core` joins them into a card, which is exactly what the horizon's Verify command tests for.
11. ~~Every row is a disclosure with three levels, and an unavailable level says why.~~ **WITHDRAWN 2026-09-10** with criterion 10 — the third level («як це досяглося») is the coaching rung, and the honest-empty-state discipline it carries only earns its cost once a card is being composed. Levels 1 and 2 (ability × target, then the per-target breakdown) are NOT withdrawn: they are facts, they already ship through `DataTable`'s `expansion`, and criterion 1 covers them. The measurement that made level 3 empty stays recorded in `D-14`: `DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED` is declared-only and appears in no replay, and the banked `damage` row carries no mitigation-shaped key among its 30 field names (checked 2026-09-07).

**Scope (founder ruling 2026-09-04):** «Ефекти» ships FIRST, alone, as the exemplar. The same shape — ability rows, icons, direction by structure, the window slider — then extends to «Шкода» and «Лікування» immediately on his approval of the exemplar, not in a later phase. Deliberately OUT: a per-ability polarity table, deferred to `docs/BACKLOG.md` with its measurement, so criterion 3's silence about polarity is a recorded decision rather than an omission.

**Plans**: **13/13 plans executed across 13 waves — PHASE COMPLETE 2026-09-11.** Planned 2026-09-04 and amended repeatedly on 2026-09-05 — first by the founder's ruling on the exemplar, then four times by what the rendered screen showed. Every wave runs ONE plan and the ordering is FORCED rather than chosen: six of the nine touch `apps/web/src/i18n.tsx` (the inserted 06.1 included) and five touch the matrix section, so two plans in one wave would be a merge conflict dressed as parallelism. Wave 1 is a tracer — the whole chain, `packages/core` to the rendered table, on durations alone — and waves 2 to 5 expand out from it without an architectural change. **Wave 6 is the founder's own gate** (`checkpoint:decision`, `gate="blocking-human"`, never auto-approved): the Scope ruling above makes his approval of the exemplar the literal precondition for waves 7 and 8, so «Шкода» and «Лікування» are planned as real plans in this phase and cannot start before he has looked. This phase has **no rows in `.planning/REQUIREMENTS.md`** — the success criteria above are the requirement set, cited as `C-1` … `C-11` in each plan's `requirements` field (eight until 2026-09-07, when the founder's ai-coaching ruling added three). **Wave 6.5 was INSERTED 2026-09-05** because that gate answered «схвалено із правками»: the data shape and the three-matrix scope are approved, the presentation is not («зараз - це величезне малочитабельне полотно даних»), and `07.1-06`'s own approve-with-changes path makes the named changes ship BEFORE the shape is stamped out twice more. `07.1-06` stays unchecked — by its own contract it is not done until the inserted plan exists — and `07.1-07`'s `depends_on` was re-pointed at `07.1-06.1`, so the gate lives in the dependency graph rather than in this paragraph. **Wave 6.6 was then INSERTED 2026-09-05**, after 06.1's work was rendered and put on a screen, and it exists for a reason no test could have raised: criterion 2 is UNMET. `effectMatrix.ts` reads `sourceHeroId` to classify a relation and then discards it, so a cell names who BORE an effect and never who applied it — unknowable for an item five heroes could carry. The founder's redesign in the same sitting («героїв перекинути із шапки в ліву частину із функцією вибору… показувати тільки ті ефекти, що відносяться до обраного героя») fixes that and the wall together, against a measured 386 of 890 (ability, hero) pairs carrying anything. `07.1-07`'s `depends_on` is now `07.1-06.2`, and Waves 7 and 8 need RE-PLANNING rather than unblocking — see Wave 7's own note. **Waves 6.7, 6.8 and 6.9 were then INSERTED in turn, each from the founder looking at the screen the wave before it shipped** — a mark on the selected hero's column, an empty panel that named itself, and finally the merge of the three panels into one table. 6.9 is the only one of the three that changes a shape rather than a detail, and it is the one that closes broken window 26: `07.1-06.4` proved the overflow could not be contained while three ten-column tables wanted ~2,880 px in a ~1,000 px viewport, and 6.9 removes the 2,880 px instead of managing it, on a measurement that says the split was lossless to undo.

Plans:
**Wave 1**

- [x] 07.1-01-PLAN.md — TRACER: the ability × hero matrix end to end, three direction blocks, durations only (C-1, C-2, C-3, D-01, D-04)

**Wave 2** _(blocked on Wave 1 completion)_

- [x] 07.1-02-PLAN.md — `abilityIconUrl`, `AbilityIcon` and the duration/count toggle: the matrix becomes scannable (C-1, D-02, D-03)

**Wave 3** _(blocked on Wave 2 completion)_

- [x] 07.1-03-PLAN.md — the three named holes as coverage pairs, the polarity refusal on screen, and a fence test that keeps it true (C-3, C-5, C-6, D-05, D-06)

**Wave 4** _(blocked on Wave 3 completion)_

- [x] 07.1-04-PLAN.md — time as a filter: the clip in `packages/core`, `from`/`to` on the shipped route, and the page-wide window this codebase's first page-scoped provider carries (C-8, D-07)

**Wave 5** _(blocked on Wave 4 completion)_

- [x] 07.1-05-PLAN.md — the self-cast exclusion, and the whole `/mitigation` view deleted while its finder survives (C-4, C-7, D-08, D-09, D-10)

**Wave 6** _(blocked on Wave 5 completion)_

- [x] 07.1-06-PLAN.md — `checkpoint:decision`, blocking-human: the coverage artifact generated by command, then the founder rules on the exemplar (C-1 … C-8) — ruled APPROVE WITH CHANGES 2026-09-05; closed out 2026-09-05 once 07.1-06.1 was authored, per its own approve-with-changes path

**Wave 6.5** _(blocked on Wave 6's founder ruling — APPROVE WITH CHANGES, 2026-09-05)_

- [x] 07.1-06.1-PLAN.md — the five changes he named: both coverage lines say what the entries ARE over a generated composition, colour on the structural axis with the polarity fence deliberately loosened and extended, rows collapsed and opening in place, three panels side by side under the one slider, every printed fraction rounded (C-1, C-2, C-3, C-5, C-6, C-8)

**Wave 6.6** _(blocked on Wave 6.5 having EXECUTED — INSERTED 2026-09-05, after the screen 06.1 shipped was rendered and looked at)_

- [x] 07.1-06.2-PLAN.md — the record names кого: `sourceHeroId` reaches the row, a lens over the matrix in `packages/core`, a hero selector on the left defaulting to the requesting player's own hero, a direction toggle («він діяв» / «на нього діяли»), and the three defects the rendered screen exposed — a heading printed twice, a disclosure opening onto an empty strip, and an expanded row's numbers off-screen at a phone width (C-1, C-2, C-8)

**Wave 6.7** _(blocked on Wave 6.6 — three defects the founder found by looking at the redesigned screen, 2026-09-05)_

- [x] 07.1-06.3-PLAN.md — the selected hero's column marked with `aria-current` so a reader can find his own number among ten, «На себе» moved LAST because it is the one panel a direction flip cannot change, and a matrix-only one-decimal formatter that leaves `EffectsSection` and `ScoreboardSection` on the format they have (C-1, C-2)

**Wave 6.8** _(blocked on Wave 6.7 — two defects the founder found on the 06.3 screen, 2026-09-05)_

- [x] 07.1-06.4-PLAN.md — HALF SHIPPED. Task 2 landed: an empty panel names itself («На союзників: для обраного героя тут немає записів») instead of claiming the whole direction, which is what made Spectre's 5 enemy rows look missing. **Task 1 was REVERTED** (`bf0365f`): stopping the document scrolling sideways collapsed the three panels to 226-236px against a 960px content floor and they drew over each other. The horizontal-overflow defect is therefore OPEN — see broken window 26 (C-1)

**Wave 6.9** _(blocked on Wave 6.8 — INSERTED 2026-09-05, after the founder was shown the measurement that says the three panels are one dataset. Not a new defect: this is the layout decision `07.1-06.4`'s revert said had not been made. Measured on the live payload for `8978267656`: **409 distinct (row, bearer) pairs, 0 of them in more than one relation block, 0 disagreeing with the relation re-derived from the two hero ids and their team flags** — so self/ally/enemy is a PARTITION of one dataset and one table is lossless rather than a simplification. His ruling on the ten columns is unchanged: «лишити всі 10, підсвітити його».)_

- [x] 07.1-06.5-PLAN.md — one table instead of three panels: the relation moves from the panel to the CELL (D-04's axis and palette unchanged), stated in words as well as in colour so nothing depends on seeing red against green; the lens loses its relation parameter, the breakdown goes whole-row, `RelationPanel` is deleted rather than parked, and broken window 26 closes by the 2,880 px of content ceasing to exist — proven by three viewport readings, not assumed (C-1, C-2, D-04, D-05)

**Wave 6.10** _(RECORDED RETROACTIVELY 2026-09-07. This work SHIPPED on 2026-09-05/06 under the plan id `07.1-06.6` — commits `a97be62`, `56fff09`, plus `013723b` and `31c3e9f` — and **no `07.1-06.6-PLAN.md` and no SUMMARY were ever written**, so it had no row here and no record anywhere but the commit messages and a handoff. Writing the row is what makes the amendment below true; the missing plan file is not being back-dated.)_

- [x] 07.1-06.6 (NO PLAN FILE) — the form the founder picked from a canvas: four primitives in `packages/ui`, form D on the desktop and C on the phone, the caster's portrait replacing his name on the row, portrait column headings, no vertical rules, no em dashes for absent cells. Two defects closed in the same run: `sr-only` escaped every one of ten scrollers because `overflow-x-auto` without `relative` is not a containing block (broken window 26, fenced by `apps/web/src/scrollerContainment.test.ts`), and the time window started at the horn rather than where the streams do (`modifiers` and `item_purchases` both open at −89.9s on `8978267656`)

**Wave 6.11** _(blocked on Wave 6.10 — INSERTED 2026-09-07, RE-AIMED 2026-09-10. It was inserted to build the lesson layer; the founder withdrew that («сервіс ще не вміє навчати») and re-aimed the wave at what the service CAN do today: «зараз треба тільки факти і статистика, оформи гарне табличне рішення». Two measurements decide its shape, and both were taken before the plan rather than after. **The three-panel detail form is impossible at the working width and is not a CSS problem:** the enemy panel wants 931 px and the ally panel 798 px against a 491 px slot, so they overlap by 421 px and the document scrolls sideways — a hero column is 76 px and cannot compress, because a 48 px portrait sits inside it, which leaves 39 px for a column whose first element IS that portrait. The same three panels STACKED fit with room (933 / 838 / 596 in 1000, zero clipped cells of 155). Re-checkable: `node apps/web/scripts/detail-form-width/measure.mjs`. The fourth of his 2026-09-07 corrections («щось структурно не так») is what this wave still answers, and its cause was measured rather than guessed: the as-caster grid is 22.3–34.7% full and its own sort puts the player's self-buffs on top — Drum of Endurance 2 719s and Devour 1 980s above Infernal Blade 90.3s.)_

- [x] 07.1-06.7-PLAN.md — facts and statistics, in tables: a mono stat band above the grid carrying both rankings (typed control by `disableKind`, and total effect seconds) behind one toggle with neither called good or bad, the three relation panels STACKED at full width rather than side by side (measured — side by side overlaps by 421 px), `rule="grid"` restored, per-row disclosure onto the existing per-target breakdown, and Devour rows that name the creep while keeping the ability key (C-2, C-9, D-11, D-14 level 1–2 only, D-15, D-16) — **SHIPPED 2026-09-10**, checkpoint answered on the live screen: the rank block is HIDDEN («приховай»), C-9 re-written a second time, and he cut two more things the checkpoint had not asked about — «Ефекти: заявлено проти фактичного» off the view («я раніше просив прибрати це») and the death chronology off the match page («тільки заважає, треба постійно скролити»). What remains on «Ефекти»: three stacked panels, one split table that adds up, and a pinned band holding the window, the lens and the mode toggle. The view TABS are not in it — they live in `AppShell`, and two sticky rows at one offset overlap, so pinning all three would mean one band in a place neither component can reach.

**Wave 7** _(blocked on Wave **6.11** having EXECUTED — re-pointed 2026-09-07 from 6.9. The re-planning note below still holds and gains a second shape change: the lesson layer and the three-level disclosure are the form «Шкода» and «Лікування» must take, and criterion 11 is written against the damage stream specifically. Original note, unchanged, follows.)_

**Wave 7 (original note)** _(blocked on Wave **6.9** having EXECUTED — re-pointed 2026-09-05, last from 6.7. Two independent reasons, and the second is the binding one. (1) `07.1-06`'s own approve-with-changes path makes shipping the founder's named changes the gate, not writing them down. (2) **This plan and the next one need RE-PLANNING, not merely unblocking.** `07.1-06.2` changes the shape both of them assert: `AbilityMatrixRow` gains a required `sourceHeroId` and a row becomes one (ability, caster) pair; `AbilityMatrixTable` gains a required `lens` prop, three new label members and one changed label signature; the section owning the matrix gains a hero selector, a direction toggle and a `roster` field on its response. Both plans' `must_haves` assert «the SAME shape the founder approved… not a second design», and that shape moves in Wave 6.6. A plan written against the old props would not typecheck and would carry a `must_have` asserting a shape that no longer exists. `07.1-06.2` records this consequence in its own § «What this plan does to Waves 7 and 8» and deliberately does NOT rewrite them — rewriting a plan whose founder-approved shape has just moved is the next planning round's work.)_

- [x] 07.1-07-PLAN.md — «Шкода» takes the approved shape over the damage stream, under the same window (C-1, C-2, C-8) — **SHIPPED 2026-09-11**, checkpoint answered on the live screen: «загальна стилістика передалась. приймаю як робочий варіант. будемо добрацьовувати уже по потребі.» Task 1 measured first and the stop condition did NOT fire — 57–76 rows against «Ефекти»'s 145, and a DENSER grid (273/740 against 409/1450). Three things the plan did not predict: the plain attack is 34–57% of entries and collapses to exactly 10 rows (one per hero); 4–8 rows per match span more than one relation block where the effects matrix measured 0; and the ally BLOCK is empty on three matches of five — which is not an empty PANEL, because the form groups self+ally and the self half is Armlet and Rot. Self-damage is IN the matrix and BOTH halves reconcile per hero (ally+enemy = `takenFromHeroes`, self = `selfInflicted`), one more field than the plan asked for. Originally planned 2026-09-11 against the form «Ефекти» actually earned (three stacked panels, the shell's pinned band, the page-scoped lens), not against the Wave 6.6 drawing. Nothing is re-parsed: `DerivedDamageEvent` already carries `inflictor`, `damageSource`, `targetHeroId` and `value`. Task 1 MEASURES the stream before a form is imposed on it — if the row count is far past the effects matrix's 145, the plan stops and the founder sees it first

**Wave 8** _(blocked on Wave 7 completion)_

- [x] 07.1-08-PLAN.md — «Лікування» takes the same shape, the third instance settles the rule of three, and all three matrices are asserted on match `8978267656` (C-1, C-2, C-8) — **RE-PLANNED and SHIPPED 2026-09-11**. The re-planning this line demanded was done: the replaced plan was written against the Wave 6.6 drawing and kept only what it knew that the measurement could not supply — the founder's own misreading of «Дано хілу» as «дровка не хілить», the stream-KEY-versus-column trap, and this phase-level check. Measured first again: 33–39 rows, the smallest of the three streams, and two findings that changed what shipped — the enemy block counted **0 of ~24,000 entries** (healing an enemy hero is not a thing Dota does, so this screen has TWO panels and says why, with the count), and **every** no-inflictor heal carrying a healer also carries `healFromRegen` (12,301 of 12,301), so `PLAIN_HEAL` is named «Відновлення» on a rate rather than a hunch. `HeroHealingSummary` gained `givenToIllusions` so the matrix and the summary reconcile with no residue. **The rule of three is discharged**: `MatrixPanels` extracts the panel stack and the phone/desktop branch — the branch that has already produced a real defect once — and all three sections render through it with their suites passing UNCHANGED, which is the assertion that the extraction changed no behaviour

### Phase 8: Драфт і мета (Віха «База», 2026-09-03)

**Goal**: The draft is readable as a set of demands on each player rather than a
list of ten portraits.

**Depends on**: Phase 7 (same page), the datafeed with its patch stamp.

**Success Criteria**:

1. Per-player: the matchups they faced, the lane they were assigned, and their
   power-spike windows, each sourced and patch-stamped.

2. Meta context for the patch, named as context and never as advice.
3. No new parsing: vendor data and the datafeed only.
4. **A real sentence from match `8978267656`** appears in the criterion when
   this phase is planned.

### Phase 9: Реконструкція стану + економічна книга (Віха «Судження», 2026-09-03; SPLIT 2026-09-11)

**Goal**: The product can say, for any window, where each of the ten players'
gold actually came from — and can answer what any of them had at any second.
Facts and statistics only; no counterfactual lives here.

**Depends on**: Phase 7.

**Split ruling, 2026-09-11 (founder).** This phase held two halves under two
different rules: extraction+computation, which the 2026-09-11 orientation
ruling asks for, and a counterfactual route planner, which rubs against the
2026-09-10 «зараз треба тільки факти і статистика». Both stay committed; they
stop being one phase. The planner is **Phase 9.1**.

**Success Criteria**:

1. **Task 1 is the substrate**: per-second game state for all ten players
   (position, resources, cooldown state, items, level, alive) as a pure function
   over banked streams, with a degradation ladder written before the code.

2. **The gold ledger is read and reconciles.** `m_vecDataTeam.%04d.*` on
   `CDOTA_DataRadiant` / `CDOTA_DataDire` carries per-player gold decomposed by
   source — creep kill, neutral kill, hero kill, bounty, Roshan, building,
   courier, ward, summon, deny, comeback, shared, income, ability, other — plus
   `m_iTotalEarnedGold` / `m_iTotalEarnedXP`, reliable/unreliable,
   `m_iGoldSpentOn*`, `m_iLastHitCount` / `m_iDenyCount`. Measured 2026-09-11:
   the parser already reaches this exact array for ONE key
   (`m_iGoldLostToDeath`, SPEC-0067) and reads none of the rest.

   **The reconciliation, named precisely (sharpened 2026-09-11 after research).**
   Two checks, because they are two different quantities:
   - the gold sources sum to `m_iTotalEarnedGold` **on the same array** — an
     identity, exact, no cross-source needed;
   - `m_iLastHitCount` / `m_iDenyCount` match «Табло»'s own `lastHits` /
     `denies` (`packages/core/src/analysis/matchRecord.ts`) — the same quantity
     from two independent reads, which is what makes it a real check.

   «Табло» carries `networth` (CURRENT net worth) and `goldPerMinute`, and
   neither is total-earned gold. Checking a sum of earnings against net worth
   would be comparing two different things and calling the gap a defect.

3. **The sentence, on match `8978267656`**: «між 12:00 і 18:00 Doom узяв X
   золота: з лісу A, з лінії B, за вбивства C; Drow за те саме вікно — Y, з них
   з лісу D» — all ten players, the window being Phase 7.1's own control
   (criterion 8 there built it for exactly this).

4. **`—` means not read; `0` means a real zero**, on Phase 7's D-15 terms. A
   source never observed is never rendered as a zero.

**Verify:** `pnpm --filter @dotacoach/core test src/analysis/` plus the
availability line the substrate reports per match.

**Plans:** 5 plans, planned 2026-09-11. The success criteria ARE the requirement
set here — there are no numbered IDs in `.planning/REQUIREMENTS.md` for this
phase — so each plan cites `C-1` … `C-4` directly, on Phase 7.1's precedent.

**Wave 1** _(the MEASUREMENT, and it is deliberately not the tracer. D-04 was agreed with the founder before planning began: the measurement cuts the scope, not a guess — the move that changed what got built on both the damage stream and the heal stream in the week before this phase. A tracer that pre-committed a key set would be the guess it exists to replace.)_

- [ ] 09-01-PLAN.md — a Go census mode over `m_vecDataTeam` that banks nothing, and one command that measures three things off ONE parse of `8978267656`: the change-row cost and wire kind per candidate key (D-04), the seating re-checked on THIS match under both orderings (D-11), and the per-hero availability of `positionSample` / `resourceSample` / `itemState` that gives C-1's coverage line a denominator. Plus the `.dem` count on disk (D-05). Ends at a `blocking-human` decision checkpoint on the one-way key list (D-03) (C-1, C-2, C-3)

**Wave 2** _(blocked on Wave 1's checkpoint being ANSWERED, not merely on the measurement running — the key list the founder cuts is what plan 09-02 banks. The two plans here share no file and run in parallel.)_

- [ ] 09-02-PLAN.md — **TRACER-FIRST.** `m_iTotalEarnedGold` alone travels every layer — Go entity read, `contract.json` entry, jsonb column plus migration, `DERIVED_STREAMS`, `COLUMN_BY_KEY`, zod boundary, `ParsedReplay` — and is verified end to end before the approved key set widens it. A ledger step fires on ANY change rather than only a rise, because reliable/unreliable/net worth fall when a player spends and `goldLostStep`'s positive-only rule is correct only for a monotone counter. Also corrects `goldLostStep`'s contract comment, which still claims a pin file that does not exist forbids consuming a stream four production modules read (C-2, C-4, D-03, D-06)
- [ ] 09-03-PLAN.md — the substrate: `playerStateAtSecond` in `packages/core`, pure and materialised nowhere (D-08), with D-09's three-cause ladder written before the code — `dead`, `carried`, and `unavailable` WITH its reason, never a zero it did not read. The point-lookup helper relocates into core with BOTH staleness readings named, because `lastKnownAt` is unbounded and `freshSampleAt` is not (D-10). And **D-07**: the pin becomes a condition plus a fallback, keeps both scan dimensions, gains a behavioural half that fails on a blind read, and stops citing the pooled figure the project's own rules disown (C-1, C-4, D-07, D-08, D-09, D-10)

**Wave 3** _(blocked on Wave 2 — collides with 09-02 on `contract.json`, `schema.ts`, `streamManifest.ts`, `derivedPayload.ts`, `readDerivedPlayback.ts` and `PARSER_VERSION`)_

- [ ] 09-04-PLAN.md — the other half of the one parser pass: `heroPropertyStep`, keyed by HERO off the hero entity rather than by player slot off the team array, banked with a question per field and NO consumer for Phase 9.1 to earn. Then the one BLOCKING schema push for both migrations — types come from `schema.ts`, so build and tests pass green against a database with neither column — and then the single `pnpm replay:reparse-local` pass at zero vendor calls. D-03's reason is the clock rather than the scope: ADR-0013 gives a `.dem` under 57 days (C-2, C-4, D-03, D-05)

**Wave 4** _(blocked on Waves 2 and 3)_

- [ ] 09-05-PLAN.md — the sentence this phase is NAMED by (D-02): «між 12:00 і 18:00 Doom узяв X золота: з лісу A, з лінії B, за вбивства C; Drow за те саме вікно — Y», on `8978267656`, for all ten players, under Phase 7.1's own window control. Criterion 2's two checks land here and they are two different quantities — the sources sum to `m_iTotalEarnedGold` on the same array, and `m_iLastHitCount` / `m_iDenyCount` pair against «Табло»'s own readings; `networth` is deliberately NOT compared, because it is not total earned gold. A service and route make it reachable at zero vendor calls and one column per select. **No UI** (C-2, C-3, C-4, D-01, D-02, D-08)

### Phase 9.1: Планувальник економіки (SPLIT out of Phase 9, 2026-09-11)

**Goal**: The product can say what was AVAILABLE to take and what it would have
been worth — the first claim of the form «що можна було б і які наслідки».

**Depends on**: Phase 9 (the substrate and the ledger).

**Success Criteria**:

1. The economy planner computes reachable gold and XP in a window from camp and
   wave timings taken from a NAMED, patch-stamped source, and clear speed
   measured from THIS match, never assumed.

   **Premise:** such a source exists. **Measured 2026-09-11:** the committed
   datafeed `data/mechanics-snapshot.json` (patch 7.41e, taken 2026-07-30)
   carries 734 abilities and 544 items and **zero camps and zero waves**. This
   criterion therefore names its source before it is planned, or it is a game
   constant under category 2 of `.claude/rules/analysis-quality.md` — authority
   and patch stamp required.
   **Verify:** `node -e "const j=require('./data/mechanics-snapshot.json'); console.log(Object.keys(j))"`

2. Exposure is modelled and reported, so the alternative route is comparable at
   equal risk rather than merely richer.

3. Discrimination: the finder stays quiet on a window where the actual route was
   already near the computed one.

4. **The founder reads the sentence produced for match `8978267656` — his own
   Doom pos3 farm complaint — and says whether it teaches him something.**

**This phase is the mechanism that would discharge the lesson horizon**
(`docs/PRODUCT.md` § «Шар уроку на екрані матчу»). That horizon's Premise is
that a card can cite a referee from the SAME match computed by code; a route
priced against what actually happened is such a card. Parking this phase as
«шар поради» would be a misreading of the 2026-09-10 ruling, which parked a
presentation with no code behind it, not the code.

### Phase 10: Здійсненність епізодів (Віха «Судження», 2026-09-03)

**Goal**: For a death or a lost fight, the product says whether an out existed
and what it would have cost.

**Depends on**: Phase 9 (the state substrate).

**Success Criteria**:

1. A time-expanded reachability search over the episode's own state: actions
   priced from the datafeed, threat from observed enemy positions and the
   disables actually applied.

2. Validated by feasibility enumeration — a human names outs blind, each named
   out is checked against banked data or the datafeed, and the miss count is
   reported.

3. **Discrimination**: silent on the matched case where the out was available
   and taken.

4. The fire rate is reported against the base rate; a finder that speaks on
   almost every episode is describing the game and is re-aimed, not shipped.

5. **A real episode, with its match id and clock, in the criterion at planning
   time.**

### Phase 11: Простір і роль (Віха «Судження», 2026-09-03)

**Goal**: The product can say where each player was against where their role
needed them — including the founder's supports, which no stat line describes.

**Depends on**: Phase 9.

**Success Criteria**:

1. A per-second field over the map per team, integrated to say who took space
   and who gave it.

2. Stacks, pulls and rotations DERIVED from creep and hero positions. Measured
   2026-09-03: `DOTA_COMBATLOG_NEUTRAL_CAMP_STACK` and
   `DOTA_COMBATLOG_PICKUP_RUNE` are declared-only and appear in no replay, so
   they may not be read from the combat log.

3. Role expectations come from the draft (Phase 8), not from a hardcoded table.
4. **The founder reads the output for his Jakiro pos5 game `8978000115` and
   says whether it names what he actually did wrong.**

### Phase 12: Пари і команди (Віха «Судження», 2026-09-03)

**Goal**: The product can say who enabled whom — the pairwise and team structure
the founder says is invisible in every stat row.

**Depends on**: Phase 10, Phase 11.

**Success Criteria**:

1. Pairwise enabling is computed over episodes: whose action created the window
   another player used, with the timing that makes it a combination.

2. It speaks about enemies and allies alike, not only the requesting player.
3. **The founder's canonical example — the Earth Spirit + SF combination in his
   game of 2026-08-20 — is expressible and is produced by the finder.** That
   game is the acceptance case, named here before the work starts.

### Phase 2: Deploy & Security Readiness

**Goal**: The product can run as a live, reachable service outside a developer's own machine, safely enough to eventually expose to real traffic.
**Depends on**: Nothing (independent of Phase 1)
**Requirements**: DEPLOY-01, DEPLOY-02
**Success Criteria** (what must be TRUE):

1. A deployment artifact (container image or equivalent) builds from `develop` and boots successfully against a real Postgres, serving `/api/health` — not just `pnpm build` exiting green.
2. A hosting target is chosen and documented, with the artifact actually deployed to it (parked/staging is fine — "live to the public" is Phase 5's decision, not this one's).
3. Every request path is protected by per-IP rate limiting; the unauthenticated `/api/auth/steam/return` endpoint specifically rejects abusive traffic cheaply.
4. CORS and baseline security headers are configured, so the API is safe once it stops being same-origin-only in dev.
   **Plans**: TBD

### Phase 3: Mechanics Verification Ledger

**Goal**: Every M2/M3 mechanic claim the product makes has a recorded, queryable verification state instead of living only in a person's memory or a hand-run protocol.
**Depends on**: Nothing (independent of Phases 1 and 2; can run in parallel)
**Requirements**: MECH-01, MECH-02, MECH-03
**Success Criteria** (what must be TRUE):

1. A `mechanic_claims` table exists and is populated for the claims currently made in content, including tier, provenance, and status — with `unverifiable-by-lab` rendering as a real, visible terminal state rather than an error or a gap.
2. The `#admin` console shows a «Механіки» section: counts per status, an oldest-first awaiting queue, the unverifiable-by-lab list, and when the lab last ran.
3. At least one M3 protocol has been run end-to-end as a scripted custom-game scenario, and its ledger row reflects that verdict. — **CLARIFIED 2026-08-22 by founder ruling, BEFORE planning: «будь-який термінальний вердикт, вкл. `unverifiable-by-lab`» satisfies this criterion.** The lab is proven by the fact that it **produces an answer and records it**, not by the answer being convenient. `verified`, `refuted` and `unverifiable-by-lab` all satisfy it; only «the scenario never ran» fails it.

   **Why this was clarified before a plan existed, rather than struck after one.** As originally written this criterion had the exact shape Phase 1.1's SC4 turned out to have — an UNCONDITIONAL deliverable standing in front of a gate empowered to refuse it. MECH-01 makes `unverifiable-by-lab` a **first-class terminal state**, so the phase's own requirement admits a protocol can honestly come back unverifiable; had the first chosen protocol landed there, criterion 3 would have been unsatisfiable by any amount of work and would have needed striking after the fact. `01.1-LEARNINGS.md` § Lessons names that pattern as a PLANNING mismatch. This is that lesson applied one phase later, at the point where it is still free.

4. **PRECONDITION, recorded 2026-08-22: Dota 2 Workshop Tools are NOT installed and the founder has never worked with them.** No addon and no line of Lua exists anywhere in this repo — `01.1-PATTERNS.md`-style, this is a NO ANALOG subsystem built from zero. Consequences the plan must carry rather than discover:
   - The first task touching MECH-03 is a `user_setup` step with a **`blocking-human` precondition** (toolchain installed, an addon that launches at all). Per `per-plan-executor-routing.md` an unmet precondition always surfaces to a human in every mode, including auto — that is correct here and must not be worked around.
   - **MECH-01 and MECH-02 have NO Workshop Tools dependency** — the ledger table and the `#admin` «Механіки» section are ordinary Postgres/TypeScript work. They must be planned so they ship independently of the addon, so a blocked toolchain costs the phase one criterion and not three.
   - Mirror the Phase 1.1 tracer: the first addon task is «an addon that launches AT ALL», walked end to end before any protocol logic rests on it. The seam nobody in this repo has walked is the expensive one to discover late (`01.1-01-PLAN.md`).

5. **RESEARCH REQUIRED before any addon code — Valve policy, and a contradiction inside our own ADR** (founder instruction, 2026-08-22).

   The founder asked that the lab be «невразливою до політики Valve» and not tightly bound to the main service, «бо її можуть і забанити». He flagged his own wording as possibly imprecise, so the research must separate the three risks that phrase can mean — they have different answers and only one is real:

   | risk                                      | reachable?            | answer today                                                                                                                                                             |
   | ----------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
   | Published Workshop item moderated/removed | **only if published** | The ledger lab needs NO publication — it runs locally via Workshop Tools in our own lobby. No publication, no moderation surface.                                        |
   | Steam account banned                      | not applicable        | ADR-0021: «Everything runs in our own lobby — Green by construction; nothing here touches live matches.» This is the one zone the FAIR PLAY invariant explicitly allows. |
   | Valve moves the scripting API             | **yes, and it will**  | Already priced in: the lab carries a self-test, and a lab that cannot run marks the whole M3 ledger `stale` rather than silently green.                                  |

   **The contradiction the research must resolve, not paper over.** ADR-0021 § Consequences point 4 states that the custom game is **«also a marketing surface, by design and not by accident»** — a deliberate coupling to the product's public face. The founder now asks for the opposite: keep it decoupled so a ban cannot take the service with it. **Both cannot hold.** The founder's clarified intent (2026-08-22) is that a public custom game would be a _pleasant bonus_ — free advertising, a genuinely useful free training lobby with settings, and a testing polygon — not a load-bearing part of the plan.

   **Recommendation carried into planning** (the founder agreed 2026-08-22): build the lab **as a lab**; treat publication as a separate, later, REVOCABLE decision that must clear its own bar. Do not design the lab for public consumption now — that changes every early decision (UX, settings, i18n) for a speculative payoff and a permanent per-patch maintenance burden. Two arguments decided it, and the second is the founder's own:

   - Dota custom games are a discovery graveyard; the advertising value is far lower than it feels from inside.
   - **A broken published custom game is worse than none** — which is exactly the founder's own argument about not exposing a raw product («такі користувачі не повертаються»), applied to a surface that breaks on Valve's schedule rather than ours, and whose breakage he would not even hear about.

   **Coupling contract to hold in the implementation:** the flow is one-way — lab → human → ledger. The service must never depend on the addon being alive, installed, or published. This is already the shape ADR-0021 describes («run by a human, read by a human»); the requirement is not to break it under convenience pressure.
   **Plans**: TBD

### Phase 4: Vendor Independence (ADR-0023 Stages B–E)

**Goal**: The product's core read paths keep working when STRATZ or OpenDota is unavailable, with each further step of independence taken as a deliberate, numbered decision rather than a default.
**Depends on**: Nothing (independent track; Stage C is blocked on a founder account decision, not on prior phases)
**Requirements**: VEND-01, VEND-02, VEND-03, VEND-04, VEND-05
**Success Criteria** (what must be TRUE):

1. Discovering a new (uncached) match works through the official Valve Web API as the primary path, with the STRATZ list query no longer required for it.
2. Replay-acquisition salting works through the GC route rather than OpenDota's `POST /request`, once the founder's account decision lands.
3. A written, numbered decision exists (with corpus sample sizes stated) for whether and when benchmarks move to being recomputed from the own corpus — this ships only alongside that decision, never silently.
4. A written, numbered decision exists for whether and when weekly playback capture stops — the accepted, permanent loss is stated explicitly, never discovered after the fact.
5. SPEC-0076 and SPEC-0078's vendor-down fallback behaviour is verified correct against current code, with their `Status:` lines corrected to match reality.
   **Plans**: TBD

### Phase 5: External-Contact Readiness

**Goal**: Nothing structural stands between "we could show this to a stranger" and doing so — a real name exists, and the gate that says the product's advice is trustworthy enough is re-confirmed open, not assumed from a past measurement.
**Depends on**: Phase 2 (a live deploy target must exist before "external contact" is a meaningful question)
**Requirements**: BRAND-01, GATE-01, GATE-02
**Success Criteria** (what must be TRUE):

1. A new product name is chosen (candidates evaluated, domain availability checked) and ready to replace "DotaCoach" on any surface that becomes externally visible.
2. The Phase C external-contact gate (mechanism-rate ≥60% of covered reports; ≥1 new episode-class teaching source per ADR-0020 §9; the unchanged clause 3, including Room v0's friends-checkpoint readiness) is re-measured at execution time and confirmed open, not read off a stale prior number. **Note added 2026-08-21, from Phase 1's post-close re-read:** clause 2 of that gate is **already satisfied** — ADR-0020 §9 asks for «≥1 NEW teaching source of the EPISODE class — an episode verdict on measured tier-3 factors plus a knowledge-base rule — reaching readers on forward-covered reports», which `episode-rule` has been since 2026-08-15. It does **not** ask for a sixth `LessonSource` union member; that stricter reading was Phase 1's own framing and was retired with it. So what this criterion re-measures for clause 2 is whether that source still **reaches readers** on forward-covered reports, never whether a new union member has appeared. Clause 1 (≥60%) still needs a live re-measurement: it was crossed for the first time on 2026-08-18 at 64.7% covered, and `.claude/rules/analysis-quality.md` requires the tool be re-run before any figure is quoted.
3. The SPEC-0060 navigation/surfaces route-grammar contract is confirmed actually shipped and matching the spec, closing the doc/code status ambiguity flagged in the codebase map.
   **Plans**: TBD
   **UI hint**: yes

### Phase 6: Closed Beta Launch

**Goal**: 5–10 real testers are using the renamed product post-match, with the minimum instrumentation in place to learn from them honestly.
**Depends on**: Phase 2, Phase 5
**Requirements**: BETA-01, BETA-02
**Success Criteria** (what must be TRUE):

1. The ADR-0008 closed-beta gate is fully satisfied: `pnpm eval` green on ≥10 golden-set cases, SPEC-0005 (§1, §3) and SPEC-0006 shipped and verified (not assumed — they were outside this ingest's manifest), and the app deployed with activation/return-within-48h/focus-set-or-held instrumentation plus a feedback channel.
2. The renamed app is live at its hosting target and reachable by invited testers.
3. 5–10 testers are recruited and actually using the product under the new name.
   **Plans**: TBD

## Progress

**Execution Order:**
Phases 1, 2, 3 and 4 have no dependency on each other and can be worked in any order or in parallel; **Phase 1.1 requires Phase 1** (its kill and its post-close re-read are what scoped it) but is independent of 2–4; Phase 5 requires Phase 2; Phase 6 requires Phases 2 and 5. Numeric order (1 → 1.1 → 2 → 3 → 4 → 5 → 6) is the default sequencing absent a reason to reorder. **Phase 1 leads deliberately**: it answers whether the product is one the founder wants to ship at all, and every later phase is an investment that assumes the answer is yes.

**Phase 1.1 is not urgent in the sense the decimal convention above names.** The convention reserves decimals for urgent insertions; this one is an insertion of a different kind — swing two, re-aimed by Phase 1's post-close re-read, which belongs immediately after Phase 1 in sequence and nowhere else in the numbering. Recorded here so the deviation from the stated convention is visible rather than inferred.

| Phase                                        | Plans Complete | Status      | Completed  |
| -------------------------------------------- | -------------- | ----------- | ---------- |
| 1. A Sixth Teaching Source                   | 7/7            | Complete    | 2026-08-21 |
| 1.1 The Availability Layer (INSERTED)        | 7/7            | Complete ✓  | 2026-08-22 |
| 2. Deploy & Security Readiness               | 0/TBD          | Not started | -          |
| 3. Mechanics Verification Ledger             | 0/TBD          | Not started | -          |
| 4. Vendor Independence (ADR-0023 Stages B–E) | 0/TBD          | Not started | -          |
| 5. External-Contact Readiness                | 0/TBD          | Not started | -          |
| 6. Closed Beta Launch                        | 0/TBD          | Not started | -          |

\* **Phase 1's 7/7 is a file count, not an execution count.** Four plans executed — 01-01, 01-02, 01-03, 01-06. Three never ran and carry `status: superseded` terminal dispositions: 01-04 and 01-05 (SHIP branch) and 01-07 (SHIP branch, Option B only), all retired by the founder's `kill` verdict at `01-03-PLAN.md` Task 3. They were given SUMMARYs deliberately, because `execute-phase` skips on `has_summary` and requirement SOURCE-03 is tagged on all three — without a terminal disposition it would have stayed `Pending` forever with the phase's actual question already answered and banked. This phase was always designed to branch (see Phase 1's own **Plans** line: "never all seven execute"), so 7/7 is the expected shape of a completed run, not a sign that every plan was worked. Stated here because each of the three retired SUMMARYs promises this file states it — a caveat that lives on only one side drifts.

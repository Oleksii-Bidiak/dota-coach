# Strategy — H2 2026 (competitive landscape → direction)

> Written 2026-08-11 from a full-picture session: repo/docs audit, a live
> `pnpm report:candidates` run, and web research on competitors and
> Dota/Valve changes. Founder decisions taken during the analysis and
> recorded here: **(1)** the product does NOT ship its beta under the name
> «DotaCoach» (ADR-0018); **(2)** the deploy stays parked — report quality
> before external contact; **(3)** external contact (Phase C below) is
> trigger-gated, not date-gated. **(4, added 2026-08-15)** the deploy
> principle in the founder's own words, which explains all three parkings in
> one sentence and outranks any date: «якщо показувати продукт людям, то
> нехай там буде дуже мало функціоналу/корисності, ніж варіант, коли продукт
> не буде працювати, а гірше — вводити в оману. Після останнього користувач
> ніколи не повернеться». **(5, added 2026-08-16)** the retention principle,
> his words: «для утримання користувача потрібно давати користь відразу,
> тобто відповідати на питання ЩО РОБИТИ; але на першому місці якість
> продукту — тоді і користувачі теж будуть». The ordering matters and is the
> same ordering as (4): immediate what-to-do value is HOW retention works,
> product quality is WHAT earns the right to it — never the reverse. This is
> the strategy-level restatement of the ADR-0020 direction (the report
> answers «що робити» through episodes) and of the analysis-quality floor:
> the coaching-rate measures exactly «how often do we answer що робити», and
> it rises only by honest paths.
>
> Companion docs: `GO-TO-MARKET.md` (ICP, pricing, channels),
> `.planning/ROADMAP.md` (the one phase plan), `docs/BACKLOG.md` (task queue). One fact,
> one home: this doc owns the competitive picture and the H2 direction; it
> does not restate pricing or phase mechanics.

## 1. Where we stand (2026-08-11)

- Phases 0–1 are built except the deploy (the only Phase 0 gate, parked
  twice by the founder, knowingly) and the Phase-1 e2e over the real UI.
  Closed beta (Phase 1.5) is blocked only by the deploy — by choice.
- Coaching-rate **24.2% (394/1625)**, §1 mechanism **10.1% (164)** —
  re-measured 2026-08-15 (24.2% was first reached 2026-08-12/13 at 393/1621;
  every move since 2026-08-11's 24.0% is corpus and coverage growth, not a
  new source). The mechanism share is the quality debt the
  founder chose to close before any external contact.
- The data engine works: the Go/manta parser (SPEC-0037), 164 reports with
  a parsed replay (10.1% of corpus), 160 playback-covered, own-corpus
  benchmarks (ADR-0017), weekly capture/acquire operator duties.
- Largest unread asset: `stats.itemPurchases` (2,436 matches, ~420k events,
  durable, not even mapped into core — `docs/EVENT-SOURCES.md`) plus
  `DOTA_COMBATLOG_ITEM` (item USES, ~700/match, in the .dem, not banked).
  SPEC-0043's withdrawal taught the route: discipline detectors need uses,
  not purchases.

## 2. Competitive landscape (web research, Aug 2026)

### 2.1 The name is taken — rebrand before beta (ADR-0018)

- **dotacoach.gg** (Rho Technologies) — a live, actively updated
  (Jul–Aug 2026) Overwolf overlay: rune/Roshan timers, buyback and ultimate
  tracking, mid-match audio coaching; claims 1M+ users; from $1.99/mo. The
  exact opposite of our fair-play invariant, wearing our name.
- **dota.coach** — a human-coaching marketplace operating since 2020.
- Consequence: shipping a beta as «DotaCoach» would contest our own brand
  searches against a bigger incumbent AND inherit a live-assist reputation
  we exist to reject. Decision in ADR-0018; the naming step gates Phase C.

### 2.2 The 2025–26 AI-coach wave — the category is no longer empty

| Product  | Delivery                  | Price       | Live assist | Post-match                                  | Notes                                          |
| -------- | ------------------------- | ----------- | ----------- | ------------------------------------------- | ---------------------------------------------- |
| LaneMind | Windows app (GSI overlay) | Free / €9   | yes         | structured reports (lane/farm/items/fights) | closest competitor; OpenDota+STRATZ; BYOK tier |
| GankAI   | desktop                   | closed beta | yes         | graded breakdowns, «36 coaching engines»    | racing to the same launch window we are        |
| WebAtlas | **web-only**              | ?           | no          | named mistakes + «one focus for next game»  | ideologically closest to us; OpenDota-based    |
| KeenPlay | GSI app                   | ?           | yes         | —                                           | claims 700+ beta games, winrate testimonials   |
| Echoclip | app                       | ?           | yes (voice) | persona-based reviews                       | leans content/entertainment                    |

All of them except WebAtlas lead with live assist, and all spend copy on
«VAC safe / no memory reading». None does mechanism-based teaching — they
ship verdicts, grades, and tips. **Gosu.AI is the category's graveyard
marker**: raised $5.12M, was the canonical «AI coach for Dota», and died
anyway — generic advice, no retention loop, no wedge against free
dashboards. The 2025–26 wave repeats its shape at higher polish.

### 2.3 Incumbents

| Product                        | Price           | What it is                                                      | Coaching?                            |
| ------------------------------ | --------------- | --------------------------------------------------------------- | ------------------------------------ |
| Valve Dota Plus                | $3.99/mo        | in-client; live Plus Assistant + NEW post-game breakdowns (§3)  | no lessons — accounting              |
| STRATZ / STRATZ+               | n/p             | deepest free data; live AI draft assistant                      | «doesn't offer direct coaching»      |
| Dotabuff Plus                  | $6/mo           | stat dashboard; web, post-match by nature                       | no — charts, not lessons             |
| OpenDota                       | free (+premium) | open infrastructure; the substrate every new AI coach builds on | no                                   |
| dota2protracker                | $15 / 3 mo      | pro-meta reference (builds, skill orders)                       | no — imitation, zero personalization |
| Metafy / dota.coach / GameLeap | $20–80/hr       | human coaching, courses                                         | yes — unscalable, no continuity      |

Read-through: **data access is not a moat** — everyone builds on the same
free substrate we do. The moat is interpretation quality plus the loop.

### 2.4 Gaps nobody fills (our thesis, confirmed from outside)

1. **Mechanism, not verdict.** Every product names WHAT went wrong (a
   grade, a score, an IMP); none explains the causal chain a player can
   act on. A player cannot execute a verdict.
2. **Longitudinal loop.** Nobody measures whether last week's prescribed
   focus changed behaviour in later games. Everything is per-match and
   stateless. (Phase D exists for this.)
3. **Post-match purity as a BRAND.** Everyone sells live assist and then
   defends it; nobody made _refusing_ it the identity. Competitors cannot
   copy this without dropping their core feature.
4. **Web-first, zero install.** The credible field is Windows binaries with
   a documented «is this .exe safe» trust tax; only WebAtlas is web-only.
5. **Determinism / auditability.** Competitors let the LLM analyse.
   Computed findings with LLM-only phrasing (ADR-0004) means every claim
   traces to a timestamped event. Unclaimed anywhere.
6. **Bracket-adapted teaching.** The field mirrors pro/7k play; copying an
   Immortal build does not fix an Archon's problem.
7. **Day-30 retention.** The unlearned Gosu lesson — no product gives a
   reason to come back a month in.

## 3. Dota / Valve, Aug 2026 — what changed and what it means for us

- **There is no 7.42.** The «big rework» is 7.41 itself (Mar 2026: facets
  removed, map/economy shifts — our snapshot line was 7.41d, and is **7.41e
  since 2026-08-11**, caught up as a side effect of SPEC-0047's re-snapshot:
  81 entities moved, 1 ambient suspicion, 0 content withheld). Live patch is
  **7.41e** (29 Jul, the TI15 patch). Expect 7.42 after TI15 (13–23 Aug),
  likely Sep–Oct — a planned re-verify point for the mechanics snapshot.
- **Dota Plus moved into post-game analytics** (Summer Scrub, 30 Jul): new
  post-game screens — per-ability/per-item damage with enemy mitigation,
  ally damage contribution, dispels, healing by source, killshot flags. It
  is _accounting_, not coaching: no «why», no «what to change». Effect on
  us: **damage/healing-attribution dashboards are de-scoped** (Valve gives
  them away at $3.99); the mechanism thesis is untouched.
- **Replays switched bzip2 → Zstandard on 27 Jul**, keeping the `.bz2`
  extension (magic bytes `28 b5 2f fd`). Our pipeline already survived it —
  SPEC-0033 recorded zstd on 04 Aug and acquisitions kept working — a
  magic-bytes check in the downloader is the cheap insurance (Phase B).
- **Immortal MMR compressed into 1–9,500 (31 Jul).** Pre/post-Aug Immortal
  MMR values are not comparable; the high-MMR etalon cohort and any
  MMR-keyed bucketing need a re-check (Phase B).
- **Gifts:** OpenDota shipped `position_est` (server-side role estimate,
  ~98.9% claimed accuracy — **MEASURED AND KILLED 2026-08-13, SPEC-0064: it is
  NOT coverage recovery.** It agrees with our label 97.1% where it speaks, and
  it speaks about 9.9% of the skipped reports, because `has_parsed` is false on
  184 of the 203 — both vendors are silent about the same unparsed matches) and
  new free
  benchmark keys (deaths/assists/denies per min; deaths percentiles read
  inverted — lower is better). manta is healthy (v1.5.0; perf PR #181
  reports ≈ −62% wall time).
- **Meta consequence of the facet removal:** build variance collapsed, so
  **itemisation + timing became the patch's differentiator** — exactly
  where our unread item data lives. Market timing favours Phase A.
- **Sentiment:** the loudest complaints are smurfs, role abuse, and
  teammates. A product that credibly isolates _your own controllables_
  (laning execution, deaths' gold cost, rotation timing) sells directly
  against that frustration — as long as it never reads as blame.

## 4. Direction — Phases A–D (quality first, external contact trigger-gated)

> **A–D here are DIRECTIONS, not phases** (clarified 2026-09-03 when the two
> roadmaps were unified). The one numbered phase plan is `.planning/ROADMAP.md`;
> these letters sequence work ACROSS it and never rename it. They also predate
> and are unrelated to that roadmap's віхи «База»/«Судження»/«Доставка».

**Phase A — mechanisms from EPISODES (re-scoped 2026-08-15, ADR-0020; the
original «from item data» framing below is kept as the record of a bet the
evidence did not pay).** The new center: death episodes (SPEC-0068) →
knowledge-base verdicts (SPEC-0069) → the match thesis synthesized from
episodes (composition v2). Items survive as episode FACTORS — what was owned,
activatable and pressed in the window that killed you — not as a detector
class. _Original Phase A:_ The biggest §1
lever: ① map `stats.itemPurchases` into core; ② bank `DOTA_COMBATLOG_ITEM`
(uses) from the parser; ~~③ item-timing/discipline detector spec against
own-corpus benchmarks (ADR-0017) — item matchup cards are the recorded
route to coaching~~ (founder queue ③, 2026-08-09; starting items stay
BLOCKED per the same record). Alongside: the csEvents mapping (unblocked
2026-08-10) and detectors over already-banked buyBackEvents/runeEvents.
Every wave re-runs `pnpm report:candidates` and states its delta.

> **③ is CLOSED, negative, 2026-08-12 (SPEC-0053 §A, founder decision).** The
> «item matchup cards are the recorded route» bet was tested and the
> composition→purchase FORM does not hold: on three candidate cards, at every
> bar swept, and under both a duration and a hero control, a draft that calls
> for the counter-item does not make the player likelier to have skipped it.
> This is the **third** Phase-A item swing to return zero — after
> `items.tp-discipline` was withdrawn on the travel-boots confound and
> SPEC-0045 §C's state-at-death kill — so «the biggest §1 lever» is now a bet
> the evidence has not paid three times, and Phase A needs re-scoping rather
> than another swing at the same shape. What the run did buy: an ability→hero
> classifier built from our own replays and a bracket-ordered BKB timing
> table, both kept, neither with a consumer.

**Phase B — patch resilience (parallel, small).** ~~Snapshot 7.41d→7.41e~~
**done 2026-08-11, incidentally to SPEC-0047** — five items left;
Immortal cohort re-check; STRATZ schema introspection diff; `position_est`
evaluation; manta ≥ v1.5.0 + protos; zstd magic-bytes verification.
Weekly capture/acquire duties continue.

**Phase C — external contact (trigger-gated, NOT date-gated). FIXED
2026-08-11.** The proposed «§1 mechanism ≥15% OR two item detectors» was
withdrawn before it was ever taken: **§1 is one insight id**
(`laning.deaths`), so no item detector could have moved it, and the OR-branch
carried no reach requirement. It was replaced by a metric the planned work
moves, measured the same day — `mechanism-rate`, the share of reports with ≥1
coaching insight whose lesson is not a bracket comparison
(`.claude/rules/analysis-quality.md`; baseline **50.3% covered / 13.7%
corpus**). **Three clauses, all required:**

1. **mechanism-rate ≥ 60%** of tier-3-covered reports (baseline + 10 pp), with
   the corpus figure printed beside it, never instead of it. _(51.9% on
   2026-08-15, after the first episode rules shipped — the first movement
   since the baseline, +1.6 pp of the 9.7 needed. **56.7% (106/187) on
   2026-08-16**, after the KB batch sitting shipped nine more rules.
   **64.7% (121/187) on 2026-08-18, corpus 15.4% (251/1625) — the gate is
   MET**: the v3 review shipped six measurement-aimed rules and the covered
   figure crossed 60% with +4.7 pp to spare. The clause stays satisfied
   only while a re-run of `pnpm report:candidates` reads ≥60%; quote a
   fresh run, not this line.)_
2. **≥1 NEW teaching source of the EPISODE class** — an episode verdict on
   measured tier-3 factors plus a knowledge-base rule (SPEC-0068/0069),
   reaching readers on forward-covered reports. _(Rewritten 2026-08-15,
   ADR-0020 — was «NEW and item-based»; the item form returned zero four
   measured times, and items are now episode factors rather than a source
   class.)_ Growing SPEC-0028/0029 coverage alone still does not clear the
   gate — this is the file's «only new teaching sources» rule made
   checkable, and `report:candidates` prints the per-source breakdown that
   checks it (`episode-rule` is a closed-union `LessonSource` member, so the
   number cannot be bought).
3. **The ADR-0013 friends-checkpoint has run** and its 2–3 rendered reports
   are accepted. _(Room v0 — its precondition since the 2026-08-12 decision —
   shipped 2026-08-18 (SPEC-0073): the checkpoint is now blocked only on
   RUNNING it — open a room, hand the link to friends, record verdicts.
   **Deferred by the founder the same day, verbatim: «friends-checkpoint - ти
   певно смієшся - там нічого ще показувати»** — his ordering is vendor exit
   (ADR-0023) → SPEC-0075 Phase-3 specs first; the checkpoint waits until the
   product is, in his judgment, worth showing. No date.)_

> **Named contradiction — OPEN, on the strategic-session agenda
> (2026-08-15, `STRATEGY-SESSION-2026-08.md` §1).** Clause 2 demands a NEW,
> ITEM-BASED source, and since it was written the item form has returned
> zero a FOURTH time: SPEC-0066 (bought-but-unused) died on its own control
> — non-activation is 98.7% in the windows that killed people against 99.0%
> in the ones they survived, no variance to separate. As written, the gate
> requires exactly the class of source four measured attempts have buried,
> and until this note nothing in this file said so. Not resolved here:
> rewriting the clause is a founder decision.
> **RESOLVED 2026-08-15, the same day, at the strategic session (ADR-0020):**
> the founder approved rewriting clause 2 to the episode class (the text
> above already carries the rewrite) and re-scoping Phase A to «mechanisms
> from episodes». The parallel cheap bet stands: an acquisition wave for the
> second rank band still unlocks SPEC-0067 §C independently.

Then: naming (ADR-0018) → deploy + closed beta.

**Date checkpoint 2026-10-31 — a re-decision, never a deploy.** The date
fires no action; it obliges a re-measurement and a fresh decision, so a number
that turns out unreachable cannot park the deploy a fourth time in silence.

**What the baseline changed about the story:** on matches we actually hold
tier-3 data for, **half the reports already carry a mechanism**. The 10.1%
that motivated the quality-first parking is largely a fact about five years of
matches whose replays and playback windows expired before either pipeline
existed — not about what a beta tester's recent game would produce. The
parking stands on the founder's call; the number it stands on is now the right
one. The deploy also fires the recorded local-LLM-hosting
decision: the founder asked (2026-08-11) to evaluate a quantized open
model on a rented server; BYOK stays the alternative (ADR-0002 is the code
seam, this is the ops half).

**Phase D — the retention loop (spec before public beta).** «Next-game
focus → measured delta after N games» — gap №2 in §2.4 and the direct
answer to the Gosu post-mortem. Ingredients exist (SPEC-0002 period
analysis, focus goals); it needs a spec with pre-registered factors.

## 5. Positioning — five pillars, all verified unclaimed in §2

1. **Fair-play purity as identity** — «the coach that refuses to play for
   you»; the one stance competitors structurally cannot copy.
2. **Your own controllables** — anti-tilt framing against teammate-blame.
3. **Mechanism or silence** — «урок або мовчання» as marketing, not only
   as a gate.
4. **Web-first, zero install** — no .exe trust tax; Linux/Mac/Steam Deck
   included.
5. **Auditable claims** — every insight traces to a timestamped event;
   LLM-authored analysis cannot say that.

## 6. De-scope (deliberate, recorded 2026-08-11)

- Damage/healing attribution dashboards — Valve ships them in-client.
- Anything live — the invariant (CLAUDE.md ⛔), unchanged.
- Live draft assist — Valve and STRATZ own it; draft work stays education
  (fair-play Green).

## 7. Risks

| Risk                                                            | Position                                                                                                                                                                                                                                                        |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Quality-first cedes the category window (GankAI in closed beta) | Accepted knowingly by the founder 2026-08-11. Mitigation: the Phase C trigger is a number the planned work can move (§4, fixed the same day — the first draft was not), plus a 2026-10-31 re-decision so an unreachable number cannot park the deploy silently. |
| 7.42 lands mid-Phase-A                                          | Bracket-relative design absorbs it (ADR-0014); the snapshot re-verify is planned Phase B work.                                                                                                                                                                  |
| A competitor claims the «mechanism coaching» copy first         | Copy is cheap, computed mechanisms are not; the §1 share IS the defensibility metric.                                                                                                                                                                           |
| Rebrand cost grows with every artifact under the old name       | Naming gates Phase C — before any public trace exists (ADR-0018).                                                                                                                                                                                               |

## Sources

dotacoach.gg · overwolf.com/app/dota-coach.com-dota_coach · dota.coach ·
lanemind.com (+ /lanemind-vs-stratz) · gankai.gg · webatlas.online ·
keenplay.app · echoclip.games · stratz.com/plus · dotabuff.com/plus ·
liquipedia.net/dota2/Dota_Plus · tracxn.com/d/companies/gosuai ·
mobalytics.gg/gamebase/games (still no Dota 2) · dota2protracker.com/support ·
metafy.gg/dota-2 · gameleap.com/dota-2/courses · dota2.com/patches/7.41 ·
dota2.com/summerscrub2026 · github.com/odota/core PR #2967 (zstd), #2974
(`position_est`), #2970 (new benchmarks) · github.com/dotabuff/manta
(v1.5.0, PR #181) · escorenews.com (Immortal MMR compression). Verified
2026-08-11; webatlas/echoclip/stratz-plus pages returned 403 to automated
fetch — their entries rely on search-index descriptions.

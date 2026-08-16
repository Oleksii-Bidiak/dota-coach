# Skill catalog — what we coach, and with which data

The product's content map: every coachable skill, how we measure it honestly,
and which data tier unlocks it (tiers per `.claude/rules/analysis-quality.md`:
1 = API aggregates · 2 = API time series · 3 = replay-derived state · 4 =
counterfactual judgment on top of 3). A detector ships only at or below its
tier — that's the anti-"confidently wrong" rule. The catalog is a living
roadmap: when a row ships, link its spec/detector and update the status in the
same commit.

Status: ✅ shipped · 🟢 buildable now (data verified / static content) · 🟡
**blocked on a data source we do not have** · 🔴 needs tier-3 game state
beyond what captured playback holds. _[🔴 redefined 2026-08-02 — it used to
read "needs the replay parser (Phase 2+)". ADR-0013 delivered tier-3 without
one: SPEC-0021/0028/0029/0030 all ship on captured playback (weekly
`pnpm playback:capture`, ~2-month vendor window, 160 covered reports on 2026-08-11).
🔴 now marks what playback still cannot see — creep waves, camp state,
vision/fog — for which the Go/manta parser stays the durable path behind
ADR-0013's trigger.]_

> **🟡 was redefined twice on 2026-07-28**, and the second time is the one that
> matters. It used to mean "needs the OpenDota parsed-match flow" — a scheduling
> note, one integration away. That flow does not exist for us: OpenDota reports
> `has_parsed:false` on every match probed, pro games included (ADR-0012). Four
> rows then left 🟡 because their data was in our cache all along.
>
> Hours later the first-ever introspection of `MatchPlayerStatsType` found **37
> fields where our query selects 3**. So most remaining 🟡 rows are **not**
> sourceless — they are blocked on a query we never widened. Those carry
> **SPEC-0022**. A bare 🟡 now means what it says: nobody has a source, and the
> next step is to name one rather than wait.
>
> **SPEC-0022 itself shipped on 2026-07-29** (the query widened + the corpus
> refetched), so a `🟡 SPEC-0022` row is no longer waiting on a source at
> all: the payload is in the cache, and what remains is edge mapping plus a
> detector spec — ordinary wave work, no vendor risk. The marker stays so the
> rows remain traceable to the field inventory; a bare 🟡 still means nobody
> has named a source.

Two extra conventions:

- **Dual status `🟢 content / 🔴 detect`** — knowledge-heavy skills split in
  two: the _education card + drill/quiz_ is buildable today from static data,
  while _detecting the skill in the player's own matches_ waits for its data
  tier. Ship the content now; never fake the detector.
- **`(verify)`** — expected field, not yet live-verified. **Nothing is assumed
  verified until a probe says so, and this list once said the opposite:** it
  claimed `lh_t`, `purchase_log`, `obs_log`, `teamfights` and
  `lane_efficiency_pct` were the "probe-verified OpenDota set". They were never
  probed, and when they finally were (2026-07-28) not one of them existed in a
  response. Verified today, by probe and named here:
  - STRATZ `stats.lastHitsPerMinute` — a real per-minute CS series, cached for
    every match (length = whole match minutes; increments, not cumulative).
  - STRATZ `stats.deathEvents { time, attacker }` — killer heroId, 2026-07-13.
  - STRATZ `heroStats.stats` minute buckets — SPEC-0009.
  - STRATZ `stats.wards { time, type }` — present, and the `type` encoding
    (`0 = observer, 1 = sentry`) is **verified since 2026-07-29**, not assumed:
    `pnpm --filter @dotacoach/dota-client verify:wards` proves it from frozen
    payloads at zero vendor calls (SPEC-0025). It had been an assumption under
    the shipped `supportVision` detector since v1a.
  - STRATZ `playbackData` — the five playback streams mapped and
    zod-validated against all nine golden captures, every stream sorted by
    `timeSeconds` at the edge (SPEC-0027, 2026-07-30). Perishable at the
    vendor (~2 months) — hence the weekly `pnpm playback:capture`.
  - `csEvents.attacker` = the owning player's heroId — settled over 255,537
    corpus events (100.0% match; the event sits ≤10 grid units from the owner
    in 99.7% — SPEC-0030 probe, 2026-08-01). `npcId` was probed and stays
    **BANNED**: 0 of 90 judged ids cleared classification (3 pass the H0
    agreement gate at every swept tolerance, carrying 0.2% of events; none
    clears the ≥95% region-share bar) — SPEC-0035 probe, 2026-08-04, 283,009
    corpus events. The ints are cross-match identities, but WHICH creep each
    one is stays unestablished, and `isNeutral` already gives the only split
    geometry can verify.
  - **`npcId` DECODED — SPEC-0037 §F, 2026-08-05.** The replay's combat log
    names the unit that died (`npc_dota_creep_badguys_melee`) for the same
    event STRATZ gives an int for, so the mapping is read off Valve's own file
    rather than inferred. Consume via `csEventClass(npcId)` in `packages/core`,
    which decodes the ids the join agreed on and returns `undefined` for the
    rest — the ban is lifted per id, not wholesale. This is what makes the 🔴
    creep-wave rows below reachable: siege, upgraded and mega tiers, flagbearer
    and per-camp neutral identity are exactly the splits geometry cannot see.

## 1. Лейнінг (0–10 хв) — окрема дисципліна

The laning phase is dense enough (and matters enough at the target brackets)
to deserve its own table rather than a couple of rows under "mechanics".

| Skill                                                         | How we measure                                                                                      | Tier | Status                                                                                                                                                                                                                 |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Last-hitting under pressure                                   | cs@10 vs role thresholds + bracket cs benchmark                                                     | 1    | ✅ (v1a)                                                                                                                                                                                                               |
| Laning survival                                               | pre-10:00 deaths with timestamps                                                                    | 2    | ✅ (v1a)                                                                                                                                                                                                               |
| Denies / lane control                                         | per-event denies + unit identity from our own parse, against the lane opponent                      | 3    | ✅ SPEC-0039 (supersedes the `deniesPerMinute` plan: that field is real and cached, but it is a per-minute aggregate with no opponent or event attribution — and `csEvents`, the tier-3 route, carry no denies at all) |
| Початковий закуп (starting items)                             | STRATZ `itemPurchases` at t ≤ 0 vs role/hero-standard builds + matchup tweaks                       | 2    | 🟡 SPEC-0022                                                                                                                                                                                                           |
| Пресінг (lane pressure)                                       | `lane_efficiency_pct`, pre-10 tower damage, lane kills                                              | 2    | 🟡                                                                                                                                                                                                                     |
| Creep aggro / wave dragging (відвід вейву під свій тавер)     | detection needs creep+hero positions; the aggro trick itself is a card + demo-mode drill            | 3    | 🟢 content / 🔴 detect                                                                                                                                                                                                 |
| Lane equilibrium (ламання лінії: пули, агро, деная рівноваги) | wave-meeting position over time from replay                                                         | 3    | 🟢 content / 🔴 detect                                                                                                                                                                                                 |
| Pull timings (малий кемп :15/:45, pull-through)               | replay: camp cleared in sync with the wave                                                          | 3    | 🟢 content / 🔴 detect                                                                                                                                                                                                 |
| Camp blocking / unblocking                                    | ward/body-block detection needs positions; spots + sentry answers are static content                | 3    | 🟢 content / 🔴 detect                                                                                                                                                                                                 |
| HP/regen trading (розміни на лінії)                           | hp states around last-hit windows from replay                                                       | 3–4  | 🔴 (quiz earlier)                                                                                                                                                                                                      |
| Lane matchup knowledge                                        | static matchup tables, studied pre-queue / post-match (fair-play: never delivered into a live lane) | —    | 🟢 content                                                                                                                                                                                                             |

## 2. Механіка поза лінією (micro)

| Skill                                      | How we measure                                                                                                                          | Tier | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Farm-pattern efficiency                    | CS flatline windows from STRATZ `lastHitsPerMinute` — cached, per-minute                                                                | 2    | ✅ SPEC-0024 (2026-07-28)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Item-timing discipline                     | STRATZ `itemPurchases` key-item timestamps (no bracket percentile exists upstream)                                                      | 2    | 🟡 SPEC-0022                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Camp stacking                              | STRATZ `campStack` — a per-minute SERIES on the player, not the `campsStacked` aggregate                                                | 1    | 🟡 SPEC-0022                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Ability usage efficiency                   | STRATZ `actionsPerMinute` + `abilityCastReport`; no `stunDuration` field exists                                                         | 1–2  | 🟡 SPEC-0022                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Skill-build adaptation                     | ability-upgrade order (verify `ability_upgrades_arr`) vs matchup norm                                                                   | 2    | 🟡                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Gold management (смерть з повним карманом) | **`m_iGoldLostToDeath`** on `CDOTA_DataRadiant`/`Dire` — Valve's own per-death accounting, banked as steps by OUR parser (SPEC-0067 §A) | 2    | 🟠 **the source is REAL and the comparison is not yet measurable.** SPEC-0067 shipped the extraction 2026-08-15 and validated it: 1,289/1,299 steps pair with a banked hero death, 99.2% against a pre-registered ≥99%, residual 0.000 s p50. Granularity answered — it is a time series, not a final total, and a death with no step means an EMPTY pocket (185 of 1,474 deaths, 12.6%). What is missing is a second bracket: kill rule (ii) fired, so no insight ships until an acquisition wave puts another rank band on disk |
| TP discipline                              | OUR parser's purchase stream (replay-only, SPEC-0043 §A.1): zero TPs across a ≥30:00 game vs the pool's zero share                      | 2    | ⛔ SPEC-0043 shipped 2026-08-09, WITHDRAWN 2026-08-10 — purchases ≠ possession. The USE stream it needed is banked since 2026-08-11 (SPEC-0044), which is a precondition and not a reopening: the travel-boots share and the respawn-grant rule are both still open                                                                                                                                                                                                                                                               |
| Smoke discipline                           | measured by the SPEC-0043 probe (factor 9); a team act — needs its own denominator design                                               | 2    | 🟡                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

## 3. Рішення (macro / особистий скіл)

| Skill                                             | How we measure                                                                                                         | Tier | Status                                                                                                                                                                     |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Death discipline                                  | deaths vs bracket+hero average, death timestamps/clustering                                                            | 1–2  | ✅ (v1a)                                                                                                                                                                   |
| Rotation triggers ("ти тут не фармиш — зміщайся") | lane state + position + free-camp map                                                                                  | 3–4  | ✅ rung-3 shipped (SPEC-0029: the enemy-missing rule rides the rotation-death action) · 🔴 rung-4 «зміщайся» prescription still needs the free-camp map                    |
| Ганги (ротації на кіл)                            | proxy: all ten players' `deathEvents` (cached) + lane assignment; gank _quality_ needs positions                       | 2–3  | ✅ proxy SPEC-0019 / ✅ positional SPEC-0029 (the player's own rotation deaths, on covered playback)                                                                       |
| Дайвинг (tower diving)                            | dive math (tower aggro rules, damage per hit, HP thresholds) is teachable; dive success/fail detection needs positions | 3    | 🟢 content / 🔴 detect                                                                                                                                                     |
| Power-spike awareness                             | activity (kills/objectives) in the window after a key item/level vs before                                             | 2–3  | 🟡                                                                                                                                                                         |
| Objective conversion                              | after won `teamfights`: tower/Roshan damage inside the death-timer window                                              | 2    | 🟡                                                                                                                                                                         |
| Counter-itemization vs enemy draft                | items bought vs enemy pick matchup table (founder's Orchid-vs-Ember example) — static knowledge + `purchase_log`       | 2    | 🟡                                                                                                                                                                         |
| Positioning / map awareness                       | deaths without vision nearby, isolation deaths                                                                         | 3    | ✅ SPEC-0028 (dead-map) + SPEC-0029 (region semantics shipped; isolation defined ≥20 grid units, measured — evidence field on rotation deaths, compound detector deferred) |
| Farm routing / map movement                       | position heatmap vs free-farm map                                                                                      | 3–4  | 🔴 (positions + `csEvents` verified on covered playback since SPEC-0030; the free-camp half needs camp state, which playback does not carry)                               |
| Comeback/throw behaviour                          | `radiant_gold_adv` swings vs the player's action pattern; `stompLost`/`comeBackWon` aggregates                         | 2    | 🟡                                                                                                                                                                         |

## 4. Звички (habits / mental — cadence facts only, no clinical claims)

| Skill                 | How we measure                                                                     | Tier | Status                                            |
| --------------------- | ---------------------------------------------------------------------------------- | ---- | ------------------------------------------------- |
| Tilt-queue discipline | requeue <10 min after a loss, per window                                           | 1    | ✅ (SPEC-0002)                                    |
| Session hygiene       | night-games share (games-per-session was never implemented — struck 2026-08-03)    | 1    | ✅ (SPEC-0002)                                    |
| Hero-pool discipline  | pool width / top-hero share across windows                                         | 1    | ✅ (SPEC-0002)                                    |
| Role discipline       | primary-role share across windows                                                  | 1    | ✅ (SPEC-0002)                                    |
| Focus follow-through  | did the player hold the last `developmentFocus`? (progress tracking, slice 4)      | 1    | ✅ (SPEC-0006 follow-through + SPEC-0017 catalog) |
| Warm-up effect        | game 1 of a session vs the rest (session gap 3600 s, measured)                     | 1    | ✅ (SPEC-0002 factor 7, 2026-08-03)               |
| Patch adaptation      | winrate/hero-pool across a patch boundary (patch calendar from constants (verify)) | 1    | 🟢                                                |

## 5. Командний скіл (team)

| Skill                          | How we measure                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Tier | Status                                                                                                                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kill participation / presence  | KP vs team kills                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 1    | ✅ (v1a)                                                                                                                                                                                    |
| Space creation                 | solo-lane pressure runs: post-laning lane hold alone + living-enemy seconds in that lane + allied cs meanwhile (TPs drawn stay unmeasurable — no TP-use data)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 3    | ✅ SPEC-0030 (2026-08-01, covered playback; ranks first among strengths) + ✅ SPEC-0034 Stage B (2026-08-10, the MIRROR — `macro.gifted-space`, an observation on 24.1% of covered matches) |
| Vision contribution            | obs wards per 10 min (supports); sentries named in the evidence since SPEC-0025 — 71% of ward events                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 1    | ✅ (v1a)                                                                                                                                                                                    |
| Ward quality/uptime            | longest stretch with no team observer alive, from `wards[].time` (cached); heatmaps still need positions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 2–3  | ✅ SPEC-0025 / 🔴 heatmap                                                                                                                                                                   |
| Dewarding                      | sentries placed and when (`wards[].type == 1`, cached, encoding verified) + `wardDestruction` for the kill half                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 2    | ✅ half SPEC-0025 / 🟡 half SPEC-0022                                                                                                                                                       |
| Smoke ganks                    | smokes bought (`purchase_log`) → kills inside the window after                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 2    | 🟡                                                                                                                                                                                          |
| Teamfight cohesion             | joined fights vs solo deaths during allied fights (`teamfights` participation)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 2    | 🟡                                                                                                                                                                                          |
| Initiation & follow-up         | who opens fights / joined-together share from `teamfights`; initiation _quality_ needs positions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 2–3  | 🟡 / 🔴 quiz                                                                                                                                                                                |
| Buyback discipline             | **A source IS named (2026-08-13, `VENDOR-INVENTORY` Part 5 row 13 — it exists to correct this row's old «no vendor field verified anywhere»):** at BENCHMARK level, STRATZ's benchmark row carries `buybackCount`, one of the 68 unselected fields of `HeroPositionTimeDetailType` — an aggregate, so it can compare a player to their bracket but never place a single buyback. **Per-match stays replay-side:** playback `buyBackEvents` timing (145 matches, 677 events) and the `m_flLastBuybackTime` series (sampled all match; series-diff unmeasured). `buyBackEvents.cost` is a measured corpse — 0 on all 677 events — and must never render. Named, not integrated: the selection change + warm is unspent, hence still 🟡 | 1–2  | 🟡                                                                                                                                                                                          |
| Драфтинг (draft understanding) | pick/ban education + composition audit — skill `draft-trainer` (Phase 1 slice 5); post-match "what the draft was missing"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | —    | planned                                                                                                                                                                                     |

**Що ми свідомо НЕ міряємо:** communication/voice, "attitude", flame — no data
source exists and pretending otherwise would be exactly the confidently-wrong
failure mode. If a skill can't be measured or taught from data we have, it
stays out of the catalog.

## 6. Знання гри (static content — the entry-barrier track)

The founder's next strategic aim (2026-07-05): lower the entry barrier for new
players — "розуміння доти" as a teachable curriculum. Everything here needs
**no match data**: it's cards, demo-mode drills and quizzes built from static
game data (hero/item/map constants). Progress = quiz scores + drill
completion, so this track is immune to the confidently-wrong problem — and
it's the natural onboarding funnel before match analysis has anything to say.

The track's shell shipped 2026-07-29 (SPEC-0016: hash router, topic-agnostic
quiz shell and the towers seed topic, reachable with no account); the other
nine topics are a paused content track that resumes only on the founder's
explicit order (BACKLOG).

| Topic                                                                                                       | Format                                                        | Status                                                                                                                                                                                                                          |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hero attributes & stat growth (the "stay for level 6, WK's str gain is worth X EHP" class of advice)        | cards + demo-mode drills                                      | 🟢                                                                                                                                                                                                                              |
| Enemy-hero literacy (ключові спели/ульти всіх героїв)                                                       | flashcard quizzes, prioritized by the player's real opponents | 🟢                                                                                                                                                                                                                              |
| Neutral creeps (лісні кріпи: abilities, aggro, gold/XP value)                                               | cards + quiz                                                  | 🟢                                                                                                                                                                                                                              |
| Map knowledge (runes types/timings, lotus, tormentor, outposts, day/night & high-ground vision, juke spots) | cards + map quiz                                              | 🟢                                                                                                                                                                                                                              |
| Tower mechanics (aggro rules, glyph, backdoor protection)                                                   | cards + quiz                                                  | ✅ SPEC-0016 (seed topic; the two aggro claims await the M3 demo-lobby check — Founder queue)                                                                                                                                   |
| Item mechanics (що пробиває BKB, dispel types, actives 99% ігнорують)                                       | quiz                                                          | 🟢                                                                                                                                                                                                                              |
| Combat fundamentals (damage types, armor, attack point / turn rate)                                         | cards + demo drills                                           | 🟢                                                                                                                                                                                                                              |
| Economy & XP mechanics (buyback cost, comeback gold, XP range)                                              | cards                                                         | 🟢                                                                                                                                                                                                                              |
| Draft theory (counters, synergies, role coverage)                                                           | skill `draft-trainer` — education only, never live            | planned                                                                                                                                                                                                                         |
| Patch literacy                                                                                              | per-patch digest scoped to the player's hero pool             | 🟢 (the patch-notes source exists since 2026-07-30 — the SPEC-0020 mechanics snapshot; per ADR-0014 there are no patch-dimensioned benchmarks, so a digest can speak about mechanics and content, never about benchmark shifts) |

## Пропозиції (how this becomes product)

1. **Кожен ✅/🟢 → детектор + картка навички.** A skill card = detector
   output + one drill + one focus template; progress tracking closes the
   loop ("2 тижні тому фокус був ≤5 смертей — тримаєш 4.2").
2. **🟡 unlocks in one batch** — still true, but the batch changed on
   2026-07-28. It was "the OpenDota parsed-match flow"; that flow does not
   exist for us (ADR-0012). It is now **SPEC-0022**: one widening of
   `MATCH_FOR_REPORT_QUERY` plus one corpus refetch. Same shape of win —
   item timings, denies, camp stacking, APM and dewarding's kill half all
   ride the same payload — but from STRATZ, whose `MatchPlayerStatsType`
   carries 37 fields against the 3 we select.
   The farm-window half of that old cluster turned out to need nothing at
   all: `lastHitsPerMinute` was already cached (SPEC-0024).
   _[shipped 2026-07-29: the widening and the refetch both landed
   (SPEC-0022) — the batch is in the cache, and each row now waits on edge
   mapping plus its detector spec, not on a source.]_
3. **🔴 stays honest**: until the replay parser exists, these appear only as
   decision **quizzes** (freeze-frame "що ти бачив тут?"), never as
   assertions. _[the quiz format shipped 2026-07-31 as SPEC-0021 decision
   freeze-frames — reveal-only, on the player's laning deaths. And
   ADR-0013's captured playback has since let three detectors
   (SPEC-0028/0029/0030) graduate past the quiz format entirely for covered
   matches — see the 🔴 legend note. **2026-08-16: the frames themselves are
   gone — SPEC-0072 replaced them with the animated episode reconstruction
   inside the report's episode cards, the same low-certainty honesty in a
   moving form.**]_
4. **Space creation is the flagship 🔴** — it's exactly the founder's WK
   case (eval/cases/8879735392.md): the metric IMP can't see. When the
   parser lands, this detector is the product's differentiation proof.
   _[delivered 2026-08-01 without the parser: SPEC-0030 ships it as a
   positional strength on captured playback (34.4% of covered reports; the
   WK case fires twice — Ursa held on bottom, Pudge+Shadow Shaman on top),
   and it ranks first among strengths by founder decision. The parser
   would widen coverage, not the definition.]_
5. **Новачковий трек** — section 6 sequenced into a "перші 100 годин"
   curriculum: quiz-first onboarding, знання-гри cards unlocking laning
   drills, detectors reused with beginner thresholds. This is the
   entry-barrier bet; gets its own spec when prioritized (backlog P2).
6. **Patch-awareness is a platform property, not a feature.** On a patch:
   refresh benchmarks (ADR-0006 staleness) and invalidate matchup/curriculum
   content. _[amended 2026-07-29 by ADR-0014: the benchmark half of this
   proposal is not buildable — `HeroStatsQuery.stats` has no patch argument, so
   benchmarks cannot carry a patch dimension and the "що змінилось для твого
   пулу" digest has no input. It matters less than it reads: a benchmark
   compares a player to their own bracket right now, so a patch moves both
   sides together and the verdict survives untouched. The half that genuinely
   rots is content we hand-wrote, and that is SPEC-0020.]_

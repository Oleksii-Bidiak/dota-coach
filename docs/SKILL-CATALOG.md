# Skill catalog — what we coach, and with which data

The product's content map: every coachable skill, how we measure it honestly,
and which data tier unlocks it (tiers per `.claude/rules/analysis-quality.md`:
1 = API aggregates · 2 = API time series · 3 = replay-derived state · 4 =
counterfactual judgment on top of 3). A detector ships only at or below its
tier — that's the anti-"confidently wrong" rule. The catalog is a living
roadmap: when a row ships, link its spec/detector and update the status in the
same commit.

Status: ✅ shipped · 🟢 buildable now (data verified / static content) · 🟡
needs the OpenDota parsed-match flow (P2 backlog) · 🔴 needs the replay parser
(Phase 2+).

Two extra conventions:

- **Dual status `🟢 content / 🔴 detect`** — knowledge-heavy skills split in
  two: the _education card + drill/quiz_ is buildable today from static data,
  while _detecting the skill in the player's own matches_ waits for its data
  tier. Ship the content now; never fake the detector.
- **`(verify)`** — expected field, not yet live-verified. Probe-verified
  OpenDota set so far: `lh_t`, `purchase_log`, `obs_log`, `teamfights`,
  `lane_efficiency_pct`, benchmarks. Verification happens inside the P2
  OpenDota backlog item before any detector ships.

## 1. Лейнінг (0–10 хв) — окрема дисципліна

The laning phase is dense enough (and matters enough at the target brackets)
to deserve its own table rather than a couple of rows under "mechanics".

| Skill                                                         | How we measure                                                                                      | Tier | Status                 |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ---- | ---------------------- |
| Last-hitting under pressure                                   | cs@10 vs role thresholds + bracket cs benchmark                                                     | 1    | ✅ (v1a)               |
| Laning survival                                               | pre-10:00 deaths with timestamps                                                                    | 2    | ✅ (v1a)               |
| Denies / lane control                                         | `dn_t` (verify) deny rate vs bracket                                                                | 2    | 🟡                     |
| Початковий закуп (starting items)                             | `purchase_log` items at t ≤ 0 vs role/hero-standard builds + matchup tweaks                         | 2    | 🟡                     |
| Пресінг (lane pressure)                                       | `lane_efficiency_pct`, pre-10 tower damage, lane kills                                              | 2    | 🟡                     |
| Creep aggro / wave dragging (відвід вейву під свій тавер)     | detection needs creep+hero positions; the aggro trick itself is a card + demo-mode drill            | 3    | 🟢 content / 🔴 detect |
| Lane equilibrium (ламання лінії: пули, агро, деная рівноваги) | wave-meeting position over time from replay                                                         | 3    | 🟢 content / 🔴 detect |
| Pull timings (малий кемп :15/:45, pull-through)               | replay: camp cleared in sync with the wave                                                          | 3    | 🟢 content / 🔴 detect |
| Camp blocking / unblocking                                    | ward/body-block detection needs positions; spots + sentry answers are static content                | 3    | 🟢 content / 🔴 detect |
| HP/regen trading (розміни на лінії)                           | hp states around last-hit windows from replay                                                       | 3–4  | 🔴 (quiz earlier)      |
| Lane matchup knowledge                                        | static matchup tables, studied pre-queue / post-match (fair-play: never delivered into a live lane) | —    | 🟢 content             |

## 2. Механіка поза лінією (micro)

| Skill                                      | How we measure                                                           | Tier | Status |
| ------------------------------------------ | ------------------------------------------------------------------------ | ---- | ------ |
| Farm-pattern efficiency                    | `lh_t`/`gold_t` (verify) flatline windows ("farm stalled 12:00–16:00")   | 2    | 🟡     |
| Item-timing discipline                     | `purchase_log` key-item timestamps vs bracket percentile                 | 2    | 🟡     |
| Camp stacking                              | `campsStacked` vs role/bracket average (field live-verified)             | 1    | 🟢     |
| Ability usage efficiency                   | `casts`/`apm` vs hero baseline; stun-duration per game (`stunDuration`)  | 1–2  | 🟢     |
| Skill-build adaptation                     | ability-upgrade order (verify `ability_upgrades_arr`) vs matchup norm    | 2    | 🟡     |
| Gold management (смерть з повним карманом) | unspent gold at death moments (verify granularity)                       | 2    | 🟡     |
| TP/smoke discipline                        | `purchase_log`: TPs/smokes bought and when (e.g. 2 TPs in a 40-min game) | 2    | 🟡     |

## 3. Рішення (macro / особистий скіл)

| Skill                                             | How we measure                                                                                                         | Tier | Status                 |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---- | ---------------------- |
| Death discipline                                  | deaths vs bracket+hero average, death timestamps/clustering                                                            | 1–2  | ✅ (v1a)               |
| Rotation triggers ("ти тут не фармиш — зміщайся") | lane state + position + free-camp map                                                                                  | 3–4  | 🔴 (quiz earlier)      |
| Ганги (ротації на кіл)                            | proxy: pre-15:00 kill events outside own lane (`kills_log` (verify) + lane assignment); gank _quality_ needs positions | 2–3  | 🟡 proxy / 🔴 full     |
| Дайвинг (tower diving)                            | dive math (tower aggro rules, damage per hit, HP thresholds) is teachable; dive success/fail detection needs positions | 3    | 🟢 content / 🔴 detect |
| Power-spike awareness                             | activity (kills/objectives) in the window after a key item/level vs before                                             | 2–3  | 🟡                     |
| Objective conversion                              | after won `teamfights`: tower/Roshan damage inside the death-timer window                                              | 2    | 🟡                     |
| Counter-itemization vs enemy draft                | items bought vs enemy pick matchup table (founder's Orchid-vs-Ember example) — static knowledge + `purchase_log`       | 2    | 🟡                     |
| Positioning / map awareness                       | deaths without vision nearby, isolation deaths                                                                         | 3    | 🔴                     |
| Farm routing / map movement                       | position heatmap vs free-farm map                                                                                      | 3–4  | 🔴                     |
| Comeback/throw behaviour                          | `radiant_gold_adv` swings vs the player's action pattern; `stompLost`/`comeBackWon` aggregates                         | 2    | 🟡                     |

## 4. Звички (habits / mental — cadence facts only, no clinical claims)

| Skill                 | How we measure                                                                          | Tier | Status                       |
| --------------------- | --------------------------------------------------------------------------------------- | ---- | ---------------------------- |
| Tilt-queue discipline | requeue <10 min after a loss, per window                                                | 1    | ✅ (SPEC-0002)               |
| Session hygiene       | night-games share, games-per-session                                                    | 1    | ✅ (SPEC-0002)               |
| Hero-pool discipline  | pool width / top-hero share across windows                                              | 1    | ✅ (SPEC-0002)               |
| Role discipline       | primary-role share across windows                                                       | 1    | ✅ (SPEC-0002)               |
| Focus follow-through  | did the player hold the last `developmentFocus`? (progress tracking, slice 4)           | 1    | 🟢 (needs persisted reports) |
| Warm-up effect        | game 1 of a session vs the rest — new SPEC-0002 factor ⇒ spec change in the same commit | 1    | 🟢                           |
| Patch adaptation      | winrate/hero-pool across a patch boundary (patch calendar from constants (verify))      | 1    | 🟢                           |

## 5. Командний скіл (team)

| Skill                          | How we measure                                                                                                            | Tier | Status       |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------- | ---- | ------------ |
| Kill participation / presence  | KP vs team kills                                                                                                          | 1    | ✅ (v1a)     |
| Space creation                 | share of enemy attention (deaths/TPs drawn) while allies farm — the "WK +4 IMP" gap                                       | 3    | 🔴           |
| Vision contribution            | obs wards per 10 min (supports)                                                                                           | 1    | ✅ (v1a)     |
| Ward quality/uptime            | `obs_log` placement times vs objectives taken; heatmaps                                                                   | 2–3  | 🟡           |
| Dewarding                      | sentries bought/placed vs enemy obs killed (verify sentry/ward-kill fields)                                               | 2    | 🟡           |
| Smoke ganks                    | smokes bought (`purchase_log`) → kills inside the window after                                                            | 2    | 🟡           |
| Teamfight cohesion             | joined fights vs solo deaths during allied fights (`teamfights` participation)                                            | 2    | 🟡           |
| Initiation & follow-up         | who opens fights / joined-together share from `teamfights`; initiation _quality_ needs positions                          | 2–3  | 🟡 / 🔴 quiz |
| Buyback discipline             | `buybackCount` context: buyback with no follow-up fight                                                                   | 1–2  | 🟢           |
| Драфтинг (draft understanding) | pick/ban education + composition audit — skill `draft-trainer` (Phase 1 slice 5); post-match "what the draft was missing" | —    | planned      |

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

| Topic                                                                                                       | Format                                                                                 | Status  |
| ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------- |
| Hero attributes & stat growth (the "stay for level 6, WK's str gain is worth X EHP" class of advice)        | cards + demo-mode drills                                                               | 🟢      |
| Enemy-hero literacy (ключові спели/ульти всіх героїв)                                                       | flashcard quizzes, prioritized by the player's real opponents                          | 🟢      |
| Neutral creeps (лісні кріпи: abilities, aggro, gold/XP value)                                               | cards + quiz                                                                           | 🟢      |
| Map knowledge (runes types/timings, lotus, tormentor, outposts, day/night & high-ground vision, juke spots) | cards + map quiz                                                                       | 🟢      |
| Tower mechanics (aggro rules, glyph, backdoor protection)                                                   | cards + quiz                                                                           | 🟢      |
| Item mechanics (що пробиває BKB, dispel types, actives 99% ігнорують)                                       | quiz                                                                                   | 🟢      |
| Combat fundamentals (damage types, armor, attack point / turn rate)                                         | cards + demo drills                                                                    | 🟢      |
| Economy & XP mechanics (buyback cost, comeback gold, XP range)                                              | cards                                                                                  | 🟢      |
| Draft theory (counters, synergies, role coverage)                                                           | skill `draft-trainer` — education only, never live                                     | planned |
| Patch literacy                                                                                              | per-patch digest scoped to the player's hero pool (needs a patch-notes source, verify) | 🟢      |

## Пропозиції (how this becomes product)

1. **Кожен ✅/🟢 → детектор + картка навички.** A skill card = detector
   output + one drill + one focus template; progress tracking closes the
   loop ("2 тижні тому фокус був ≤5 смертей — тримаєш 4.2").
2. **🟡 unlocks in one batch** with the OpenDota parsed-match flow (single
   P2 backlog item). Highest-value cluster there: item timings, farm
   windows, teamfight cohesion — with starting buy, TP/smoke discipline and
   dewarding riding along for free (same `purchase_log`/`obs_log` payload).
3. **🔴 stays honest**: until the replay parser exists, these appear only as
   decision **quizzes** (freeze-frame "що ти бачив тут?"), never as
   assertions.
4. **Space creation is the flagship 🔴** — it's exactly the founder's WK
   case (eval/cases/8879735392.md): the metric IMP can't see. When the
   parser lands, this detector is the product's differentiation proof.
5. **Новачковий трек** — section 6 sequenced into a "перші 100 годин"
   curriculum: quiz-first onboarding, знання-гри cards unlocking laning
   drills, detectors reused with beginner thresholds. This is the
   entry-barrier bet; gets its own spec when prioritized (backlog P2).
6. **Patch-awareness is a platform property, not a feature.** Benchmarks and
   matchup/content tables carry a patch dimension; on a patch: refresh
   benchmarks (ADR-0006 staleness), invalidate matchup content, ship the
   "що змінилось для твого пулу" digest. Prepares the service for tactic
   and strategy churn on minor/major patches.

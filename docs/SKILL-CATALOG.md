# Skill catalog — what we coach, and with which data

The product's content map: every coachable skill, how we measure it honestly,
and which data tier unlocks it (tiers per `.claude/rules/analysis-quality.md`:
1 = API aggregates · 2 = API time series · 3 = replay-derived state · 4 =
counterfactual judgment on top of 3). A detector ships only at or below its
tier — that's the anti-"confidently wrong" rule.

Status: ✅ shipped · 🟢 buildable now (data verified) · 🟡 needs OpenDota
time-series flow · 🔴 needs replay parser (Phase 2+).

## 1. Механіка (micro)

| Skill                             | How we measure                                                                                                                                               | Tier | Status       |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---- | ------------ |
| Last-hitting under pressure       | cs@10 vs role thresholds + bracket cs benchmark                                                                                                              | 1    | ✅ (v1a)     |
| Denies / lane control             | `dn_t` series, deny rate vs bracket                                                                                                                          | 2    | 🟡           |
| Farm-pattern efficiency           | `lh_t`/`gold_t` flatline windows ("farm stalled 12:00–16:00"), `lane_efficiency_pct`                                                                         | 2    | 🟡           |
| Item-timing discipline            | `purchase_log` key-item timestamps vs bracket percentile                                                                                                     | 2    | 🟡           |
| Camp stacking                     | `campsStacked` vs role/bracket average (field live-verified)                                                                                                 | 1    | 🟢           |
| Ability usage efficiency          | `casts`/`apm` vs hero baseline; stun-duration per game (`stunDuration`)                                                                                      | 1–2  | 🟢           |
| Hero-specific mechanics knowledge | stat-growth/level-timing education cards + demo-mode drills (e.g. "WK's str gain means staying to lvl 6 is worth X EHP") — static hero data, no match needed | —    | 🟢 (content) |

## 2. Особистий скіл (рішення / macro)

| Skill                                             | How we measure                                                                                                   | Tier | Status   |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---- | -------- |
| Death discipline                                  | deaths vs bracket+hero average, death timestamps/clustering                                                      | 1–2  | ✅ (v1a) |
| Laning survival                                   | pre-10:00 deaths with timestamps                                                                                 | 2    | ✅ (v1a) |
| Rotation triggers ("ти тут не фармиш — зміщайся") | lane state + position + free-camp map                                                                            | 3–4  | 🔴       |
| Power-spike awareness                             | activity (kills/objectives) in the window after a key item/level vs before                                       | 2–3  | 🟡       |
| Objective conversion                              | after won `teamfights`: tower/Roshan damage inside the death-timer window                                        | 2    | 🟡       |
| Counter-itemization vs enemy draft                | items bought vs enemy pick matchup table (founder's Orchid-vs-Ember example) — static knowledge + `purchase_log` | 2    | 🟡       |
| Positioning / map awareness                       | deaths without vision nearby, isolation deaths                                                                   | 3    | 🔴       |
| Comeback/throw behaviour                          | `radiant_gold_adv` swings vs the player's action pattern; `stompLost`/`comeBackWon` aggregates                   | 2    | 🟡       |

## 3. Звички (habits / mental — cadence facts only, no clinical claims)

| Skill                 | How we measure                                                                | Tier | Status                       |
| --------------------- | ----------------------------------------------------------------------------- | ---- | ---------------------------- |
| Tilt-queue discipline | requeue <10 min after a loss, per window                                      | 1    | ✅ (SPEC-0002)               |
| Session hygiene       | night-games share, games-per-session                                          | 1    | ✅ (SPEC-0002)               |
| Hero-pool discipline  | pool width / top-hero share across windows                                    | 1    | ✅ (SPEC-0002)               |
| Role discipline       | primary-role share across windows                                             | 1    | ✅ (SPEC-0002)               |
| Focus follow-through  | did the player hold the last `developmentFocus`? (progress tracking, slice 4) | 1    | 🟢 (needs persisted reports) |

## 4. Командний скіл (team)

| Skill                         | How we measure                                                                      | Tier | Status   |
| ----------------------------- | ----------------------------------------------------------------------------------- | ---- | -------- |
| Kill participation / presence | KP vs team kills                                                                    | 1    | ✅ (v1a) |
| Space creation                | share of enemy attention (deaths/TPs drawn) while allies farm — the "WK +4 IMP" gap | 3    | 🔴       |
| Vision contribution           | obs wards per 10 min (supports)                                                     | 1    | ✅ (v1a) |
| Ward quality/uptime           | `obs_log` placement times vs objectives taken; heatmaps                             | 2–3  | 🟡       |
| Teamfight cohesion            | joined fights vs solo deaths during allied fights (`teamfights` participation)      | 2    | 🟡       |
| Buyback discipline            | `buybackCount` context: buyback with no follow-up fight                             | 1–2  | 🟢       |
| Draft understanding           | pick/ban education, composition audit (Phase 1 slice 5, skill `draft-trainer`)      | —    | planned  |

## Пропозиції (how this becomes product)

1. **Кожен ✅/🟢 → детектор + картка навички.** A skill card = detector
   output + one drill + one focus template; progress tracking closes the
   loop ("2 тижні тому фокус був ≤5 смертей — тримаєш 4.2").
2. **🟡 unlocks in one batch** with the OpenDota parsed-match flow (single
   P2 backlog item) — item timings, farm windows, teamfight cohesion are the
   highest-value trio there.
3. **🔴 stays honest**: until the replay parser exists, these appear only as
   decision **quizzes** (freeze-frame "що ти бачив тут?"), never as
   assertions.
4. **Space creation is the flagship 🔴** — it's exactly the founder's WK
   case (eval/cases/8879735392.md): the metric IMP can't see. When the
   parser lands, this detector is the product's differentiation proof.

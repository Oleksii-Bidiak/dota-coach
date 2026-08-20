# What Valve already shows the player, for free

**Captured:** 2026-08-20, founder's own client (match: Jakiro pos-?, Radiant win
48–43, 44:33). Ukrainian client, so the tab names below are Valve's own wording.

**Why these are here.** They are the competitive floor. Everything on these eight
screens is available to every Dota player after every match, at zero cost, with
no account and no sign-up. `.claude/rules/analysis-quality.md` opens by saying
stat dashboards are free and that what we sell is judgment — these files are what
"free" concretely looks like, so a feature can be held against them instead of
against a memory of them.

**How to use them.** Before building any per-match view, find it here first. If
the answer is "Valve already draws this", the feature is not a feature: either it
must say something Valve does not say about the same numbers, or it should not
ship. Two of the eight are already load-bearing in our backlog (04 and 06).

| File                                | Valve's tab           | What it carries                                                                                                      | Our position                                                                                                                                             |
| ----------------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `01-results-scoreboard.jpg`         | РЕЗУЛЬТАТИ            | K/D/A, net worth, items, neutrals, backpack, XPM/GPM per player                                                      | Free. We must never charge for a scoreboard.                                                                                                             |
| `02-diagrams-item-timeline.jpg`     | ДІАГРАМИ              | every player's item purchases on one timeline, 0:00 → 30:00+                                                         | Free — and it is a better timeline than ours. Item TIMING questions must add a why.                                                                      |
| `03-plus-networth-vs-bracket.jpg`   | ПОКАЗНИКИ (Dota Plus) | your gold curve vs the **global average for a chosen rank tier**, plus last hits / denies / kills / deaths / assists | This is our "relative beats absolute" rule, already shipped by Valve. Any comparison that reduces to this picture is not a differentiator.               |
| `04-effects-disable-durations.jpg`  | ЕФЕКТИ                | disable and buff durations, **per hero pair**, with a duration/count toggle                                          | Direct overlap with SPEC-0049 / SPEC-0057. Read before re-opening that direction.                                                                        |
| `05-details-damage-and-healing.jpg` | ПОДРОБИЦІ             | damage dealt by ability, per target, with a time slider (−2:00 → 45:00)                                              | Free at this granularity.                                                                                                                                |
| `06-details-damage-mitigated.jpg`   | ПОДРОБИЦІ             | **ШКОДУ ЗНИЖЕНО** — damage mitigated, attributed by source (36% −2173, 21% −1283, …)                                 | The founder's "dealt vs mitigated" probe row (2026-08-20) — Valve shows the WHAT. Our arc must be the SO-WHAT: which item or talent, and what to change. |
| `07-details-attack-breakdown.jpg`   | ПОДРОБИЦІ             | attack damage split by source, and mitigation split by the enemy's items                                             | Free.                                                                                                                                                    |
| `08-details-healing-sources.jpg`    | ПОДРОБИЦІ             | health regeneration by source, ranked                                                                                | Free.                                                                                                                                                    |

**The uncomfortable read.** Valve gives away per-match facts, per-hero-pair
disable durations, an item timeline and a bracket-relative gold curve. Our
per-match report competes with that for attention. The things on no screen here
are: WHY a fight was lost, WHAT decision preceded a death, and WHAT to do
differently next game — which is exactly where `docs/adr/0020-episodes-are-the-
reports-center.md` points the product.

**Provenance.** Originals arrived as ten Telegram photos, two pairs of which were
byte-identical duplicates (verified by md5); the eight unique frames are kept
here under descriptive names. The originals remain untracked in `screens/`.

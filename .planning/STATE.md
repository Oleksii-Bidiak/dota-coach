---
gsd_state_version: 1.0
current_phase: 01.2
current_phase_name: The Report Worth Returning To (INSERTED 2026-08-22)
status: verifying
stopped_at: Completed 01.2-07-PLAN.md — Phase 1.2 closed
last_updated: "2026-08-23T12:23:56.360Z"
last_activity: 2026-08-22
last_activity_desc: Phase 01.2 execution started
state_head: ded7d6f91a52194e02a646402ae8067f2ae3ae18
progress:
  total_phases: 8
  completed_phases: 1
  total_plans: 21
  completed_plans: 21
  percent: 13
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-08-20)

**Core value:** A player who reads a report learns the mechanism behind a mistake and a concrete way to fix it — never just a stat, and never a guess dressed as advice («урок або мовчання», SPEC-0003).
**Current focus:** Phase 01.2 — The Report Worth Returning To (INSERTED 2026-08-22)

## Current Position

Phase: 01.2 (The Report Worth Returning To (INSERTED 2026-08-22)) — EXECUTING
Plan: 7 of 7
Status: Phase complete — ready for verification

**The §D verdict: every gate that measures the SIGNAL passes, and the one that measures the CLAIM cannot be read.** D0 **742/97,677** evaluable (≥ 500) PASS · D1 **193/742 (26.0%)** vs a 0.50 ceiling PASS · D2 PASS · **D3 UNREADABLE** — its stratum source `Match.radiantNetworthLeads` is absent on **16/16 (100.0%)** covered matches, so **0 of 742** episodes land in either stratum. §D's frozen «survives only if the two strata sit within 10 pp» is not met by two rates that do not exist, so **no user-facing text was written** and the direction is filed **`gated`** — the first row this direction has EVER had in `docs/ANALYSIS-ROUTES.md`. Both candidates were frozen at `6bd4d99` in a commit carrying no fire count.

**⚠ Every §D figure on this page was RE-READ on 2026-08-22 and the population is 16 matches, not 13.** `b976649` unblocked the parser on the 3 replays Smart App Control had refused, so the covered set went **13 → 16** and the evaluable set **606 → 742**. The DATA grew; nothing was re-measured until it read better. Superseded 13-match reading: D0 606/97,677, D1 157/606 (25.9%), D3 unreadable on 13/13 at 0/606, separations 2.2 pp / 4.6 pp. **The verdict is untouched and STRONGER** — unreadable on a larger population, because the 3 newly-parsed replays carried no net-worth series either. Reproduce with `pnpm probe:cooldown-referee -- --level-investment` (0 vendor calls).

**The transferable asset is a rule, not the numbers:** a control refereeing a REPLAY-derived claim with a VENDOR-derived series inherits the intersection of the two populations as its ceiling, and that ceiling must be checked BEFORE the control is declared. Replay-covered and vendor-parsed are near-disjoint here (public 526/1,237 vs account 1,154/1,633). **The base rate is what a reopening must answer**: the pooled level condition separates a death from a random ALIVE second of the same victim by only **3.7 pp** (26.0% vs 22.3%); the unspent-ability-point half by **6.1 pp** (19.4% vs 13.3%) and is the half worth carrying. _(Superseded 13-match pair: 2.2 pp / 4.6 pp. Both separations came out WIDER on the bigger population, so a reopening quoting the old pair would clear a bar 40–70% too easy.)_

**D-07's swing budget is SPENT — two of two — recorded in the ROADMAP in writing.** No third swing exists.

**Two operator facts that do not self-announce.** (1) `PARSER_VERSION` is now `2026-08-21.hero-level-investment` — its date reads a day EARLIER than the string it supersedes, deliberately, because the plan pinned it and the version is matched by EQUALITY only. (2) ~~**The re-bank reached 13 of 16, not 16 of 16**: Windows Application Control blocks the freshly linked Go binary on this machine and still does. `8916185426`, `8916185530`, `8916185554` hold pre-bump rows (288 episodes, 0.3%); re-run `pnpm replay:reparse-local` when the policy relents, while those `.dem` are still on disk.~~ **CORRECTED 2026-08-22 — the re-bank reached 16 of 16.** The struck text is left in place because its DIAGNOSIS is the lesson: «the policy blocks freshly linked binaries» was treated as a standing fact, and Smart App Control's verdict is not stable across time — it had already inverted. Measured 2026-08-22: `go run` (the mode the parser used) is refused 16/16, while a `go build` binary runs fine. `b976649` chooses the launch mode by measurement — build, smoke-test, fall back to `go run` only if the built binary will not exec — after which all three replays re-parsed. Verified by direct query, not by claim: `parser_version = 2026-08-21.hero-level-investment` on **16 rows**, and `jsonb_path_exists(raw, '$.resourceSamples[0].level')` true on **16/16**. The 288 pre-bump episodes no longer exist, and the probe's pre-bump coverage line now reads 0 (0.0%).

That block also exposed a real bug, now fixed: the read schema had made the four columns REQUIRED, which would throw on any row an EXPIRED replay leaves un-upgradable forever. They are `.optional()` in the read schema (about the BANK) and `required` in `contract.json` (about the PARSER).

**Floor delta ZERO in both halves of both metrics**, as expected for a wave that shipped no rule: coaching **428/1,633 (26.2%)** / **139/195 (71.3%)**; mechanism **258/1,633 (15.8%)** / **128/195 (65.6%)**.

Wave 2–5 context, still current: `01.1-03` banked four verdicts (`m_fCooldown` IS seconds remaining, A4 96.6%; `m_iHealth`/`m_iMaxHealth` VERIFIED at 88.0 pp; `m_flCooldownLength` NARROWED — a `0` length is not «no cooldown»; `m_flMana` a CORPSE). `01.1-04` closed on the founder's **`build`**; the ability-ownership leg stays **UNFALSIFIED**. `01.1-05` widened the vocabulary to seventeen knobs, and **«there was no out» remains INEXPRESSIBLE**. `01.1-06` closed §C's candidate at C1 (59.6%) and the founder ruled that route **`gated`, not `killed`** — the doctrine `01.1-07` then applied to §D on its own terms. The payload grows **~105.7 MB per match**.

Last activity: 2026-08-22 — Phase 01.2 execution started

Progress: [█░░░░░░░░░] 13%

## Performance Metrics

**Velocity:**

- Total plans completed: 7
- Average duration: N/A
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
| ----- | ----- | ----- | -------- |
| 1     | 7     | -     | -        |

**Recent Trend:**

- Last 5 plans: N/A
- Trend: N/A (no plans executed yet)

_Updated after each plan completion_
**Per-Plan Metrics:**

| Plan           | Duration                                 | Tasks   | Files    |
| -------------- | ---------------------------------------- | ------- | -------- |
| Phase 01 P06   | n/a (see SUMMARY for bounded accounting) | 3 tasks | 7 files  |
| Phase 01.1 P01 | ~35 min                                  | 3 tasks | 14 files |
| Phase 01.1 P02 | ~35 min (2 sessions, halted between)     | 3 tasks | 5 files  |
| Phase 01.1 P03 | ~59 min                                  | 3 tasks | 9 files  |
| Phase 01.1 P04 | 2h                                       | 3 tasks | 19 files |
| Phase 01.1 P05 | 35 min                                   | 3 tasks | 8 files  |
| Phase 01.1 P06 | ~85 min                                  | 3 tasks | 5 files  |
| Phase 01.1 P07 | 44 min                                   | 3 tasks | 16 files |
| Phase 01.2 P01 | ~13 min                                  | 3 tasks | 5 files  |
| Phase 01.2 P02 | ~50 min                                  | 3 tasks | 8 files  |
| Phase 01.2 P04 | ~15 min                                  | 3 tasks | 10 files |
| Phase 01.2 P05 | ~85 min (across two sessions)            | 3 tasks | 3 files  |
| Phase 01.2 P03 | 22 min | 3 tasks | 11 files |
| Phase 01.2 P06 | ~15 min | 3 tasks | 9 files |
| Phase 01.2 P07 | ~2h 10min | 3 tasks | 15 files |

## Accumulated Context

### Decisions

Full decision log (24 locked ADRs) is in PROJECT.md "Key Decisions" table.
Recent decisions affecting current work:

- Roadmap horizon: founder explicitly chose the widest of three offered scopes ("full H2 strategy") over "path to closed beta" or "forward SPEC queue".
- ADR-0018 (rebrand before beta) stays open and is scheduled as Phase 4 (BRAND-01) — the working name «DotaCoach» is not final anywhere in this document set.
- REQUIREMENTS.md derivation followed the founder's explicit classification: SPEC-0060/0074/0076/0078 = forward work (phase-mapped v1 requirements); SPEC-0003/0018-cheap-half/0068/0069/0073/0075-Phases-1-2/0077 = protected existing behaviour (not phase-mapped).
- [Phase 01]: 01-06: laningDeaths withdraws its trade-blind causal title and bare-count focus (D-03/D-08); report:candidates delta measured ZERO on all four figures (title/focus withdrawn, kind/lesson.source untouched).
- [Phase 01]: 01-06 Task 3 (blocking-human): founder accepted the recommendation ("приймаю твою рекомендацію") -> shape-b-own-round. Swing two (level investment) scoped as its own future planning round, not run inside Phase 1; 1 of 2 swings used (D-07).
- [Phase 01.1]: 01-01: the hero-resource stream is a PARALLEL `resourceSample` stream rather than four more fields on `Sample` — `Sample` is the shape SPEC-0033 pinned against STRATZ playback (P95 1.20 grid units) and `pnpm replay:compare` still diffs, so widening it would change what a comparison is comparing. — Reversible: it can be folded into `Sample` later with a PARSER_VERSION bump and a free re-parse of the files that stay on disk.
- [Phase 01.1]: 01-01: Pitfall 3 SETTLED by measurement, not assumption — manta delivers a hero resources on the same tick as position on this build: positions 25778 vs resources 25778 on 8916184747, exact. The reads still sit ABOVE the position early-return and a Go test fails if they move below. — Research Open Question 1 asked for this before the Tier-A code shape was finalised; the counts are equal today, but the ordering is what keeps the stream safe if a future build changes that.
- [Phase 01.1]: 01-01: docs/REPLAY-INVENTORY.md hero-key count set to 12, not 9 — the old "5 hero keys" was already an undercount (`m_iTeamNum`, `m_hReplicatingOtherHeroModel` and `m_iPlayerID` were being read when it said 5). Twelve is enumerable from source, so the next reader can check it rather than trust it.
- [Phase 01.1]: 01.1-02: SPEC-0080's base-rate ceiling is 0.50, not 0.90 — a ceiling of 0.90 would have been CLEARED by disable presence at 75.4% (SPEC-0049 §B.2), a direction already killed twice. A bar the known corpses would have passed is not a bar.
- [Phase 01.1]: 01.1-02: §C's usefulness floor is 0.005, ~3x BELOW the BKB counterfactual's 1.4% (21 deaths) — so a rule genuinely narrower than the only comparable refereed run this repo has still has room to exist. The spec states in its own text that a 1–2% fire rate is the EXPECTED shape, not a null.
- [Phase 01.1]: 01.1-02 Task 3 (blocking-human): founder FROZE SPEC-0080 unchanged («approved — заморозити», 2026-08-22, freeze point `0c89253`). He declined the offered amendment on all three surfaced questions: §C's fire-rate gate stays as written («Так, планка лишається як є»), a «поле не те, що обіцяє ім'я» verdict on `m_fCooldown` is a RESULT TO BANK rather than a failure to route around («Результат, який банкуємо» — so Plan 03 may stop on the negative), and «talents measured but never named» is an acceptable shipped state («Так, прийнятно»). — The three were surfaced rather than decided because auto-approving the convenient option is the failure mode a pre-registration exists to prevent. The freeze hash was re-derived from `git log` AFTER the approval commit existed; one commit earlier the same command answers `0db0862`, the authoring commit and the WRONG freeze point — the class of error Phase 1 made and only its verifier caught.
- [Phase 01.1]: 01.1-02: m_nHeroFacetKey does NOT live on the hero unit entity — it is on ABILITY entities and absent from every CDOTA_Unit_Hero_* class. The ROADMAP Phase 1.1 text lists it as though it were a hero-entity read; a facet read is Tier-B-shaped work, not a Tier-A hero-field addition. Recorded in SPEC-0080 §D before §D runs.
- [Phase 01.1]: 01.1-03: m_fCooldown IS seconds remaining — A4 96.6% (2,604/2,696) with absolute-ready-tick 0/2,696 and elapsed-since-use 0/2,696; slope p50 -1.003/s, r with the clock -0.0263 over 7,108,050 readings, max 480 s against a clock reaching 3,725 s. The purchase-and-use heuristic agrees 112/112. — Criterion 3 named this pair as the next trap; it is now refereed against Valve's datafeed on four independent anchors and cannot be read as a plausible name any more.
- [Phase 01.1]: 01.1-03: m_flMana is a CORPSE for the referee job — B4 fired at 64.8% (1,962/3,026) against 0.75, which by SPEC-0080's silence rule closes the whole «he had a stun, it was up, and he had the mana» shape, not just the mana half. — Banked under the founder's freeze ruling («Результат, який банкуємо»). The drops are close rather than absent and item_tpscroll is 40.8% of the denominator, but this run cannot say whether the datafeed or the field is the wrong side, and regen was already priced into choosing 0.75 over 0.95.
- [Phase 01.1]: 01.1-03: m_flCooldownLength is NARROWED rather than verified — the duration only where the wire publishes one. A2b missed its 0.99 threshold at 94.0% and 98.5% of the misses sat against a wire-0 length, so a rule may not read a 0 length as «no cooldown». — A2b carries a threshold but no fires clause of its own (its cell reads «Folded into A2»), and A2's own kill rule cleared at 99.8% — both readings are recorded together and neither may be quoted alone.
- [Phase 01.1]: 01.1-04: founder answered the Tier-B checkpoint with `build` — the full Tier B, BOTH handle arrays, items AND abilities — against the executor recommendation of `reshape`. — He was shown the 1.4% yield prior, the measured cost, what is reachable without Tier B, the B4 falsification of the build option own headline, and the 91.1%-dead abilities leg — and chose the full build anyway. Recorded verbatim, not re-litigated.
- [Phase 01.1]: 01.1-04: the ability-OWNERSHIP join is banked as UNFALSIFIED — a third DATA-VERDICTS category, neither verified nor a corpse. The handle-serial check (100.0%, 537,028/537,028) falsifies the RESOLUTION only; no ability entity carries an owner property (0 of 170 classes). — Calling it verified would quote a 100.0% without saying what it was OF. The limit is enforced structurally — null playerOwnerId on every ability slot, a contract comment, and the no-consumer pin — rather than as a sentence in a SUMMARY.
- [Phase 01.1]: No mana knob in EpisodeRuleConditions — m_flMana is banked as a FACT (resources.manaFraction) and judged on by nothing — SPEC-0080 §B4 fired at 64.8% against a 0.75 bar and the frozen licensing reads «NOT licensed: anything resting on m_flMana». Docs lead, code follows; the plan predates the measurement. Split at the plan threat-model boundary 3 — a knob is where a measurement becomes a claim about a player. Pinned type-level, so re-opening it fails typecheck.
- [Phase 01.1]: The option knobs are minItemsOnCooldown/maxItemsOnCooldown, not minReadyOptions/maxReadyOptions — Option/out implies affordability, whose leg is closed by B4. The off-cooldown complement would silently count passive items as ready, and separating actives from passives needs a class-to-Valve-key table that ADR-0015/SPEC-0035 ban and the banked stream does not carry. A passive never carries a RUNNING cooldown, so the on-cooldown reading is clean by construction. «There was no out» stays inexpressible, stated plainly for Plan 06.
- [Phase 01.1]: 01.1-06 Task 3 (blocking-human): the founder ruled `hold`, NOT `kill` — «Не вбивати на покритті — рядок має бути `gated`, не `killed`.» The availability route is filed in ANALYSIS-ROUTES’ `gated` table with the two failures SEPARATED: C2/coverage IS the gate (1,474 evaluable vs a frozen floor of 5,000, forward-only, opens on the calendar), while C1’s 59.6% against a 0.50 ceiling is NOT a gate and no amount of coverage lowers it (the 59.0% complement is the proof). His own distinction: ««напрям мертвий» і «напрям ще не вимірюваний» — різні записи».
- [Phase 01.1]: 01.1-06: AVAIL-05 stays `Pending`, decided by reading the requirement rather than copying the plan’s frontmatter claim. Its headline demand is a SHIPPED rule (none was authored) and its escape clause needs the direction to CLOSE — ANALYSIS-ROUTES defines `killed` as «measured and closed» and `gated` as «blocked on a named condition», so a gated route is a deferral, not a close. Third time in this phase a plan’s own requirement claim did not survive inspection.
- [Phase 01.1]: Swing two answered: D0/D1/D2 pass, D3 UNREADABLE — the direction is gated, not killed, and D-07's budget of two swings is SPENT
- [Phase 01.1]: facetKey is banked as the decimal digits of a uint64 in a string, never a number (SPEC-0066's lesson applied before it cost anything)
- [Phase 01.1]: A widened stream's new columns are required in contract.json (about the PARSER) but optional in the read schema (about the BANK) — an expired replay leaves rows no re-parse can ever reach
- [Phase 01.1]: A control refereeing a REPLAY-derived claim with a VENDOR-derived series inherits the two populations' intersection as its ceiling — check it BEFORE declaring the control
- [Phase 01.2]: 01.2-01: REPORT-02 stays Pending despite this plan's own frontmatter naming it — its body demands both arms (self-attribution shipped, length arm only pre-registered) plus a measured root-cause hypothesis (still UNCONFIRMED); requirements.mark-complete correctly not run for it, same precedent as 01.1-02's AVAIL-01/05/06 handling.
- [Phase 01.2]: 01.2-01: the deathEvents self-attribution guard is refereed by arithmetic (mapped.length - selfCount === deaths), never a hero id — six of seven affected players in the on-disk fixtures (8576582862.json, 8901170402.json) are neither Tinker nor Meepo.
- [Phase 01.2]: 01.2-01: Plan 02's length arm is pre-registered as REFUSABLE in docs/specs/0081-death-events-shape.md — usefulness ceiling 2.0% of player-slots, necessity floor >=100 player-slots, control (lastHitsPerMinute vs numLastHits) kill threshold <0.5%; if any clause misses, the self-attribution arm shipped in Plan 01 stands alone and still satisfies REPORT-02 per the phase's branch inventory.
- [Phase 01.2]: The deathEvents length arm is REFUSED, not shipped (01.2-02): pnpm probe:death-events measured 34/19,840 (0.171%) player-slots still disagreeing with `deaths` after the self-attribution arm - under the 2.0% usefulness ceiling but below the pre-registered 100-slot necessity floor. Control passes at 0.000%. Self-attribution arm (Plan 01) stands alone. — Necessity floor is the deciding clause per 0081's own kill rule - a single failing clause is sufficient to refuse even though usefulness ceiling and control both pass.
- [Phase 01.2]: REPORT-02 stays read as NOT fully satisfied by 01.2-02 - the requirement body demands the array-length defect be REPAIRED, and a measured refusal is not a repair. This plan does not edit .planning/REQUIREMENTS.md (Plan 07 Task 3 owns all seven dispositions). — Flags the tension between REQUIREMENTS.md's literal body text and the phase branch-inventory framing (01.2-01-SUMMARY.md) that a refusal is a first-class close, for a human to resolve at Plan 07 rather than silently picking a side.
- [Phase 01.2]: 01.2-04: the coverage note (macro.data-coverage) renders in its own Callout keyed on the entry's own presence, never on isThin -- folding it into isThin would hide it whenever a report carries three substantive insights plus the note (insights.length===4, isThin false at exactly that count).
- [Phase 01.2]: 01.2-04: only the Ukrainian viewBreakdown/regionBreakdown VALUES moved to "Подробиці" -- English value, breakdown route id, MatchViewId union and the URL grammar are byte-identical by construction.
- [Phase 01.2]: 01.2-04: damage-shrug wording grounded in pnpm damage:summary over 6 banked matches (0 vendor calls) before being rewritten -- pooled unattributed 7.05% of total damage, npc_dota_neutral_* 26.93% of that unattributed bucket (~1.9% of total pooled damage) -- roughly a quarter of the shrug, not the whole of it. No percentage placed in the user-facing string.
- [Phase 01.2]: 01.2-04 Task 3 (blocking-human): founder answered dealt-vs-mitigated with defer -- selected the option presented as "defer -- окрема спека (рекомендація)", no further words of his own, recorded as a selected option rather than a fabricated quotation. Deferral text (both field names, Tier-A pattern, ADR-0013 window forward cost) recorded in 01.2-04-SUMMARY.md for Plan 07 Task 3 to lift verbatim into docs/BACKLOG.md; docs/BACKLOG.md has exactly one writer in this phase (Plan 07 Task 3) and this plan did not touch it.
- [Phase 01.2]: 01.2-05 Task 3 (blocking-human freeze): founder answered `approve` with one named amendment -- "все апрув окрім Декод типу шкоди │ мертвий назавжди за власною планкою - це треба реалізувати" -- rejecting SPEC-0083's "dead, permanently" damage-type-decode non-goal and ruling it is to be implemented. — Verified before writing (not merely transcribed): docs/ANALYSIS-ROUTES.md files the damageCategory question `open`, not `killed`, with a named reopening condition (a referee that is NOT a subset of "attacks"); SPEC-0056's own numbers show referee 1 missed a >=99% bar at 98.00%/97.38% -- the INSTRUMENT failed, the question was never closed. The rewritten non-goal records the reopening as a documentation correction and keeps the decode out of SPEC-0083's own scope -- it becomes its own future spec and plan.
- [Phase 01.2]: 01.2-05: SPEC-0083 is Status: approved, frozen at commit e96469f (re-derived AFTER the approving commit existed, per the Phase 1.1 lesson). The spec's provenance closing paragraph is corrected: ux-audit.md and README.md WERE read from the canonical Claude Design project this session; Match.dc.html, study-Report-Directions.dc.html and sketch-Overview.dc.html were not.
- [Phase 01.2]: 01.2-03: laning trade-context predicate measured (pnpm probe:laning-trade) — B1 base rate 73.1%>=0.70 and B3 usefulness ceiling 69.0%>50.0% both fired, so laningLastHits and laneCsDiff were withdrawn (945feda shape) to bare cs@10 comparisons on both detectors
- [Phase 01.2]: K/D/A stat cell declined in 01.2-06: spec asked for a packages/core Report widening, but the plan's own file scope and verify gate forbid touching packages/core — shipped 0-3 cells (CS@10, deaths, kill participation) instead, never a fabricated K/D/A value.
- [Phase 01.2]: 01.2-06: expand-in-place findings implemented via native <details>/<summary> (no useState), and useScrollResetOnRoute added keyed on route IDENTITY (not object reference) — both halves of the founder's navigation complaint closed; browser back/forward left unhandled by design, recorded in SPEC-0083 Non-goals.
- [Phase 01.2]: Founder chose full for the packages/ui platform boundary scope (Task 1 checkpoint), wider than the executor's own primitives-only recommendation — InsightCard, VerdictBand, FindingsBand and StatStrip all moved
- [Phase 01.2]: REPORT-02 set Deferred (not Complete, not Pending): self-attribution arm shipped, length-mismatch arm refused under its own necessity floor — a refusal is not a repair per the requirement's own body text
- [Phase 01.2]: REPORT-07's body claim 'damage TYPE stays permanently closed' struck in place as false, per the founder's 2026-08-23 ruling reopening the damage-type decode
- [Phase 01.2]: REPORT-05 stays Pending: packages/ui extraction complete under full, but the mobile-as-own-layout clause remains undesigned per SPEC-0083's own non-goals
- [Phase 01.2]: [Phase 01.2] REPORT-02 stays OPEN by founder ruling — not accepted-as-closed — The length arm was measured and REFUSED at 34/19,840 disagreeing slots against a pre-registered 100-slot necessity floor. Asked to choose between accepting the refusal as the requirement's close and holding it open, he held it open until the corpus grows past that floor. Nothing is owed to code — the measurement already said the repair is not warranted. What is owed is a re-run of pnpm probe:death-events (0 vendor calls) after any acquisition wave; reopening is automatic against the frozen SPEC-0081 bar. Do not re-litigate the refusal on a smaller corpus.
- [Phase 01.2]: [Phase 01.2] REPORT-05 accepted as a GAP; Claude Design is drivable from Claude Code (measured) — Founder: «05 - прогалина». Mobile-first is recorded as named-and-unmet rather than read off SC3's weaker 'no NEW web-only barrier'. He opened a route in the same breath, and it was MEASURED this session rather than assumed: the claude-design MCP bridge carries read (list_files/read_file), write (write_files, copy_files server-side past the 256 KiB cap, delete_files), render_preview (short-lived serve URL a headless browser can screenshot at phone width) and the comment round-trip (list_comments/ack_comments). So a phone artboard can be drawn AND verified in the canonical DotaCoach — Screens project instead of generated a third time. Operational limit, also measured: the bridge was present in the orchestrator session and ABSENT in the 01.2-05 subagent, which fell back to the in-repo transcription and mis-read the design/product divergence as a stale label when it was three dead or renamed views. Design work against canonical artifacts must be driven from the main session, never delegated.
- [Phase 01.2]: [Post-1.2] Founder sequencing: Dota-Plus-grade ПОДРОБИЦІ first, then the value phase — UNDECIDED pending three surfaced facts — He answered «Хочу бачити подробиці як в dota plus, тому це варте великої роботи… після — твій варіант Фаза на ЦІННІСТЬ». Three facts reached him only after: (1) his own cohort carries a banked damage stream on 12 of 1,633 matches (0.7%) and the rest is permanently unreachable — those replays are past ADR-0013's 57-day window; (2) .planning/reference/screens/README.md, which HE corrected on 2026-08-20, says ПОДРОБИЦІ is paid Dota Plus and that 'Matching it is not a plan', naming the real gap as what is on no tab — why a fight was lost, what to change; (3) the matrix IS buildable from banked bySource/damageSource/inflictor/timestamps, so this is a coverage and differentiation problem, not a data-invention one. Left undecided on purpose: the instruction predates the facts. Do not start on the pre-facts version, and do not quietly swap in the value phase either.

### Pending Todos

See `.planning/todos/pending/root-docs-triage.md` — pre-existing, not created this session.

### Blockers/Concerns

- VEND-02 (Phase 3): replay-acquisition GC-route migration is blocked on a founder decision about which Steam account performs GC requests (per ADR-0023 Stage C).
- BETA-01 (Phase 5): SPEC-0005 and SPEC-0006, cited by ADR-0008's closed-beta gate, were not part of this ingest's manifest — their current implementation status is unverified and must be checked directly against the codebase before Phase 5 is planned.
- VEND-05 (Phase 3): SPEC-0076 and SPEC-0078 carry `Status: approved` in their own source despite `.planning/codebase/CONCERNS.md` measuring that code already exists under both names — this status ambiguity must be resolved as part of Phase 3, not assumed either way.
- ~~Phase 01.1 Wave 2 is BLOCKED: 01.1-02 halted at Task 3...~~ **CLEARED 2026-08-22.** The founder took the freeze checkpoint; `docs/specs/0080-availability-layer.md` reads `Status: approved`, frozen at `0c89253`, with no bar moved. Plan 03's «frozen by Plan 02» reading of §§A and B is now true, so Wave 2 may start.
- ~~01.1-06 HALTED at its founder checkpoint...~~ **CLEARED 2026-08-22.** The founder answered `hold`, not `kill`: «Не вбивати на покритті — рядок має бути `gated`, не `killed`.» C1 closed the CANDIDATE (31/52 = 59.6% against a frozen 0.50; complement 819/1,388 = 59.0%), but the ROUTE is filed `gated` in `docs/ANALYSIS-ROUTES.md` with the two failures separated — C2/coverage is the gate (1,474 evaluable vs a floor of 5,000, forward-only), C1 is not and no coverage lowers it. Plan 06 is COMPLETE. **AVAIL-05 remains `Pending`** — its escape clause needs a CLOSED direction and a gated one is blocked, not closed.
- ~~3 of 16 replays (8916185426, 8916185530, 8916185554) could not be re-parsed at PARSER_VERSION 2026-08-21.hero-level-investment — Windows Application Control blocks the freshly linked Go binary on this machine. 288 episodes (0.3%) hold pre-bump rows. Re-run pnpm replay:reparse-local when the policy relents; the .dem are still on disk but expire in <57 days.~~ **CLEARED 2026-08-22 by `b976649` — this blocker was FALSE from the moment that commit landed, and stood here for a day after it.** The diagnosis was incomplete, not wrong: Smart App Control's verdict is not stable across time and had inverted since the 2026-08-05 note — `go run` is now refused 16/16 while a `go build` binary runs fine, and `go run` was the one mode the parser used. `replayParse.ts` now builds, smoke-tests and falls back, after which all three re-parsed. **The database, not a claim:** `parser_version = 2026-08-21.hero-level-investment` on **16 rows**; `jsonb_path_exists(raw, '$.resourceSamples[0].level')` true on **16/16**. The struck text stays because a blocker that silently stops applying is indistinguishable from one that was never real.

## Deferred Items

Items acknowledged and deferred at milestone close, most recent first:

| Category | Item | Status | Deferred At | Milestone |
| -------- | ---- | ------ | ----------- | --------- |
| _(none)_ |      |        |             |           |

## Session Continuity

Last session: 2026-08-23T09:55:17.728Z
Stopped at: Completed 01.2-07-PLAN.md — Phase 1.2 closed
Resume file: None

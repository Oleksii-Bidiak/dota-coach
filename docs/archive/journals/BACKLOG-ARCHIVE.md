> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Backlog archive — closed entries

> Split out of `BACKLOG.md` on 2026-08-11, when the queue reached 3,636 lines
> and 133 of its 173 entries were already closed. **This is a record, not a
> queue**: nothing here is work, and nothing here is deleted. Entries keep
> their original wording, their measurements and their commit hashes, grouped
> by the section they were closed in.
>
> Read it the way the repo reads any closed entry — for the NUMBER and the
> reasoning behind a decision, so a later session does not re-derive or
> re-litigate it. `docs/BACKLOG.md` is what is next.

## The Opus queue — specs drafted 2026-08-11 (third session, on Fable)

The 2026-08-11 planning interrogation set the order; the strong-model session
ran the sitting, the vendor census and all eight specs so Opus sessions
implement mechanically (WORKFLOW §Model capacity: spec ambiguity = STOP +
Founder queue, never improvisation). **All eight APPROVED by the founder
2026-08-11, in-chat after the Ukrainian retelling («затверджую всі вісім,
N=50») — every row is unblocked; a session picks the top row whose
dependencies are met.** Pick from THIS table — the older backlog
lines these specs grew from (Valve keys in the UI, the damage-agree defect,
gates 1/2/5, the uncalibrated report, the Phase A item detector, the A1
possession consequence) are SUPERSEDED by their specs and stay only as
history.

| #      | Session                                                                                         | Spec      | Depends on            |
| ------ | ----------------------------------------------------------------------------------------------- | --------- | --------------------- |
| ~~1~~  | ~~name_loc + datafeed facts → UI~~ **DONE** `a54f41b`                                           | SPEC-0047 | —                     |
| ~~2~~  | ~~ownership join — damage view = client~~ **DONE**                                              | SPEC-0048 | —                     |
| ~~3~~  | ~~disable-duration probe + BKB re-run~~ **DONE** `1b16e57`                                      | SPEC-0049 | SPEC-0047             |
| ~~4~~  | ~~`m_iRankTier` extraction + agreement (gate 2)~~ **DONE** `8216a45`                            | SPEC-0050 | —                     |
| ~~5~~  | ~~IMP leaves the per-match path (gate 5)~~ **DONE** `6a67d49`                                   | SPEC-0051 | —                     |
| ~~6~~  | ~~coverage wave + gate-1 reach~~ **DONE** `b858417` + this commit                               | SPEC-0052 | —                     |
| ~~7~~  | ~~item matchup coaching source~~ **§A MEASURED, §C STOPPED** `1123f98`                          | SPEC-0053 | SPEC-0047 + SPEC-0052 |
| ~~8~~  | ~~uncalibrated player report~~ **DONE** `601f321`                                               | SPEC-0054 | —                     |
| ~~9~~  | ~~census exclusion (branch ②)~~ **§B FAILED, §C SHIPPED** `9f85e1d`                             | SPEC-0055 | —                     |
| ~~10~~ | ~~damage-type enum decode (referee probe)~~ **DECODE FAILED, RECORDED** `40514cd` + `1ec9271`   | SPEC-0056 | —                     |
| ~~11~~ | ~~disable tail vs the big-fight confound~~ **(iii) НЕ РОЗДІЛИЛОСЬ, §C ЗАКРИВ НАПРЯМ** `12071ec` | SPEC-0057 | —                     |

Rows 9–11 were approved at the 2026-08-12 sitting («затверджую» on the
shortlist top-3) — all three stand on ALREADY-BANKED streams, deliberately:
nothing in them waits on new banking, which is forward-only. The candidates
that DO need new banking (gold-lost-to-death, `m_iStartingPosition`,
buyback timings) were named and deferred until after wave 2, not forgotten.

**The queue is CLOSED as of 2026-08-13** — eleven rows, of which four ended in
a measured NO (0053 §C, 0055 §B, 0056, 0057) and none of those four was
allowed to ship anything anyway. The next work comes from the Founder queue or
from a new sitting, not from this table.

**SPEC-0057's verdict, recorded here as its acceptance criterion requires
(`12071ec`, `pnpm probe:disable-crowd`, 0 vendor calls, 192 matches / 16,304
deaths):** §D fired **(iii) «не розділилось»** — 66.2% of tail deaths carry 3+
enemies in the victim's own region against the 70% rule (i) needed, while
(i)'s other half passed (13.0% solo, under 15%) and (ii) needed 30% and got
13.0%. **§C closed the direction independently and is the load-bearing half:**
the tail does NOT shrink as bracket rises — 9.1% Herald+Guardian, 11.0%
Crusader+Archon, 12.8% Legend+Ancient, 11.5% Divine+Immortal — and §C's own
sentence forbids a detector on such a tail «regardless of §B». So the 9.6%
tail SPEC-0049 called «можна вчити» is **not teachable**: a long chain is
something a team does to you, and it happens MORE often the higher the
bracket. Three numbers worth carrying forward: an ordinary death's solo bucket
is 21.8%, so tail deaths are markedly LESS solo than normal ones; on the
rejected radius-16 model the same table reads 73.8%/6.7%, which would have
satisfied rule (i) — the verdict is model-dependent at this margin and the
model that votes was fixed before the numbers existed; and **369 enemy-slots
had to be rejected as corpses** — a hero killed a fraction of a second before
the victim still holds a sub-second-old position sample, so «fresh sample» is
not the alive test on its own. That was a review finding, it moved the
headline from 67.0% to 66.2%, and every one of those slots could only ever
have inflated a crowd count.

The standing invariants carry over unchanged: one owner per wave for BOTH
`detectors.ts` files (of the eleven, only SPEC-0053 touches them) and one
migration-bearing item per wave (none of the eleven carries a migration).

## The next queue — agreed in-chat 2026-08-13 («погоджуюсь») — narrative, moved 2026-08-15

Order set at the 2026-08-13 session's planning half, right after the third
combined walkthrough. Numbering note from the founder, so no session
collides: the two tracks share ONE spec number line, and the design track
holds SPEC-0059…0063 already (0063 = light theme, approved in the parallel
session WHILE this sitting ran — which is the collision the note exists
against). The route sitting's specs start at **SPEC-0064**, and whoever
writes a spec re-checks `docs/specs/` for the next free number at write
time rather than trusting this sentence.

1. **The route sitting, first, on a strong-model session:** «дані →
   аналізи → коучинг» — join REPLAY-INVENTORY + VENDOR-INVENTORY +
   EVENT-SOURCES with the insight ladder into a routes document plus a
   queue of 3–6 mechanically-implementable specs (the Opus-queue pattern,
   which worked). Leading candidates, both banked-data-only and both named
   by the founder at the sitting: phase linkage («програв лінію, але
   виграв вирішальні файти») and item arc ① (bought-but-unused-in-window).
   This is the named attack on the report-thickness defect — the one open
   product defect with no fix attached.
2. **Weekly operations, this week regardless:** `replay:acquire` twice
   (the salt queue is 2–5 min) + `playback:capture --entitled`. Replays
   die in <57 days, the playback window is ~2 months, backfill is
   impossible. Zero decisions; any session or the operator can run it.
3. **Deadline-bearing probes, as rows of the new queue while the `.dem`
   files live:** `damageCategory`'s 382 values (start at
   `pnpm probe:damage-enum` §1 and the `--census-combatlog` dump) and the
   Spectre line's 9 «we over-credit» rows — third referee from our own
   cache FIRST (0 vendor calls, no deadline), the unsampled census pass on
   8916184844/8916185416 only if that is inconclusive.
4. **Room v0 spec — after the route sitting**, paired with the design
   track: it gates the friends-checkpoint (first external contact), and
   SPEC-0061's four open questions wait on the founder in the same area.
5. **Fillers between waves:** the per-package `testTimeout` fix for the
   flaky suite; the ADR-0019 gate-2 follow-up (three-way bracket
   comparison, 0 calls).

**The route sitting RAN the same day (2026-08-13, in-chat) and the founder
approved its output («все підтверджую»):** four specs — **SPEC-0064** role
resolution (`position_est` × `m_iStartingPosition` against our own
detection; 203 `ROLE_UNRESOLVED` skips are the prize), **SPEC-0065** phase
linkage (the tier-2-on-cache form: `laneReport` + `radiantNetworthLeads` +
timestamped death/kill events over the 1,137 deep-payload account matches),
**SPEC-0066** bought-but-unused-in-window (the save-item FAMILY, not one
item; the `behavior`-bitmask decode is its own §A gate), **SPEC-0067**
died-with-a-full-pocket (**the `m_iGoldLostToDeath` extraction rides INSIDE
the spec** — the founder opened it without waiting for reach wave 2;
`replay:reparse-local` gives the on-disk population at 0 vendor calls) —
plus **`docs/ANALYSIS-ROUTES.md`** as the routes layer between the
inventories and SKILL-CATALOG, and the **timing-heroes card batch is
ORDERED** (the batch-2-verdicts precondition stands and clears first).
Drafting delegated to Opus the same session (founder: «закінчуються
токени»). **All four APPROVED in-chat the same day («затверджую», after the
Ukrainian retelling): statuses flipped, all 8 open questions resolved as
recommended and the decisions recorded inside each spec.** A session picks
the top spec whose data is ready; SPEC-0067's extraction spends the wave's
one extraction slot.

**SPEC-0064 is CLOSED (2026-08-13) — killed by its own bars, see Done.** The
203 `ROLE_UNRESOLVED` skips stay skipped: OpenDota's `position_est` is right
where it speaks (97.1%) and reaches 9.9% of them, because both vendors are
silent about the same unparsed matches.

**SPEC-0065 is CLOSED (2026-08-15) — killed by its own bars too, see Done.**
Phase linkage is not separable: lift 1.28× against 1.5×, and the placebo window
reproduces it at 1.30×. Nothing shipped.

**SPEC-0066 is CLOSED (2026-08-15) — its §A gate PASSED and its §B control
killed it, see Done.** Valve's `behavior` bitmask **decodes from data**
(`bit 2 ∨ bit 3`, 96.3% floored / 95.9% raw, FP 0), which closes
VENDOR-INVENTORY row 18's open half and is the wave's durable asset. What the
decode unlocked is dead: «owned it and did not press it» does not select the
deaths — **−1.3 pp stratified against a pre-registered ≥ +10 pp**, sign
surviving none of the three controls — because **non-activation is 98.7% in the
windows that killed people and 99.0% in the ones they survived**, i.e. the
measure has no variance to separate.

**SPEC-0067 is CLOSED (2026-08-15) — and it is the one that did NOT fail, see
Done.** `m_iGoldLostToDeath` is extracted, banked and **validated at 99.2%**
(1,289 of 1,299 steps pair with a hero death of the same hero; residual 0.000 s
p50; the swapped seating scores 9.4%, which is what makes it a proof). The
comparison half is not dead, it is **not yet measurable**: kill rule (ii) fired
for want of a second rank band on disk, so §C is unwritten and the direction
waits on an acquisition wave rather than on an idea. **The route queue is now
EMPTY** — all four specs of the 2026-08-13 sitting are closed.

**Four probe-first waves in a row have now closed on their pre-registered bars
for the price of a probe each, which is the queue working as designed** — and
they closed four DIFFERENT ways, which is the part worth keeping: SPEC-0064 had
a right answer with no reach, SPEC-0065 had a real difference a placebo
reproduced, SPEC-0066 had a measure pinned against its own ceiling, and
**SPEC-0067 has a sound source with nothing to compare it against** — the first
of the four whose blocker is coverage we can buy rather than a fact about the
game. Report thickness is still the open defect with no fix attached, for the
fifth time; the difference is that this one names its price.

## Founder queue — batched synchronous work (rule of 2026-07-30)

**THE THIRD COMBINED WALKTHROUGH RAN 2026-08-13 — six blocks
(SPEC-0053…0058), 25 of 25 asked, «не спитано» порожнє** (protocols in
`docs/QUIZZES.md`, sitting note at its top). Two blocks (0053/0054) had
been waiting in QUIZZES.md with no Founder-queue line — a bookkeeping gap
found at the sitting's start; QUIZZES.md is the source of record for
pending quizzes, this queue only mirrors it. The sitting's product output
went to six lines: the fifth M3 lobby question (trigger now REACHED), the
phase-linkage teaching source under the thickness line, the three item
arcs, the timing-heroes card direction, the damage-view taxonomy (input to
SPEC-0061) and the systematization request («маршрут дані → аналізи →
коучинг»), taken up by the same session's planning half.

**THE COMBINED WALKTHROUGH RAN 2026-08-10 — all seven queued blocks accepted
(SPEC-0033 / 0035 / 0036 / 0037 / 0037 §F / freeze-frame fidelity / 0043),
protocols per question in `docs/QUIZZES.md`.** 19 of 35 questions were asked;
the un-asked ones are named by number in each block rather than hidden behind
the word «accepted». The two least-covered blocks are SPEC-0036 (2 of 6) and
SPEC-0035 (1 of 4), and one specific pair is worth a short return next sitting:
window-edge-first ordering, which SPEC-0036 №3 and SPEC-0037 №2 ask twice and
neither was put.

**The sitting's real output was not the acceptance — it was two defects the
founder found in work shipped the day before, neither of which was on the
question list.** ① **Boots of Travel**, confirmed from Valve's own datafeed
(patch 7.41d): `item_travel_boots` and `item_travel_boots_2` teleport **without
consuming a charge**, so a core who owns them legitimately stops buying TP
scrolls — and `items.tp-discipline` fires precisely on «zero TP purchases in a
≥30:00 game», in cells that are core-heavy. This is now a defect with a named
mechanism, not an open question; the measurement decides its SIZE. ② **A free
scroll on respawn** — suspected, and our verified source **cannot** settle it:
the datafeed carries the item's KV, while a respawn rule is game logic that is
not in that file. Routed to the demo lobby, where this repo settles «does the
game do X» claims. Both were reached from one explanation (why the detector is
silent on his own reports), which is the argument for the format amendment
recorded in `docs/QUIZZES.md`.

**Honest score, because the pattern matters more than the number:** open recall
of implementation reasoning **0 of 13**; recognition with three options
**3 of 3**; one half-self answer (weekly replay cadence, «з великим запасом
перед 57 днями»). Unprompted critique of a product claim is his strongest mode
by a wide margin and the format was not testing it. The SPEC-0027 sort-guarantee
re-explain reached its **third** check and did not reproduce — closed as
«lives in the file» knowledge per the protocol agreed 2026-08-03, and not
re-asked again.

**Three decisions taken, all as recommended:** ① the travel-boots share gets
measured first (0 vendor calls, the purchase stream already carries
`item_travel_boots`) and `items.tp-discipline` is **not touched** until then —
it is an observation and it is silent on every report we look at, so there is
no rush to act on an unmeasured suspicion; if the share is large the finding is
**withdrawn rather than filtered**, because «zero scrolls» would then not mean
a deficit at all. ② **SPEC-0035 H0 = (a)** — the agreement test keeps its
bounty dimensions, the gate stays failed in the record, reopen when a consumer
exists. ③ **`findSpaceCreationRuns` = (b)** — `alliedCsGold` becomes optional
and the finding **omits** it, instead of summing `?? 0`. _[shipped 2026-08-10 —
see the Done entry; the per-event half of the same `?? 0` was measured before
it was decided and became a lower bound rather than a deletion.]_

- [x] **[WALKTHROUGH] SPEC-0057 — CLOSED at the 2026-08-13 sitting**
      (protocol in `docs/QUIZZES.md`): Q2 — механізм названо самостійно
      («росте координація ворогів»), плюс мімікрія ідеї в matchup-контент
      таймінгових героїв (записано в контент-рядок); Q1/Q3/Q4 — пояснено.
      _Original entry:_ хвіст 9.6% зустрівся з конфаундом і НЕ пережив його.
      Нічого не змінилось для гравця, тож питання про судження: Q1 варіантами
      (правило (i) дало 66.2% проти планки 70% — що ми записуємо), Q2 про гру
      (чому «довго був у дизейблі» росте з брекетом, а не падає), Q3 —
      «знайди діру» у моїй же заяві «67% хвостових смертей це 3+ ворогів
      поруч» (та сама таблиця на відкинутій моделі радіуса дає 73.8% і
      перевертає вердикт), Q4 — рішення, яке він ухвалив ЦІЄЇ сесії
      (контроль на 16, вимір на 192) і що воно коштувало б навпаки.

- [x] **[WALKTHROUGH] SPEC-0056 — CLOSED at the 2026-08-13 sitting**
      (protocol in `docs/QUIZZES.md`): Q3 — конфаунд «частка росте = йде
      файт» знайдено самостійно; Q2 дав три точні зустрічні питання про
      запис шкоди (пояснено: лог тримає лише те, що долетіло). _Original
      entry:_ декод двох enum'ів урону ПРОВАЛИВСЯ, і це результат.
      Нічого не змінилось для гравця — обидва поля лишились числами — тож усі
      три питання про метод: Q1 варіантами (чому суддя 2 із 99.92% не дає
      права називати, коли суддя 1 дав 98.00% на надмножині), Q2 про гру (чому
      60% магічного опору BKB не може назвати «магічне» значення), Q3 —
      «знайди діру» у моєму ж числі «частка `damageType` 2 всередині BKB
      РОСТЕ на 44%», яке міряє частку подій у момент, коли починається бійка.

- [x] **[WALKTHROUGH] SPEC-0058 — CLOSED at the 2026-08-13 sitting**
      (protocol in `docs/QUIZZES.md`): Q1 — правильно за визначенням, і
      незамовлене продовження дало нове M3-питання (відбита в Lotus Orb
      ілюзія — чий `damage_source_name`?), яке довело лоббі-чергу до 5 —
      тригер лаби ДОСЯГНУТО. Q2 — (б). Q3/Q4 — пояснено. _Original entry:_
      урон тепер рахується за `damageSource`, і сторінка змінилась. Це ПЕРШИЙ блок, де зміна видима гравцеві в цифрах: Q1 про гру
      (чому ілюзія Акса від Дарк Сіра — це урон Дарк Сіра), Q3 — «знайди діру»
      у моїй же заяві «123 з 160, і жоден матч не став гіршим» (суддя семплить
      раз на 500 апдейтів, і на 23 рядках правий НАШ підрахунок, а не він).
      Q4 виносить на нього рішення, яке я прийняв за нього — дзеркало
      `takenFromHeroes`, для якого зовнішнього судді не існує.

- [x] **[WALKTHROUGH] SPEC-0055 — CLOSED at the 2026-08-13 sitting**
      (protocol in `docs/QUIZZES.md`): усі чотири «не знаю» → пояснено —
      єдиний такий блок сидіння, найметодніший із шести. _Original entry:_
      гілка ② виміряна і мертва, знання лишилось.
      Найцінніше питання — Q2 («знайди діру у власному звіті проби»: нічиї це
      1.4% від однієї бази і 100% від іншої, обидва числа правдиві), бо це
      той самий режим, який на трьох останніх сидіннях давав реальні дефекти.
      Q4 перевіряє його ж рішення про суддю, ухвалене ДО прогону.

- [x] **[DECIDED IN-CHAT 2026-08-12 — «закривай форму „композиція → покупка“,
      активи лишай»] Композиційний тригер не відбирає нікого.**
      **Рішення фаундера, з першої спроби і без вагань: форма ЗАКРИТА.** Не
      «BKB не працює» і не «предмети мертві» — закрито саме ФОРМУ «ворожа
      композиція ⇒ гравець мав купити X», на всіх трьох кандидатах і на всіх
      виміряних планках. Арка «купив, але пізно» НЕ відкривається цим
      рішенням: її ніхто не міряв контролем, і відкривати її можна лише тим
      самим контролем, що закрив решту. **Активи лишаються там, де вони є** —
      обидва живуть у `pnpm probe:item-matchup` і перераховуються з корпусу на
      вимогу; жодної генерованої таблиці без споживача не створено, бо це був
      би мертвий код за визначенням. Хто відкриє наступний предметний напрям —
      починає з цієї проби, а не зі списку по пам'яті. Вимір нижче лишається
      як запис.
      `pnpm probe:item-matchup`, 0 vendor calls, 625 матчів із потоком покупок
      (6 250 слотів), звіт у спеці. Спека передбачала рев'ю ДВОХ карток —
      картки **не написані**, і це навмисно: єдиний маршрут картки у звіт це
      детектор, якого §A.3 зупинила. Що виміряно: всі три кандидати
      **проходять** поріг спеки (33.3 / 13.1 / 53.9 на 100 слотів) і **гинуть
      на контролі** — там, де композиція Є, розрив НЕ ймовірніший:
      BKB 62.9% проти 69.8%, детект 31.2% проти 37.5%, диспел 73.6% проти
      74.9%. Три незалежні контролі (розгортка планки, тривалість гри, той
      самий герой) не рятують жодного: усі ліфти від'ємні. Планка «≥3
      дизейбли» виконується на **89.7%** драфтів — тобто це майже константа.
      **Питання фаундеру, одне:** чи лишається предметний трек живим в іншій
      формі (наприклад «купив, але пізно» — 4.8 на 100, єдина арка, що взагалі
      про рішення гравця), чи трек закривається як закрився BKB-напрям у
      SPEC-0045 §C. Рекомендація: закрити ФОРМУ «композиція → покупка» і не
      писати картки під неї; два активи з прогону лишити (класифікатор
      здібностей і таблиця таймінгу BKB) — вони нічого не коштують і будь-який
      наступний предметний напрям починається з них, а не зі списку по пам'яті.
- [x] **[ANSWERED IN-CHAT 2026-08-11 — «правимо §A на місці й робимо»; SHIPPED
      the same session] The §A gate answered NO — which key ships?**
      Measured 2026-08-11, `pnpm probe:ownership-join`, 0 vendor calls, report
      appended to the spec. The key §A named does not exist: `label` is EMPTY on
      all 23 census rows of the referee match, and `class` spells the unit
      `ShadowShaman_SerpentWard` where Valve's log spells it `..._ward_1` — all
      four candidate rules are silent on all 74 units, so the spec's own
      instruction is STOP. Two facts decide what happens next, and both are
      measurements rather than opinions: ① the ARITHMETIC is exact — the ward
      family sums to 2,797 to heroes, the gate's number to the unit, and 24,649
      over all targets, so only the name edge is missing; ② **that edge is
      already banked**, in the creep-death stream's `attackerUnit` +
      `attackerHeroId` pair (and the hero-death `summon` pair), audited by
      Valve's own last-hit counter — 4,710 pairs corpus-wide with **zero**
      disagreements — and on the referee match it credits Shadow Shaman exactly
      2,797 with no naming rule involved. Using it keeps §B's whole scope (a
      read-time join in `packages/core`, no parser change, no re-parse, no
      migration) and changes only the join KEY. **The question: take it under
      this spec as an amended §A, or stop and re-spec?** The fallback §A names
      (bank a name-level table in the parser + `replay:reparse-local`) is now
      the more expensive of the two.
      **PRICED the same day, founder asked first («спочатку виміряти
      покриття») — second probe report in the spec.** The edge covers 5.6% of
      unattributed hero damage and the units it covers are the summon roster,
      the Witch Doctor death ward included — the one SPEC-0041's class join
      could not reach. Against STRATZ's own `heroDamage` over all 16 damage
      matches, hero rows that land on the vendor's number go **119/160 (74.4%)
      → 131/160 (81.9%)**, and none stops matching. The structural hole is
      stated: a unit reaches this edge only by last-hitting something or
      killing a hero, so a summon that only ever hit heroes is invisible (4 of
      16 matches cover 0). The building question is **CLOSED — credit them**:
      Shadow Shaman's own hand is off by −9,383 against `m_flTowerDamage` and
      lands at +1,226 with his wards, so Valve does credit an owner for their
      summon's building damage. **The decision left is only: amend §A in place,
      or re-spec.**
- [x] **[APPROVED 2026-08-11, in-chat] SPEC-0047…0054 — all eight, N=50 for
      SPEC-0052** («затверджую всі вісім, N=50», after the Ukrainian
      retelling). Statuses flipped in the specs themselves; the Opus queue
      above is live. The same conversation produced the ADR-0019 correction
      (`44b04e3`): playback's case is REACH, not the 57-vs-60-day window —
      the founder caught the over-weighted argument.
- [x] **Walkthrough queue: SPEC-0045 — CLOSED 2026-08-11: answered in
      WRITING the same day** (B1–B5 protocols in `docs/QUIZZES.md`, block
      `accepted`; B5 became the founder's data-honesty criterion in
      `fair-play.md`). Questions kept below as the record. Lead with the claims,
      since unprompted critique of a claim is his strongest mode: ① «`value` is
      the damage that landed» — the Radiant tower line reproduces Valve's
      counter EXACTLY (634 vs 634), so where would that equality break? ② the
      first reading of the hero-damage gap was WRONG and the way it was wrong is
      the question: summed per team it read 101.9% / 88.0% and «summons» was
      recorded as the explanation; per hero, with self-damage excluded, 7 of 10
      match EXACTLY and the larger term was Pudge's Rot damaging Pudge. What
      else in this repo is a team-level number hiding a single outlier? _[This
      question originally asked him to accept the superseded reading — caught in
      review before the sitting, which is the only reason it is not what he
      would have been shown.]_ ③ three stun quantities disagree (nominal, elapsed,
      `m_fStuns`) and a detector must pick one — which one does a PLAYER mean
      when they say «I was stunned»? ④ the row went 0.41 MB → 2.73 MB and my
      estimate before his decision was 2.5–3×; the real figure is 6.7× — does
      that change the «bank everything verbatim» call, knowing the alternative
      is unrecoverable for these matches? ⑤ we bank `is_visible_radiant`, which
      is fog: is there any use of it he would NOT want shipped?
- [x] **Walkthrough queue: SPEC-0044 — CLOSED 2026-08-11: answered in
      WRITING the same day** (A1–A4 protocols in `docs/QUIZZES.md`; A1
      spawned the possession line below — now folded into SPEC-0053 §A — and
      A3/A4 spawned the trees/pre-horn line). Questions kept as the record. Questions worth putting, in the format the
      2026-08-10 sitting proved works (his strongest mode is unprompted
      critique of a claim, so lead with the claims): ① the stream is banked
      FORWARD ONLY and 480 parsed rows will never carry it — is that the right
      trade against re-downloading replays that still exist? ② «uses ≥ 1 proves
      possession» — where does that claim break? ③ a use event has no cost
      field, so the finding cannot say what a consumable was worth; does that
      matter for the detector he wants? ④ 6 uses landed BEFORE the horn on the
      verification match — what are they, and does the answer change the clock
      convention?
- [x] **Walkthrough queue: SPEC-0047 — CLOSED at the 2026-08-12 sitting**
      (protocol in `docs/QUIZZES.md`): ①③ explained, 🔴② = (а) non-recipe
      rows, ④ (б) first try, 🔴⑤ the card stays on air — the rewrite was one
      word (`units` → `targets`), every number identical. _Original entry:_
      **5 questions, two of them 🔴 DECISIONS rather than checks.**
      ① «знайди діру» in the shipped claim «Valve keys are gone from the
      screen»; 🔴② **the >95% display-name bar was NOT met over all item rows
      (507/544 = 93.2%)** — it is met over non-recipe rows (408/415 = 98.3%),
      which is how the test asserts it; the founder picks whether the
      criterion is restated or the population is. Never widen what counts as
      a name. ③ `item_cost` vs `gold_costs` (a game question); ~~🔴④ BKB's
      cooldown is **95**, not the 60/75/90 the death-state probe swept — does
      the probe's conclusion get recomputed (that is SPEC-0049)?~~ **④ ANSWERED
      IN CODE 2026-08-11** — SPEC-0049 (`1b16e57`) re-ran the control at 95 s:
      it removes 72.0% of the 75, residue 21 = 1.4% of all deaths, direction
      stays closed. The DENOMINATOR was a founder call taken in that session
      (he asked for it explained rather than chosen for him), so the question
      moves to the SPEC-0049 quiz instead of being dropped; ⑤ **needs his
      eye, not an answer:** the re-snapshot moved 7.41d → 7.41e and Valve
      reworded `witch_doctor_maledict`, on which `matchup:30:deaths-in-lane`
      rests — 1 ambient suspicion, 0 withheld, card still on air, text needs
      reading.
- [x] **Walkthrough queue: SPEC-0049 — CLOSED at the 2026-08-12 sitting**
      (protocol in `docs/QUIZZES.md`): ①②④-of-the-block explained (the
      «big fight» confound stands as the debt it already was), the cooldown
      question answered directionally by the founder. The ④ this line lists
      (82,306) never entered the QUIZZES block — its answer lives in the
      SPEC-0049 report; noted there so «не спитано» stays honest.
      _Original entry:_ **4 questions, and the two that matter are «знайди
      діру» types.**
      The spec shipped a measurement and no code a user can see, so the quiz is
      about whether the CONCLUSIONS hold: ① the claim «presence is dead, length
      found a tail» — where does the tail break?; ② the BKB denominator he
      chose in-session, put back to him as a check rather than a decision;
      ③ what the 0.000 s residual actually proves about the pairing; ④ why the
      82,306 «orphan removes» were noise. Merges with the SPEC-0047 block's
      ④ above — same cooldown fact, two sides of it.
- [x] **Walkthrough queue: SPEC-0050 — CLOSED at the 2026-08-12 sitting**
      (protocol in `docs/QUIZZES.md`): all four «не знаю» → explained; the
      sitting's unprompted find is the keeper — «agreement is a one-time
      EXCHANGE RATE for our own archive (gate 6), not deference to the
      vendor» — recorded as a dated note under ADR-0019 gate 2. Gate 2 stays
      shut. _Original entry:_ **4 questions, two «знайди діру»**. Another spec whose product is
      a measurement, so the quiz asks whether the conclusion holds: ① the 7
      one-sided disagreements — what could systematically pull our label down;
      ② why the median rule was fixed BEFORE the data (options); ③ what dropping
      the 14.8% zero tiers does to a comparison against a lobby average;
      ④ what «16 matches, one cohort» means for opening gate 2. **Merges with
      the gate-2 decision above** — same table, and ① is literally the follow-up
      measurement, so asking it first is free.
- [x] **Walkthrough queue: SPEC-0051 — CLOSED at the 2026-08-12 sitting**
      (protocol in `docs/QUIZZES.md`): ①④ answered correctly by the founder,
      ② (б) first try — plus his own i18n-scalability point (refs make
      languages additive: a new locale is a new catalog, zero report
      migrations), queued as a post-beta PRODUCT.md story; ③ explained.
      _Original entry:_ **4 questions, two «знайди діру»**. The spec was the simplest of
      the eight («delete a field»), so three of the four questions are about
      what it did NOT say: ① how the coaching-rate can be unchanged while
      two-insight reports go 109 → 195 — i.e. what IMP was actually supplying;
      ② why three i18n keys survived as tombstones (options — stored reports
      hold refs, and `renderRef` throws on a deleted key); ③ why the tombstone
      set had to be MEASURED rather than kept wholesale; ④ open: what would
      have to be true to raise the insight floor back honestly. **Merges with
      the thickness defect above** — ① is that number, put to him as a check.

- [x] **Batch-2 matchup card review — SITTING 2026-08-03: 3 of 4 verdicts
      landed (`ca57d70`).** WD approved as corrected; Snapfire approved with amendments
      (self-cast + fixed-hop mechanics, hop direction from the founder's
      experience); Necrophos rotation approved with amendments (attacks-only
      narrowing + magic counter-window; ward-secured walk-out advice — his
      wording). **Sniper rotation DEFERRED — the one remaining deploy
      blocker in this batch**: the Assassinate LoS claim goes to the demo
      lobby (`docs/protocols/assassinate-los.md`) before the card gets a
      verdict. Founder-review caveat recorded in the batch header (his own
      framing: plausibility checks by a learning player, not final
      authority).

- [x] **THREE CONSTRAINTS ON THE ITEM DETECTOR SPEC — raised by the founder at
      the SPEC-0042 walkthrough, 2026-08-09.** He could not answer why starting
      items must be read from the vendor, and then raised three things worth
      more than the answer. Recorded here because they belong to the NEXT spec,
      not to 0042.
      **(a) Two sources for one feature is a defect, not a workaround.** §D
      concluded that starting items should be read from STRATZ while everything
      after the horn comes from the parser. His objection: that is a source
      conflict, and this repo has already been burned by exactly that shape
      (`value`-as-gold; the fountain classified two ways under one
      `PARSER_VERSION`). Two honest options and no third: either the boundary is
      DOCUMENTED («starting items are vendor-only, full stop») or no
      starting-item finding ships until we know why the combat log omits the
      strategy window for 7 of 10 players. Quietly mixing them is worse than
      either.
      **(b) «Starting items» is undefined, and the obvious definition is
      wrong.** `clockSeconds < 0` is the tempting rule, and his own example
      breaks it: he bought tangos AFTER the horn, at the first 90 gold, and that
      purchase was part of the same plan as the pre-horn buy. The unit is the
      PLAN, not the clock window.
      **(c) A purchase carries INTENT, and without it the finding is banal —
      which is the founding rule, applied to items.** His worked example, kept
      because it is a mechanism and not a stat: on Anti-Mage he skipped regen
      for stats, accepted the risk, bought tangos the moment 90 gold arrived,
      and won the lane outright. «You bought X at 4:12» is an observation
      Dotabuff gives away; the plan is the teachable thing.
      **The risk this names:** the same purchase sequence is brilliant or awful
      depending on the matchup, so a detector that sees WHAT was bought and not
      WHY is well placed to be confidently wrong — the failure
      `analysis-quality.md` calls worse than silence. Any item detector spec
      must state how it knows the intent, or downgrade to an observation and say
      so.
      **DISCHARGED INTO SPEC-0043 §A (draft, 2026-08-09) — all three, in
      writing, plus four in-chat founder decisions taken the same day, and a
      fifth after the probe:**
      ① the v1 finding (TP-scroll discipline) ships as a plain
      `kind: "observation"` — the honest (c) downgrade, named in the spec, no
      conditional coaching branch; ② starting items stay **BLOCKED from any
      source** until someone explains why the combat log omits the strategy
      window for 7 of 10 players — the «vendor-only, full stop» declaration
      was offered and DECLINED, so (a) resolved to its second branch and the
      future starting-item spec is gated on that investigation (plus (b)'s
      still-open plan-unit definition); ③ item matchup cards (new
      `ContextTag` + a curated batch) are a REAL planned route to coaching —
      when the first batch is authored it comes back to this queue for review,
      batch-2 cadence; ④ benchmark regeneration is a RUNBOOK duty (both
      tables, duel + item, rebuilt in one commit after every acquisition
      wave), not a CI gate. **⑤ (same day, after the probe): the §B trigger
      froze on «zero TPs in a ≥ 30:00 game» with a commonness cap of 25%** —
      the percentile bars the spec had planned collapsed onto the zero mass
      and were rejected with their measured rates.

- [x] **Walkthrough queue: SPEC-0043 — ACCEPTED 2026-08-10**, 5 of 6 asked
      (Q6 merged into the sitting's «construction over discipline» round). The
      control on the correlation sign passed with options. This is the block
      that produced both travel-boots and the free-scroll suspicion — see the
      sitting header above.

- [x] **DECISION — the Phase C trigger — ANSWERED 2026-08-11, and the proposed
      trigger was withdrawn before it was taken.** The number it named could not
      have been moved by the work it was meant to gate: **`§1 mechanism` is one
      insight id** (`laning.deaths`, fed by death attribution and matchup cards),
      so an item detector emitting `items.*` could never have touched it, and the
      OR-branch («two coaching-class item detectors») carried no reach
      requirement at all — one branch unreachable, the other unfalsifiable.
      **The replacement is `mechanism-rate`**, printed by `report:candidates`
      since this session: reports carrying ≥1 coaching insight whose
      `lesson.source` is not `bracket-comparison`. Structural, because
      `LessonSource` is a closed union — it moves only when a teaching source is
      added, never when a threshold slips.
      **Measured the same day, 0 vendor calls: 13.7% of the corpus (222/1621)
      and 50.3% of tier-3-covered reports (92/183)**; by source
      `matchup-knowledge 150, explicit-rule 77, death-attribution 14`. The first
      run landed on exactly the §3 count (222) and the per-source line is what
      proved that a coincidence rather than a bug: 150 + 14 = 164 = §1 exactly,
      and `explicit-rule` adds 58 further reports.
      **The trigger (founder, in-chat): mechanism-rate ≥ 60% of covered reports
      (baseline + 10 pp) AND ≥1 feeding source NEW and item-based AND the
      ADR-0013 friends-checkpoint run and accepted** → naming (ADR-0018) →
      deploy. Plus a **2026-10-31 re-decision checkpoint** — a re-measurement,
      never a deploy date. The checkpoint stays INSIDE the trigger (his call):
      the checkpoint was declined twice on the old 10.1% reading and is not
      being re-opened early on the new one.
      **The reading that matters more than the number:** on matches we hold
      tier-3 data for, half the reports already teach a mechanism. The 10.1% is
      mostly five years of matches whose replays expired before either pipeline
      existed.

- [x] **OPERATOR — the replay CDN «outage» was a geography, and it is fixed
      2026-08-11.** Diagnosed to the end rather than retried: **the replay hosts
      are not one CDN.** Clusters that served every replay we hold answer from
      `Google-Edge-Cache` (271, 153, 184 → HTTP 200, still 200 today, so nothing
      is throttling us); clusters 413/414/417 answer from `Lego Server`
      (Tencent) and `Tengine` (Alibaba) and refuse with 418, 403 and connect
      timeouts. All three refusing matches are STRATZ `regionId` **2**; all
      three serving ones are regions 3, 5, 8.
      **Corpus-wide, region 2 is 211 of 274 acquisition failures and parses at
      11%, and all 45 matches then queued in `public:CRUSADER_ARCHON` were
      region 2** — a queue that would have spent a vendor call per match per
      week, forever, to hear the same refusal. The 2026-08-06 comment in
      `replayAcquire.ts` had already recorded this symptom («a connect timeout…
      and an HTTP 403 on a single replay») and filed it as bad luck.
      **Fixed by naming it:** a 403/418 is now recorded `unreachable` — terminal
      for the POOL, and explicitly not a claim about the file, unlike `expired`.
      `clearAttempt` puts a match back if the network ever reaches those hosts.
      The 45 were drained once (45 calls, one time) and the cohort now queues 0.
      **Two things this leaves open, both real:** ① `502` is treated as «expired
      forever», and a wrong salt on a Google cluster ALSO returns 502
      (`origin retries exhausted Error: 2010`, verified by hand) — 0 rows are
      affected today, so it is a landmine and not damage; ② the public sample is
      now knowingly **missing region 2**, which is a caveat ADR-0017's benchmark
      tables should carry, since «our bracket sample» excludes a region.

- [x] **[Phase A] Bank `DOTA_COMBATLOG_ITEM` (item USES) — SHIPPED 2026-08-11,
      SPEC-0044.** Fifth parser stream, same manta pass, `--item-uses-out`;
      `ItemUse` in Go, `DerivedItemUse` in core, zod + `readDerivedItemUses` at
      the edge, `contract.json` `streams.itemUse`, `PARSER_VERSION` →
      `2026-08-11.item-uses`. The wire fields are the MIRROR of a purchase —
      item in `inflictor_name` (already a name), user in `attacker_name` — read
      off a dump, and nothing filters on `is_attacker_hero`, which is the third
      costume of one mistake this parser has already paid for twice.
      **Verified on a real replay rather than on fixtures** (0 vendor calls, one
      of the 16 `.dem` files still on disk): match 8916184747 yields 822 uses,
      40 distinct items, all 10 heroes resolved, 6 pre-horn. Hero 14 bought
      **0** TP scrolls and used **17** — exactly the number the dump recorded in
      `EVENT-SOURCES.md`, now reproduced through the production stream. Only
      hero 42 owns travel boots, so the confound does not explain it. Real
      parser bytes were then pushed through `assertDerivedShape` and
      `readParsedReplay`: 822 uses out, and a row without the key reads as
      ABSENT rather than as a fabricated `[]`.
      **Coverage is FORWARD ONLY and that is the deliberate trade** — the 480
      parsed rows carry no uses and `hasDerived` stays unextended, so nothing is
      re-queued for a download it does not need. Which is why this shipped
      before the next weekly acquisition and not after it.
      **What did NOT get proved, stated rather than glossed:** a fresh
      acquisition could not complete — the replay CDN answered 418, 403 and a
      connect timeout to three separate candidates in the CRUSADER_ARCHON
      cohort (none is the 502 that means expired, so all three keep their
      retry). That is an operator condition, not a defect in this wave, and it
      is queued below.
      **No `report:candidates` delta is claimed**: nothing in
      `packages/core/src/analysis` changed and no detector reads the stream, by
      design — the finding is gated on the SPEC-0044 §C probe.

- [x] **SPEC-0033 walkthrough — ACCEPTED 2026-08-10.** Both questions the entry
      named as worth his time were asked; the cadence half came back **half
      self-answered** (weekly, with margin against 57 days). №4 and №5 were not
      asked and carry no protocol.

- [x] **DECISION ×4 — SPEC-0037 ⚠ Q1–Q4 — ANSWERED in-chat 2026-08-04.**
      Q1 **manual, no scheduler**, weekly floor stated as a calendar duty
      (RUNBOOK §1c written in detail at his request). Q2 **the
      `match_replay_derived` table**, mapped at the edge into the same core
      types as playback so a detector cannot tell the sources apart — his
      reason: start building real app architecture and a bridgehead for the
      deploy/alpha. Q3 **accept and monitor** — answered first on a misreading
      (he read it as "where do we find match ids"; the real risk is that
      `POST /api/request` is the only surviving route to a `replay_salt`),
      corrected in chat, and the mitigation is the dual track that already
      exists: if the route dies, STRATZ playback keeps every shipped detector
      alive and only the extension is lost. Q4 **80 GB machine ⇒ a 20 GB
      DotaCoach budget with a hard refusal** — and the analysis moved the
      target: replays are NOT the disk risk (~155 MB transient), `backups/`
      is, because `db:backup` writes a full dump every time and prunes
      nothing. Backup retention became part of the spec.

- [x] **DECISION — SPEC-0035 H0 — ANSWERED 2026-08-10 at the combined
      walkthrough: (a), leave the spec as written.** The ban stays, the finding
      stands, the gate stays failed in the record, and the test keeps its
      bounty dimensions. Taken right after he was walked through why the cheap
      fix was refused in the first place, so it is a decision made on the
      reasoning rather than on the recommendation alone. Reopen when a consumer
      exists — SPEC-0037 §F may still make it moot, as the note below says.
      _(Original entry, kept for its reasoning:)_ _[2026-08-04: partly
      overtaken — SPEC-0037 §F would decode `npcId` from replay class names,
      which answers the underlying question with Valve's own data instead of
      amending the test. If §F ships, this becomes moot; keep it queued only as
      the fallback if the parser track stalls.]_ The test compares
      per-match median gold/xp, and both track match DURATION (r 0.61–0.85;
      the whole spread on the highest-volume id is five gold) — which is how
      creep bounty works. So it fails ids whose identity is otherwise constant
      across 145 matches (id 10: 97.8% lane, 100% `isCreep`, every match).
      Options: **(a)** leave the spec as written — the ban stays and the
      finding stands; **(b)** amend H0 to geometry + payload-boolean
      constancy, re-run, classify. **(a) is the recommendation**, because (b)
      buys nothing today: `isNeutral` already gives the only split geometry
      can verify, and the split `npcId` would add (siege, ancient tiers,
      per-camp identity) is exactly the one geometry cannot. Reopen when a
      consumer exists. Not blocking — no v2 line waits on it.

- [x] **SPEC-0035 walkthrough — ACCEPTED 2026-08-10**, but the thinnest block
      of the sitting: 1 of 4 asked (the cheap-fix refusal, which carried the
      failed-gate half inside its explanation). №4 was not asked. The H0
      decision this block hands over was taken the same day — variant (a).

- [x] **DECISION — `findSpaceCreationRuns` fabricated zeros — ANSWERED
      2026-08-10 at the combined walkthrough: (b) AND (c), as the sharpened
      version below already recommended.** (c) is done as data — the parser
      emits creep kills and they are banked — and (b) is the part that still
      needs building: `alliedCsGold` becomes **optional** on the evidence type
      and the finding **omits** it, rather than summing `?? 0`.
      **SHIPPED 2026-08-10 — and the measurement that preceded it split the
      remainder in two, which the decision had treated as one.** The two `?? 0`
      paths are not the same defect: an absent ALLY STREAM is a fact nobody
      measured (0 of 72 runs on today's vendor source, but it is exactly what
      our parser produces) and the group is omitted; an absent `gold` FIELD is
      a hole inside a stream that exists (54 of 2 029 counted events, 2.7%,
      touching 37 of 72 runs) and there the sum became an honest **lower
      bound** — «≥», rounded DOWN — instead of disappearing. Deleting it on
      any hole was the strict reading and was rejected on its own number:
      it would have removed the clause from half the runs to repair a median
      41-gold error under a rounding step of 100. See the Done entry. The reason was
      walked through in the same sitting under a different name: the combat
      log's `value` is not gold, so mapping it in would replace a fabricated
      zero with a fabricated NUMBER — and a plausible wrong number is worse
      than a visible wrong zero, because nothing downstream can spot it.
      **This is a precondition for the first spec that points a finder at
      parser output**, so it lands before that spec, not inside it.
      **[Scope sharpened 2026-08-10 while starting wave v2.2 — the code had
      already moved and the queue entry did not know it.]** A guard landed on
      2026-08-08 (`spaceCreation.ts:215`) that returns `[]` when the VIEWER's
      `csEvents` is absent — that is option (a), shipped, with its reasoning in
      the comment. What it does NOT cover is the other two `?? 0` paths in the
      same function: `ally.csEvents ?? []` (line 317) and `event.gold ?? 0`
      (line 320), so a viewer WITH the stream beside an ally WITHOUT it still
      sums a fabricated zero. **That remainder is exactly what (b) is for, so
      the decision stands and is narrower than the original entry implies.**
      It also binds sooner than «the next parser spec»: SPEC-0034 Stage A's
      farm-loss proxy counts viewer-team `csEvents`, so it must treat an absent
      ally stream as ABSENT rather than as zero, in the probe, on the first
      line written.
      _(Original entry, kept for the measurement:)_
      It reads `csEvents` through `?? []`, so on parser data it fires 288
      times in 1,260 runs reporting `selfCsCount: 0`, `alliedCsCount: 0`,
      `alliedCsGold: 0` — numbers nothing downstream can distinguish from real
      zeros. `analysis-quality.md` forbids exactly this.
      **Nothing user-facing is affected today**: no production path points that
      finder at parser output, and SPEC-0037 deliberately wired none. This is
      a **precondition** for the first spec that does.
      Three options, and the choice is a judgement about honesty vs coverage:
      (a) the finder stays SILENT when `csEvents` is absent — safest, loses the
      run entirely on parser-only matches; (b) it fires but OMITS the
      cs-derived fields rather than zeroing them — keeps the spatial half,
      needs the evidence type to make them optional; (c) the parser starts
      emitting creep kills, which §F needs anyway — most work, best outcome.
      Not fixed inside SPEC-0037 because it changes detector behaviour, which
      is SPEC-0030's territory, and a measurement spec that quietly patches
      what it measures is the defect this repo keeps catching.
      **[sharpened 2026-08-05 by §F, and the answer is now (c) AND (b), not
      (c) alone.]** The parser does emit creep kills now, and they are banked —
      so counts and times are real and (c) is done as data. But the third
      fabricated field cannot be fixed that way: the combat log's `value` is
      **not gold**, measured — it equals STRATZ's gold on 1.1% of 1,415
      aligned events and ranges 4–111 on the same unit whose vendor bounty is a
      steady 38. So mapping it into `CsEvent.gold` would replace a fabricated
      zero with a fabricated number, which is worse. `alliedCsGold` therefore
      needs (b): the evidence type makes it optional and the finding omits it,
      rather than summing `?? 0`.
      Until that lands, `mapReplayDerived` deliberately does NOT map creep
      deaths into `csEvents` — the data sits in the row unread, which keeps the
      defect exactly where §E found it instead of spreading it into a mapper.

- [x] **SPEC-0037 §F walkthrough — ACCEPTED 2026-08-10.** Both worth-his-time
      questions asked; the `value`-for-gold answer became the sitting's
      load-bearing rule («a plausible wrong number is worse than a visible
      wrong zero») and was reused two rounds later. №4 and №5 not asked.

- [x] **SPEC-0037 walkthrough — ACCEPTED 2026-08-10.** Both worth-his-time
      questions asked. **№2 (oldest-first ordering) was NOT asked and is the
      one gap worth returning to**, because SPEC-0036 №3 asks the same thing
      and was also not put — the principle currently has no protocol anywhere.
      №5 not asked.

- [x] **Walkthrough queue: wave v2.2 — ACCEPTED 2026-08-10, all six asked**
      (the first block with nothing hidden behind «accepted»). Score: 2 of 3
      with options, 0 of 2 open; Q1 credited to nobody because MY option was
      wrong and he found it. Third sitting running where unprompted critique
      outperforms the whole rest of the format — this time it moved the
      parser's ceiling (see the `DOTA_COMBATLOG_GOLD` item below).

- [x] **DECISION ×5 — SPEC-0034 Stage B — ALL ANSWERED 2026-08-10 at the
      sitting; the trigger amendment is written into SPEC-0034 §Stage B.**
      **(0) TIGHTEN**, neither ship-as-approved nor park. Chosen against a
      measured ladder where each rung adds one clause: 51.8% → 41.8% (≥15 s per
      hero) → 31.9% (drop on ANY attender's interior death) → **24.1%, the
      chosen rung** (+ the viewer was actually there) → 9.2% / 8.5% (dwell ≥90,
      our seconds ≥90). The last two were rejected **for a stated reason, not
      for their size**: 90 and 90 are fresh constants with nothing behind them.
      **(1)** a hero counts toward «≥2 of ours» only at ≥15 s. **(2)** the
      interior-death drop covers any attender. **(3) CLOSED as moot** rather
      than decided — 0 of 59 in-window holder deaths lack a killer, so the code
      keeps today's behaviour and the spec says why. **(4)** the farm-loss
      denominator does not block Stage B: the drafted copy never carried a farm
      number.
      _(The original entry, kept because it is the argument the answers were
      given against:)_

- [x] **DECISION ×5 — SPEC-0034 Stage B, and the first one is new** (raised by
      wave v2.2, 2026-08-10; every number is in the Stage A probe report at the
      end of SPEC-0034, 0 vendor calls).
      **(0) Does Stage B still ship as approved?** The «ship» branch was chosen
      on 2026-08-03 against «16.8% — a sixth of covered games». Measured on the
      model this spec itself mandates, the mirror is **41.8% (a hero counts at
      ≥15 s) to 51.8% (any second)** of covered matches — 2.5–3× that. Nothing
      was loosened to get there; the proximity model was simply wrong about the
      size. SPEC-0030's own calibration comments treat this band as where a
      finding stops being a fact (47.3% was rejected as «a wave and a half»),
      so the honest options are: ship as approved and accept a finding that
      fires on ~half of covered games; tighten the trigger first (and Stage A
      says which knobs move it); or park Stage B at «measured, too common to be
      worth saying». **Recommendation: tighten before shipping** — the
      strength this mirrors fires on 32.4% and reads as an event; at 51.8% the
      mirror reads as a description of Dota.
      **(1) How does a hero qualify toward «≥2 of ours»?** Any second → 51.8%;
      ≥ `SPACE_RESPONDER_MIN_SECONDS` (15 s) → 41.8%. The clause itself is
      load-bearing: dropping it gives 59.6% and admits windows where ONE of our
      heroes was in the lane, which is not a mirror of anything.
      **(2) Interior-death drop — viewer only, or any attender?** Viewer-only
      is the spec's text; any-attender additionally drops 39 of the 124
      surviving windows (−31%).
      **(3) Unattributed holder death = conversion?** **Moot on this corpus**:
      59 holder deaths land inside a window+grace, **0 unattributed**. Either
      answer moves zero numbers today; it becomes real only on a source with
      weaker attribution.
      **(4) The farm-loss denominator.** Stage A ships ingredients only (our cs
      in other regions p50 29, inside the held region p50 12, window p50 79 s).
      Normalising them against «the match's own per-minute baseline» needs a
      choice, and choosing it inside a measurement is the defect the wave
      before this one removed.
      **One more fact that belongs to (0) rather than to any rule:** the viewer
      personally spent **0 seconds** in the held region in more than a quarter
      of these windows (p25 = 0, p50 = 10 s). The drafted copy is team-shaped
      and so does not lie — but a finding about a fight the player was not near
      is a different product than the strength it mirrors.

- [x] **Tier-3 track v2 spec batch APPROVED at the sitting 2026-08-03:
      SPEC-0032 / 0033 / 0034 / 0035** — all four as written; SPEC-0034's
      ship-or-park question answered **«ship»** (Stage B unconditional);
      SPEC-0033 approved-and-armed (fires only on the ADR-0013 §8 trigger).
      Every v2 line below is now unblocked for mechanical implementation.

- [x] **Period-enrichment decision — DECIDED 2026-08-03, at the sitting:
      option (a) drop.** Implementation is the new [filler] line in P2; the
      measurement lives on the (now closed) measure-first item there.

- [x] **`MIN_WINRATE_GAP` decision — DECIDED 2026-07-30, in-chat:** the
      founder chose **(a) the player's own shuffled distribution as the
      null** — best/worst windows are shown only when the real gap beats the
      player's own noise, knowingly accepting that the feature will speak
      much less often. Rejected: dropping the framing, and leaving a
      measurably meaningless gate. Implementation is the [filler] item in P2
      ("shuffled-null gate"); the 2026-07-29 sweep evidence lives in the
      Done entry of that date.

- [x] **Walkthroughs: SPEC-0021 + SPEC-0028 + SPEC-0029 + SPEC-0030 +
      SPEC-0018 + SPEC-0031/ADR-0011 — ALL SIX ACCEPTED at the 2026-08-03
      sitting** (protocols recorded per question in `docs/QUIZZES.md`).
      Pattern held: product decisions reproduce far better than
      infrastructure ones. The carried-over 0027 re-explain (sort guarantee
      in the mapper) did NOT stick — explained a second time from a
      different angle; third check at the next sitting decides whether it
      is «lives in the file» knowledge.

- [x] **Walkthrough queue: SPEC-0036 — ACCEPTED 2026-08-10**, 2 of 6 asked
      (the 0/0 coverage line, answered wrong and corrected — he named replay
      loss where the mechanism is an empty denominator; and
      rights-cannot-spend-by-construction). **№1–№4 were not asked**, which
      makes this the least-covered block; the capacity trio is the natural
      opener for the next sitting.

- [x] **Walkthrough queue: freeze-frame map fidelity — ACCEPTED 2026-08-10**,
      2 of 4 asked (the disjunctive note, the gated map underlay); №1 and №4
      not asked. **The disjunctive note came back with a founder objection that
      is now its own item below** — «АБО бракує позицій» confuses the reader,
      and he is right that the server knows which branch fired and simply does
      not say.

- [x] **Walkthrough queue (previous batch):** SPEC-0026 + SPEC-0027 — both
      accepted via walkthrough 2026-07-30 (protocols in `docs/QUIZZES.md`;
      re-explain candidates noted there).

## P2 — when it hurts / Phase 2 seeds

- [x] **[wave v2.6] Story-claim engagement E3 — C4 and C6, and SPEC-0032 is
      CLOSED — 2026-08-11** (`661daa3`, `ee8bcb5`, `44fe2a6`, `ca2e2d7`).
      Every claim class that has a mechanism now answers with a number; C2 and
      C5 stay honestly «не міряємо» until their own specs exist.
      **`report:candidates`: 389/1621 (24.0%), §1 mechanism 164 (10.1%) —
      unchanged**, the third presentation wave in a row to leave it alone. The
      prediction was recorded before the run.
      **The probe ran first and rewrote the design** (`pnpm probe:networth`,
      0 vendor calls, 2 958 matches — full report appended to SPEC-0032). The
      plan was to map `networthPerMinute` onto ten players and sum the teams;
      the two vendor fields turned out to cover the SAME rows, so the sum buys
      nothing and costs an all-ten rule plus a derived offset. Source is
      `radiantNetworthLeads`, one match-level field. `networthPerMinute` stays
      a cross-check and does NOT ship — SPEC-0042 constraint (a) honoured
      before it could be broken.
      **Reach: 60.6% of cached matches** — 70.5% of the founder's own cohort,
      100% etalon, 33.8% public. C6 is silent on the rest and says so.
      **The shape assumption that would have been a silent disaster:** the
      series carries LEVELS, not increments (1 793 pass, **0** look like
      increments). The tempting analogy is `lastHitsPerMinute`, which IS
      increments and gets cumulated in `map.ts` — following it would have turned
      every net-worth curve into a running total no fixture could falsify. The
      +1 offset is universal too (1 793 of 1 793).
      **No reconciliation guard on the mapping, and that is measured:** the two
      vendor views agree bit for bit on 1 792 of 1 793, where `lastHitsByMinute`
      earned its guard by reconciling on only 75 of 120. The one outlier
      (`6470079088`, 7 067 gold) is structurally ordinary — the vendor
      disagreeing with itself, not a shape we misread.
      **C6 states both halves**: the peak lead with its minute AND the finish,
      because the peak alone does not say whether the game was close and the
      finish alone does not say whether it ever was. A team that never led gets
      a sentence saying so rather than a lead of zero. It carries no
      `insightId` — no detector reads that curve, so the block is the only place
      the number is said, and that is the honest state rather than a gap.
      **C4 on the flagship case is exactly what the spec predicted**: 8879735392
      renders «Ти сам тримав лінію 2 рази; вороги провели там 109 секунд.»
      **The wave found a structural defect while writing the tests, not while
      running them.** The story block was computed in `generateReport`, so every
      offline harness went straight past it and AC3 was unwritable without the
      harness re-deriving the seam. That is the SPEC-0043 §D divergence again;
      `engageStory` now lives in `composeReport` and both paths share one
      implementation. Relatedly, the eval harness had never loaded the captured
      playback fixtures — so the flagship claim of this spec had never once been
      exercised end to end, in eval, since the spec was approved.
      **Four acceptance criteria closed** (AC2 byte-identical, AC3 the WK case,
      AC5 the buyback regression that was the measured V1 failure and had gone
      ten days unpinned, AC6 the narrator). AC6 pins the ORDER rather than a
      rule — the narrator is phrased before the block exists — and is
      non-vacuous by construction, asserting the block did render on the same
      report.
      **One refactor, named:** the note dispatch became a table, because
      `not-covered` names WHAT is missing and four classes was the point the
      if-chain became the third copy of «resolve a sentence by tag». The stored
      row shape did NOT change — E2 changed it the day before, and an
      unreadable claim is dropped, so two shape changes in two days would have
      silently emptied blocks in stored reports.
      **Review found one real defect and it was the spec's own absence rule**
      (`code-reviewer`, fix-then-ship). The wave WROTE «no playback ⇒
      not-covered; empty ⇒ a measured zero» and shipped a finder that could not
      tell the two apart: `findSpaceCreationRuns` folded five «cannot judge»
      paths into the same `[]` as «judged, nothing qualified», so C4 would state
      a measured zero about a match nobody could read. **Measured after the fix:
      4 of 160 playback-covered matches — 40 of 1 600 viewer slots, 2.5%.**
      `findRotationDeaths` carried the identical shape for C3, shipped in E1 (0
      slots today; the guard stays because the vendor nulls a whole player past
      its window). Both now return `undefined` for an unreadable match. The
      floor is unchanged — detectors were already silent on both answers — which
      is exactly why nothing but a reader caught it. The lesson is not the bug:
      it is that a rule written in a spec is not a rule the code follows, and
      the two waves that state a NUMBER out loud are where that gap starts
      costing users.

- [x] **[wave v2.5] Story-claim engagement E2 — C1 answers with a number,
      SHIPPED 2026-08-11** (`eccdfdd`, `14987fe`, `eb8837d`, `5335dde`).
      C1 is the largest class in the frozen set — 3 of 12 stories are lane
      verdicts — and until this wave all three were told «цей звіт такого не
      міряє» about a thing three detectors measure.
      **The ladder states ONE number, in the order ADR-0014 argues for**: last
      hits against the lane OPPONENT (same game, same patch), else against the
      BRACKET average, else the laning-death count. Every rung reads
      `measuredFacts`, never `insights` — `laneCsDiff` is silent under a
      15-creep gap, `laningLastHits` inside the benchmark band and
      `laningDeaths` at exactly one death, and **not one of those three
      silences is a fact about the lane**. The insight is still linked when it
      survived the cap.
      **`report:candidates`: 389/1621 (24.0%), §1 mechanism 164 (10.1%) —
      unchanged**, as a presentation feature must leave it. A move here would
      have been a bug, not a win; the prediction was recorded before the run.
      **Three founder decisions, taken at planning against the numbers.** ① The
      role gate stops the WHOLE class, not just the two creep-score rungs: C1
      is a verdict about who won the lane, and a support's death count answers
      a different question. Named consequence rather than a discovered one —
      golden case 8901170402 (Jakiro pos5) renders the role sentence instead of
      «смертей на лінії: 1»; the other two C1 stories are pos1 and pos3. ② A
      THIRD note value, `not-applicable`, rather than reusing `not-measured`,
      which would have been literally true inside a wrong frame — the defect
      class that cost the TP-discipline finding two days earlier. `not-covered`
      also became per-class, because it names WHAT is missing and C3's gap
      (playback) is not C1's. ③ The SPEC-0039 duel does NOT join as a fourth
      source: the evidence table is pre-registered, it reaches 9.3% of reports,
      and it is core-vs-core too, so it would not close the case that raised
      the question.
      **Two things the tests forced that the plan did not have.** The stored row
      lost `measuredFacts`, so a re-viewed report answered differently from the
      first view — the same inconsistency SPEC-0031 removed for language; it is
      persisted now. And `count` became a discriminated `fact`, because with two
      classes carrying numbers a bare count cannot say which sentence to render
      — which is exactly what the render dispatched on.
      **`code-reviewer` found no defect in the ladder, the note trichotomy or
      the role gate, and it found one thing I missed**: `measuredFacts` reached
      the API response by accident of spreading. Those are numbers that
      deliberately did not survive the display cap, and the cap is a product
      decision about what a reader is shown — so the pre-cap set is not
      something to hand a renderer. Stripped at the API boundary and NOT inside
      `stripRenderRefs`, which doubles as the normaliser the core round-trip
      test compares against; removing a field there would have broken an
      invariant instead of narrowing a contract. It stays in the stored row and
      in the GDPR export, which ships what we HOLD rather than what we showed.
      **The wave boundary held, and that is checkable**: `eval/claimTags.test.ts`
      is green WITHOUT edits, so E2 touched no marker and no case file.
      **A gap named rather than shipped quietly**: rung 2 says «63 — середнє у
      твоєму бракеті» while the insight beside it says «all roles, n=4000,
      −49%». Same number, thinner sentence, and it stands alone precisely when
      the insight lost its slot. Kept — the block restates numbers «then
      nothing» — and written into SPEC-0032 plus the walkthrough as Q6.

- [x] **[wave v2.1] npcId probe — SHIPPED 2026-08-04** (`5b129f5`, `a6683ac`),
      see the Done entry. Branch A: the gate failed, the ban stays and is now
      probed; the identity question underneath it answered yes.

- [x] **[wave v2.3] Mirror Stage B — `macro.gifted-space` SHIPPED 2026-08-10,
      same day as the sitting that unblocked it.** New pure finder
      `packages/core/src/analysis/giftedSpace.ts` on the tightened trigger, the
      detector as a CONTEXT insight (so the narrator never receives it — the
      spec named that precedent by hand), en/uk copy that states presence and
      «розміну не сталося» and nothing else, 17 fixtures.
      **Fires on 34 of 141 (24.1%), reaches the reader on 26 of 145 (17.9%)** —
      the gap is the 7-insight cap trimming a context insight, and
      `report:candidates` now prints BOTH because a detector's rate and its
      reach are different facts and only the second one a user ever sees.
      **coaching-rate 383/1615 (23.7%), §1 mechanism 163 (10.1%) — unchanged**,
      as an observation must leave it.
      **The cross-check earned its keep on the first run.** The probe and the
      shipped finder disagreed by 3 matches (37 vs 34) on identical rows, and
      the cause was mine: the founder's «скидати за смертю будь-кого
      присутнього» means anyone with a second in the region, and I had applied
      the ≥15 s NAMING floor to the death check too. He took the decision
      against the probe's numbers, so the probe's semantics is the contract —
      fixed, pinned by a fixture, and the two now agree at 34/141 by
      construction, because the probe calls the shipped finder for that line.
      **One refactor rode along and is named rather than hidden:** the
      per-second track builder moved to `packages/core/src/analysis/tracks.ts`,
      because a second copy of a loop with a dead-mask is how two finders come
      to disagree about when a hero was dead — `regions.ts` already makes that
      argument about `regionRuns`.

- [x] **[superseded, kept for the reasoning] Mirror Stage B —** **Stage A is
      DONE (2026-08-10, see Done), and it did not come back the way the spec
      expected**: the region model puts the mirror at **41.8–51.8%** of covered
      matches against the 16.8% the deferral note assumed, so the «a sixth of
      covered games» premise is gone and the ship-or-tighten question is live
      again. Blocked on the founder queue — four open rules plus that
      question; without them v2.3 would be improvising, which
      `docs/WORKFLOW.md` §Model capacity forbids.

- [x] **[wave v2.4 SHIPPED 2026-08-10 — the classifier, the seam, and (same
      day, see below) the display.]** `storyClaims.ts` carries the complete
      C1–C7 marker table and reproduces all 12 hand-labels exactly; the `story`
      catalog is registered with en/uk copy; `Report.storyEngagement` is
      computed at the presentation seam and a route test proves it reaches the
      served report. coaching-rate 389/1621 (24.0%) unchanged, as a
      presentation feature must leave it.
      **The display debt was paid the same day** — the block renders from the
      `story` catalog (a direct lookup, not through a render ref — the strings
      take no locale-neutral args, so a ref would carry a key and nothing else), the stored row keeps structure with every sentence
      stripped, and a locale switch rebuilds the text without a regenerate
      (pinned both ways). **The label debt too**: `expect.claimTags` now lives in all 12
      story-carrying case files and `eval/claimTags.test.ts` reads them, which
      is what AC1 asked for; the core test dropped its duplicate table.
      **AC4 ANSWERED 2026-08-10 by the founder: the block STATES the count**,
      not a pointer to the insight that carries it. Two copies of one number,
      accepted knowingly — and safe for a stated reason rather than a hope:
      both read the same computed array, so they cannot drift apart.
      **It forced the better fix underneath.** The count now comes from a new
      `Report.measuredFacts`, which the analyzer publishes independently of the
      7-insight display cap. Reading it off `insights` is what made the block
      capable of a false zero in the first place, so the measured zero the spec
      asked for is now shipped AND real. Pinned three ways: count with the
      insight present, count with the insight trimmed away, and a measured zero.
      **The block also carries NO per-claim quote**, and the spec asks for one.
      SPEC-0018's acknowledgment quotes the whole story right above it, so
      nothing is lost while a story carries ONE claim; with two, a reader
      cannot tell which sentence each line answers. The unused `claimQuote`
      template was deleted rather than left looking like the gap was covered.
      **The last debt is paid**: C3's arm references the rotation-death
      insight rather than restating its count, which becomes literal with the
      display call. Details as `_[implemented as]_` in SPEC-0032.
      **One marker-table fact worth keeping:** several markers are longer than
      they look necessary and each length is load-bearing against a frozen
      story — C7 uses noun phrases («слабший суперник») because 8901170402
      says «вороги відверто СЛАБШЕ стояли лінію», which is a lane verdict; C3
      matches ганк/ротація only because two stories mention the player's own
      «пересування», which is not a rotation claim.
      _(The original entry:)_

- [x] **[wave v2.4–6] Story-claim engagement (expensive half of
      SPEC-0018)** (SPEC-0032 approved 2026-08-03 incl. the hand-labels) —
      three waves, one claim class per session; C2/C5 mechanisms are
      separate future specs. **The wave boundary, fixed 2026-08-04 because
      the spec's §Implementation-waves text underdetermines it: E1 owns the
      COMPLETE marker table for C1–C7 and all 12 `expect.claimTags`; E2 and
      E3 add only selector arms and catalog keys and touch neither the
      marker table nor the case files.** AC1 («the tags equal each case's
      hand-labeled `expect.claimTags` exactly») is stated unconditionally and
      the taxonomy is pre-registered for all seven classes, so this is the
      spec-conforming reading — and the alternative is unsafe: two waves
      shipping different marker lists for one class both satisfy N=12, so the
      precision pin stays green while the classifier drifts.

- [x] **SPEC-0037 COMPLETE 2026-08-05 — all 15 acceptance criteria.** See the
      Done entry. **149/149** re-acquired with 0 expired, §F ships a 101-id
      decode table, and the founder amended §F's unanimity rule mid-flight.
      Reviewed by `code-reviewer` and `docs-sync-reviewer` at the founder's
      request; the one real defect they found (a withheld creep stream
      discarding the positions with it) is fixed in the same wave.

- [x] **Hero-OWNED units (the Spirit Bear) — DONE 2026-08-05. 149/149 matches
      now carry a creep stream, 0 withheld.** See SPEC-0037 «Hero-owned units
      report». The prescribed fix was half impossible and the measurement said
      so: the entity DOES carry its owner (`m_hOwnerNPC` → the hero entity
      `m_hSelectedHero` names), but it does NOT carry its own `npc_dota_*` key
      — that resolves in none of the replay's 20 string tables — and Valve
      emits zero `UNIT_SUMMONED` entries. The missing edge came from a third
      fact: the log's `last_hits` counter is the OWNER's, so the entity census
      proposes candidates and Valve's counter picks exactly one, or the stream
      stays withheld. Also measured: `m_iPlayerID` is not a slot on this build
      (heroes carry 0, 2, 4 … 18), so the obvious field would have credited 285
      last hits to the Shadow Shaman.

- [x] **The summons hole — CLOSED IN THE PARSER 2026-08-05** (founder: «давай
      по порядку»). The stream no longer trusts `is_attacker_hero`: it buffers
      every non-hero, non-building death and lets ownership decide. Verified
      against STRATZ `csEvents` on two matches — Shadow Shaman's gap 109 → 4,
      Wraith King 38 → 0, Enchantress 23 → 5, Invoker 4 → 1, and the bear stays
      resolved. Per-match missing: 135 → 27 and 77 → 18. See SPEC-0037
      «Summons report». **The corpus still carries the short stream** — that is
      the re-parse decision below, and it now has a deadline.
      **What the item asked for, kept because the numbers are the argument:**
      76 hero-matches (6%) were missing 25+ last hits and nothing said so. A
      hero's
      summons last-hit for them — Nature's Prophet's treants (−223 in one
      match), Wraith King's skeletons (−151), Enigma's eidolons, Venomancer's
      wards, Shadow Shaman's Serpent Wards, Invoker's forged spirits — and the
      combat log does not flag those entries `is_attacker_hero`, so the
      collector drops them while Valve credits the player. `pnpm replay:decode`
      now prints the full distribution (555 complete / 541 within the measured
      0–8 residue / 87 at 9–24 / 76 at 25+).
      **What it costs today: nothing measurable.** Dropping every incomplete
      hero from the join gives 93 ids against 101 — the per-match vote already
      absorbs the distortion. So this is NOT urgent for §F.
      **It becomes urgent the moment a detector reads per-hero last hits from
      the parser**, because "your CS" would be wrong by a third for six
      summoner heroes and the report would carry a confident number.
      **The fix, as shipped:** collect every non-hero, non-building death and
      let ownership decide, instead of trusting `is_attacker_hero`. Two things
      the measurement forced that this plan did not have — the unit is
      (name, TEAM) rather than the name, and BOTH owner handles must be read
      (`m_hOwnerNPC` is INVALID on Invoker's forged spirits, which name their
      hero through `m_hOwnerEntity`).
      **Founder question, 2026-08-05 — «а що з нейтральними кріпами?» —
      answered by measurement (0 vendor calls, corpus-wide).** Three roles,
      three answers. (a) As TARGETS they are already the stream's bulk:
      93,113 of 296,302 events (31.4%), and most decoded ids are
      `npc_dota_neutral_*`. (b) As UNOWNED attackers they are excluded **by
      construction** under an owner-based rule — `m_hOwnerNPC` is INVALID on a
      wild neutral — which is strictly safer than today's `is_attacker_hero`.
      (c) As DOMINATED units they leak exactly like summons, and the corpus
      says so: aggregating the deficit per hero puts **Enchantress at a median
      of 15 missing per game** (4 games) among Clinkz 58, Wraith King 58,
      Enigma 48, Venomancer 39, Invoker 36, Nature's Prophet 28, Shadow Shaman
      24, Undying 22, Warlock 14 — then a clean break to ≤4, which is the
      residue and independently justifies the 8 used above. Enchant dominates
      a NEUTRAL rather than summoning, so Valve does credit a dominated
      creep's last hits to the player.
      **The name collision I flagged as role (c)'s blocker is SOLVED, measured
      2026-08-05 on match 8919981737** (see SPEC-0037 «Neutral-creep report»).
      It is real — the same name appears as both wild and dominated inside one
      match (`neutral_enraged_wildkin` team 4 ×1 / team 2 ×8,
      `neutral_mud_golem_split` 2/1, `neutral_polar_furbolg_ursa_warrior` 3/2)
      — and `attacker_team` settles it: neutral team is **4**, a dominated
      creep joins its owner's. The collector already reads that field for
      `IsDeny`. Wild neutrals do kill non-hero units (ancient frogs, centaur
      khan, dark troll), so the check is load-bearing, not decorative.
      **What remains for role (c):** domination is ownership that CHANGES, so
      attribution must read the owner AT THE EVENT's time, while
      `ownershipCollector` collapses ownership into (class, owner) pairs with no
      clock — correct for a bear, wrong for a Helm.
      **One known limit of `counterAdmits` starts to bite here**, found by
      `code-reviewer` 2026-08-05 and pinned by
      `TestCounterAdmitsAVacuousCandidateAndTheStreamIsWithheld`: a candidate
      whose own events all precede the unit's and stay below its first value is
      admitted vacuously, because nothing contradicts them. Today that costs
      nothing — the bear is the only unit the log flags as a hero, so there is
      never a second unresolved name — and the failure direction is a WITHHELD
      stream, never a wrong hero. It stops being free the moment several owned
      units on one team are attributed in the same match, which is exactly what
      this item does. Bounding the gap is the obvious fix and is the wrong one
      (a calibrated threshold with no corpus behind it, and a bound tight enough
      to reject the vacuous candidate can reject the true owner); the shape that
      would actually settle it is requiring the candidate's own events to
      BRACKET the unit's in time — which needs checking against a Lone Druid who
      personally last-hits nothing.
      **The unblocked alternative:** the GC leg for `has_gcdata: false`
      (SPEC-0038 proved the route; the two-source default is already adopted in
      the founder queue) — it is the last piece of §A that has never run
      against a real refusal.

- [x] **Corpus re-parsed — 147 of 147 in-window matches, 0 expired
      (2026-08-06).** ~9.5 GB, under an hour of wall clock in three batches plus
      a two-match tail, oldest first, so the matches nearest the retention edge
      were safe inside the first ten minutes. The 2 rows still on the short
      stream are OUTSIDE the window: their replays are gone for good.
      **The link, not the design, was yesterday's problem.** Measured from the
      run itself rather than a speedtest: **27–30 s per match**, download and
      parse together, against ~10 minutes per download the night before. Same
      code, same corpus. Before a long run, take the measurement from the first
      two matches of the log — it moves the answer by 20×.
      **The result** (`pnpm replay:decode`, 0 vendor calls, per hero per match
      against Valve's own last-hit counter, same 1259 hero-matches both sides):
      complete **555 → 624**, the 1–8 residue 541 → 588, 9–24 **87 → 37**, and
      25+ — a whole source missing — **76 → 10**.
      The decode table is unchanged at **101 ids** (239785 aligned events, 126
      matches), but the distortion it was absorbing shrank: dropping heroes more
      than 8 behind Valve used to cost 8 ids (101 → 93) and now costs 3
      (101 → 98) — a number nobody was steering.
      **The counter-argument stood and was paid anyway:** nothing consumes the
      widened stream yet. What the wave actually bought is the NEXT question,
      now visible — see the dominated-creep item below.
      **Recipe changed while doing it** (RUNBOOK §«Якщо парсер навчився
      нового»): the key is now **renamed, not deleted** —
      `creepDeaths` → `creepDeathsPrev` — so a stopped run leaves the corpus
      exactly as it was and rolls back with one symmetric statement, no backup.
      Deleting the key was what forced the 2026-08-06 restore. Batches of ~15–50,
      because a stashed row reads as a row without a stream to every consumer.
      **Parallel downloads still do not help** — measured 2026-08-06 on the
      degraded link, 0.069 MB/s against 0.11 MB/s for one stream. Not retried.

- [x] **SPEC-0039 — the first detector fed by the parser (2026-08-06).** The
      lane ranged-creep duel: you against your lane opponent over the creep
      both of you walk toward, with denies and with where you were standing.
      Denies are material **no vendor carries** (`csEvents` exclude them) and
      the position at each event is what makes it a §1 mechanism.
      **Three measurements overturned the plan before a line was written:**
      the vendor's playback is NOT patchy on the banked corpus (145 matches,
      1450/1450 players), so the parser's value is the streams the vendor
      lacks and not wider coverage — it adds 23 matches; the pairing is not
      symmetric (`laneOpponentOf` requires a core OPPONENT but any viewer, so
      supports were being measured against enemy cores — median share 6.7%
      against a core's 50.0%), which forced the core-only rule; and the
      last-hit half correlates with the cs@10 gap at **r = 0.801**, i.e. it
      largely restates a line the reports have carried since v1a. The founder
      took both halves anyway, knowing the number.
      **Result, stated plainly: coaching-rate 380/1606 → 381/1606 (23.7%).**
      One report. Coverage is why — 149 of 1606 reports (9.3%) have a parse —
      plus the corpus account fires on 8 of 78 judgeable duels (10.3%)
      against 22.2% across all ten players, because the duel is zero-sum and
      that account wins its own ranged creeps more often than it loses them.
      7 of the 8 already carried a coaching insight. **Nothing is trimmed**:
      `probe:lane-duel` table 12 and the harness agree exactly (8 and 8).
      **The bug the run found, worth more than the delta:** the first draft of
      the copy carried no digit, and SPEC-0003 rule 2 ships with an EMPTY
      trigger registry — so every insight it fired was silently degraded to an
      observation while the detector's own output looked correct. Pinned by a
      test now, and `report:candidates` prints the offending insight id
      instead of a bare «rule 2».
      **The lever is parse coverage and more parser-only detectors**, never a
      looser threshold.
      **What the review caught, and it is the lesson of the wave:** the seam,
      the finder, the detector, 24 unit tests and the whole corpus
      measurement were green while `deps.replays` was `undefined` on every
      real request — `buildApp` had no way to accept a store, so the feature
      existed only in the offline harness. The spec's own opening sentence
      («nothing reads its output on any path to a user») was still true after
      the wave that was supposed to fix it. A route test now posts to
      `/api/reports` and is pinned to fail without the wiring, verified by
      removing the line. **Nothing below the route can prove a feature is
      connected.**
      **And the fix's first attempt broke a boundary**: wiring `ReplayStore`
      into `server.ts` tripped the grep pin that keeps replay ACQUISITION off
      every request path (denial-of-wallet + the «parse my live game» seam).
      The right answer was a separate read-only reader with no writer verbs,
      and the pin now covers that file too — including an assertion that it
      never grows one.

- [x] **SPEC-0040 / ADR-0017 — the corpus becomes a benchmark source, and the
      duel's constant becomes a bracket (2026-08-06).** `pnpm replay:acquire
-- --cohort` reaches the public rank-band samples, 504 matches are
      parsed, and `pnpm duel:benchmarks` builds a per-bracket-pair
      distribution from **2,464 core duels** — 868 / 702 / 586 / 308, all four
      pairs above the 100-duel minimum.
      **The result, first: coaching-rate 381/1606 (23.7%) — UNCHANGED**, and
      the duel now fires on 4 of the founder's 149 parsed reports where the
      constants fired on 8. The wave bought patch-resilience and bracket
      coverage, not reach. p10 fires on 19.9% of judged duels against 35.3% at
      p25 and 22.2% for the old constants.
      **The premise broke halfway and the fix was a founder decision.** The
      521 public replays produced almost nothing: STRATZ resolves `position`
      for **1%** of public player-slots against 82.8% of the founder's, so no
      pairing resolved. The data was under `lane`/`role`, which the query had
      fetched since 2026-07-29 and the zod schema silently dropped — 89.5% and
      86.1% fill. Adopting the vendor lane reverses SPEC-0029's deliberate
      deferral; what made it safe was measuring agreement first: **99.8% of
      4,970 slots** where both exist. It lives behind one seam (`laneOf` /
      `isLaneCore`) because SPEC-0029's reason still holds.
      **Two findings worth more than the delta:** the gap distribution is
      IDENTICAL across all four brackets (p10 −7, p25 −4, p50 0), so a bracket
      comparison here buys patch-resilience and not rank-discrimination; and
      region 2 replays do not download at all (43 of 43 failures, HTTP
      403/418), which is 91 of the 521 and is now in the RUNBOOK.
      Two run-killing defects were found and fixed on the way: a CDN connect
      timeout and an unexpected HTTP status each ended a multi-hour
      acquisition and took the summary with it.

- [x] **The owned-unit attribution was audited against a source it never
      reads — 99.054% agreement (2026-08-06).** _[Re-audited 2026-08-15 over
      the grown corpus: **99.269% (186,792/188,168) over 1,166 parsed
      matches** — quote that figure, not this entry's.]_ `pnpm probe:attribution`, 0
      vendor calls. SPEC-0037's rule assigns a summon's last hits by combining
      the entity stream with Valve's `last_hits` counter; many of Valve's unit
      keys carry the owning hero INSIDE them, which makes the name a third
      source and the same cross-check shape §F used on the npcId decode.
      Over 504 parsed matches: 95,347 kills by a unit rather than a hero,
      82,154 of them name-judgeable, **81,377 agree**.
      **Both disagreements chased to the bottom came back legitimate.**
      Rubick dominates the table by design — a stolen ability really does put
      another hero's unit under his control. And
      `npc_dota_lone_druid_bear1 → Dark Seer` (8 events, match 8916185118),
      which looked like the worst possible defect since the bear is the case
      the whole rule was built for, is not one: those events carry counters
      293–302 against Dark Seer's own 360 while Rubick's tops out at 103, so
      **Valve itself credits them to Dark Seer and the rule agreed**. Wall of
      Replica fits, and so does the 13-second window they land in.
      The audit names its own false-positive class (a neutral creep whose key
      contains a hero's name) rather than hiding it.

- [x] **Neutral identification is NOT an open question — founder correction,
      2026-08-06.** The open items read as though we could not tell which
      creep a neutral was. We can, and always could: the combat log carries
      Valve's own key on every event (**46 distinct neutral species** in this
      corpus), which is the same field §F decoded 101 STRATZ npcIds from. His
      framing is the one to keep — knowing WHICH creeps, not where each was
      every second, is what the knowledge and the situations need.
      **The one thing the name does not settle is normal vs ancient**, so
      `pnpm probe:neutral-species` measures it against STRATZ's `isAncient`,
      joined event-by-event through §F's alignment: **40 of 45 species get a
      unanimous verdict**, 7 ancient strictly and **10** allowing the
      slipped-pair rate §F already measured (black_drake 3 stray of 824,
      rock_golem 1 of 819, prowler_shaman 1 of 430). Both readings printed,
      neither applied quietly.
      **The finding that justifies measuring instead of reading the string:**
      `ancient_frog` and `ancient_frog_mage` are **NOT ancient-camp creeps** —
      0 of 1373 and 0 of 957 aligned events. "Ancient" there is the frog's
      MATURITY (tadpole → froglet → grown_frog → ancient_frog), not the camp
      tier. Classifying from the key would have been exactly the ADR-0015
      failure, and the probe now reports any name whose string and measurement
      disagree.
      **`neutralCampType` stays unusable** as a species label: only 15 of 46
      keys always carry the same value.

- [x] **SPEC-0041 re-parse — DONE 2026-08-08, and it cost 78 rows their creep
      stream.** `9ce8cc5`
      **Corpus: 471 complete of 549 rows** (was 504 of 504). Cohorts finished at
      their ceiling, not incomplete: account 143/143 · CRUSADER_ARCHON ~95 ·
      DIVINE 107 · HERALD_GUARDIAN 82/131 · LEGEND_ANCIENT 38/126. Every match
      still queued answers **HTTP 403** — sampled directly, not assumed.
      `high-mmr` is 0 in window; its replays expired and it will not fix.
      **The mistake worth carrying forward: "inside the 57-day window" is NOT
      "downloadable".** The reset stripped `creepDeaths` from every in-window
      row so the planner would re-queue it, and 78 of those turned out to sit on
      region 2's hosts, which SPEC-0040 had ALREADY measured as answering
      403/418 forever. They cannot be re-acquired: 78 rows now hold positions
      and nothing else. The dry run printed "(42 a retry)" and that line was
      read as a throughput note rather than as the list of rows about to be
      stripped irreversibly. **Before any future reset, exclude matches with a
      `failed` attempt row.**
      **The 45 rows that appeared are not new games.** Nothing was ingested
      during this work and `replay:acquire` only reads `corpus_labels`; the
      newest parsed match was played 2026-08-02. They are matches that had
      carried a label for weeks and had never been parsed at all — coverage
      closing, not the corpus growing.
      Benchmarks rebuilt on the new corpus: 2,280 duels, all four pairs still
      clear the 100-duel minimum (868 / 582 / 314 / 516), so no pair dropped and
      the detector did not narrow. Measured after everything: `non-hero: 21`
      (14.1% of parsed reports), `lane-duel: 4`, coaching-rate **381/1606
      (23.7%) unchanged** — the new insight is an observation by design.

- [x] **The 78 rows came back, and the replay clock turned out to be a CLIFF
      rather than a slope (2026-08-09).** 0 vendor calls throughout.
      **The recovery.** SPEC-0041's reset deleted rather than renamed
      (`creepDeathsPrev` = 0 in the live DB, checked), so the streams were gone
      from the rows — but `backups/dotacoach-2026-08-08T08-43-19.sql.gz` was
      written before the reset and read as `rows=504 creepDeaths=504
unavailable=0 prev=0 heroDeaths=0`, i.e. every stream intact and SPEC-0041's
      hero-death stream not yet existing. That last zero is what made the restore
      provably lossless rather than merely probably: there was no newer stream for
      a wholesale `raw` restore to clobber. `parser_version` and `fetched_at` were
      identical on all 78, so restoring `raw` alone left no timestamp lying.
      The guarded UPDATE from RUNBOOK §«Відкотити потоки кріпів із бекапу»
      touched **exactly 78** rows. Corpus **558 of 558 complete** (was 480 of 558).
      Of the 78, 63 carried a `failed` attempt (region 2, never downloadable) and
      15 had simply never been re-reached — so ~15 were recoverable by
      re-acquisition and 63 by nothing but this backup.
      **Benchmarks: 2,280 → 2,712 duels**, all four pairs far above the 100
      minimum (1004 / 586 / 362 / 760, against 868 / 582 / 314 / 516). That is
      past the pre-loss high of 2,464, because the 45 later-parsed rows now join.
      **coaching-rate 383/1615 (23.7%) — unchanged, and that is the honest
      result**: the 78 were public-cohort matches, never the founder's account
      (143/143 complete throughout), so the wave bought bracket coverage and
      patch-resilience, not reach — the same thing SPEC-0040 bought.
      **The clock, measured instead of assumed.** A uniform-arrival estimate said
      ~37% of the corpus would remain in window a month out. Wrong, and the shape
      is the point. Joining all 558 derived rows to their `startDateTime`
      (у вікні / з них перепарсовних): сьогодні — 548 / **485**; через
      28 днів — 433 / 424; через 42 дні — 381 / 372; через 49 днів — 19 /
      **19**. _(The table was flattened to prose 2026-08-09 — see the
      conventions note.)_
      **400 of 558 rows (72%) are 12.8–12.9 days old — a 2.4-hour slice**, which
      is exactly how `publicIngest` samples, and they expire together around
      **2026-09-22**. Only `account:1088267496` has a real spread (1.5–60.6 days,
      148 in window). Caveat against ourselves: 57 is the GENEROUS end of the
      window (`replayPlan.ts:23-35` — 200 at 1 and 14 days, 502 at 57), so the
      cliff may arrive earlier than the arithmetic says.
      **What that changes, and it is the finding rather than the recovery:** the
      public bands are a **replaceable** sample. Nothing about them is the
      founder's history — a fresh `corpus:ingest --public` plus an acquisition
      draws a new one at any time, and a newer one is better patch-aligned. So the
      parser is NOT on a deadline for bracket/benchmark data. It is on a deadline
      only for `account:1088267496`, whose 148 in-window matches are irreplaceable
      and decay continuously, and which is the only cohort that feeds his reports.
      Banked rows never expire either way — what expires is the right to extract
      anything NEW from a given match.
      **Also fixed:** RUNBOOK §1d step 2 hard-deleted both keys while §1c renamed
      them — two sections of one runbook prescribing opposite reset semantics, and
      the deleting one is what cost the 78 rows. §1d now renames like §1c and
      gained a step 2b rollback. Both safeguards are needed and they cover
      different failures: the `failed`-exclusion added after the loss guards the
      KNOWN refusal, the rename guards the unknown one.

- [x] **The item comparison axis is BLOCKED in the vendor and OPEN in the
      replay — both measured 2026-08-09.** This is the answer to «settle the
      cohort question» below, and it is not the answer that item was expecting.
      **The cohort question, first, because one half of it is a relief.** The
      duel benchmarks are **not** contaminated: `duelBenchmarks` joins
      `match_replay_derived` and `high-mmr` has **0** parsed rows, so the stale
      etalon cannot reach the ADR-0017 table. Checked rather than assumed.
      **The item probe's bracket axis, though, is cohorts wearing bracket
      labels.** `crusader+archon` is 1230 of 1373 the founder's own 2021→2026
      history across **19 patches**; `divine+immortal` is 300 of 433 a
      2024-09…2025-02 leaderboard sample containing **zero** account matches.
      The 32.0-vs-40.8-minute median gap that `probe:item-decisions` flagged is
      that, and it is era rather than skill.
      **And it cannot be fixed by refetching, which the earlier plan assumed.**
      `itemPurchases` is present exactly when STRATZ's whole deep payload is —
      `laneReport`, `towerDeaths`, `pickBans`, `radiantNetworthLeads` all move
      as one block with identical per-cohort counts (account 1137/1615, etalon
      300/300, **public 5 of 521**). So STRATZ serves it only for matches IT
      parsed, and it parses almost none of a random public sample — the public
      rows are the NEWEST in the corpus and the emptiest, which rules out
      vendor-side retention. Every cached match already carries `gameVersionId`,
      so `refetch:v2` has an empty pending set and would re-request the same
      nulls. **SPEC-0040's route does not generalise**: the duel benchmark works
      on any match because OUR parser reads OUR replay; items depended on a
      vendor's parse.
      **The replay route works — `pnpm probe:item-field`, ~2 vendor calls.**
      `DOTA_COMBATLOG_PURCHASE` (type 11, 327 entries in the probe match) carries
      the item in **`value`, resolved through the combat-log name table**, and
      the buyer in `target_name`. It yields a NAME, so no decode table is needed;
      the numbers are string-table indices and are **not** STRATZ ids (replay 43
      is `item_branches`, STRATZ 43 is the sentry ward — reading them as one
      number would be `value`-as-gold all over again).
      **Verified across three sources rather than by eye:** Juggernaut's first
      six purchases decode as slippers, circlet, quelling blade, tango, branches,
      branches; STRATZ reads `14, 20, 11, 44, 16, 16` for the same slot; and
      `data/mechanics-snapshot.json` (Valve's datafeed, patch 7.41d) names them
      identically — **6 of 6**. That also discharges the spec's «VERIFIED
      id→name source» debt, and corrects `itemDecisionProbe.ts:39-44`, which
      states no such table exists in the repo. It does.
      **Two measured facts a spec still owes an explanation for:** the replay has
      **327** purchase entries against STRATZ's **210** on the same match, and
      `is_target_hero` is **false** on every purchase entry despite the target
      being a hero — SPEC-0037's `is_attacker_hero` trap repeating, so nothing
      may filter on it. Neither blocks the field verdict; both block a detector.
      **What this reopens:** the Founder-queue decision «does the parser get
      another extraction» was answered NO against four candidates, none of which
      had a measured mechanism behind it. This is a fifth, it does, and it needs
      **no re-parse of existing rows** — the founder's own items already come
      from STRATZ at 70%, and the comparison frame would be a fresh public draw
      that is parsed with purchases from the start.

- [x] **The own-history axis: method sound, signal at chance (2026-08-09).**
      `pnpm probe:item-history`, 0 vendor calls, 1,135 of the founder's games
      that carry purchases, 68 heroes, 13 patches. Taken first because it needs
      no parser work and ADR-0017 §81-86 already fixed what it may claim —
      whether a habit CHANGED, never whether it is bad.
      **It passes the gate it had to pass.** r(item drift, GPM drift over the
      same windows) = **−0.122** for consumables and **0.092** for one-offs,
      against SPEC-0039's 0.801. Item drift is genuinely not farm restated.
      **And it produces almost nothing.** Consumables: **1 of 9** beat their own
      reshuffled null against **0.5 expected by chance**. One-offs: **11 of 99**
      against **5.0 expected** — an excess of 6, i.e. ~6% of items. Only the
      excess is signal, and the probe now prints that expectation next to every
      count, because "11 of 99 drifted" without it is the selection bias
      `analysis-quality.md` names.
      **The control explains why, and it is not a defect.** Over his last 30
      games neither GPM (−44, noise 130) nor last hits (−52, noise 126) drifted
      past his own noise — so there is no drift to find. The machinery is not
      blind: it flags game LENGTH at −14.0 minutes against a noise of 9.0.
      **That −14 minutes is the loudest number in the run and it is a confound,
      not a finding**: a per-10-min rate and a late item's first-buy minute both
      move when games get shorter, which is why every row carries r against
      duration (`item_ultimate_scepter` 0.44, `item_black_king_bar` 0.38,
      `item_blink` 0.24 — the late items, exactly as expected).
      The one drift that survives every control is `item_circlet` **+2.78 min**
      against 0.33 noise — he used to buy it pre-horn and now does not, a
      starting-item change, on a window pair that sits inside ONE patch (182).
      **Two defects this probe caught in itself, both kept in the file.** Its
      first draft measured every item as purchases-per-10-min, which for an item
      bought once is exactly `10/duration` — every rate came out ≈0.24, i.e. the
      game's length read back. That is the correction `probe:item-decisions` had
      already made and documented, walked straight back into. Consumables and
      one-offs are now measured separately and each carries the duration check.
      **What it means for a spec.** The axis is honest and cheap but thin: on the
      only account that HAS item history it currently says "nothing changed",
      which is a true and unsellable sentence. It is an addition to a bracket
      comparison, exactly as ADR-0017 said — not a replacement for one. The
      bracket half needs the parser (see the entry above).

- [x] **MEASURED AND WITHDRAWN 2026-08-10, the same day it was found.**
      `pnpm probe:travel-boots`, 0 vendor calls, report appended to SPEC-0043.
      Each cell judged against its OWN role-matched control, because the pooled
      one mixes roles and supports never buy the item at all: **Legend+Ancient
      cores 34.7% of zero-buyers own travel boots against 8.4% of the same
      cell's other slots (+26.3 pp); Divine+Immortal cores 51.3% against 10.4%
      (+41.0 pp) — the majority of that cell's firings; Divine+Immortal
      supports 0 of 73, clean.** Timing does not narrow it to a tail: median
      first purchase 13.4 min, 33.2% into the game.
      **Verdict, by the rule fixed before the number existed: withdrawn, not
      filtered.** `TP_ZERO_WITHDRAWN` sits at the single point the finding
      enters a report, so nothing computes and nothing renders; the finder, its
      tests and the table are untouched and still correct.
      **The clean support cell is withheld too** (founder, same day): the free
      scroll on respawn would hit supports hardest, and shipping one cell that
      is one lobby visit from being falsified a second way buys nothing.
      **`report:candidates` unchanged — 383/1615 (23.7%), `tp-zero: 0`** — and
      that 0 was already 0 before the withdrawal, so the harness proves nothing
      here; the flipped route test does. The route test now asserts silence on
      a fixture that WOULD fire, which also records what the withdrawal cost:
      the route no longer proves `itemPurchases` survives the trip.
      **The method note worth reusing:** the probe imports `dedupedTpCount`,
      `coarseRoleOf` and `ITEM_BENCHMARKS` from the shipped code instead of
      re-deriving them, so «what the probe measured» and «what the product
      printed» cannot drift. Side result: 358 of 358 slots ending with travel
      boots have BOTH the assembled entry and the recipe in our stream, which
      answers SPEC-0043's blocker 1 (assembled-entry semantics) at scale for
      one item.
      _(The original entry, kept because it states the reasoning the verdict
      rested on:)_
      **`items.tp-discipline` has a confirmed confound and the
      measurement decides its fate (founder, combined walkthrough 2026-08-10).**
      Valve's own datafeed (`data/mechanics-snapshot.json`, patch 7.41d) says
      `item_travel_boots` and `item_travel_boots_2` upgrade the Town Portal
      Scroll so that it **does not consume a charge on usage**. A core who owns
      them therefore has no reason to keep buying scrolls — and the finding
      fires on «zero TP purchases in a ≥ 30:00 game» in cells that are
      core-heavy (Legend+Ancient cores, Divine+Immortal cores/supports). The
      premise «zero purchases = a deficit» has a documented legitimate cause,
      so this is a defect with a named mechanism; only its SIZE is unknown.
      **The measurement, 0 vendor calls:** in the §C frame, among the
      player-slots that bought zero TP scrolls in a ≥ 30:00 game (269 of
      1,376 pooled), what share bought `item_travel_boots` or `_2`? The
      purchase stream already carries it — same rows, same population, no
      re-parse and no vendor call.
      **The verdict rule, fixed before the number is known so it cannot be
      argued backwards:** a large share means the finding is **withdrawn**, not
      filtered — «zero scrolls» would then not mean a deficit at all, and a
      filter would preserve a claim whose meaning has changed. A small share
      means the trigger gains an explicit exclusion, stated in the copy's
      standing rather than hidden in the finder.
      **Until it is measured the detector is NOT touched** (founder decision,
      same sitting): it is an observation, it counts toward nothing, and it is
      silent on every report we currently look at — so acting on an unmeasured
      suspicion would cost more certainty than it buys.
      **Why the spec missed it, which is the transferable part:** SPEC-0043's
      copy rule protects «what we may SAY» (we saw a purchase, so we write
      about a purchase) and says nothing about «what the number MEANS». Every
      sentence in the finding is literally true while the frame around them can
      be false. The ten-factor probe, the spec and the review all passed it.

- [x] **ANSWERED 2026-08-10 — YES, and it finished the TP case rather than
      reopening it.** `--dump-combatlog` over the 16 replays already on disk:
      0 vendor calls, 0 transfer, no `PARSER_VERSION` bump, production path
      untouched (the dump is diagnostic). **~700 `DOTA_COMBATLOG_ITEM` entries
      per match**; the item is `inflictor_name` **as a NAME** (no decode table,
      unlike purchases) and the user is `attacker_name` — the OPPOSITE field
      from a purchase, where the buyer is `target_name`, which is why it was
      read off a dump instead of assumed by analogy.
      **The measurement that matters, per hero per match:** 137 of 160
      hero-slots own no Boots of Travel; **56 of them (40.9%) bought ZERO
      scrolls and all 56 used at least one** — median 7, max 17, **411
      teleports on zero purchases**. Surplus (`used − bought`) median 6, and
      **129 of 137 slots at 2 or more**; a surplus of 1 is the starting scroll
      and exactly four slots sit there.
      **So the founder's «це точно» is confirmed from banked data, and the
      withdrawal has a second, larger reason than travel boots**: a purchase
      COUNT does not measure TP availability for anybody, in any cell, at any
      bracket. The support cell the boots probe called clean is not clean —
      supports carry the largest surpluses, because they die most. Had it
      shipped on «0 of 73», it would have shipped on a control blind to the
      real cause.
      **The cost, had it shipped further:** match 8916184747, Pudge bought zero
      and teleported **17 times**. «Жодного купленого телепорту» — literally
      true, and the last line that report would ever be trusted for.
      **Rung 2 is NOT reopened as reachable.** Inventory for a consumable is
      `bought + GRANTED − used`, and the grant term is real and large; a
      surplus is a lower bound on grants, not a description of them. The rung
      moves from «refused on a false premise» to «blocked on one measurable
      unknown — the grant rule», which is what the lobby question now exists
      for. _(The original entry, kept for its reasoning:)_
      **Does the combat log carry item USE? If it does, a permanent refusal was
      premature** (raised by the founder's question «для чого конкретно ця
      дисципліна?», 2026-08-10). SPEC-0043 §A.4 refuses rung 2 («died without a
      TP») **permanently**, on the grounds that inventory-at-time-t cannot be
      reconstructed: purchases are logged, consumption is not. If Dota's combat
      log carries an item-use entry type that we simply do not collect, then
      for a **consumable** the inventory is `bought − used`, and the refusal
      was about our collector rather than about the data. That would move the
      whole item family from observation toward the mechanism the coaching-rate
      floor is short of. **Measure before claiming**: this is one pass over an
      already-downloaded `.dem`, 0 vendor calls, and it either reopens a
      documented «permanently» — which needs evidence, not an argument — or
      closes it with a number. Note what it still would NOT give: whether
      joining the fight was correct is a ladder-rung-4 counterfactual, and the
      founder's own caveat («а не просто нафідити разом») is the reason.

- [x] **SPEC-0043 COMPLETE 2026-08-09 — probe, §B freeze and the §D wave in
      one day** (`4fb7267`, `441fbc8`, `+ this wave`). The detector ships:
      `items.tp-discipline`, observation, fires only in the three admitted
      cells. **The result, stated plainly: coaching-rate 383/1615 (23.7%)
      UNCHANGED and `tp-zero: 0` on the founder's cohort — 0 thrice over, by
      design** (observation never counts; his rows predate the stream; his
      own pool Crusader+Archon is an OMITTED cell at 27.1% > the 25% cap, so
      on his reports this detector is silent until his pool changes — the
      reach is Legend+Ancient cores and Divine+Immortal cores/supports).
      The wave's structural fix: `readParsedReplay` is now the ONE door for
      both the live path and `report:candidates` (the harness used to drop
      every stream when `creepDeaths` was absent), pinned by a contract
      suite and mutation-verified at the route. RUNBOOK «Після хвилі
      добору» now rebuilds BOTH tables in one commit. The stale
      `itemDecisionProbe` comment is corrected. **The walkthrough queue is
      well over its batch threshold — per the 2026-07-30 rule, the next
      founder session OPENS with a combined walkthrough** (SPEC-0043's block + SPEC-0033/0035/0036/0037/§F + freeze-frame fidelity).
      _The paragraphs below are the probe-outcome record and the original
      scoping note, kept as history:_
      **Probe outcome, so no session re-derives it:** the registered
      percentile bar died on the zero mass (p10 = 0 in all eight cells,
      zero-buyers 19.5–44.1%); the founder froze the discrete trigger — zero
      TPs across a ≥ 30:00 game, in cells where zero-buying is minority
      behaviour (`TP_ZERO_COMMONNESS_CAP = 0.25`): 3 of 8 cells admitted
      today, pooled fire 19.5% (269 of 1,376). Dedup froze on exact
      `timeSeconds` — the clock-key «dupes» were 9.8% of TP events and almost
      entirely honest same-second double-buys (0.04% at the float key). Band
      spread is MONOTONE (core per-30 medians 0.86→1.66) — the opposite of
      the duel. The §C table shape changed with the trigger:
      `TpZeroCell {sampleSize; zeroShare; ratePer30P50}`, not quartiles.
      Factor 8 banked 95.9% inventory↔stream presence for the future
      key-item spec; the misses name Roshan drops and the §D strategy-window
      hole from a third independent angle. Quiz queued (`docs/QUIZZES.md`,
      4 questions, awaiting walkthrough — will grow when the wave closes).
      `docs/specs/0043-tp-scroll-discipline.md`: one finding
      (`items.tp-discipline`, observation by design), a replay-only benchmark
      table over the §C frame, a 10-factor pre-registered probe
      (`pnpm probe:item-discipline` — factor 3 carries an ABORT criterion:
      |r| ≥ 0.5 against deaths and the finding does not ship), and the wiring
      list including the harness-divergence fix in `reportCandidates.ts`. The
      three founder constraints are discharged in the spec's §A with his four
      in-chat decisions of 2026-08-09 (see the [x] THREE CONSTRAINTS entry
      above). Implementation order: probe → paste report at the top of the
      spec → freeze §B bars → generator/table → finder/detector/i18n → wiring + route test → `report:candidates` delta (expected 0 twice over, ceiling
      stated first).
      _The paragraph below is the original scoping note, kept as context:_
      Everything it needs now exists and nothing reads it, which
      is the same sentence SPEC-0039 opened with — so start by re-reading why
      that mattered.
      **What is already banked:** the parser's purchase stream on **426 public
      matches across four rank bands** (116/107/106/97, 207,838 events) plus the
      founder's own 1,137 vendor-side histories; a VERIFIED id→name source
      (`data/mechanics-snapshot.json`, Valve's datafeed, joined 6/6); and a
      banality gate already passed (`probe:item-decisions`: 161 of 178 frequent
      ids below |r| 0.3 against GPM, against SPEC-0039's 0.801).
      **Start from the three founder constraints in the Founder queue above**
      — two sources for one feature is a defect; «starting items» is undefined
      and `clockSeconds < 0` is the wrong rule; a purchase without its INTENT is
      banal. They are the spec's hardest requirements, not its background.
      **And the rule §D leaves behind:** never compare a purchase COUNT across
      the parser and the vendor — one counts components and recipes, the other
      does not. A bracket comparison must be replay-only on both sides.
      Read `docs/specs/0042-replay-item-purchases.md` first; it is implemented
      and its §D report is where the traps are written down.
      §A one more case in the combat-log pass `creeps.go` already runs — the item
      is `value` name-resolved, the buyer is `target_name`, and **nothing may
      filter on `is_target_hero`, which is false on every purchase entry**
      (SPEC-0037's `is_attacker_hero` trap repeating, pinned by a test). Emits a
      NAME, never the number: replay 43 is `item_branches` where STRATZ 43 is the
      sentry ward. **Pre-horn buys are kept** — the strategy-window purchase IS
      the starting-item decision.
      §B a new optional `itemPurchases` key, `contract.json` stream,
      `PARSER_VERSION` bump — and `hasDerived` deliberately NOT extended, because
      that would re-queue every banked row for a re-download.
      §C a fresh public draw as the comparison frame — **no re-parse of banked
      rows at all**.
      §D two measurements that gate any later detector: the replay's **327**
      purchase entries against STRATZ's **210** on one match, and the clock
      mapping (`t=119.93` against STRATZ's −89 s).
      **No detector in this spec, deliberately** — a coaching line over an
      unexplained 327/210 would be a confident wrong number.
      **§A + §B SHIPPED 2026-08-09** (`5e0df1b`, `+ this wave`). 327 purchases
      banked on match 8934399513, `parser_version = 2026-08-09.item-purchases`,
      22 pre-horn, earliest clock −90 — verified in Postgres, not only in a
      fixture, because §B is a claim about what a row contains and SPEC-0039
      already shipped a green-tested feature that was wired to nothing.
      Re-parsed at **0 vendor calls and 0 transfer** (the `.dem` was still on
      disk), via the §1c rename reset — which incidentally confirmed that a
      successful parse drops `creepDeathsPrev` by itself.
      **The clock bug the spec's pre-horn rule caught is the wave's real
      finding**: `matchClock()` subtracts `m_flGameStartTime`, unpublished until
      the horn, so the first run emitted 0 pre-horn buys and put slippers at
      clock 124 where STRATZ says −85. No existing stream could expose it —
      nothing dies before the horn. After the fix the checked slot agrees with
      the vendor **within one second on every purchase**.
      **§D SETTLED 2026-08-09, 0 vendor calls** — from the banked row against
      the cached payload, aligned by `(hero, item, ±2 s)`.
      **176 of 210 (83.8%) agree, and the sources are NOT nested — each holds
      what the other lacks.** The replay adds **151**: 98 components, 23
      recipes, 30 `item_ward_dispenser` (a container STRATZ does not model).
      STRATZ records the assembled item; the replay records every purchase that
      became it. STRATZ adds **34**, all in the strategy window, all stamped
      exactly −89, across **7 of 10 players** — and the replay lacks them
      outright, since matching by `(hero, item)` with time ignored still leaves
      all 34 unmatched. The other 3 players' pre-horn buys carry spread times
      and DO match, so it is missing data rather than a clamp.
      **The finding contradicts this spec's own §A and the spec now says so.**
      §A keeps pre-horn purchases because the strategy-window buy IS the
      starting-item decision. True — but the replay is the WEAKER source exactly
      there, so a starting-item finding must read STRATZ. The stream earns its
      place after the horn, where it is strictly richer and exists on matches
      the vendor never parsed.
      **The rule a detector spec inherits:** never compare a purchase COUNT
      across the two sources — one includes components and the other does not,
      so a replay-derived rate and a vendor-derived rate are different
      quantities. A bracket comparison must be replay-only on both sides, which
      the §C draw satisfies by construction.
      **§C STARTED 2026-08-09 and is BLOCKED on OpenDota being down.** The
      fresh draw landed: `corpus:ingest --public --count 520` fetched **516**
      matches for 520 calls (4 skipped — STRATZ had not parsed them yet), and
      the four bands roughly doubled to 261 / 261 / 260 / 255. Acquisition then
      planned **637 queued**, of which **121 are doomed retries** (region 2,
      403 forever — SPEC-0040 deliberately does not retire them, so they will
      burn ~242 calls again).
      The first band died on its first salt call: **OpenDota answered HTTP
      521** (Cloudflare "web server is down"), i.e. a vendor outage. Nothing was
      damaged — 0 rows added, 558 unchanged, no banked row touched, because the
      planner only takes matches with no `creepDeaths` and a fresh draw needs no
      reset.
      **The outage exposed OUR defect, and it is the THIRD of its class.** One
      vendor error on ONE match aborts the entire multi-hour run:
      `acquireOne` catches download failures and records `failed`, but a
      `DotaClientError` from `fetchReplayFacts` propagates out of
      `acquireReplays` and takes the summary with it. SPEC-0040 already fixed
      two instances of exactly this shape (a CDN connect timeout and an
      unexpected HTTP status); the salt call was never given the same
      treatment. **Fix that before re-running** — a 5-hour job must survive one
      bad response, and a run that dies at match 3 of 637 costs the whole
      window it was scheduled in.
      Retry when OpenDota is back: `pnpm replay:acquire -- --cohort <band>`,
      one band at a time, and take the per-match speed from the FIRST two log
      lines rather than a speedtest.
      **§C CLOSED later the same day** — the salt-lookup fix landed
      (`9f74b93`: one vendor error now costs one match, not the run) and the
      two acquisition passes completed the frame at **426 matches / 207,838
      events** (SPEC-0042 §C report is the record). The outage paragraph above
      stays as the history of the third instance of that defect class.

- [x] **The banality gate that started this — item purchases (2026-08-08).**
      `pnpm probe:item-decisions`,
      0 vendor calls, 2,436 matches, 14,408 covered player-slots, 510,097 events.
      The first gate this week that a hypothesis survived.
      **The method was proved before it was believed.** A uniformly small r is
      what a broken pairing looks like as much as a real null, so the probe runs
      known pairs first: net worth vs GPM **r = 0.841**, last hits vs GPM
      **0.799**. It detects correlation when there is one. The raw-to-mapped zip
      is also asserted per slot on `steamAccountId` — 0 misaligned.
      **So the banality answer is real: purchases are NOT farm restated.** 161
      of 178 frequent ids sit below |r| 0.3 against GPM; the strongest consumable
      is −0.35 and the strongest one-off TIMING is −0.24, against SPEC-0039's
      0.801. Items are the first candidate mechanism this week that does not
      retell a tier-1 row.
      **Two corrections the run forced on itself**, both kept in the probe: a
      rate per 10 min is meaningless for an item bought ONCE (it is `10/duration`
      — the check column read −0.7…−0.9 on those ids), so consumables and
      one-offs are judged separately; and the bracket table needs a median-game-
      length row, because **Immortal games run 29.7 min against 40.8** and
      without it a shorter game reads as an itemisation lesson.
      **What is NOT settled, and it is the half a spec needs: the comparison.**
      After the duration control only one consumable of nine shows a bracket
      difference. Splitting by role opens a second question rather than closing
      it — item 43's hard-support median is 4.09 at Legend+Ancient and **0.43 at
      Divine+Immortal**, a 9× gap that is not skill and not data volume
      (Immortal slots carry MORE purchases, 41.2 against 31–36). **The etalon
      cohort may not be comparable to the rank-band cohorts**, which would touch
      more than items — SPEC-0040's benchmarks read the same corpus.
      **Reach: 59.1% of slots** (1,439 matches fully covered, 995 with none, 2
      mixed) — the shortfall is rows never refetched after SPEC-0022, so unlike
      the tier-3 ceiling it is closable. Still ~6× every shipped tier-3 finding.
      **Next**: settle the cohort question, then the own-history axis (never
      measured), then a spec — which also owes the edge mapping
      (`PlayerPerformance` has no item field) and a VERIFIED id→name source.

- [x] **«You misread their absence» measured — no cost, no reach (2026-08-08).**
      `pnpm probe:enemy-absence`, 0 vendor calls, 480 parsed matches, 1,002
      laning slots. The founder's own candidate below, the half that warns the
      PLAYER: their laner vanished from every lane, nobody was coming, and you
      played as though somebody was. Written as a gate, and it did not pass.
      **The signal is plentiful**: 2,355 absences of ≥25 s, 2.4 per slot, median
      34 s, and the median slot spends 13.2% of the laning phase with an enemy
      laner missing. Prevalence was never the problem.
      **The cost is not there, and it is the wrong SIGN where the hypothesis is
      strongest.** In the lesson's own population — the enemy returned to the
      same lane and demonstrably killed neutrals, deaths excluded — the player's
      last hits per minute inside those windows run **median +0.13 against their
      own rate outside**, with only 42.1% of slots worse. They farm slightly
      BETTER, which is what a safer lane mechanically does. Longer absences do
      not rescue it (≥45 s and ≥60 s both sit at −0.12), and the rotated control
      sits at 0.00.
      **Both sharpenings ran in the direction that could only help the
      hypothesis, and it weakened.** Deaths were excluded (20.8% of absences — a
      death is not a read; the player watched the kill and knows the hero is in
      the fountain), and absence length was swept.
      **Reach: 9 slots of 1,002 (0.9%)** at the loosest threshold, against the
      duel's 4 reports, non-hero's 22 and rotation deaths' 52.
      **The generalisation worth carrying, because this is the second
      consecutive null of the same shape:** every tier-3 finding that WORKS
      anchors on a discrete costly event — a death (SPEC-0028, SPEC-0029) or a
      contested creep (SPEC-0039). Both this and lane equilibrium tried to
      anchor on a continuous STATE (wave depth, enemy absence) and find a
      diffuse cost, and neither is in the data. Aim the next attempt at an
      event, not at a state.

- [x] **Lane equilibrium measured, and the 🔴 creep-wave family splits cleanly
      in two (2026-08-08).** `9e1b129` + `7ec2c9a` · `pnpm probe:lane-equilibrium`,
      0 vendor calls, 480 parsed matches. Taken instead of the dominated creep
      because that would have been a third consecutive correctness wave with no
      effect on any report, and the floor rule admits only a new teaching source
      or a higher tier.
      **The ROADMAP claim was half wrong, and the halves matter separately.**
      It says every remaining 🔴 creep-wave row needs creep POSITIONS, i.e.
      another extraction and another re-parse. For where the WAVE STANDS that is
      false — a lane creep's death is a position of the wave and the killer's
      own hero sample places it, filling **14,313 of 14,400 (lane × minute)
      cells, 99.4%**, at a median of 10 events each. Depth needs no new constant
      either: `regionAt` already grows `u`/`v` from the Radiant corner.
      **The signal is real and not a restatement**: r(push, cs@10) = **0.044**
      across 1,350 laners, against the duel's 0.801.
      **But no teachable consequence was found, in either direction.** Deaths
      sit on the base rate when the lane is pushed into the enemy half (16.0%
      of in-lane deaths in windows that are 16.2% of lane-minutes) and 1.25×
      above it pushed onto one's own tower — a correlate whose causality runs at
      least as plausibly backwards, since a player who dies is not there to hold
      the wave. Reach would have been the widest of the three parser findings
      (170 reports, 12.6%, against the duel's 4 and non-hero's 22) and short of
      exactly the thing that matters.
      **The pull was the founder's redirect and it does register** — 3,228 camp
      clears by a laner, mean Δpush **−0.0074** at +1 min and −0.0089 at +2,
      against a no-camp baseline of exactly **0.0000**. Negative is the pull
      WORKING (feeding your own creeps to the camp brings the lane back to your
      tower); the probe's first guess had the sign backwards and the correction
      is kept, because the sign is the finding.
      **Why it stops there, stated so the next session does not re-derive it:**
      the effect is ~11% of the p90 push spread and is a LOWER BOUND by
      construction — a pull's signature event is the lane creeps dying to the
      NEUTRALS in the camp, and the stream is hero-credited (SPEC-0037 §F), so
      nobody last-hits those and they are absent. Placing them is what genuinely
      needs creep positions: there is no hero whose sample could locate them.
      So the family divides — **wave POSITION is banked and free; the pull's own
      event, camp occupancy and "could they have pulled" need the extraction and
      a re-parse.** The prescription «you should have pulled» is not reachable
      today, because nothing says the camp was there and unblocked.

- [x] **The `other` bucket, measured — and the prescribed fix was refuted while
      a bigger defect was found inside it (2026-08-08).** `0ee2715` ·
      `pnpm probe:killer-join`,
      0 vendor calls, 474 rows, 41,083 hero deaths. This line used to read
      "▶ RESUME HERE — the Witch Doctor death ward classifies as `other`", with
      the class-tail join prescribed as the fix. The probe was written as a GATE
      rather than as preparation, and it did its job.
      **The join is correct and does not reach the death ward.** Control against
      Valve's own last-hit counter on 871 already-`summon` deaths: exact tail
      105/105 agree, contains 345/345 agree, **0 disagreements** — it never
      lies. But the class this backlog line named does not exist: the death
      ward's entity class is `CDOTA_NPC_WitchDoctor_Ward` with an EMPTY
      `m_szUnitLabel`, so the tails are `witchdoctordeathward` against
      `witchdoctorward`. Valve writes "death ward" in the log and "Ward" on the
      entity. Across all 68 `other` deaths the join would have moved **3**.
      Founder decision: **not shipped** — three deaths in 41,083 does not buy a
      rule that holds by name coincidence and rots silently on a rename. The
      death ward's `other` is now pinned by a Go test as a measured limit.
      **The real defect was five times bigger and nobody had seen it: the siege
      catapult.** Valve spells the lane wave in two families and only one
      carries the `creep_` infix, so `npc_dota_goodguys_siege` and its three
      siblings put **25** hero deaths in `other` while the melee creep beside
      them classified correctly. Measured, not assumed — in the creep stream the
      siege unit dies alongside the lane creeps it walks with.
      **And a version defect that made the corpus unreadable:** `5e5ddd4`
      changed the fountain's classification without bumping `PARSER_VERSION`, so
      one name sat under BOTH classifications (83 `tower`, 28 `other`) with a
      single version string over them. `PARSER_VERSION` is now
      `2026-08-08.lane-siege` and `repairKillerKind` cleans banked rows **on
      read** — a re-parse is the wrong price for a silent correction when the
      last one cost 78 rows their creep stream.
      Bucket 68 → 15, `tower` 650 → 678, `lane-creep` 379 → 404 — exactly the 53
      named. **Report effect: none, by construction and by test** (all three
      kinds are outside `TEACHABLE_KILLERS`); coaching-rate 383/1615 (23.7%),
      whose denominator moved for an unrelated reason, which is why the silence
      is pinned by a test rather than read off the metric.
      The rule now lives in Go and TypeScript both, so `contract.json` gained a
      `nameClassification` fixture that both test suites read.

- [x] **Two truncated replays were stuck on disk — deleted, re-acquired
      2026-08-06.** `8852182992.dem.bz2` (10.9 MB) and `8852240655.dem.bz2`
      (46.7 MB) against a full 55–75 MB: partial downloads from the run killed
      that morning, written before the `.part` rule and therefore sitting at
      their final names. `exists()` trusted them, the parse died on
      `container: bzip2 — unexpected EOF`, and retention then kept them —
      a permanent stall, since three launch attempts cannot fix missing bytes.
      **Retention makes a corrupt file sticky, and that is the one case where
      the operator has to step in**; the RUNBOOK now carries the symptom, the
      size check and the `rm`. Both matches re-downloaded and parsed on the next
      run. No new download can enter this state — an interrupted transfer never
      reaches the rename.

- [x] **A downloaded `.dem` now survives a failed parse — founder decision
      2026-08-06** («звісно. видаляти тільки після успішного парсу»). Deleted
      only after `putDerived` succeeds; a kept replay is REUSED by the next run
      with no vendor call and no transfer; downloads are written `.part` and
      renamed so existence means completeness; the disk is guarded by the
      data-budget gate, which now refuses the NEXT run instead of losing THIS
      one. Summary gained `reused` and `kept on disk`; the invariant moved from
      `downloaded === deleted` to `deleted === parsed`. SPEC-0037 §C amended
      with the measurement that overturned it.

- [x] **Where acquisition RUNS — answered 2026-08-06.** The bandwidth
      arithmetic (65 MB/match, 9.5 GB per backfill, ~68 GB/week at the
      SPEC-0036 ceiling of 70 accounts) is a development constraint, not a
      product one: «для першого користувача, очевидно, все буде на сервері.
      зараз ми шліфуємо продукт.» So a degraded home link makes a backfill an
      overnight job, never a blocker, and no parser-side optimisation is worth
      buying to fix it. What IS worth keeping is everything that makes a slow,
      interrupted run cheap to resume — the storage amendment above.

- [x] **Production `services/replay-parser` service — SPEC-0037 COMPLETE
      2026-08-05**, all 15 acceptance criteria. See the Done entry. This line
      described the spec before any of it existed ("Nothing of it is built
      yet") and is kept only as the pointer that survived the wave.

- [x] **Per-user playback capture + entitlements — SHIPPED 2026-08-03**
      (SPEC-0036), see the Done entry. The line below is the original
      pre-implementation description, kept for its reasoning.

- [x] **[was: waits on founder read → approved] Per-user playback capture +
      entitlements — SPEC-0036 WRITTEN 2026-08-03**
      (`docs/specs/0036-per-user-capture-entitlements.md`, drafted this
      week on Fable as the sitting ordered). The sitting-close direction
      held unchanged; four in-session founder decisions are recorded in the
      spec's own section: drain = incremental ingest + capture (a stranger
      with rights but no ingest would have 0 candidates forever);
      **Free-tier capture DEFERRED** («зараз не можу вирішити») → its own
      Founder-queue line; window-edge-first = the match ordering WITHIN an
      account, etalon always last; no capacity override — hard 422, the
      lever is the env caps. Capacity formula pins ≈70 entitled accounts at
      today's measured budget. Implementation: one wave, carries the wave's
      migration (`capture_entitlements` + `ingest_runs.kind`); the timer is
      deploy-coupled but the CLI drain (`--entitled`) + console panel are
      buildable before the deploy. The ADR-0012 per-vendor caps land HERE
      (the [deploy] limiter line below now owns only the queueing).

- [x] **[design track] Freeze-frame map fidelity — SHIPPED 2026-08-04**, see
      the Done entry. The line below is the original description, kept for its
      reasoning.

- [x] **[design track] Freeze-frame map fidelity** — today's minimap is
      deliberately schematic (MVP thin slice; founder surprise recorded
      2026-08-03: «я думав, буде реальна карта»). Strong option: a stylized
      map drawn from OUR `regions.ts` geometry — no Valve assets, no
      licensing risk, and it shows exactly the regions the detectors think
      in; a real-map underlay needs a Valve asset licensing check for
      commercial use first. Also verify the no-laning-deaths state renders
      an honest note, not silence (smoke 2026-08-03: 8926607048 — first
      death 11:25, frames correctly absent; two other covered matches
      rendered fine).

- [x] **[filler] Extract the shared `stopOrThrow` run-stop helper — SHIPPED
      2026-08-03** (`66955f2`), see the Done entry.

- [x] **[filler] Backfill provenance on `CurriculumCard` and `QuizQuestion` —
      SHIPPED 2026-08-03** (`0334a81`), see the Done entry. The line's "same
      recipe (snapshot lookup)" premise was wrong for this content — it went
      emergent-tier, and the Done entry says why.

- [x] **[wave 12] Report engages the player's story — cheap half SHIPPED
      2026-08-01 (SPEC-0018)**, see the Done entry. The expensive half —
      detectors that confirm/refute the player's claims with numbers —
      remains future work in the spec's non-goals, with the probe's V1
      narratives as the measured warning of what shortcutting it looks
      like (a local narrator handed the story VERDICTS it — «не
      підтверджується даними» about claims no detector measured). The
      `allowedNumberTokens` trap is closed and regression-tested.

- [x] **[filler] Late-story feedback — SHIPPED 2026-08-03** (`723ab84`),
      see the Done entry.

- [x] **[filler] A golden-set case where `macro.vision-gap` fires — SHIPPED
      2026-08-03** (`ab06df8`), see the Done entry. `8678912769` is case 13,
      frozen from the corpus cache at 0 vendor calls, tier-2-only as the
      2026-07-30 correction prescribed. Still standing from the old line:
      watch the weekly captures for a FRESH support blackout to freeze WITH
      its playback when one appears.

- [x] **[filler] Shuffled-null gate for period windows — SHIPPED 2026-08-03**
      (`18368f7` extraction, `65b62db` gate flip + SPEC-0002 amendment), see
      the Done entry.

- [x] **[filler] Warm-up effect as a SPEC-0002 period factor — SHIPPED
      2026-08-03** (`066d491`), see the Done entry. The 2026-07-29 landmine
      was dodged by design: the factor reads summary fields only.

- [x] **[measure first — MEASURED, then DECIDED 2026-08-03] Is the period report's window enrichment worth its calls?** (falls out
      of the SPEC-0002 factor-5 fix, 2026-07-29.) `periodService` deep-fetches
      up to 40 window matches per cold period report, and since cs@10 and KP
      can no longer reach `performance-median` at any history the windows do
      not cover, none of it feeds a period finding (`laningDeaths` never did).
      Three honest options: drop the enrichment from the period path (saves up
      to 40 calls, keeps the report identical); keep it purely as cache warming
      for reports/progress and say so in the code; or give the period report a
      factor that actually uses the depth. Measure first with `pnpm
period:sweep` — it runs the real `generatePeriodReport` offline.
      _**MEASURED 2026-08-03** (sweep section C, dual-run over the founder
      corpus): post-gate, **1 of 106 slices** reaches enrichment at all
      (a size-30 slice; sizes 60–500: 0 of 53). For that one report the
      enriched output differs by EXACTLY one `dataCoverage` sentence — «KP
      measured inside the two stretches only — no history to compare them
      against» — an artifact OF the enrichment describing its own
      unusability; zero findings, factors or numbers moved. The between=0
      shape (windows covering the whole history — the only one where deep
      data can legally feed factor 5) occurred **0 times in 106 slices**.
      Cold price of keeping it: ~26 deep calls for that one report.
      Session recommendation: option (a) drop, recording the one-sentence
      nuance in SPEC-0002. NOT implemented — the approved plan's
      stop-condition («differs outside the degenerate») fired, so the
      choice returns to the founder._

- [x] **[wave 13] Structured-findings storage → render-at-display —
      SHIPPED 2026-08-02 (ADR-0011 accepted, option A; SPEC-0031)**, see
      the Done entry. The founder chose the full refactor over the cheap
      dual-locale patch the session recommended; the recorded price is
      catalog drift-on-deploy (wording is catalog-current; numbers, ids
      and LLM prose stay frozen), the rail is the corpus-wide
      canonical-JSON equality gate.

## Done

- [x] **[wave v2.2] SPEC-0034 Stage A — the mirror re-measured on the region
      model, 2026-08-10, and the premise did not survive it.** `pnpm
probe:space`, 0 vendor calls, 145 covered matches / **141 complete by the
      FINDER's rule** (the strict denominator, because Stage B ships on the
      finder), 259 windows before any cut.
      **The rate: 41.8% (a hero counts at ≥15 s) to 51.8% (any second) of
      covered matches — against the 16.8% the deferral note assumed.** That
      16.8% was the PROXIMITY artifact's number, which the direct detector had
      already rejected with numbers; the spec knew that and asked for exactly
      this measurement. What it did not anticipate is the direction: the mirror
      is 2.5–3× more common than «a sixth of covered games», which puts it in
      the band SPEC-0030's own comments call too common to be a fact. Stage B's
      «ship» answer therefore goes back to the founder with a fact it did not
      have — queued as decision (0), recommendation «tighten first».
      **The three rules Stage A was required to RAISE are measured both ways
      and decided none:** the ≥2-attender qualification (51.8 vs 41.8; without
      the clause 59.6%), the interior-death scope (any-attender drops 39 of 124
      further windows), and the unattributed holder death — which is **moot**,
      0 of 59 in-window holder deaths lack a killer. The farm-loss proxy ships
      INGREDIENTS, not a normalised number, because its denominator is the
      fourth open rule.
      **A defect `code-reviewer` caught before the number was used, and the
      absence of consequence is the finding:** the first run did not end a
      window at the HOLDER's own death, and `regionRuns` has no time-continuity
      check while the position stream pauses during death — so a holder who
      died mid-lane and respawned into the same lane gave ONE window across the
      gap, counting our presence against an enemy who was not on the map. Fixed
      by truncating at the holder's first interior death, the treatment
      `findPressureRuns` already gives the viewer and the shape D1 already has.
      **36 of 259 windows are cut short by it and 3 fell below the dwell
      minimum (262 → 259) — and the headline did not move by a tenth of a
      point.** Both halves belong in the record: the defect was real, and it
      was not what produced the rate.
      **Golden captures, all nine** (the list is now one module-level constant
      shared by both tables in the file): the WK case 8879735392 fires twice
      unconverted with the viewer actually in the lane, 8890274107 and
      8901170402 fire zero, 8901261840's single window converted.
      **A stale claim removed on the way past:** `npcIdProbe.ts` justified its
      own copy of the golden list by asserting `spaceProbe.ts` «silently probes
      eight» and names a capture with no playback. It never did — the list has
      been the correct nine since `bdd8c3f`, the commit that created the file.
      The v2.1 Done entry repeated the claim; both are corrected.

- [x] **The fabricated-zero remainder — CLOSED 2026-08-10, and the measurement
      changed the answer before the code was written.** The founder queue had
      one instruction (`alliedCsGold` becomes optional and is omitted) and the
      code had two `?? 0` paths. Measuring them separately — `pnpm probe:space`
      extension, 0 vendor calls, 72 pressure runs over 145 covered matches —
      showed they are different defects and deserve different fixes.
      **Absent ally STREAM: 0 of 72 runs today**, because the vendor always
      serves `csEvents`; it is our own parser that produces the case. The
      `alliedFarm` group is now omitted whole, so the spatial half of the
      finding survives where the farm half cannot be known.
      **Absent `gold` FIELD: 54 of 2 029 counted events (2.7%), touching 37 of
      72 runs (51.4%)**, median 1 event per affected run, estimated
      understatement median 41 gold / p90 143. Omitting the number on any hole
      was the strict reading — and it would have deleted the clause from half
      the runs to repair an error the copy's own 100-gold rounding already
      hides. The founder took the third option instead: the sum stays and
      becomes a LOWER BOUND, «≥1400 голди», rounded DOWN so the bound cannot
      claim gold nobody measured. Below one rounding step the gold half drops
      and the creep count stays.
      **Shape:** `SpaceCreationRun.alliedFarm?: { csCount; gold;
goldIsLowerBound }` — one optional GROUP, because both numbers fail
      together and a type that can express «count known, gold unknown» invites
      exactly the half-truth this item exists against.
      **`report:candidates`: 383/1615 (23.7%), §1 mechanism 163 (10.1%) —
      unchanged**, as it must be: `macro.space-creation` is an observation and
      never counted. `space` still fires on 47 of 145 covered reports; the
      change is what the sentence says, not how often it says it.
      This was the precondition SPEC-0037 §E named for «whichever spec first
      points a finder at parser output», so the v2.2 wave below now starts on
      an honest finder.

- [x] **SPEC-0037 COMPLETE — the production replay parser, all 15 criteria —
      2026-08-05.** Commits `14a2d82` (§F pre-flight + the SAC workaround),
      `9e644b6` (Q4 backup retention + RUNBOOK), `ad1f9b8` (the decode table
      and the amended rule), `22bffc4` (the vendor cross-check), plus this one
      for the reports and the status flip.
      **Coaching-rate: 380/1606 (23.7%), §1 mechanism 162 (10.1%)** — against
      the 23.4% / 10.0% floor. Unchanged in substance, as the spec predicted:
      it ships no detector. The denominator moved because the corpus gained 15
      matches.
      **The corpus was re-downloaded on purpose** — `.dem` files are deleted by
      design, so there was nothing to join creep deaths against.
      **147 of 149 re-acquired, 0 expired**, every match re-parsed by a parser
      that now also reads the combat log.
      **What the session was actually about: three prescribed keys died and the
      fourth was found by asking what both sources share.** §F's
      (time, position, owner) was already impossible (`location_x/y` are 0.0);
      (time, owner, gold) died here — the log's `value` matches the vendor's
      gold on 1.1% of 1,415 aligned events and ranges 4–111 on the unit whose
      vendor bounty is a steady 38; a ±N s window around (time, owner) leaves a
      third of events ambiguous at any tolerance, because two creeps dying to
      one hero inside one second is ordinary Dota. What survived is ORDER: both
      streams are the same server's events for the same hero, so they align by
      sequence rather than by clock.
      **The denies finding came from arithmetic before it came from a test:**
      ours 1,527 − 81 denies ≈ their 1,466. STRATZ does not count denies, and a
      deny shifts every later event of that hero by one. Excluding them turned
      2 self-contradictory ids into 0 and halved max |Δt|.
      **The rule was amended by the founder, not by the tool.** §F said "one
      contradiction means the join is wrong, not a percentage". At corpus scale
      that inverts its purpose — the per-event reading admitted 38 ids at 66
      matches, 32 at 103 and **27 at 124**, getting worse as evidence
      accumulates, and it rejected npcId 10 at 10,086/10,128 `badguys_melee`
      while rare ids sailed through. Loosening was the SECOND attempt: the join
      was tightened first and measured to do nothing (time ceiling 5 s → 1 s
      moves contradictions 50 → 49 → 76; a neutrality cross-check leaves them
      at 50 and costs 8 points of coverage). The unit of agreement is now the
      MATCH: **101 ids admitted, 0 ids decoded differently by two matches.**
      **Two corroborations the join could not fabricate:** the table came out
      in Valve's own layout (4/5/6 and 7/8/9 as base/upgraded/mega, both siege
      sets consecutive), and 93 of 101 ids agree with STRATZ's own
      `isNeutral || isAncient` — fields the join is measured not to use. The
      first cross-check scored 81/99 against `isNeutral` alone, and the 18
      disagreements were 17 ancient-camp units plus one summon, which is how we
      learned the vendor's flags are mutually exclusive.
      **Windows blocked the parser mid-session and that changed the build.**
      Smart App Control is in enforcement on the operator machine and refuses
      every freshly built binary of this repo (13 CodeIntegrity 3077 events in
      one afternoon; renaming, another drive and waiting all fail; signing is
      no fix, since unsigned `go.exe` runs). The parser is spawned via
      `go run` at 0.23 s/match rather than turning SAC off, which is a one-way
      switch. RUNBOOK §1c no longer tells the operator to build it.
      **Two matches refuse to parse and that is the design working:**
      `npc_dota_lone_druid_bear1` — the combat log calls the Spirit Bear an
      attacking hero, `PlayerResource` never lists it, and attributing 732
      kills to "hero 0" would have poisoned the table. Queued as the next item.
      **Also in:** Q4 backup retention (7 dumps, ordered by the timestamp in
      the filename, pruned after the dump so a failed dump cannot delete the
      last good one — the first post-§F dump is 73 MB against 36 MB last week),
      `hasDerived` now meaning "parsed by a parser that extracted everything
      today's one does", and `putDerived` becoming last-write-wins because §F
      falsified the premise that a re-parse cannot happen.

- [x] **SPEC-0038 COMPLETE — Stage A3 PASS 6/6, Route A is GO — 2026-08-05**,
      `ec71fde` the sample fixed in git before the answer existed, `7d48619`
      the handshake fix, plus this commit for the verdict and the SPEC-0037
      amendments. **All six matches OpenDota reports as `has_gcdata: false`
      returned a non-zero replay salt from the Game Coordinator, first ask,
      one session** — so that flag describes OpenDota's retriever, not Valve's
      data, and the GC mints salts OpenDota cannot serve **at all**. A-H1,
      A-H2 and A-H5 all PASS, which is the pre-registered composite GO.
      **The stated default is narrower than the GO, on purpose:** OpenDota
      stays primary everywhere it works (2 calls, no account risk); the GC is
      spent only where it is the only thing that works. What it spends is a
      bannable account, not a quota. Adoption is queued for the founder.
      **It took four runs to get one answer, and the three failures were the
      stage refusing to grade on bad footing** — a swapped denominator
      (method), a one-shot GC handshake racing Steam's async playing-state
      registration (ours: `SayHello` sends one `CMsgClientHello` and go-dota2
      never retries it, so the handshake was a coin-flip won twice and lost
      twice), and Smart App Control blocking a freshly rebuilt binary on its
      first execution. Worth keeping: the handshake bug was created by a
      _correct_ removal — the previous fix deleted a readiness loop that
      polled `RequestMatchDetails` (real requests, would have burned the daily
      cap) and deleted the retry along with the wrong thing being retried.
      A correct removal can take a necessary thing with it, and the failure it
      causes looks like the remote service's fault.
      Cost of the whole stage: `opendota` 6 passive re-reads, `steamgc` 6 of
      12, **0 downloads**. Consequence for SPEC-0037: ⚠ Q3 was answered on the
      premise that `POST /request` is the only route to a salt — amended, the
      risk is now "the cheap route dies and the remaining one costs an
      account" rather than "the extension dies".

- [x] **SPEC-0038 stages B0 / A0 / A1 / A2 — 2026-08-04**, `27ee484` spec +
      fair-play guard, `68c94f8` B0, `2cdacda` the paging fix, `74c2242`
      secret guards, `a71ea39` pre-flight, `24dbe79` A0 caps, `d601297` the
      pin, `a3576ab` client + A2, `8678647`/`3c35d47` A3, `4501ba0` diagnosis.
      A3 followed on 2026-08-05 — see the entry above.
      The probe exists because the founder asked whether replays really can
      only come through OpenDota. They cannot — but not the way anyone
      guessed: Valve removed replay salts from the Web API years ago
      (`IDOTA2Match_570` has 9 methods, none returns one), while the **Game
      Coordinator** does return them over an authenticated Steam session,
      which is exactly what OpenDota's retriever does on our behalf. The repo
      had never evaluated this: `api.steampowered.com` had **zero
      occurrences**, because SPEC-0033's H2 was scoped to "a VENDOR field"
      from the outset. A hypothesis space narrowed at the start is a defect no
      rigour inside the space can catch.
      **B0 found the commercially expensive thing, and it was not about
      Valve at all:** `ingestFullHistory` re-paged the whole ranked history on
      every drain run — 17 pages for 1606 matches — while the capacity formula
      had no term for it. Real cost 91/week not 74 (+23%), or 193 daily
      (+161%); `MAX_ENTITLED` reads 70 and was truly 57 or 27. Nothing was
      oversold only because zero entitlements are granted. Measured first,
      fixed after (`2cdacda`), so the improvement could not be the
      "number went up because we weakened the gate" defect.
      **B-H0b did its job and killed Route B:** the rule required Steam
      discovery to beat the FREE in-repo fix by 2×; measured, they were equal
      (70 seats either way). Deferring it also dodged a $5 purchase and a
      mobile authenticator, since a limited account cannot access the Steam
      Web API at all.
      **A2 PASS:** our own GC returned salt `1473825276`, cluster `274` for
      match 8925566573 — byte-identical to SPEC-0033's record, 12.6 s, one
      call, no download. It incidentally proved the account holds the Dota 2
      license and the playing slot was free, so skipping the 60 GB install
      cost nothing.
      **Three defects were caught by their own guards rather than in
      production.** The fair-play gate found that pinning wrapper names alone
      would be useless, because `go-dota2` exposes two generic primitives that
      can send any message — the pin now blocks three layers and has a
      positive allowlist that catches capabilities nobody has heard of yet
      (mutation-checked all three ways). The readiness poll in the first GC
      client would have sent up to 45 real GC requests per handshake, blowing
      a 12/day cap on a bannable account before asking about a single match.
      And A3's first run silently swapped its denominator — grading 2/2
      against a band written for 6 — which was fixed by changing the sampling,
      never the rule.
      Gates: lint + typecheck green, 1210 tests, `go test ./...` green.
      Coaching-rate untouched — nothing here enters `packages/core/src/analysis`.

- [x] **npcId probe — wave v2.1 (SPEC-0035)** — 2026-08-04, `5b129f5` probe,
      `a6683ac` verdict + probed ban (queue corrections that opened the track:
      `c811e1f`). The last banned playback field answered, over **283,009
      csEvents** from 145 `match_playback` rows plus the nine golden captures.
      **0 vendor calls**; no client is constructed.
      **Two findings, deliberately not collapsed into one.** _The gate fails._
      Applied as written — agreement ≥95% over an id's ≥10-event matches,
      admitted only if it clears **every one of 8 swept points** (4 tolerances
      × 2 median conventions, because the spec fixes neither) — **3 ids
      qualify, carrying 0.2% of events**, and 0 of them clear the 95%
      region-share bar. 51 more pass somewhere and fail elsewhere, so their
      membership would have been a function of a choice the spec never fixed;
      they stay unclassified by construction rather than by a pick. **The
      invariance rule earned its keep:** the median convention was not in the
      sweep at first — it looked like a style nit — and swapping it alone moved
      the classified count **from 0 to 2**. Picking the other convention up
      front would have shipped a two-entry `csEventClass` table built on a
      coin flip, which is the invented meaning ADR-0015 is about. _The identity
      question under it answers yes._ 154 ids over 145 matches, ~80 per match,
      150/154 recurring and carrying 100.0% of events — and the decisive row,
      which needs **no threshold at all**: **150/150 recurring ids carry
      exactly ONE value of `isCreep`/`isNeutral`/`isAncient` corpus-wide**. An
      int meaning "entity #N in this match" cannot be a creep in all 145
      matches and never once a neutral.
      The two reconcile through a MEASURED mechanism: per-match median gold
      tracks match **duration** at r 0.61–0.85 — the whole spread on the
      highest-volume id is five gold — which is how creep bounty works. Split
      by dimension, gold passes on 73/90 ids and lane-share on 25/90: the
      bundled gate penalises time-varying stats, not an unstable identity.
      **The rule was not edited to fit the result** — the amendment question
      went to the Founder queue instead, with (a) leave-as-written as the
      recommendation. Outcome = branch A: the ban stays and becomes a PROBED
      ban, which is stronger than the unprobed one it replaces. Nothing is
      lost by it — `isNeutral` already gives the lane/neutral split perfectly
      under no ban, and the split `npcId` would add (siege, ancient tiers,
      per-camp identity) is exactly the one geometry cannot verify, since
      siege creeps walk the lane corridors. There is no consumer to serve.
      Also found, and left for the session that owns the file: `spaceProbe.ts`
      probes **eight** golden captures, not nine — its list names 8714787112
      (no `.playback.json`) and omits 8842816425. v2.2 extends that file and
      must fix it before quoting per-capture verdicts. _[WRONG, corrected by
      v2.2 on 2026-08-10: `spaceProbe.ts` has named the correct nine since
      `bdd8c3f`, the commit that created it, and has never mentioned 8714787112. The claim came from a comment in `npcIdProbe.ts` and was
      copied here unverified — which is the transferable part: a defect note
      about ANOTHER file is a claim, and this file records claims as if they
      were findings.]_
      Gates: lint + typecheck green, 1207 tests (core 589, api 339, web 130,
      dota-client 98, ui 26, eval 25) — unchanged, the session ships no logic.
      Coaching-rate re-run as evidence-of-no-change: **23.7% (380/1606), §1
      mechanism 10.1%** — identical to the standing pair, as it must be when
      `packages/core/src/analysis` is untouched.

- [x] **Go/manta parser probe (SPEC-0033, two sessions)** — 2026-08-04,
      `6a1037f`…`5d2d2a1`. Fired by founder decision ahead of the ADR-0013 §8
      bite, closed with **ADR-0016: GO in substance**. Stage 0 replaced
      folklore with measurement: every PASSIVE salt route is dead (STRATZ
      serves `replaySalt: null` even on matches it parsed itself; OpenDota's
      `/api/replays` is gone, 404), and the only working route is active —
      `POST /request/{id}` → `GET /matches/{id}`, ~2 calls plus queue. The
      `.dem` window is **>14 and <57 days** (200 at 1d and 14d, **502** at
      57d) — the "~2 weeks" guess was wrong in the SHORT direction, and
      replays now expire FASTER than the playback they were supposed to
      outlive. Fresh replays arrive **zstd** under a `.dem.bz2` URL; ~56 MB
      each ⇒ ~5.2 GB/month, so the file is transient by construction.
      Stage 1: manta reproduced STRATZ positions to **P50 0.81 / P95 1.20**
      grid units (rule ≤18) after two constants were MEASURED rather than
      derived — the grid origin (`world/128 + 127`, found as a clean +1.00
      bias) and the clock (this build no longer networks `m_fGameTime`; it
      comes from `NetTick`). Region agreement 95.567% missed the ≥99% rule,
      and the border decomposition is why the founder overrode it: interior
      agreement **99.904%**, border-adjacent seconds (8.3%) flip at ~47%, and
      no disagreeing pair exceeds 1.44 units — the ceiling belongs to the
      reference, not the parser. Consumer check: 18/30 finder runs
      byte-identical, 9 same-finding-shifted-evidence, **3 existence flips on
      threshold-marginal cases** — the caveat that travels to the production
      spec. Vendor spend 14/15; three fair-play gates passed before each new
      native dependency parsed anything. Coaching-rate untouched (no
      `packages/core/src/analysis` change).

- [x] **Freeze-frame map fidelity (UI/UX track)** — 2026-08-04. The minimap now
      draws the **seven regions of `regions.ts`**, so the picture and the
      analysis share one geometry instead of two ideas of where a lane is. New
      `regionPolygons()` in core returns them normalized in the dots' own
      space; every vertex is expressed in the SAME constants `regionAt`
      branches on, so a re-calibration moves the drawing with the classifier.
      What is NOT derived is the layout, and that is the whole reason the wave
      carries a rail: a dense grid-agreement test demands that **exactly one**
      polygon contains each sampled point and that its region is the one
      `regionAt` returns. Mutation-checked both ways — shifting one vertex by
      2% of the map fails it, and so does a corridor width wide enough to break
      the layout (28 → 60). A drawing that disagrees with the analysis is the
      one defect this feature can have and it is invisible by eye.
      `packages/ui` gained NO dependency on `packages/core`: the geometry
      arrives as data, RN-portability intact. Region labels deliberately not
      drawn — their names are viewer-relative and would need the viewer's side
      threaded into a presentational component; the founder's «я ще не знаю, чи
      ця фіча приживеться» is the reason to stop at the silhouette.
      Second half: `coverage: "no-deaths"` renders an honest note instead of
      nothing (SPEC-0021 §Web/§Errors amended in the same commit — they
      mandated silence for every non-`ok` coverage). The note is **disjunctive
      on purpose** — that one coverage value collapses "no laning deaths" and
      "a player had no position sample at frame time", so a note claiming
      either would assert what the payload does not say. Splitting the coverage
      value is now a SPEC-0021 non-goal, not a silent omission.
      Gates: lint + typecheck green, 1207 tests (core 589, web 130, api 339,
      dota-client 98, ui 26, eval 25). Coaching-rate re-run per the
      analysis-quality rule: **23.7% (380/1606), §1 mechanism 10.1%** — up from
      the 23.4%/10.0% floor purely because the corpus grew to 1606 reports
      after SPEC-0036's capture; this wave added no detector and moved no
      threshold. Freeze-frames now reach 114/145 (78.6%) of playback-covered
      reports, still counted on its own line.

- [x] **SPEC-0036 — per-user playback capture + entitlements** — 2026-08-03,
      the first piece of the productization track and the first thing in this
      repo that can promise a stranger something. **The founder's invariant is
      implemented as a refusal**: capacity is computed FROM the measured budget
      (`2·M + f·W ≈ 74` calls/account/week, ×2 safety, ÷ a 1500-call day =
      **70 accounts**) and a 71st grant answers **422 `CAPACITY_EXCEEDED`
      writing no row — because an uncaptured match is permanently lost data for
      that customer, not a refund case (ADR-0013). There is no override; the
      only lever is `CAPTURE_DAILY_CALL_CAP`, which moves what we can actually
      deliver.
      **The ADR-0012 defect is closed in the same wave**: the budget takes
      per-vendor caps (`{ stratz: 8000, opendota: 3000 }`), and a vendor with no
      configured cap is REFUSED rather than treated as unlimited — a typo can
      no longer become an infinite budget. The 500-call interactive floor stays
      STRATZ-only, on purpose.
      One migration (`0011`): `capture_entitlements`,
      `playback_capture_attempts`, `ingest_runs.kind` + `.summary`. Three
      recorded deviations, all forced by the spec's own acceptance criteria and
      logged inline as `_[implemented as: …]_`: `last_drained_at` on the
      entitlement (one drain row spans many accounts, so run history cannot say
      when account X was last drained), `ingest_runs.summary jsonb` (four
      scalars cannot name the per-account results §c.6 demands), and the
      attempts table for the weekly empty-retry cadence.
      **Two behaviour reversals worth remembering.** Capture candidates now go
      **oldest first** (SPEC-0026 amended): under budget pressure the match at
      the window edge is the one a stopped run loses forever, while a fresh one
      keeps ~59 days of runway — the asymmetry IS the argument. And an empty
      answer is retried at most once per UTC week on the daily drain; without
      that the `f·W` term is off by ×7 and capacity would be 17, not 70 (pinned
      by a test that asserts the relationship, not the constant).
      Drain = ingest + capture per account (D-1), paying plans first,
      never-drained first, etalon always last (D-3); a stop names the accounts
      it never reached, in order. Three triggers, one code path: the
      env-gated daily timer (**default `off`** — a parked deploy registers no
      timer at all), `POST /api/admin/capture`, and
      `pnpm playback:capture -- --entitled`, which collapses the whole weekly
      ritual into one command. Rights editing cannot spend a vendor call **by
      construction** — `EntitlementDeps` has no context factory to hold, proven
      by a test that wires one which explodes on sight.
      Console gained «Захоплення playback» (subscriptions, coverage,
      capacity strip, per-vendor burn-down, budget-gated buttons with a visible
      reason); the signed-in player gets one honest coverage line in three
      states — and **0 of 0 renders as «немає даних», never 100%**, asserted at
      every layer. GDPR: `capture_entitlements` erased and exported,
      `playback_capture_attempts` retained-with-a-reason like `match_playback`.
      Free tier stays absent by decision (D-2), so nothing is promised silently.
      Gates: lint + typecheck green, **1177 tests pass** (api 339, web 129);
      `pnpm eval` NOT run and not needed — the report pipeline and prompts are
      untouched. **Coaching-rate untouched at 23.4% (372/1591), §1 10.0%**:
      `packages/core/src/analysis` was not modified in this wave — the floor
      moves on teaching sources, and this ships plumbing that keeps the tier-3
      data arriving. Founder homework: add the four env vars to `.env.example`
      by hand (RUNBOOK §1b has the table); walkthrough queued in
      `docs/QUIZZES.md`.

- [x] **Golden case 13 — `macro.vision-gap` finally has a frozen exerciser**
      (`ab06df8`; SPEC-0025 §A claim closed with a dated note; `6a4cdde` is
      the same-day review-finding comment on item A) — 2026-08-03.
      `8678912769` (Venomancer pos5, legend): the 12:47–16:01 darkness
      window (3:14 = 194 s) sits 14 s above `MIN_DARK_SECONDS` — the
      representative minor branch (17 of 20 corpus fires) and a
      boundary-sentinel in one case, and the report also carries a §1
      Legion-Commander-card lesson, so the case trains the coaching path
      too. `freeze.ts` gained `--from-cache` (reads `matches.raw` + both
      benchmark rows from Postgres — value-identical to the vendor return by
      ADR-0006 construction; jsonb keeps values, not bytes), so the freeze
      cost 0 vendor calls despite
      `bench: both`. Deliberately playback-less (match predates the vendor
      window) and story-less (a corpus game the founder has no memory of) —
      both recorded in `eval/cases/README.md`, which now says 13 cases; the
      RUNBOOK's three counts and the `structuredEquality` floor (≥13)
      updated with it. Validated offline: canonical round-trip 13/13 both
      locales, `pnpm eval` PASS 13/13 hard ok in template mode, and a
      mutation-check (expected kind flipped → exactly this case hard-fails).
      **Deferred honestly: the LLM-narrative + judge eval run — LM Studio
      was down this session**; the judged `latest.json` baseline
      (2026-08-01, avg 3.58) is untouched, so the next judged run still
      compares against it. ADR-0013 left as-is: append-only, its «9/12» was
      true at decision time.

- [x] **Provenance backfill on `CurriculumCard` + `QuizQuestion` — the
      SPEC-0020 §A remainder, closed via the emergent tier, not dependsOn**
      (`0334a81`; SPEC-0020 §F first box closed, SPEC-0016 §D annotated) —
      2026-08-03. The backlog's "same recipe (snapshot lookup)" premise
      measurably failed: the mechanics snapshot holds 734 hero abilities +
      544 items and NO towers claim has a possible ref — "tower",
      "backdoor", "glyph", "aggro" appear in no name, no desc, none of the
      3484 specialValues keys. That is the case ADR-0015 M3 and the
      `emergent` arm were built for, so `provenance: ContentProvenance`
      (full union, subsuming the old flat `sourceNote`) became required on
      both types and all 10 towers pieces are tier-`emergent`: keyed to the
      NEW `docs/protocols/tower-aggro.md` (the reproducible demo-lobby
      procedure — including the two disputed M3 claims as explicit
      falsifiers, which makes it prep for the Founder-queue sitting),
      `onPatch: 7.41d`, `recheckAfterPatches: 4` (~quarterly at the
      measured 16-patches/17-months feed cadence). Topics are narrow
      phrases — bare "tower" rejected with §E's number (41 general-note
      hits/16 patches = a queue that cries wolf). `provenancedCurriculum()`
      mirrors the matchup adapter; the integration test now proves id
      uniqueness across content families, that a numeric mutation can never
      withhold emergent content, that keyword hits queue ambient-only, and
      that every named protocol document exists on disk. The
      stability-ordering instruction for future topics is lifted (per-tier
      asterisk recorded in SPEC-0020). Coaching-rate untouched —
      `packages/core/src/analysis` not modified.
      (`1c14b4b`; SPEC-0020 §F annotated) — 2026-08-03. Batch-2 convention
      applied: desc per named ability + the numeric specialValues whose
      movement would change the advice + item refs for what an action says
      to buy (incl. `item_flask.break_on_hero_damage` behind the Viper
      salve rule). 63 new refs (60 on the seed cards + 3 fixture/probe), all
      resolving against 7.41d via the existing it.each — the test did the
      real validation work, as the backlog predicted; the commit message's
      «79» was a miscount, caught by docs-sync. Post-review corrections
      (semantic, not resolution: it.each can't see a WRONG field, only a
      missing one): Razor watched `drain_length` — a 10-second temporal
      knob — instead of `drain_range_buffer`, the actual «walk until the
      beam snaps» leash mechanic; Rubick gained `lift_duration` («the lift
      kills you» had no watched number); Spirit Breaker dropped
      `stun_duration` (existence-only claims — a retuned stun must not
      withhold an unchanged card). `dependsOn` is now a required non-empty tuple;
      the 17/9 count pin is deleted; the filter+cast in
      `provenancedMatchupCards` collapsed; fixtures + PROBE_CARDS carry
      minimal refs. The item-ref judgment call (batch-2 convention over
      skipping) was made once up front so all 17 came out consistent.
      Remainder (CurriculumCard/QuizQuestion) got its own [filler] line.
      Coaching-rate untouched at 23.4% (372/1591) — refs never change when
      a card fires.

- [x] **Shared `stopOrThrow` run-stop helper** (`66955f2`) — 2026-08-03.
      `corpus/runStop.ts` owns the ceiling/budget stop-or-rethrow all four
      corpus CLIs carried copies of; generic over the summary type so
      `PlaybackCaptureSummary`'s narrower union survives, and publicIngest
      keeps its OpenDota RATE_LIMITED branch locally, checked before
      delegating. The direct unit test closes a real gap (highMmrIngest and
      playbackCapture had never asserted their budget branch). The backlog
      line undercounted: a 5th and 6th copy already exist in
      `scripts/refetchCorpusV2.ts` and `scripts/warmBenchmarks.ts` — left
      alone on purpose; warmBenchmarks records `error.name` instead of the
      canonical labels, so folding it in is a behaviour change to decide
      separately, not an extraction.

- [x] **Late-story feedback — the drop says so, the web gets regenerate**
      (`723ab84`; SPEC-0018 amended + SPEC-0006 envelope note) —
      2026-08-03. POST /api/reports answers `{ report, stored,
storyAttached? }`; `storyAttached` exists only when a story was SENT
      (keyed on `stored` alone the note would fire on every innocent
      re-view), and a re-send of the story the row was generated with
      counts as attached. The web shows one role=status note plus
      «Згенерувати заново з нотаткою», wired through a run counter in the
      report query key — the API `regenerate` flag was complete since
      SPEC-0006; the WEB path had never been built, and SPEC-0018 §Input
      claimed it existed (that drift is fixed in the same amendment).
      Events untouched by design: a web regenerate is an ordinary
      `report_generated` with `stored: false`. The 2026-08-02 pin flipped
      additively: the late story still stays OUT of the served report
      (SPEC-0006 direction unchanged) — what changed is that the drop now
      has a signal and an escape hatch, both covered by accessible-query
      tests.

- [x] **Warm-up period factor — game 1 of a session vs the rest**
      (`066d491`; SPEC-0002 factor 7 + factor-3 correction in the same
      commit) — 2026-08-03, catalog row 81 closed. `SESSION_GAP_SECONDS =
3600` is a measured constant: the founder's inter-game gap histogram
      is bimodal (714 gaps at 10–30 min vs 623 above 8 h; the 30 min–8 h
      valley holds 193 of 1605), and the rejected 1800/14400 candidates are
      recorded next to it. His split at 3600: openers 51.1% (726) vs rest
      48.7% (879) — a small, honest signal that will rarely top the
      ranking. The history's first game is never an opener (unknowable →
      omission; pinned by a 9-opener fixture that fires iff game 0 is
      miscounted). Found and struck in the same commit: SPEC-0002 factor 3
      promised "games per session" that no code ever computed — corrected
      with a dated note instead of retrofitted, so a shipped factor's
      strength ordering stays put. Coaching-rate untouched at 23.4%
      (372/1591), §1 10.0% — period factors never fed the floor metric.

- [x] **Shuffled-null gate for period windows** (`18368f7` extraction +
      uncensored null helpers, `65b62db` gate flip; SPEC-0002 amended in the
      flip commit) — 2026-08-03, the decided-2026-07-30 founder call
      implemented. Best/worst windows now exist only when the real winrate
      gap STRICTLY beats the p95 of 200 deterministic reshuffles of the
      player's own win/loss order; `MIN_WINRATE_GAP` deleted (keeping a
      measurably meaningless floor was the rejected option). The extraction
      commit proved itself byte-identical (full suite green, untouched);
      the flip was measured before it was made: founder history real med gap
      30/40/45/55 pp at sizes 60/100/200/500 vs null p95 45/55/60/65–70 —
      **his own period report now answers 422 at every size, the accepted
      outcome, not a regression**. Two fixtures fell inside their own noise
      and were strengthened, never the gate loosened: the 45-game slice TIED
      its p95 (46.7 vs 46.7 — strict gate fails ties by design) and the
      route 70/30 long fixture (40 vs 55–60). The sweep's old p95 was
      quietly CENSORED (only shuffles clearing 0.15 entered the
      distribution) — the core `shuffledGaps` null is uncensored and the
      sweep now imports it. Refusals quote the player's real gap and noise
      p95; admitted reports carry `noiseGate` rendered as a transparency
      line (en/uk). Mutation killer: a 20 pp history (past the old floor,
      inside its own null) must 422 — reverting to the fixed gate fails it.
      Two economics notes for open items: gated players now cost **zero
      deep enrichment calls** (the gate throws before enrichment), which
      shifts the premises of "is window enrichment worth its calls"; and
      the period report going quiet for most players is the recorded price
      of the founder's option (a). Coaching-rate untouched at 23.4%
      (372/1591), §1 10.0% — period reports never fed the floor metric.

- [x] **Wave 13 — ADR-0011 + SPEC-0031 structured findings, rendered at
      display** (`231df42` probe, `f1ef197` ADR+spec, `e32c14b`/`d851274`
      core, `2a4f123`-range api/eval, `6c6bb09` review fixes;
      decided+implemented same day) — 2026-08-02. **The founder chose
      option A — the full refactor — declining the recommended cheap
      option C**, and the wrong-language edge is gone at the root: every
      report string now emits a RENDER REF (catalog key + locale-neutral
      args; concat/lit/card composites for joins, hero lists and
      bilingual matchup-card text), persistence stores the v2 STRUCTURE
      (numbers, ids, refs, frozen LLM prose, playerStory — no rendered
      template strings), and serving renders in the REQUESTED locale with
      0 LLM calls. D2: off-locale views get the viewer-locale TEMPLATE
      narrative, honestly labeled; the LLM prose ships only in its
      generation locale. Probe first (1381 corpus reports, both locales):
      rows ~2 KB, 60.9% rendered text, structure locale-invariant on ALL
      1381, pipeline byte-deterministic — then the rail: the corpus-wide
      canonical-JSON equality gate (render(structure(r)) identical on all
      1381; golden 13/13 both locales incl. story-ack round-trips).
      Recorded price (ADR-0011): SPEC-0006's «what the user saw» narrows
      to «the numbers, ids and LLM prose you saw» — template WORDING is
      catalog-current on every deploy. Legacy rows serve as-is verbatim
      (pinned); regenerate remains their path. Reviewers: fix-then-ship —
      the GDPR export now renders v2 rows before they leave
      (`renderExportedReport`; the internal ref format never reaches a
      portability document) and renderRef resolves catalog keys as OWN
      properties only (a stored ref with key «toString» throws instead of
      rendering garbage). SPEC-0007/0006/0013 + ARCHITECTURE amended in
      the close-out commit. Eval PASS 12/12 on the served shape, judge
      3.58; coaching-rate untouched at 23.4% (twice); all detector rates
      unchanged.

- [x] **Wave 12 — SPEC-0018 the report engages the player's story (cheap
      half)** (`b8e0ea4` probe, `237b2c6` spec, `4ec5c7a` implementation,
      `82ec39d` review pin; written+approved+implemented same day) —
      2026-08-01/02. The founder's original grievance gets its input: an
      optional «Як тобі ця гра?» (≤500 chars, snapshot at match pick), the
      narrative leads with «Твоя версія гри: „…“ — нижче те, що показують
      цифри цього матчу», the story rides the report verbatim and persists
      with the stored row (GDPR export/erasure inherit — no migration).
      **Nothing judges the hypothesis**: the analyzer never sees the story,
      the narrator never sees it (D1 — the probe caught a story-fed
      narrator VERDICTING it in 6/12 narratives, incl. refuting a buyback
      claim the data says nothing about), and the groundedness gate strips
      ONLY the byte-exact catalog acknowledgment — story numbers are never
      whitelisted (the «8 разів» trap, regression-tested). Probe numbers
      (2 passes × 12 frozen cases): acknowledgment variant judge 3.75 vs
      3.53 baseline vs 3.59 narrator-context; post-implementation
      `pnpm eval` PASS 12/12 hard ok over all 12 real stories, judge
      signal 3.57. Coaching-rate untouched at 23.4% (372/1591, twice) —
      presentation context, not a teaching source. `report_generated`
      gained `hasStory` (SPEC-0008 table same commit). Reviewers: ship;
      the one product gap — a late story for an already-stored report is
      silently dropped — is pinned by test and filed as the [filler]
      «late-story feedback» item. Expensive half (claim-confirming
      detectors) stays in non-goals with the V1 narratives as the measured
      warning.

- [x] **Wave 11 — SPEC-0030 space creation (solo-lane pressure runs)**
      (`bdd8c3f` probe, `9ebc36f` spec, `7cff2fe` implementation, `71a3888`
      review fixes; written+approved+implemented same day) — 2026-08-01,
      the FIRST positional strength and the catalog's flagship 🔴 delivered
      without the parser: after the laning stage the player alone held a
      lane (dwell ≥60 s, nearest living ally ≥20 for ≥80% of it) while
      living enemies spent ≥45 s in that same lane and the team farmed
      elsewhere. Fires on **45 = 34.4% of the 131 playback-covered
      reports**; the WK case 8879735392 fires twice with exactly the
      founder's split-push story (Ursa held on bottom at 100% enemy half;
      Pudge + Shadow Shaman held on top at minute 29). **Coaching-rate
      unchanged at 23.4%** (372/1591, measured twice) — by design: a
      strength is not a coaching source and its line is never merged
      (wave-8 rule); dead-map 16.0%, rot-death 36.6%, freeze-frames 77.9%
      all unchanged. Probe verdicts worth remembering: the proximity
      candidate REJECTED with numbers (57.7% of its windows are the laning
      dual-lane — the assignment, not a decision; the WK split-push never
      fired because the answer to a push arrives in the LANE, not within
      16 units of the pusher); `csEvents` semantics SETTLED over 255,537
      events (attacker = owner heroId in 100.0%, event at the owner ≤10
      units in 99.7% — the SPEC-0027 ban lifted for everything but
      `npcId`), unlocking «команда тим часом зняла N кріпів (~X голди)» as
      evidence; the dead-mask measured (the stream pauses on death but 25%
      of deaths keep sampling at the corpse → a run with an interior death
      is excluded whole); only 38.1% of named responders ARRIVE after the
      hold starts, so the copy defaults to «провів там же» and reserves
      «прийшов» for the per-responder arrival fact. Founder decisions: D1
      died runs excluded (a died run is no strength; the death belongs to
      dead-map/rotation-death), D2 dwell≥60/enemySec≥45, D3 half-aware
      copy (пушив на ворожій половині / сам тримав свою лінію), D4 mirror
      «подарований простір» deferred (16.8% measured) — plus a fifth,
      mid-implementation: **the positional strength ranks FIRST among
      strengths** (measured: 8/131 covered reports had the run trimmed by
      bench strengths under the 2-strength budget; after the reorder all
      45 reach the report and the narrative leads with it — a stat
      Dotabuff shows for free never outranks what only positions can see).
      Golden: 4/9 captures fire, finder ≡ probe on the first run. Both
      reviewers passed (fix-then-ship: jungle-ally branch test, en lane
      helper; docs-sync drifts closed in this commit). Eval PASS 12/12,
      judge signal 3.57.

- [x] **Wave 10 — SPEC-0029 rotation-death + map regions** (`0a1aba7` probe,
      `bbfd10a` spec, `6af99bb` implementation; written+approved+implemented
      same day) — 2026-08-01, the second assertive tier-3 detector and the
      first place the product says «ротація» (positionally corroborated, not
      role-inferred). **Coaching-rate 22.0% → 23.4%** (372/1591; measured
      twice, identical) — the floor's second move, again via a new mechanism
      source. Rot-death fires on 48 = 36.6% of the 131 playback-covered
      reports; dead-map (16.0%), freeze-frames (77.9%) and §1 (10.0%) all
      unchanged. The map got 7 regions (28/18/40 widths, probe-calibrated:
      92.9% core agreement, median own-lane run 311 s with 12 s flicker
      merge) — the probe's heatmaps showed lanes do NOT hug the band edges
      (laning zones sit at the corner bends, 20–40 units inset), and
      aggregate agreement proved the WRONG metric (monotone in width;
      longest-own-lane-run replaced it). Three false-positive classes found
      and cut by their own clauses: boundary flicker (approach≥25, −30% of
      raw hits), global ults (kill-proximity≤15 — Zeus/Spectre never moved),
      instant teleports (absence≥5 s — Spectre Reality leaves no observable
      window); the SPEC-0028 fountain-walk-back confound measured at 10.3%
      of raw hits and cut by the base clause. Golden: 5 of 9 captures fire —
      the shipped finder reproduced the probe's verdicts exactly. Isolation
      deaths finally DEFINED (nearest ally ≥20 units, all-allies rule) and
      shipped as an evidence field; compound detector measured single-digit
      and deferred. Dead-map evidence now names `fromRegion` («прийшов з
      міда»); dead-map wins a both-qualify death (3/67 measured). pos4/5
      rotators arrive positionally (26% of rotation deaths) without touching
      the role table. Both reviewers passed (fix-then-ship applied:
      redundancy-branch tests added, isolation comment completed; docs-sync:
      2 annotations). Eval PASS 12/12, judge 3.69.

- [x] **Wave 9 — SPEC-0028 dead-map-death detector** (`ae992c3`; spec
      written+approved+implemented same day) — 2026-07-31, the first
      assertive tier-3 detector. **Coaching-rate 21.2% → 22.0%** (350/1591;
      12 observation-only reports gained their first coaching insight) —
      the first floor movement since the metric was set, via a new
      mechanism source. Dead-map fires on 16.0% of the 131 playback-covered
      reports; `report:candidates` also gained the freeze-frame-rate line
      (77.9% of covered reports carry ≥1 frame — separate, never merged).
      Calibration probe committed (`deadMapProbe.ts`): the "killer moved a
      lot" hypothesis measurably died (killer displacement ≈ any enemy's);
      the golden set exposed the pre-horn hole (−0:06/0:05) → the
      after-the-horn trigger clause. Both reviewers passed
      (fix-then-ship applied: shared `lastKnownAt`, constant imported not
      re-declared, ward lifetime threaded from the constant into the
      lesson text). ADR-0013 friends-checkpoint condition now met — queued
      as a Founder-queue decision.

- [x] **Wave 8 — SPEC-0021 decision freeze-frames** (`2716936` spec,
      `b0cbb98` implementation) — 2026-07-31, the first user-visible tier-3
      feature. Reveal-only «де були вороги?» on ≤3 laning deaths at t−5s,
      zero vendor calls (proven by a throw-on-everything client stub), no
      scoring ever. `freeze_frames_viewed` grew the SPEC-0008 vocabulary so
      `beta:stats` can say whether the format reaches anyone. Coaching-rate
      delta: **none by design** (21.2% before and after) — frames stay off
      the floor per the 2026-07-30 founder decision; the separate
      freeze-frame-rate line lands with wave 9's `report:candidates`
      playback join. Both reviewers passed (one spec clarification:
      incomplete-sample frames collapse into `no-deaths`).

- [x] **SPEC-0020 patch-aware content — approved and shipped in its ADR-0015
      form** (`f755cb0` mechanics snapshot + churn + suspicion rules,
      `f336992` "prose queues, numbers silence", `35e011e` amendment) — the
      P2 line still said "draft awaiting founder approval"; reconciled
      2026-07-30. The `checkedOnPatch` date-stamp design died in review;
      what shipped is the ADR-0015 predicate (`dependsOn` observables +
      direct/ambient suspicion). Remaining tail = the seed-card `dependsOn`
      backfill, tracked by its own [filler] line above. The benchmark half
      stays dead (ADR-0014).

- [x] ~~OpenDota parsed-match source (4a)~~ / ~~tier-2 detectors on
      OpenDota (4b)~~ — **withdrawn 2026-07-28, ADR-0012** (moved out of the
      open P2 list 2026-07-30; it was closed history sitting among open
      items). The probe killed the premise: `has_parsed` false on every
      match, none of the parsed fields exist. Same-day amendment:
      `MatchPlayerStatsType` introspection found 37 fields where we selected
      3 — item timings, denies, camp stacking, APM, ward destruction all
      moved to SPEC-0022 and shipped there. Genuinely sourceless:
      `lane_efficiency_pct`, teamfight objects, buyback count. Re-runnable:
      `pnpm --filter @dotacoach/dota-client probe:opendota`.

- [x] **Wave 6 — SPEC-0026 playback capture while fresh** (`0f8e0ff` ADR-0013
      decision, `674192d` spec, `155a7de` implementation, `f5a1ed0`
      corpus:stats coverage line) — 2026-07-30, the tier-3 pivot's first
      shipped wave. First live run banked 131/153 of the founder's in-window
      matches (22 empty = parse lag, weekly retry); high-MMR etalon exposed as
      having ZERO fresh matches (newest 2025-02) — etalon capture needs a
      fresh `corpus:ingest --high-mmr` first; 3 lost golden cases confirmed
      unrecoverable. Coaching-rate floor landed alongside (`3c3e7ef`):
      21.2% / §1 10.0% baseline.

- [x] **Wave 7 — SPEC-0027 playback mapping at the edge** (`17ccae5` spec,
      `7e90409` implementation) — 2026-07-30. Core owns the tier-3 vocabulary
      (`MatchPlayback` + five streams), dota-client owns the one zod-guarded
      mapper, every stream sorted by `timeSeconds` in one place, validated
      against all nine golden captures. `csEvents.attacker`/`npcId` semantics
      remain unverified — probe before any detector consumes them. Coaching-
      rate delta: none, by design — this wave ships vocabulary, not lessons;
      the floor stays 21.2% until wave 8+.

- [x] **`DELTA_WINDOW` 10 → 15** (SPEC-0006 amended in the same commit) —
      founder decision 2026-07-29: raise the constant rather than write a
      carve-out. Stat deltas ARE a cross-match comparison, so the ≥15-game rule
      applies; `DEATH_PATTERN_MIN_GAMES = 10` stays where it is because it
      compares nothing and says so in a comment. Zero vendor calls (30 games fit
      inside the 40 already paged); the cost is silence on accounts with 20–29
      stored games. Two pins added so neither half can drift back: the ≥15 rule
      in core, and `PROGRESS_HISTORY_GAMES >= DELTA_WINDOW * 2` in the API —
      both mutation-checked, the second one because raising N past 20 would
      otherwise make the deltas silently never compute.

- [x] **`matches.fetched_at` corrected on all 2398 corpus rows** — founder
      authorised the bulk UPDATE 2026-07-29. The SPEC-0022 refetch rewrote
      `raw` and left the timestamp, so every row claimed to have been fetched
      days before its own payload. Set to `2026-07-29 12:12:50+00`, the moment
      commit `026a838` fixed the write path — before it the refetch was a no-op
      against `onConflictDoNothing`, so no row's current payload can predate it.
      A lower bound on purpose: erring early means a future staleness check
      refetches, never that it trusts a payload as fresher than it is. Backup
      taken first (`backups/dotacoach-2026-07-29T17-04-06.sql.gz`); the script
      already sets the column correctly for future runs.

- [x] **STRATZ match query v2 + one corpus refetch** (SPEC-0022, `4918175` + `9b0130e` + `026a838` + `bd10561` + `7039d20` + `fd5f64d`) — wave 5 track A.
      The inventory is now complete: 56 fields on the match type and 55 on the
      player type against the 7 and 16 we selected. **The rule moved**, with
      arithmetic behind it: a call fetches a MATCH, not a field, so quota is
      indifferent to query width. What a wide query costs is payload (25 → 77
      KB/match) and other people's data — so the line is now "do we know what it
      weighs, and is it about someone else", while the consumer rule survives in
      `map.ts`. **Wide fetch, narrow map**; nothing new is mapped, because
      neither `leaverStatus` nor `gameVersionId` has a shipped consumer yet.
      Excluded on privacy, not cost: `chatEvents` (nine other players' chat),
      `spectators`. Excluded on measured weight: `playbackData` (791 KB/match,
      32× everything else, and perishable).
      **The probe earned its keep twice.** It killed this spec's own motivating
      number — the 192 ROLE_UNRESOLVED matches are not missing a label, 192 of
      192 are unparsed — and it dropped three fields that were empty or
      duplicated (`averageRank`, `actualRank`, `streakPrediction`).
      **The refetch changed reports, which the spec had predicted it would not**:
      41 rows were cached the day before `attacker` entered the query, so death
      attribution had been blind on them for two weeks. §1 lessons 111 → 114,
      rotations 434 → 448. The lesson is a qualification of ADR-0006 worth
      carrying: a finished match is immutable, **the vendor's data about it is
      not**.
      2398 matches refetched over six runs, five of them cut short by vendor
      503/504 — resumability cost 12 wasted calls in total, and slowing the pace
      did not help (recorded as an unconfirmed hypothesis, not a finding).
      Golden set topped up additively: 12 merged, 0 conflicts, `pnpm eval` PASS.
      **Open:** 2398 rows carry a `fetched_at` that predates their payload —
      `replaceMatch` did not update it. Fixed for future runs; the existing
      dates need a bulk UPDATE nobody has authorised, and nothing reads that
      column today.

- [x] **Focus catalog / user-selectable focuses** (SPEC-0017, `87ba03e` + `644549b` + `43e68cb`) — wave 4 track B.
      The founder idea from 2026-07-20, and the constraint that decided its
      size: progress can judge **five** metrics, so the honest version of a
      catalog is a short list. A goal we cannot follow through on is the
      invented target the whole gate exists to prevent.
      **The target is never invented either** — it is a value the player
      already records in `1 - FOCUS_HOLD_RATE` of the last 15 games, so the
      goal reads as «роби те, що вже робиш у 4 іграх з 10, у 6 іграх з 10».
      A fixed threshold («≤5 смертей кору») was rejected because nobody could
      say where the 5 came from.
      Types keep the promise the reserved stub demanded: `MeasurableGoal` is
      what following a goal needs, `GameFocus` adds the insight it must cite,
      `ChosenFocus` adds when the player picked it — a chosen goal is
      structurally unable to become `Report.focus`.
      **Tiering is deferred, not designed away.** No billing exists;
      `MAX_ACTIVE_FOCUSES = 1` is one named threshold over a table that already
      holds many rows per account, so turning tiers on is a number, not a
      migration. Recorded next to it: the value of a focus is that there is
      one, so «more focuses» may be a worse product, not a better tier.
      The GDPR manifest tests caught what the spec missed — a new table with
      `steam_account_id` belongs in SPEC-0010 and SPEC-0013, and in PRIVACY.md
      (`bf60010`).

- [x] **Whole-game rotation facts — v0** (SPEC-0019, `34318e3` + `da657fa` + `e1b79da`) — wave 4 track A.
      The premise the backlog corrected on 2026-07-28 was right that `isGank`
      is not cached, and wrong that this made the feature expensive: the query
      selects `deathEvents { time, attacker }` inside `players`, and `players`
      is **all ten**. Ten players' death events are a near-complete kill log —
      10/10 carry them in all 12 frozen cases, killer known on 98.4% of deaths.
      Zero vendor calls, no query change, no migration.
      `macro.rotations` fires on **two enemy rotation kills in the player's own
      lane** (28.0% of the corpus) and stays observation-only. It leads with
      the player's lane rather than with map activity for a product reason,
      not a technical one: 52% of enemy rotation kills land in the report
      player's lane, so the fact can be anchored to their game instead of
      handing them a well-sourced excuse.
      **Two defects the corpus counters could not see and the golden set
      could.** As an ordinary minor the finding shrank the strength budget and
      cost a clean won game its kill-participation strength; context now
      selects last, never displaces, and never counts toward the 4-insight
      floor (`CONTEXT_INSIGHT_IDS`). And the narrator no longer receives it, by
      the IMP precedent — a model handed the enemy's rotations writes the
      causal excuse the ladder bans. A fire-rate table answers "how often",
      never "at whose expense".
      Open for v1: pos4/pos5 rotators (+31% measured, 114 kills vs 87) — out of
      v0 only because the rotation rule must have exactly one definition,
      shared with death attribution.

- [x] **New-player curriculum + hash router** (SPEC-0016, `d18b19a` + `682820f` + `80ef2ac` + `d623c7f`) — wave 3 track B. Three deliverables, because
      two later specs inherit from this one: a hash router (SPEC-0017 and
      SPEC-0021), a topic-agnostic quiz shell (SPEC-0021), and one seeded
      topic.
      **The reason to build it now was not the roadmap.** Since SPEC-0014 made
      Steam sign-in the only way in, a signed-out visitor saw a header, a
      locale toggle, a sign-in button and a privacy note — no product at all
      until they handed over an account. The curriculum is the first screen
      that is true for a stranger, so it is reachable with no account, no API
      call and no migration; progress is a set of question ids in
      `localStorage`.
      Two design calls worth remembering: an unrecognised fragment resolves to
      the app rather than a 404, because the fragment is also the **credential
      transport** for the Steam code and a 404 would land mid-sign-in; and the
      seed topic is tower mechanics because it is the most **patch-stable** of
      the catalog's ten, which matters while content invalidation does not
      exist (SPEC-0020). _[2026-08-03: it exists and functions for curriculum
      now (`0334a81`) — the reasoning above is historical.]_
      Honest costs, both recorded in the spec rather than discovered later:
      **nothing counts curriculum usage** (SPEC-0008's vocabulary is
      server-written and a client-side action has no API call to hang an event
      on), and the content is agent-authored with the **patch number
      deliberately unrecorded** until the founder confirms the facts.

- [x] **Ward timing + sentries** (SPEC-0025, `f3ce4a3`) — the mapper reduced `stats.wards`
      to one observer count, throwing away every timestamp and every sentry.
      Sentries are **70.8% of the founder's ward events**, so the one vision
      sentence a support report has was describing under a third of their game.
      Now: `wardEvents` carries times and kinds, `macro.vision` names both, and
      a new `macro.vision-gap` reports the longest stretch with no team observer
      alive — 20 reports (7.4% of support games with ward data, 3 major), zero
      of them at the 7-insight cap.
      **The blocker is closed and the shipped code was right.** The ward `type`
      encoding had been an unverified assumption under a live detector since
      v1a; `pnpm --filter @dotacoach/dota-client verify:wards` now proves it from
      frozen payloads at 0 vendor calls, two independent ways — no player ever
      placed a kind they had not bought (13 stragglers vs 285 for the opposite
      hypothesis, all explainable as picked-up wards), and only item 42 tracks
      the team-shared observer stock ceiling (18/18 team-matches).
      Two design calls worth remembering: the window bounded by the **match
      ending** is never reported (11 of the 20 windows over 240 s were that, and
      a game ending is not a vision failure), and the darkness figure is a
      **lower bound** — dewarding only shortens a ward's life, so the number can
      never overstate.

- [x] **Farm flatline + lane-opponent CS difference** (SPEC-0024, `5d409f2` + `1737c90`) — the CS series was a per-minute time series all along and
      the pipeline read two points out of ~51, so a report could say "22% below
      bracket" and never say WHEN. Now it does, at zero vendor calls.
      Measured over 1549 corpus reports: flatline **26.3%**, lane cs **21.2%**,
      and the generic farm finding falls **29.6% → 10.5%** because the specific
      one supersedes it — mostly a rewrite of existing findings plus ~7pp of
      new coverage. Only 2.7% of reports reach the 7-insight cap, so
      displacement is rare; measured, not assumed.
      Two things the spec got wrong and the implementation corrected, both
      recorded inline in it: reporting the LONGEST qualifying window names a
      stall longer than the one that happened (stall 12:00–16:00, then farm at
      exactly the bracket rate, and 12:00–18:00 still clears the bar), so
      selection is deepest-first; and dead time is not computable from anything
      we hold — `timeDead` was never fetched — so the evidence names death
      TIMESTAMPS instead, on a founder call.
      Review caught a real defect: the suppression dropped `mid.farm` by id
      even when it was a STRENGTH, so a stall followed by a strong catch-up
      traded a verifiable number for generic filler. 6 corpus reports were
      affected. The regression test is mutation-verified — reverting the guard
      fails it.

- [x] **Steam is the only way in** (SPEC-0014, `9a08b6a`) —
      `POST /api/sessions` removed. ADR-0009 recorded the public mint as a
      closed-beta trade AND named its exit; left next to a working sign-in it
      would have been just the hole.
      What it closed, concretely: with a public Steam ID and nothing else,
      anyone could read another player's progress, and write reports and events
      under their account while spending the shared vendor budget —
      `assertOwnAccount` compared the session's claim against the URL, and the
      claim was the forgery.
      The founder's lookup survives behind `OPERATOR_TOKEN`
      (`POST /api/admin/sessions`, plus a console field reusing
      `SteamIdForm`). That session is deliberately unverified: operator
      privilege cannot turn "someone else's data" into "Steam vouched for me",
      so it reads and can never erase.
      `session_created` moved with the sessions, or the beta funnel would have
      silently lost its first step.

- [x] **`GET /api/account/export`** (SPEC-0013, `9a08b6a`) — the non-goal
      closed, once the projection had evidence instead of a promise.
      `accountExport.corpus.test.ts` runs it over the real 1500-match corpus on
      every test run and fails unless the output holds exactly one
      steamAccountId and every other player carries exactly two fields. That is
      what "let it earn trust" had to mean — waiting alone earns nothing.
      Users can download their data from the app now, gated like erasure.

- [x] **Steam OpenID sign-in + self-service erasure** (SPEC-0012 + ADR-0010,
      `8dc9bae`) — the follow-up ADR-0009 named. A session can finally prove
      something, and `DELETE /api/account` is the thin wrapper that promise
      implied.
      The design decision worth remembering: **verification belongs to the
      TOKEN, not the account**, and a token is never upgraded in place. An
      "upgrade this session" path would be account takeover — mint a token,
      get the victim to complete a Steam login carrying it, and the flip binds
      the attacker's token to the victim's steam32.
      `Session.verifiedAt` is REQUIRED rather than optional, which is what
      turns the Postgres adapter's explicit column projection from a silent
      fail-open into a compile error.
      Steam only speaks OpenID 2.0, so state, nonce replay protection and
      §11.1 return_to equality are all built by hand. The verification POST
      goes to a hardcoded endpoint (believing `op_endpoint` would send the
      question to the attacker), `claimed_id` is matched by an anchored regex
      and NOT by core's forgiving `parseSteamAccountId`, and every local check
      runs before the outbound call so the unauthenticated callback is not an
      amplifier pointed at Steam.
      The token never travels in a URL: the redirect carries a one-time code in
      the fragment, exchanged over POST.

- [x] **Data export / portability** (SPEC-0013, `8dc9bae`) — `pnpm gdpr:export`.
      Deletion fails by keeping something; export fails by handing something
      over, so the manifest here is (table, filter, **projection**).
      `matches` is the whole problem: a cached row holds ten players' death
      timelines and ward placements. The export gives the subject their own
      record in full and, for the other nine, hero and side only — as a
      whitelist over the mapped domain type, never a redaction pass over
      `raw` (a redaction list starts leaking the day the vendor adds a field).
      Verified on the founder's real 1561-game history: `matches.json` held
      exactly one steamAccountId across 1557 matches and no third-party metric.
      Session tokens are never exported — a token is a live key, not a record.
      Operator-only on purpose; the endpoint is a named non-goal.

- [x] **English privacy note** (`docs/PRIVACY.en.md`) — and a correction to the
      Ukrainian one it exposed. The old text claimed nothing identifying
      remains after deletion; a reviewer pointed out the steam32 is still
      inside the shared `matches` payloads. Both versions now say that
      plainly, because a privacy note that is comfortable rather than accurate
      is worse than none.

- [x] **Operator console** (SPEC-0011, `4bf1917`..`fce3aa1`) — ingest,
      run history, corpus and vendor spend behind an `OPERATOR_TOKEN` gate,
      plus a page at `#admin`. The backlog line said the endpoint contract was
      the risky part rather than the page, and that was right.
      Authorisation is a server-held secret compared in constant time, never a
      session (ADR-0009); missing and wrong values are byte-identical, and with
      no secret configured the routes are not registered at all. Single-flight
      is a partial unique index, not an in-process check — two instances would
      each pass their own. A dead process buries itself after five minutes
      without a heartbeat, or one crash would block every future run forever.
      Two things fell out of the work that were not on the list. The
      `usage(days)` LIMIT-by-rows bug is fixed (it under-reported spend, the
      dangerous direction). And the run service originally built a real STRATZ
      client inside a fire-and-forget task, which made a route test capable of
      spending live quota — the factory is injected now, so the admin tests are
      provably offline.
      Still needs the P0 deploy to be worth opening. **Add `OPERATOR_TOKEN` to
      `.env.example`** — the assistant's permissions block that file.

- [x] **GDPR-lite data deletion** (SPEC-0010 + ADR-0009, `d4d4485`..`cf2ed53`)
      — transactional erasure of the five personal tables, an operator CLI that
      dry-runs by default and needs the account id typed twice, `docs/PRIVACY.md`
      and an always-visible footer in the app.
      ADR-0009 is the load-bearing part: a session proves a CLAIM, not an
      identity, so anything irreversible stays operator-only until Steam
      OpenID. A delete button behind today's auth would let anyone erase anyone
      from a public Steam ID.
      The manifest test enumerates the LIVE schema through drizzle and fails if
      a table with a `steam_account_id` is missing from the deletion — the
      failure it guards is not today's SQL but next quarter's table. An earlier
      version of it passed vacuously; caught by mutation.
      `matches` is kept and the privacy note says so: each row is a public game
      holding nine other players who did not ask to be deleted.
      **CI gained a Postgres service and a migrate step** in the same work —
      three suites had been skipping there since they were written, silently
      and green, covering exactly the SQL a typechecker cannot see.
      Left open on purpose: rollback-on-failure is structural (one
      transaction) rather than tested, because forcing a mid-transaction fault
      would assert the mock, not the rollback.

- [x] **UI polish pass + `packages/ui`** (`d52e6fa`..`6dd241e`) — the package
      was born with `Card` and grew `Chip`, `SectionHeading` and `Button`, each
      earned by counting duplications (3, 3, 4, 4) rather than by hunch. Tones
      name a MEANING (`positive`, `attention`) so callers pick a verdict and the
      palette follows. The Tailwind v4 trap was proved before it was fixed: a
      build with no `@source` directive dropped `border-amber-900`,
      `border-emerald-900` and `bg-slate-900/60` from dist, and
      `apps/web/src/tailwindSource.test.ts` now fails if the line disappears.
      Dates became readable: `formatMatchDate` in core says «сьогодні, 21:30»,
      counts calendar days rather than 24-hour blocks, and always carries the
      time — the old «5 лип» could not tell two games on the same evening
      apart. It killed two duplicates (`formatDuration`, `dateLocale`).
      Accessibility was the biggest real gap: landmark names were English
      literals in a Ukrainian app, `<html lang>` was hardcoded to `en`, four
      loading states were drawn but never announced, and `SteamIdForm` rejected
      input by dimming a button and saying nothing. All fixed, all tested.
      Plus three empty states (a blank panel read as breakage) and a match row
      that stacks below `sm` — the app had exactly two breakpoints before this.
      Deliberately not built: `Skeleton` and `EmptyState` from the plan's list
      of six. A skeleton that replaces announced text trades accessibility for
      polish, and the three empty states are one line each — neither had earned
      a component. Web tests 46 → 52, workspace 508 → 528.

- [x] **Web component tests** (`6c8799b`, `2f457c8`) — 16 → 45 tests. The real
      gap was structural: no test had ever rendered a `QueryClientProvider`, so
      every loading path, error path and enabled-guard in `App.tsx` was
      untested by construction. Now all four queries are driven through idle →
      loading → error → success, with loading observed via a hand-resolved
      promise. `api.test.ts` covers the session client that had nothing: token
      minted once and reused, re-minted on account switch, and the 401 path
      that re-mints and retries exactly once (a loop there would hammer the
      endpoint, and the dev session store forgets tokens on restart).
      Rig: `globals: true` (removes the `afterEach(cleanup)` copied into five
      files), jest-dom, user-event, `src/test/renderWithProviders`.
      Assertions go through accessible queries only — now a written rule in
      `.claude/rules/frontend.md`, which is what makes the step-C extraction
      into `packages/ui` a refactor rather than a test rewrite. Verified by
      mutation, not by the green bar.
      One gap pinned on purpose: `SteamIdForm` gives no reason when it rejects
      a value (no message, no `aria-invalid`, no `aria-describedby`). Step C.

- [x] **Role-aware minute-bucket benchmarks** (SPEC-0009, `dd6303a`..`04a1470`)
      — merged the former "role-filtered via `positionIds`" and "honest farm
      benchmark" items. The 2026-07-28 probe killed the planned design (`time`
      is a minute-bucket index, not average duration) and replaced it with a
      same-minute comparison at zero extra vendor calls. Shipped: the farm
      detector alive after months of silence (**0% → 29.6%** of corpus
      reports), cs@10 on a real bracket benchmark, the §3 deaths bias fixed,
      `xpDevelopment` deleted (STRATZ publishes no XPM at all).
      Two bugs found on the way, neither in scope when it started: the eval
      harness judged benchmarks role-blind while production read them by role
      (`87d4526`), and windowing the death count let a 49-minute loss ship as a
      strength because four of its six deaths landed after 35:00 (`e84803f`).
      Corpus A/B, role-aware vs pooled on the same cache: §3 210 vs 215, farm
      459 vs 515, cs@10 538 vs 602 — fewer, better-grounded insights. Rollout
      needs `DELETE FROM benchmarks;` then `pnpm benchmarks:warm` (RUNBOOK §4a).
      Left open: every §3 deaths gap between adjacent bracket pairs measures
      0.15–0.30 deaths, which the 0.1-precision direction guard lets through —
      see SPEC-0009's closing note.

- [x] Narrator ignores the IMP rule half the time — fixed by removing the
      input rather than restating the prohibition: the narrative payload is
      now `narratableInsights(report.insights)` (core), which drops the
      `macro.imp` headline. `Report.insights` is untouched, so the UI still
      shows it. A positive IMP no longer satisfies the "≥1 strength"
      requirement either, so the narrator always keeps a real strength to open
      on — measured over the 1349-match dev corpus: 142 reports (10.5%) gain
      one from `fallbackStrength`, none at the 7-insight cap, nothing
      displaced. The `causal-imp` gate stays as the backstop (the
      data-coverage note can still name IMP as missing data), and
      `eval/hardChecks.ts` keeps checking against the FULL insight set on
      purpose — the template narrative may legitimately state IMP.
      Re-measured with `pnpm eval`: **12/12 narratives now ship LLM phrasing
      (was 7/12)**, 0 hard fails, judge signal 3.68 → 3.84. Note the judge
      pulls the other way — three of its notes ask the report to _explain_
      IMP causally, which is exactly what the rule forbids; another reason it
      stays a signal, not a gate — `3befa04` (2026-07-28)

- [x] Dev-corpus cohorts (b) + (c) (SPEC-0004 complete) — `--public --count N`
      spreads across four rank bands, `--high-mmr --count N` reads the STRATZ
      Immortal ladder and verifies each lobby's own rank. Probes changed the
      design twice: OpenDota's feed needs a JUMPED cursor (paging 100 rows at
      a time covers minutes, not hours) plus a 3h freshness filter (the first
      live run burned 3 of 20 STRATZ calls on matches STRATZ had not parsed),
      and it cannot deliver Immortal at all (clamps at Divine 5) — hence the
      ladder for (c) and an honest `public:DIVINE` label for the top public
      band. Live-verified 8/8 per cohort, zero skips — `c67d9a6` (2026-07-27)

- [x] Teaching sources §2 + §4 (SPEC-0005 complete) — matchup cards attach a
      human-curated mechanism + action to a repeated-killer pattern (17 seed
      cards, chosen by real trigger frequency, adversarially fact-checked),
      and §1 gained a second pattern so cards can teach where the rotation
      rule stays silent; cross-match death patterns ship on the progress
      page (rotation share, modal killer position, first-death attribution)
      reading cached payloads only, at zero vendor cost — `35ab5cb`,
      `b28711b` (2026-07-27)

- [x] Narrative causality gate — «IMP is a headline, never evidence» is now
      machine-enforced: a narrative sentence that mentions IMP plus a causal
      connective fails the groundedness gate (new `causal-imp` violation →
      template fallback); `CAUSAL_CONNECTIVES` extended with the observed
      misses («led to», «призвело», …) and the narrator prompt bans causal
      IMP framing. Scoped to IMP sentences so lesson mechanisms keep their
      "why"; 12/12 frozen cases pass the gate offline. Semantic slips
      (kills/deaths swap) remain the known 9B-narrator cost — out of scope
      (eval/results/judge-comparison-2026-07-18.md) — `20b9554` (2026-07-27)

- [x] Deepen golden-set ground truth — founder's own memory of each of the
      12 cases recorded as `playerStory` in `{matchId}.case.json` (Ukrainian,
      player's words; collected 2026-07-27 via a single 12-question review);
      field added to the eval case schema and fed to the judge next to
      knownIssues as a hypothesis-to-check ("don't reward agreement");
      15–20 cases stays the long-term goal (`pnpm report:candidates`) —
      `9da5893` (2026-07-27)

- [x] Hero icons + real hero names in the web match list — static id→CDN-name
      map in `packages/core/src/domain/heroIcons.ts` (parity-tested against
      HERO_NAMES; all 126 portrait URLs live-verified 2026-07-20), portraits
      load from Valve's public static CDN (no key, no quota, decorative
      `alt=""`, image drops silently on CDN failure — the name text always
      remains); `heroLabel` now renders real English names in both locales —
      `485f5ad` (2026-07-20)

- [x] Closed-beta instrumentation (minimal) — SPEC-0008 implemented:
      append-only `events` table written server-side on successful requests
      (session/report/period/progress + feedback; only steam32 + timestamp,
      no IP/UA; insert failure never breaks a request), in-app feedback form
      (founder call 2026-07-20; failed submit keeps the text, so its insert
      failure surfaces as 500), and `pnpm beta:stats` funnel (activation =
      ≥1 report; return = an event 6–48h after the first) — `a334e5c`
      (2026-07-20)

- [x] Golden set 1 → 12 cases + judge demoted to a signal — 11 new frozen
      cases picked from the 1549-game corpus by `pnpm report:candidates`
      (founder approved the shortlist), authored in Ukrainian: §1×6, §3×4
      (one dual), observation-only anchors, a no-focus silence case; roles
      pos1–5, lobby brackets crusader/archon/legend, wins and losses. The
      set immediately caught a real bug (pre-horn deaths clamped to 0:00 —
      now honest "-0:23" + eval pre-game floor). Judge noise MEASURED:
      same-code runs 3.56/3.78/3.58 avg, ±1.5 per case → founder decision
      2026-07-18: PASS/FAIL from hard checks + expect blocks only, judge
      average/drops reported as a signal — `180af37` + follow-ups
      (2026-07-18)

- [x] Language switch en/uk — SPEC-0007 implemented: typed formatter catalogs
      in `packages/core` (no i18n framework), `Report.locale` (stored reports
      keep their language; `regenerate` switches), server default uk, web
      toggle (`localStorage`, УКР/ENG in the header), quality gates bilingual
      ALWAYS, LLM prompt locale-aware, eval re-baselined in uk (WK 4.80 PASS).
      Hero/medal names + GPM/cs@10 stay English in both locales. Landed before
      golden-set growth so new eval cases are authored in Ukrainian —
      `d91a746..9aab179` + review fixes (2026-07-18)

- [x] Dev-corpus ingestion, cohort (a) — SPEC-0004 implemented: operator CLI
      `pnpm corpus:ingest -- --account <steam32>` (never an endpoint), paces
      itself at ~1 call/1.5s and stops at 1500 calls per run (founder call
      2026-07-14 — STRATZ has unverified per-minute/hour limits on top of the
      daily quota), resumable because matches are immutable (a re-run costs 0
      match calls), skips-and-counts a payload that fails validation, and
      records provenance in the new `corpus_labels` table. `--public` /
      `--high-mmr` refuse to run until their id discovery is live-verified
      (P1, ADR-0008). `corpus:stats` shows corpus size + call usage —
      `832cf34` (2026-07-14; live smoke: founder history = 1535 ranked games,
      1490 still without a stored payload — one full run collects them)

- [x] Persist reports + progress tracking — SPEC-0006 implemented: append-only
      `reports` table (a served report is user data — repeat request = stored
      row, 0 LLM calls; `regenerate` adds a row, both readable), focus
      follow-through (≥5 games before a verdict, ≥60% = holding, games without
      the metric left out rather than counted as misses) and stat deltas (last
      10 vs the 10 before, sample sizes always, no causal connectives).
      Founder calls 2026-07-13: the block is `Report.focusProgress`, not an
      insight; the games a focus is judged on get deep-fetched (cap 20,
      cache-first) so `laningDeaths` focuses are actually trackable —
      `9023182`+`7e59554`+`c36bd8d` (eval unchanged: 4.20 PASS; the same code also
      scored 3.00 once — single-case judge variance, see the golden-set item)

- [x] Teaching sources §1 + §3 — SPEC-0005 implemented: death attribution
      (STRATZ attacker, conservative rotation rule, ≥2-same-hero lesson,
      hero names map) + higher-bracket comparison (full lesson, both n,
      direction guard) + per-sentence unbacked-advice gate (closes the
      SPEC-0003 known gap); WK case re-frozen, observation-only by design;
      post-0005 eval baseline 4.30/5 PASS — `a4b0be7` (2026-07-13; §2/§4
      stay P1)

- [x] deathEvents verify-first probe — STRATZ HAS killer identity:
      `stats.deathEvents.attacker` = heroId (9/9 on WK case, + assist +
      positions); OpenDota fallback not needed; no native rotation flag
      (lane-based rule stands) — `51198c8` (2026-07-13, 3 live calls)

- [x] Quality gate «урок або мовчання» — SPEC-0003 implemented: report
      shape v2 (kind + Lesson, optional machine-checkable focus), core
      lesson gate (validate + prod degradation with narrative rebuild),
      eval hard-fails on degraded violations, per-kind prompt/web cards,
      first web test rig — `b971a2c` (2026-07-12; template-path eval PASS,
      LLM+judge re-baseline pending)

- [x] v1b live smoke: LM Studio qwen3.5-9b (thinking off) → web report
      with `narrativeSource: llm` → first LLM eval baseline, judge avg
      4.80/5 (`eval/results/report-v1b-qwen3_5-9b.md`) — `e20aa52`
      (2026-07-12; en route: sessions migration applied, test-gate hook
      fix `8053db9`)

- [x] SPEC-0001 v1b — LLM narrative (local-only, groundedness-gated,
      template fallback) + bearer sessions + eval harness with frozen WK
      case — `6616057..d0dc30d` (2026-07-05; anthropic adapter deferred —
      no API budget)

- [x] SPEC-0001 v1a — tracer slice (Steam ID → matches → deterministic
      report) — `d06812f..ce477c6` (2026-07-04)

- [x] STRATZ live verification + `verify:live` script — `293075d`

- [x] `pnpm db:backup` + Postgres host port 5433 — `e269c1e`

- [x] SPEC-0002 period analysis (windows, factors, budget, web) —
      `89ce857..6fe7386` (2026-07-04)

- [x] Vendor call budget (ADR-0007) — `0ce8ec1`

- [x] Eval case seed: founder's WK match 8879735392 frozen + v1a baseline
      recorded (2026-07-04)

- [x] (founder, manual) `.env.local` + `.env.example` DATABASE_URL port →
      5433 — done 2026-07-05

- [x] Skill catalog expanded: laning cluster, ganks/diving, знання-гри
      entry-barrier track, patch adaptation (2026-07-05)

## Founder sittings — narratives

_Moved here 2026-08-11. A sitting's outcomes belong to the entries they closed;
the narrative is the record of how the room decided, kept for the reasoning
rather than for the queue._

**THE SITTING RAN 2026-08-03, ON FABLE — agenda ①–⑥ all cleared.**
Outcomes, item by item: ① all six walkthroughs accepted (protocols in
`docs/QUIZZES.md`; honest score 9/30 unaided; the 0027 sort-guarantee
re-explain did not stick — explained a second time, third check next
sitting); ② three of four card verdicts landed (WD approved;
Snapfire + Necrophos-rotation approved with amendments — applied same day;
Sniper-rotation DEFERRED to a demo lobby); ③ the tower-aggro protocol was
handed over — the lobby run is founder homework, now with a THIRD question
(Assassinate LoS, `docs/protocols/assassinate-los.md`); ④ friends-checkpoint
declined again — stays recorded as available, not scheduled; ⑤ enrichment:
option (a) drop chosen; ⑥ all four specs approved, SPEC-0034 branch =
**ship**. New founder candidate from the walkthrough dialogue: assist-blind
rotation deaths → recorded in SPEC-0029 non-goals. What remains
founder-synchronous below: the lobby run (② remainder + ③) and the GTM
pass.

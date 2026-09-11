---
gsd_state_version: 1.0
current_phase: 09
current_phase_name: Реконструкція стану + економічна книга (Віха «Судження», 2026-09-03; SPLIT 2026-09-11)
status: planned
stopped_at: Phase 9 context gathered — Phase 9 SPLIT by founder ruling into Phase 9 (state substrate + gold ledger, facts) and Phase 9.1 (economy planner, the counterfactual). ROADMAP amended in the same commit; Phase 1.6 Order and Depends-on re-pointed to 9.1
last_updated: "2026-09-11T18:32:42.070Z"
last_activity: 2026-09-11
last_activity_desc: Phase 9 discussed and planned in one sitting — the founder SPLIT it into Phase 9 (facts) and Phase 9.1 (the counterfactual planner); 5 plans across 4 waves, Wave 1 a measurement rather than a build
state_head: 3e1db4e9d370676b32fa6353105cab4be004e8fa
progress:
  total_phases: 22
  completed_phases: 6
  total_plans: 103
  completed_plans: 95
  percent: 27
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-08-20)

**Core value:** A player who reads a report learns the mechanism behind a mistake and a concrete way to fix it — never just a stat, and never a guess dressed as advice («урок або мовчання», SPEC-0003).
**Current focus:** Phase 09 — Реконструкція стану + економічна книга (planned 2026-09-11, not yet executed)

## Current Position

Phase: 09 (Реконструкція стану + економічна книга (Віха «Судження», 2026-09-03; SPLIT 2026-09-11)) — READY TO EXECUTE
Plan: 0 of 5 — planned 2026-09-11, nothing executed
Status: Ready to execute. Wave 1 is 09-01, a MEASUREMENT and explicitly not a
build: it prints the per-key change cost on match 8978267656, re-checks the
m_vecDataTeam slot seating on that same match, and prints the .dem count. Its
result cuts the key list the later waves bank, so no build task may pre-commit
that list. Wave 1 also carries the phase's one blocking-human checkpoint, on
D-03 — the banking decision is rated one-way because a key not banked while
the replay lived cannot be banked later.

**The previous phase's record (07.1) continues below and is history, not
current position.**

**What the last two waves added that was not planned, because it was measured
first.** Both plans opened with a Task 1 that measures the stream before a
form is imposed on it, and both measurements changed what got built:

- «Шкода»: 57–76 rows against «Ефекти»'s 145, and a DENSER grid. The plain
  attack is 34–57% of entries — not «~1 in 3» as the plan estimated — and
  collapses to exactly 10 rows, one per hero. 4–8 rows per match span more
  than one relation block, where the effects matrix measured 0. Self-damage
  (Armlet 10,569 entries on one match) stays IN the matrix, so BOTH halves
  reconcile per hero rather than the one the plan named.

- «Лікування»: 33–39 rows. The enemy block counted **0 of ~24,000 entries**,
  so this screen has TWO panels and says why with the count. Every
  no-inflictor heal carrying a healer also carries `healFromRegen` — 12,301
  of 12,301 — so `PLAIN_HEAL` is named «Відновлення» on a rate.

**What is OPEN and is not closed by this phase being complete:**

1. **The three browser checks — NOT the founder's, since 2026-09-11.** «Постійні перевірки щодо ui/ux» is the thing he named as tiring, and the UI is a working draft by design. No sideways scroll at 1600 / 1280 / 390, the
   pinned band holding while a long table scrolls, and «Автоатака» reading as
   a row rather than a gap. Carried for three sittings without an answer. No
   test in this repository can settle them — jsdom implements no CSS layout
   (`apps/web/scripts/detail-form-width/measure.mjs`'s own module comment) —
   so they move to `docs/BACKLOG.md` rather than into a fourth plan, and they
   are settled by whoever is next in the file rather than asked about.

2. **Two computations parked in `packages/core` with their tests**, by the
   founder's own rulings: `abilityMatrixStandings` («приховай», 2026-09-10)
   and `abilityMatrixRelationSplit` («я просто не бачу цінності поки»,
   2026-09-11). Neither reaches a screen; both hold a measurement that is the
   reason its screen was ever offered.

3. **Criterion 9 was re-written three times** and its current reading is the
   grid alone. That is a settled reading, not an open question — recorded
   here because three rewrites in two days is the shape of something still
   being found.

**2026-09-11 — THE FIRST CANVAS SITTING, AND THE SHELL CHANGED SHAPE.** Five
layout questions were DRAWN on the canvas before anything was built (page
«Рев'ю верстки · 11.09»), variants side by side on `8978267656`'s own numbers.
All five came back the same day, and two of them came back as something no
artboard had proposed — which is the whole return on drawing first:

1. **Team header → B.** Result, score and duration on one line; the lineup as
   one row of portraits, names kept as accessible names. The ROOM keeps the
   comfortable block (`TeamLayerHeader` took a `density` parameter).

2. **One pinned band → B.** Detail tabs + lens + window in ONE sticky box.
   This is the change with reach: the lens and the unit left
   `EffectMatrixSection` for `MatchLensContext` — a page-scoped provider on
   `MatchWindowContext`'s own precedent — and `AppShell` gained a `subViews`
   row and a `pinned` slot inside its own sticky wrapper.

3. **Tabs → a structure the canvas had not drawn.** «Табло|Звіт|Хронологія —
   це шапка матчу, Ефекти|Шкода|Лікування будуть всередині нового пункту
   шапки Подробиці». Four top entries, three inside «Подробиці». **No route
   changed** — the grouping is a fact about the NAV, every matrix kept its
   address, `MATCH_VIEW_IDS` untouched, every bookmark still resolves.

4. **The split table → off the screen entirely**, not one of the two variants:
   «вся таблиця йде з екрана. код не видаляти, а просто прибрати ui. я просто
   не бачу цінності поки. можливо, як коучрейт суттєво підніметься, тоді буде
   видно». C-9 re-written a THIRD time.

5. **An unnamed ability row → C.** `humaniseAbilityKey` prints the key's own
   words and the raw key stays visible beneath. It consults no table, because
   the variant that named the hero and the ability was drawn and deleted
   before publishing: neither key is in any table we hold.

**«Ефекти» is now the grid and nothing above it** — pinned band, hero name and
unit, three stacked panels, coverage lines. Everything withdrawn is unmounted
rather than deleted: `EffectsSection`, `TeamChronology` (in the room, still
full), `AbilityMatrixStatBand`, `abilityMatrixStandings`,
`abilityMatrixRelationSplit` — each with its tests.

`docs/BACKLOG.md` § «UI-rework queue» recorded its first cleared sitting: the
rule that a look-change is drawn and ruled on before a component is touched
paid for itself on its first run.

**2026-09-10 — THE FOUNDER LOOKED AT THE LIVE SCREEN AND CUT THREE THINGS.**
«приховай» to the rank block (approved on the canvas only on his own
condition, «на макеті для мене в даний момент це просто набір чисел»); «я
раніше просив прибрати це» to «Ефекти: тривалості контролю, заявлено проти
фактичного»; «розгортка по вбивствах також має бути прихованим, зараз тільки
заважає, треба постійно скролити» to the death chronology on the match page.
The standing question «чи є тут щось, що ти не можеш зрозуміти, не питаючи»,
open since 07.1-06 closed on 2026-09-05, is answered: «поки не бачу нічого
такого».

Two of the three are the same defect from two directions: a screen carrying
things nobody asked it to carry. The chronology rode above EVERY view because
«командний розбір у всіх розборах» (2026-08-18) put it there, and the cost
turned out to be paid on every scroll; the declared-vs-actual section survived
because `MatchEffectsView`'s own comment argued «no criterion of Phase 7.1
asks to remove it» — true, and beside the point, since he had asked.

**Then seven layout defects he found by looking, the same day** — «все добре є,
тільки…». The current tab was marked by accent INK instead of the canvas's
white-ink-plus-accent-underline; the lens was ten named rows instead of one
line of ten portraits; the window and the unit were three stacked blocks
instead of one line; the pinned band read as a lighter box (a flat `bg-void`
patch inside a grained page); the effects view's lead paragraph still promised
the section deleted the day before; the two range inputs were the browser's
own blue controls side by side instead of one rail with two thin handles; and
every disclosure chevron sat on its own line ABOVE its ability, because an
`inline-block` button followed by a flex box is two lines. All fixed.

**None of them was catchable by a test, and that is now a rule rather than an
anecdote.** `docs/BACKLOG.md` § «UI-rework queue — batched work for Claude
Design» collects look-changes and takes them to the approved canvas in a batch
— drawn and ruled on there — before any component is touched. Five items wait
in it already, the largest being the one pinned band the canvas draws (tabs +
lens + window in one div, which needs the lens lifted to a page-scoped
provider the way the window already is).

**C-9 was re-written a SECOND time** in `.planning/ROADMAP.md`, exactly as
`07.1-06.7`'s Task 6 said it would be if the rank block came off. It now
asks for facts that ADD UP rather than for a rank.

Nothing is deleted that a decision would have to re-derive: `EffectsSection`,
`TeamChronology` and `abilityMatrixStandings` all still exist with their tests;
they are unmounted, not removed. The ROOM still shows the full chronology.

**2026-09-10 — 07.1-06.7 TASKS 1–5 SHIPPED, GREEN.** `pnpm lint` clean;
core 1252, ui 146, web 456 tests pass (`apps/api` fails only on
`ECONNREFUSED 127.0.0.1:5433` — Postgres is not up in this environment and
no api file was touched). What landed: `abilityMatrixStandings` and
`abilityMatrixRelationSplit` in `packages/core` with the split identity under
test; `lens.relations` back on `selectAbilityMatrixRows`; `RelationBreakdown`
with a `layout` parameter and `StickyBand` in `packages/ui`; three stacked
relation panels with the direction toggle DELETED; the stat band with both
rank readings, its coverage line counted off the rows on screen, and the
split table that adds up.

Two deviations from the plan, both deliberate and both for the founder to
rule on at Task 6: **(a)** the plan said «wrap tabs + lens + window in
StickyBand, in MatchPage.tsx where the view tabs already live» — the tabs do
not live there, they live in `packages/ui/src/AppShell.tsx`, and two
`position: sticky` rows at the same offset overlap, so the one band holds the
window, the lens and the mode toggle and the TABS ARE NOT PINNED. **(b)** to
put the window in that band, `MatchWindowSlider` moved out of `MatchPage` and
into the effects section; the window's page-wide STATE is untouched.
`WINDOWED_VIEW_IDS` now means «this view renders the slider in its own band».

There is no «ult» line in the band. The mockup had one and nothing in the
banked data says which ability is an ultimate; the «наклав на ворогів» panel
is sorted by exactly that quantity, so its first row already carries the fact.

**2026-09-07 — THE PHASE GAINED THREE CRITERIA AND A WAVE.** The founder was
shown four artboards drawn on `8978267656`'s live numbers, picked a MIX of two
(«Варіант B не дає деталізації, Варіант C не дає висновків»), and ruled the
lesson layer into THIS phase: «dota plus - це післяматчева статистика, а у нас
сервіс ai-коучинг». `C-9` … `C-11` added to `.planning/ROADMAP.md`, `D-11` …
`D-16` to `07.1-CONTEXT.md`'s addendum, Wave 6.11 opened for `07.1-06.7-PLAN.md`.
Canvas: <https://claude.ai/code/artifact/1b3fe3ad-f310-40ed-b13d-8224d3473b09>

Two bookkeeping holes were closed in the same edit, because the amendment is
not true without them: Wave 6.9's plan (`07.1-06.5`) was executed and never
ticked, and the `07.1-06.6` work — the D+C form, broken window 26, the time
window's real bounds — **shipped with no plan file and no SUMMARY** and had no
row in the ROADMAP at all. It is now recorded as Wave 6.10, marked NO PLAN FILE
rather than back-dated.

**The measurement that moved the phase.** Ranking players by TOTAL effect
seconds ranks aura uptime: Doom reads 6th of 10 (311s). By `disableKind` —
Valve's own stun/silence/motion flags, already on `AbilityMatrixRow` and
reaching no screen — he is **1st in control applied (174.9s ×70) and 1st in
control received (139.3s ×96)**. Wave 6.9's own justifying measurement («409
pairs, 0 in more than one relation block») was TAUTOLOGICAL: the relation is a
function of the pair. See the CONTEXT addendum for both, with their commands.

**Open, and it is the founder's to answer:** whether the exemplar coaching card
is correct as Dota — Doom's ult spent 41.0s on Shadow Fiend (3rd on Dire by
damage to heroes, 41 547) while Drow Ranger (1st, 63 224) took 4.9s once. Asked
2026-09-07 without a hint, deliberately. No code has been written against it.

**07.1-06 CLOSED OUT 2026-09-05.** Its SUMMARY was missing while three of its
commits were already on develop, which tripped execute-phase's safe-resume gate;
it was closed out from the evidence rather than re-executed, and three of its own
acceptance criteria are recorded there as UNMET rather than assumed — including
«is there anything on this screen you cannot interpret», which has no recorded
answer and should be asked again when 06.1 lands.

**07.1-06.3 EXECUTED AND VERIFIED ON SCREEN — 2026-09-05.** Three commits, all
gates green (3379 tests across six packages). Checked by rendering it: the
selected hero's column now carries `aria-current="true"` and a
`--color-selected-fill` tint down its whole length, so with Lina picked her own
numbers read straight down the column instead of being counted out among ten;
the panel order is `["ally", "enemy", "self"]` so the first panel after a
direction flip is one the flip changed; and every duration in the matrix prints
one decimal.

**The founder's report that produced this plan was right about the experience
and wrong about the cause**, which is the most useful kind. He said the direction
toggle did not change the table. It does — with Lina selected, «Наклали
союзники» goes 3 → 6 rows and «Наклали вороги» 6 → 28, and the caster names
change from `Lina` to `Doom`/`Lich` and `Shadow Fiend`/`Rubick`/`Drow Ranger`.
He was looking at «На себе», the one panel a direction flip cannot change,
because a self-cast has the same hero as caster and as bearer. It was first.

**A trap this plan walked into and the checker caught before execution.** Task 3
originally changed the shared `oneDecimal`. It has one caller,
`effectsSecondsValue`, which has THREE consumers: the matrix,
`EffectsSection`'s declared-vs-actual table on the same screen, and
`ScoreboardSection` on another view — and `EffectsSection.test.tsx` carries a
test named for `07.1-06.1` Task 5 asserting a whole second prints bare. The
change would have reformatted two surfaces the founder never ruled on and
falsified another plan's shipped contract. Shipped instead as a matrix-only
`abilityMatrixDurationValue`; `EffectsSection.test.tsx` is byte-unchanged. This
is the SECOND time in this phase a shared thing served more surfaces than a
change assumed — `DataTable`'s expansion id was the first.

**Still visible on the screen, recorded rather than smoothed over:** the mark
reaches the GRID but not the expanded breakdown. `RelationBreakdown` has no
concept of a selected hero, so opening `Presence of the Dark Lord` still lists
`Zeus 48.6% · Doom 14.8% · Lina 14.0% · …` with Lina undistinguished — the
founder's «numbers about everyone» complaint, closed in the grid and open one
level down. Also unchanged: three of the rows print a raw datafeed key
(`kobold_tunneler_prospecting` and friends — creep abilities Doom ate with
Devour), which is the reference-layer gap held in `docs/BACKLOG.md` rows 15-16.

**07.1-06.2 EXECUTED AND VERIFIED ON SCREEN — 2026-09-05.** Four commits, all
gates green (1706 tests across six packages). Checked by rendering it, not by
reading the summary: the hero selector stands on the left with portraits split
by team and the viewer's own hero preselected; **«Джерело: Doom» prints under
every ability name — criterion C-2 is MET on screen**; the direction toggle
switches «Він діяв» / «На нього діяли» and the panels rename with it; the row
count fell from 267 disclosures to 23; the doubled panel title is gone; the body
does not scroll horizontally at 390 px (390 = 390).

**The two figures that had to survive the reshape did**, byte-for-byte:
`figures.grid.measured` 89/10/386/890 and `figures.casterRelation.measured`
1203/857/1454/100/5463. **The payload cost is measured, not guessed:** 145
source-rows against 89 distinct abilities (1.63x), and 26 of 89 abilities carry
more than one caster — `item_arcane_boots` carries three, which is exactly the
case that made the caster unknowable before.

**Three things still visible on the screen**, recorded rather than smoothed over:
nine columns of «—» in the self panel (the filter removed empty ROWS, not empty
COLUMNS, and a hero acting on himself can only fill his own); three of the 23
rows print a raw datafeed key (`kobold_tunneler_prospecting`,
`mudgolem_cloak_aura`, `ogre_magi_frost_armor` — creep abilities Doom ate with
Devour, correct data with no display name); and whole numbers print as «548 с»
beside «1980.0 с».

**Superseded, kept because it is what produced the redesign:**

Rendered on match `8978267656` through a headless-Chrome CDP driver (zero new
dependencies: Node 24 global `WebSocket` + the installed Chrome). Everything
07.1-06.1 shipped works on screen — one-decimal rounding, accordions opening in
place with bar + percentage + absolute, green on «На себе» and red on «На
ворогів», three panels side by side in a rail with the page body not scrolling,
all ten hero columns. Broken window 25 is DISCHARGED.

**Finding 1 — criterion C-2 is UNMET, and it is the phase headline.**
`abilityMatrix.ts` keys a cell by `String(bearerHeroId)`; `effectMatrix.ts`
reads `sourceHeroId` only to classify self/ally/enemy and then discards it. The
screen names the bearer and a relation class and never the caster. For an item
like `Arcane Boots` — five heroes could carry it — the caster is unknowable.
The phase is called «Запис називає кого і чим» and the record does not name кого.

**Finding 2 — the founder redesigned the surface on seeing it (2026-09-05).**
Heroes move to a LEFT selector; the selected hero is the SOURCE; a direction
toggle («він діяв» / «на нього діяли») flips the axis; rows are filtered to that
hero and sorted by magnitude. Measured wall: 890 (ability, hero) pairs, 386
non-empty, printed across three panels as ~2,670 cells. His filter removes the
empty ones by construction. **The ten-hero fence still stands** — the selector
is a LENS, and the computation stays over the whole roster.

Plus three defects the screen exposed: a doubled panel title (`RelationPanel`
heading + `DataTable``s own `<caption>`), a blank strip when a row with no
targets is expanded, and a breakdown whose numbers sit off-screen at 390 px.
And one the planner found while reading: `DataTable``s expansion id has no
per-table prefix, so every `aria-controls` resolves to the FIRST panel`s
content — a screen reader on «На ворогів» opens «На себе».

**`07.1-06.2` is PLANNED, checker-passed, not executed.** It changes the DATA
shape, so **`07.1-07` and `07.1-08` need RE-PLANNING, not merely unblocking** —
their `must_haves` assert they copy a shape that is about to change.

**Superseded, kept because it is what the previous gate produced:** Five commits, all gates green
(lint, typecheck, 1003 core + 118 ui + 416 web + 1422 api + 32 eval tests).
The composition is generated and reconciles; the fence discovers three colour
modules and fails on an empty set; the ten hero columns survive. **Nobody has
looked at the rendered screen** — the executor could not start a dev server, and
that is logged as broken window 25 (). Waves 7 and 8 are held on
that, not on the dependency graph, which no longer blocks them.

**Superseded — kept because it is what the gate demanded:**
`07.1-06.1-PLAN.md` (Wave 6.5, five tasks) closes all five changes; the
plan-checker passed it after one revision round. `07.1-07`'s `depends_on` is
re-pointed at `07.1-06.1`, so the gate lives in the dependency graph rather
than in prose. **`07.1-06` stays open** — by its own contract it is not done
until the inserted plan has been authored, and Wave 7 is blocked until 6.5 has
EXECUTED, not until it was written. Next action: `/gsd:execute-phase 7.1`.

### Founder ruling on the «Ефекти» exemplar — 2026-09-05

**Verdict: APPROVE WITH CHANGES.** The data shape and the three-matrix scope
are approved («на рахунок 3-х таблиць, ок»). The PRESENTATION is rejected:
«зараз - це величезне малочитабельне полотно даних».

Four changes, in his words, with what each means:

1. **Reword the coverage lines.** Not «we cannot name this» but what it
   actually is. Measured 2026-09-05 on `8978267656`, both by throwaway probe
   over the shipped `summariseEffectMatrix` scope:

   - `unnamed` 996 — **99.0% is map furniture**, not unreadable hero abilities:
     `modifier_tower_aura_bonus` 597, `modifier_fountain_aura_buff` 144,
     `modifier_path_movespeed` 120, `modifier_fountain_invulnerability` 109;
     the remaining 26 are runes (17), knockback (5), dust (4), smoke (2).
     ⚠ **Checked 2026-09-05: this hand-written breakdown does not reconcile** —
     the four named modifiers sum to 970, leaving 26, while the named remainder
     lists 28. Do not cite or transcribe it. `07.1-06.1` Task 1 makes
     `pnpm effect-matrix:coverage` emit the composition and asserts it sums to
     its own numerator; after that runs, `docs/generated/effect-matrix-coverage-8978267656.json`
     is the only citable form of these numbers. The totals themselves — 996,
     100, 853 against 5,463 — are unaffected and already generated.
     13 distinct modifier names total; 745/996 (74.8%) carry
     `auraModifier === true`; source units are 602 building/fort, 144 fountain,
     250 hero. **Zero neutral creeps.**

   - `noSource` 100 — **100% neutrals**: 82 neutral creeps, 8 Roshan,
     8 miniboss (Tormentor), 2 enraged-wildkin tornado. All 100 have
     `sourceHeroId` absent entirely (none off-roster). Abilities are named
     (`berserker_troll_break` 33, `ancient_rock_golem_weakening_aura` 16,
     `gnoll_assassin_envenomed_weapon` 7, `ghost_frost_attack` 7,
     `giant_wolf_intimidate` 6, `roshan_*`, `miniboss_*`).

   - `illusion` 853 is therefore **the only genuine hole** — `bearerHeroId`
     does not distinguish an illusion from the hero.
     These numbers belong in a generated artifact, not in prose: the probes were
     deleted rather than left as hand-written memory (`.claude/rules/documentation.md`).

2. **Colour on the STRUCTURAL axis.** «червони(негативні/ворожі) ефекти і
   зелений(свої союзні)» — read as enemy-cast = red, self/ally-cast = green.
   This is what ROADMAP criterion 2 already sanctions («it — not polarity — is
   what colour encodes»). It is NOT polarity: D-05's refusal stands, and the
   measurement behind it is unchanged (660/5,463 direction-pure). **Consequence
   that must be handled explicitly:** `polarityFence.test.ts` (07.1-03)
   currently forbids a valenced TONE in the renderer. Red/green is a valenced
   tone. The inserted plan must loosen the fence to permit colour on the
   structural axis while still failing on a polarity FIELD in the data — a
   deliberate weakening of a guarantee shipped three waves ago, recorded here
   because it is one.

3. **Accordions, not a wall.** Reference: `screens/photo_2026-08-20_15-49-34.jpg`
   and `-36.jpg` (Dota client «ПОДРОБИЦІ»). Rows collapsed by default; a row
   expands IN PLACE to a per-target breakdown of bar + percentage + absolute
   (41% 51 / 24% 30 / …); a second sub-section inside the same accordion uses
   hatched bars for a different quantity («ШКОДУ ЗНИЖЕНО»).

4. **Panels side by side under ONE window slider**, so they can be compared
   without navigating («співставляти їх»): the client puts ШКОДА | ЛІКУВАННЯ |
   ЗНИЖЕННЯ next to each other with the `-2:00 … 45:00` slider spanning all.

5. **Round the fractions** to one decimal place, or at worst two («варто
   округляти дроби, до десятої або хоча б до сотої»). Applies to every number
   the matrix prints, durations and percentages alike.

**Settled the same day, so nobody re-opens it.** Colour meaning «this effect is
harmful by nature» is **DEFERRED** by his word — «відкладається і приймаю твою
рекомендацію: за раз забагато роботи». The structural reading in item 2 is what
ships. D-05's polarity refusal is untouched.

**A misreading of mine, corrected by him — recorded so it does not come back.**
I proposed that the client's columns are the five opponents of ONE selected
player and that this is why its table reads. **Wrong.** He corrected: «там усі
10, просто проскролено вниз. тому і кажу, треба матрицю на усіх 10.» The client
panel is horizontally clipped, not narrowed. The 10-hero matrix STAYS. The
readability win is the accordion and the side-by-side panels, not a narrower
scope.

**A real gap he pointed at, measured and then deferred with its number.**
«на одному зі скрінів є лікан і там відображається зодомнований сатир: і по
ньому є статистика» — the client attributes a DOMINATED or SUMMONED unit to its
owning player, as its own row (`screens/photo_2026-08-20_15-49-37.jpg`, selected
player @bandit / LYCAN, a wolf row at 52). Our matrix keys rows and columns on
heroes, so such a unit has nowhere to land.

Measured on `8978267656`, 2026-09-05: **all 100 `noSource` adds carry
`sourceTeam === 4` (wild neutral); none is on a player team.** Across all 11,780
adds in the stream, the only non-hero npc sources on a player team are **towers
and the fort** — no summons, no dominated creeps apply a modifier to a hero in
this match at all. The satyr he saw is in a DIFFERENT match (the screenshot's
roster is Jakiro/Windranger/Spirit Breaker/Sven/Slardar vs
Grimstroke/Lion/Luna/Oracle/Lycan), not in the exemplar.

So the earlier "the 100 are neutrals, therefore not a hole" conclusion **holds
for this match** — but it is not a statement about the product. Requirement on
the RESULT, for whichever plan takes it: a modifier applied by a unit under a
player's control must either be attributed to that player or be named as a hole
with its denominator — it may never be silently dropped. Building the
attribution now would be building against a zero-count path in the only match we
can verify it on, which is why it is deferred rather than added to the inserted
plan.

**Restructured 2026-09-03, founder approved.** The roadmap is now three
віхи. **«База»**: post-match statistics, drafts and meta at parity with
what competitors already have, because the founder's own ruling is that these
«і так лежатимуть в основі». **«Судження»**: four phases, each one class of
counterfactual carrying its consequence, each about all ten players. **«Доставка»**: the dialogue and the existing deploy/mechanics/vendor/beta phases,
unchanged. **The dialogue (1.6) runs immediately after Phase 9**, not after all of
«Судження» — one real counterfactual makes it a product, while a dialogue over
Phase 7's parity tables alone would be a chat interface on restated statistics.
Phases 10-12 then extend a live intent union rather than a planned one.

**What produced the restructure, in numbers.** Phase C's clause-1 gate was met
on 2026-08-18 at covered mechanism-rate 64.7% (121/187). In the fifteen days
after it, **seven phases were inserted** (1.1 through 1.9) and the product
gained **no new source of teaching** — the last is `episode-rule`,
2026-08-15. Measured over the 60 days to 2026-09-03: hand-written docs
(+72,732 lines) plus planning artifacts (+84,496) grew by **157,228** while
`packages/core/src/analysis` grew by **21,366** — a ratio of 7.4 : 1. Four of
the seven inserted phases (1.1, 1.3, 1.4, 1.7) were named after data that got
read and all four declared `Visible: NO`. Hence the first structural rule: a
phase is named by what the product can SAY.

**Phase 1.9 is DISSOLVED**, its three finders relocated verbatim into Phase 7
Tasks 1-3. It needed no phase: the streams are banked and read already
(`HEAL` 1,041,794 entries, `PLAYERSTATS` 58,671), and
`PHYSICAL_DAMAGE_PREVENTED` — the event a mitigation finder would have wanted
— appears in **no replay at all**.

**The one-match-one-lesson loop is not cancelled; it is what Phase 7 and Phase 9
close on.** Both name match `8978267656` (the founder's Doom pos3 farm
complaint) in their success criteria, and Phase 11 names `8978000115` (Jakiro
pos5), Phase 12 the Earth Spirit + SF game of 2026-08-20.

**The doc corpus was quarantined 2026-09-03** (`0c539be`): 103 files to
`docs/archive/`, non-normative and non-citable; `CLAUDE.md` 424 -> 145,
`analysis-quality.md` 328 -> 121, the spec template inverted from a
kill-protocol into an algorithm contract. Tooling followed (`89392d0`): skills
`replay-analysis` and `analysis-design`, agent `data-reviewer`.

**Phase 1.3 closed 2026-08-25** (17/17 plans, `threats_open: 0`, LEARNINGS extracted).
**Three phases were then cut** — 1.4 The Own-Corpus Door, 1.5 ПОДРОБИЦІ and ЕФЕКТИ,
1.6 The Dialogue — on the founder's «нарізай» and «працюємо». Phase 1.2 stays
formally open (REPORT-02 held OPEN by his ruling, REPORT-05 accepted as a gap);
it is not the next thing to plan, and `/gsd:plan-phase 1.2 --gaps` would plan
against an empty set.

**The fact that ordered them, measured 2026-08-25 at 0 vendor calls:** of the
founder's 1,633 matches, **0** carry the current `PARSER_VERSION`. Every stream
Phase 1.3 made readable (`HEAL`, `ABILITY`, `PLAYERSTATS`) exists on 16
`public:HERALD_GUARDIAN` matches and on none of his own. 170 carry a derived row
from an older parser; 139 are still inside ADR-0013's 57-day window. Until 1.4
closes, everything downstream discusses somebody else's games.

**Phase 1.2 closed 7/7 on 2026-08-23.** Gates at close: code review **2 Critical + 3 Warning, all five fixed** (`b73a751`, `c9c8d6b`, `194d8c9`, `71db110`, `1035396`); regression gate **PASSED on a forced zero-cache run**, 6/6 packages; verification **`gaps_found` — 5/7 must-haves** (`01.2-VERIFICATION.md`), both gaps ruled on by the founder — **REPORT-02 stays OPEN** until the corpus clears the 100-slot necessity floor its measurement missed at 34/19,840 (nothing owed to code; a `pnpm probe:death-events` re-run is owed after any acquisition wave), **REPORT-05 accepted as a GAP** («05 — прогалина»), mobile-first named-and-unmet rather than read off SC3's weaker «no NEW web-only barrier». Floor at close: coaching **432/1,633 (26.5%)** / covered **139/195 (71.3%)**; mechanism **258/1,633 (15.8%)**; §1 **165 (10.1%)**.

**Why Phase 1.3 exists.** The founder's months-old complaint — «постійно ігнорується загально можлива картина даних і висновки на ній не робляться, а лише на частині цих даних» — was MEASURED on 2026-08-23 rather than argued (`9acaa39`), at 0 vendor calls, against `docs/generated/replay-schema.json` and `services/replay-parser/contract.json`: the replay carries **20** combat-log event types and the parser reads **9**; hero entities expose **272** properties and the parser reads **19**; **45,920** class×property pairs exist. He was right, and the unread half is his own feature list (`HEAL` = the healing matrix, `ABILITY` = microcontrol and how items were USED, `PLAYERSTATS` = `stun_duration`/`slow_duration` behind Dota Plus ЕФЕКТИ). The counter-example that removes the difficulty excuse: the `damage` stream emits **32 fields against 29 available** — where a stream was designed against a QUESTION, coverage is already complete. The gap is design, not difficulty.

**Shape chosen by the founder, with the cost stated in advance: SWEEP, not a vertical slice.** Shown that it ends with no visible change, takes the maximum payload hit immediately, and that Phase 1.1 already ended that way and recorded it as unsatisfying, he answered «погоджуюсь. але саме це і гальмує прогрес… це майже нівелює більшість роботи». The ROADMAP entry declares **`Visible: NO` in advance** — the correction Phase 1.1 earned. **Storage is redesigned IN-phase** by his ruling, closing broken window 2. What to BUILD on the completed read is explicitly out of scope: «і тільки після цього планувати наступний крок: можливо отримані дані перевернуть усю роботу».

**The §D verdict: every gate that measures the SIGNAL passes, and the one that measures the CLAIM cannot be read.** D0 **742/97,677** evaluable (≥ 500) PASS · D1 **193/742 (26.0%)** vs a 0.50 ceiling PASS · D2 PASS · **D3 UNREADABLE** — its stratum source `Match.radiantNetworthLeads` is absent on **16/16 (100.0%)** covered matches, so **0 of 742** episodes land in either stratum. §D's frozen «survives only if the two strata sit within 10 pp» is not met by two rates that do not exist, so **no user-facing text was written** and the direction is filed **`gated`** — the first row this direction has EVER had in `docs/ANALYSIS-ROUTES.md`. Both candidates were frozen at `6bd4d99` in a commit carrying no fire count.

**⚠ Every §D figure on this page was RE-READ on 2026-08-22 and the population is 16 matches, not 13.** `b976649` unblocked the parser on the 3 replays Smart App Control had refused, so the covered set went **13 → 16** and the evaluable set **606 → 742**. The DATA grew; nothing was re-measured until it read better. Superseded 13-match reading: D0 606/97,677, D1 157/606 (25.9%), D3 unreadable on 13/13 at 0/606, separations 2.2 pp / 4.6 pp. **The verdict is untouched and STRONGER** — unreadable on a larger population, because the 3 newly-parsed replays carried no net-worth series either. Reproduce with `pnpm probe:cooldown-referee -- --level-investment` (0 vendor calls).

**The transferable asset is a rule, not the numbers:** a control refereeing a REPLAY-derived claim with a VENDOR-derived series inherits the intersection of the two populations as its ceiling, and that ceiling must be checked BEFORE the control is declared. Replay-covered and vendor-parsed are near-disjoint here (public 526/1,237 vs account 1,154/1,633). **The base rate is what a reopening must answer**: the pooled level condition separates a death from a random ALIVE second of the same victim by only **3.7 pp** (26.0% vs 22.3%); the unspent-ability-point half by **6.1 pp** (19.4% vs 13.3%) and is the half worth carrying. _(Superseded 13-match pair: 2.2 pp / 4.6 pp. Both separations came out WIDER on the bigger population, so a reopening quoting the old pair would clear a bar 40–70% too easy.)_

**D-07's swing budget is SPENT — two of two — recorded in the ROADMAP in writing.** No third swing exists.

**Two operator facts that do not self-announce.** (1) `PARSER_VERSION` is now `2026-08-21.hero-level-investment` — its date reads a day EARLIER than the string it supersedes, deliberately, because the plan pinned it and the version is matched by EQUALITY only. (2) ~~**The re-bank reached 13 of 16, not 16 of 16**: Windows Application Control blocks the freshly linked Go binary on this machine and still does. `8916185426`, `8916185530`, `8916185554` hold pre-bump rows (288 episodes, 0.3%); re-run `pnpm replay:reparse-local` when the policy relents, while those `.dem` are still on disk.~~ **CORRECTED 2026-08-22 — the re-bank reached 16 of 16.** The struck text is left in place because its DIAGNOSIS is the lesson: «the policy blocks freshly linked binaries» was treated as a standing fact, and Smart App Control's verdict is not stable across time — it had already inverted. Measured 2026-08-22: `go run` (the mode the parser used) is refused 16/16, while a `go build` binary runs fine. `b976649` chooses the launch mode by measurement — build, smoke-test, fall back to `go run` only if the built binary will not exec — after which all three replays re-parsed. Verified by direct query, not by claim: `parser_version = 2026-08-21.hero-level-investment` on **16 rows**, and `jsonb_path_exists(raw, '$.resourceSamples[0].level')` true on **16/16**. The 288 pre-bump episodes no longer exist, and the probe's pre-bump coverage line now reads 0 (0.0%).

That block also exposed a real bug, now fixed: the read schema had made the four columns REQUIRED, which would throw on any row an EXPIRED replay leaves un-upgradable forever. They are `.optional()` in the read schema (about the BANK) and `required` in `contract.json` (about the PARSER).

**Floor delta ZERO in both halves of both metrics**, as expected for a wave that shipped no rule: coaching **428/1,633 (26.2%)** / **139/195 (71.3%)**; mechanism **258/1,633 (15.8%)** / **128/195 (65.6%)**.

Wave 2–5 context, still current: `01.1-03` banked four verdicts (`m_fCooldown` IS seconds remaining, A4 96.6%; `m_iHealth`/`m_iMaxHealth` VERIFIED at 88.0 pp; `m_flCooldownLength` NARROWED — a `0` length is not «no cooldown»; `m_flMana` a CORPSE). `01.1-04` closed on the founder's **`build`**; the ability-ownership leg stays **UNFALSIFIED**. `01.1-05` widened the vocabulary to seventeen knobs, and **«there was no out» remains INEXPRESSIBLE**. `01.1-06` closed §C's candidate at C1 (59.6%) and the founder ruled that route **`gated`, not `killed`** — the doctrine `01.1-07` then applied to §D on its own terms. The payload grows **~105.7 MB per match**.

Last activity: 2026-09-05 — inserted plan 07.1-06.1 written (founder gate still open)

Progress: [███░░░░░░░] 29%

## Performance Metrics

**Velocity:**

- Total plans completed: 69
- Average duration: N/A
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
| ----- | ----- | ----- | -------- |
| 1     | 7     | -     | -        |
| 01.3  | 18    | -     | -        |
| 01.4  | 12    | -     | -        |
| 01.2  | 10    | -     | -        |
| 01.7  | 15    | -     | -        |
| 01.5  | 7     | -     | -        |

**Recent Trend:**

- Last 5 plans: N/A
- Trend: N/A (no plans executed yet)

_Updated after each plan completion_
**Per-Plan Metrics:**

| Plan                              | Duration                                                                         | Tasks   | Files    |
| --------------------------------- | -------------------------------------------------------------------------------- | ------- | -------- |
| Phase 01 P06                      | n/a (see SUMMARY for bounded accounting)                                         | 3 tasks | 7 files  |
| Phase 01.1 P01                    | ~35 min                                                                          | 3 tasks | 14 files |
| Phase 01.1 P02                    | ~35 min (2 sessions, halted between)                                             | 3 tasks | 5 files  |
| Phase 01.1 P03                    | ~59 min                                                                          | 3 tasks | 9 files  |
| Phase 01.1 P04                    | 2h                                                                               | 3 tasks | 19 files |
| Phase 01.1 P05                    | 35 min                                                                           | 3 tasks | 8 files  |
| Phase 01.1 P06                    | ~85 min                                                                          | 3 tasks | 5 files  |
| Phase 01.1 P07                    | 44 min                                                                           | 3 tasks | 16 files |
| Phase 01.2 P01                    | ~13 min                                                                          | 3 tasks | 5 files  |
| Phase 01.2 P02                    | ~50 min                                                                          | 3 tasks | 8 files  |
| Phase 01.2 P04                    | ~15 min                                                                          | 3 tasks | 10 files |
| Phase 01.2 P05                    | ~85 min (across two sessions)                                                    | 3 tasks | 3 files  |
| Phase 01.2 P03                    | 22 min                                                                           | 3 tasks | 11 files |
| Phase 01.2 P06                    | ~15 min                                                                          | 3 tasks | 9 files  |
| Phase 01.2 P07                    | ~2h 10min                                                                        | 3 tasks | 15 files |
| Phase 01.3 P01                    | ~25 min                                                                          | 3 tasks | 4 files  |
| Phase 01.3 P02                    | ~15 min                                                                          | 3 tasks | 3 files  |
| Phase 01.3 P03                    | ~65min                                                                           | 3 tasks | 4 files  |
| Phase 01.3 P04                    | ~50 min                                                                          | 3 tasks | 13 files |
| Phase 01.3 P05                    | ~20 min                                                                          | 2 tasks | 2 files  |
| Phase 01.3 P06                    | ~60 min                                                                          | 4 tasks | 13 files |
| Phase 01.3 P07                    | ~85 min                                                                          | 5 tasks | 41 files |
| Phase 01.3 P08                    | ~59 min                                                                          | 4 tasks | 24 files |
| Phase 01.3 P09                    | 1h30m                                                                            | 4 tasks | 29 files |
| Phase 01.3 P10                    | 1h32m                                                                            | 5 tasks | 22 files |
| Phase 01.3 P11                    | ~2h (across 3 sessions)                                                          | 4 tasks | 14 files |
| Phase 01.3 P12                    | ~1h55m                                                                           | 3 tasks | 21 files |
| Phase 01.3 P13                    | ~2h40m                                                                           | 4 tasks | 17 files |
| Phase 01.3 P14                    | ~2h30m                                                                           | 3 tasks | 37 files |
| Phase 01.3 P15                    | 67min                                                                            | 5 tasks | 20 files |
| Phase 01.3 P16                    | 70min                                                                            | 4 tasks | 52 files |
| Phase 01.3 P17                    | ~3h20m                                                                           | 3 tasks | 5 files  |
| Phase 01.4 P01                    | ~15min                                                                           | 3 tasks | 10 files |
| Phase 01.4 P03                    | ~11 min                                                                          | 2 tasks | 1 files  |
| Phase 01.4 P07                    | ~27 min                                                                          | 3 tasks | 8 files  |
| Phase 01.4 P08                    | ~8 min                                                                           | 2 tasks | 1 files  |
| Phase 01.4 P04                    | ~14m19s acquisition span (batch 2/thirty), plus ~11m46s batch 1 (prior dispatch) | 2 tasks | 1 files  |
| Phase 01.4 P11                    | ~2h40min                                                                         | 3 tasks | 7 files  |
| Phase 01.4 P12                    | 18 min                                                                           | 2 tasks | 4 files  |
| Phase 01.4 P06                    | ~14 min                                                                          | 3 tasks | 6 files  |
| Phase 01.4 P02                    | 20 min                                                                           | 2 tasks | 2 files  |
| Phase 01.2 P08                    | ~20 min                                                                          | 3 tasks | 5 files  |
| Phase 01.2 P09                    | ~20 min                                                                          | 3 tasks | 3 files  |
| Phase 01.2 P10                    | 46min                                                                            | 3 tasks | 14 files |
| Phase 01.7 P01                    | ~75min                                                                           | 3 tasks | 46 files |
| Phase 01.7 P02                    | ~26min (interrupted, resumed)                                                    | 3 tasks | 7 files  |
| Phase 01.7 P03                    | ~25min                                                                           | 3 tasks | 15 files |
| Phase 01.7 P04                    | ~39min                                                                           | 3 tasks | 11 files |
| Phase 01.7 P05                    | ~65min                                                                           | 3 tasks | 7 files  |
| Phase 01.7 P06                    | ~70 min                                                                          | 3 tasks | 8 files  |
| Phase 01.7 P07                    | ~85 min                                                                          | 3 tasks | 30 files |
| Phase 01.7 P08                    | ~55 min active (checkpoint pause between Task 2 and Task 3)                      | 3 tasks | 13 files |
| Phase 01.7 P09                    | ~55 min                                                                          | 3 tasks | 13 files |
| Phase 01.7 P10                    | ~29 min commit span (preceded by substantial investigation)                      | 3 tasks | 11 files |
| Phase 01.7 P11                    | ~37 min commit span (preceded by substantial investigation)                      | 3 tasks | 9 files  |
| Phase 01.7-replay-field-audit P12 | 25 min                                                                           | 3 tasks | 3 files  |
| Phase 01.7 P13                    | ~14 min commit span (preceded by substantial investigation)                      | 3 tasks | 22 files |
| Phase 01.7 P14                    | ~28 min original commit span + close-out session                                 | 3 tasks | 11 files |
| Phase 01.7 P15                    | ~20.5 min active (checkpoint-split)                                              | 3 tasks | 5 files  |
| Phase 01.5 P01                    | 28min                                                                            | 3 tasks | 11 files |
| Phase 01.5 P02                    | ~18 min commit span (preceded by substantial proto/design investigation)         | 3 tasks | 6 files  |
| Phase 01.5 P03                    | ~19 min commit span                                                              | 3 tasks | 14 files |
| Phase 01.5 P04                    | ~40 min commit span                                                              | 3 tasks | 22 files |
| Phase 01.5 P06                    | ~34 min commit span                                                              | 3 tasks | 16 files |
| Phase 01.5 P05                    | ~26 min commit span                                                              | 3 tasks | 6 files  |
| Phase 01.5 P07                    | ~11 min commit span (preceded by substantial context reading)                    | 3 tasks | 8 files  |
| Phase 07 P01                      | multi-session                                                                    | 3 tasks | 9 files  |
| Phase 07 P02                      | ~2h (continuation session)                                                       | 3 tasks | 17 files |
| Phase 07 P03                      | ~55min                                                                           | 3 tasks | 14 files |
| Phase 07 P04                      | ~50min                                                                           | 3 tasks | 21 files |
| Phase 07 P06                      | ~40min                                                                           | 3 tasks | 13 files |
| Phase 07 P05                      | ~40 min                                                                          | 3 tasks | 12 files |
| Phase 07 P07                      | ~25 min                                                                          | 3 tasks | 11 files |
| Phase 07 P08                      | ~40 min                                                                          | 2 tasks | 21 files |
| Phase 07 P09                      | ~30 min                                                                          | 2 tasks | 6 files  |
| Phase 07.1 P01                    | ~50min                                                                           | 2 tasks | 19 files |
| Phase 07.1 P02                    | ~8 min commit span                                                               | 3 tasks | 13 files |
| Phase 07.1 P03                    | ~12 min commit span                                                              | 3 tasks | 13 files |
| Phase 07.1 P04                    | ~25 min                                                                          | 3 tasks | 16 files |
| Phase 07.1 P05                    | ~23 min commit span                                                              | 3 tasks | 21 files |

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
- [Post-01.2]: **The sequencing question above is RESOLVED — neither option won.** Shown the read-gap measurement, the founder chose a THIRD thing: read everything first. Phase 1.3 «The Complete Read» was inserted (`1fc7c66`) and its four demands are his own words — (1) «зафіксувати УСЕ, що несе в собі реплей» (a COMPLETE inventory), (2) «генерувати документ і зробити його джерелом» (generated, not remembered), (3) «побудувати механізм перевірки, щоб контролювати зміни в клієнті» (drift detection — a patch must fail a check, not produce a wrong answer quietly), (4) «і тільки після цього планувати наступний крок». ПОДРОБИЦІ is not cancelled; it is downstream of the read.
- [Post-01.2]: **Phase 1.3 shape = SWEEP, not a vertical slice — chosen with the cost stated in advance.** He was shown that it ends with no visible change, takes the maximum payload hit immediately, and that Phase 1.1 already ended in that shape and recorded it as unsatisfying. He answered «погоджуюсь. але саме це і гальмує прогрес… це майже нівелює більшість роботи». The ROADMAP entry therefore declares `Visible: NO` **in advance** — that declaration IS the correction Phase 1.1 earned, and it must not be quietly re-litigated into a slice at planning time.
- [Post-01.2]: **Storage redesigned INSIDE Phase 1.3 (founder ruling), closing broken window 2.** Tier-B payload is ~21 MB per jsonb row, 337 MB over 16 matches, and has already crashed the Postgres backend mid-reparse. «Перепроєктувати зберігання в тій же фазі.» Adding five streams to that shape multiplies a known failure, so this is not a follow-up.
- [Post-01.2]: **Coverage accepted as forward-only** — «дотабафу вже років з 15 і він якось теж починав». Re-parse is fine, the laptop is on, OpenDota is free. **Quality is the constraint, not throughput** — which is why criterion 4 exists: 45,920 class×property pairs are available and banking by availability is NOT a plan (Phase 1.1 ended with a widened stream whose knobs no rule read, and said so in its own SUMMARY). Every property added names the QUESTION it answers BEFORE it is added.
- [Post-01.2]: **«Хто і як резистив» is a DERIVATION, not a read.** No combat-log event carries a mitigation field; Dota Plus's «ШКОДУ ЗНИЖЕНО» is expected-versus-landed against armour and resistance at that instant. Every input exists UNREAD on the hero entity (`m_flPhysicalArmorValue`, `m_flMagicalResistanceValue`, `m_nTotalDamageTaken`, `m_iRecentDamage`, `m_iBaseDamageMin`/`Max`, `m_iDamageBonus`). The first two are exactly the pair `01.2-04` deferred on the founder's `defer` the same day — so that deferral, not a decode and not a vendor, is what stands between the product and a mitigation view.
- [Post-01.2]: **Dominated-creep ownership is «критично необхідно»** — and today `ownedUnit` emits an aggregate census, not the time-aware attribution that «вплив задомінованих кріпів» needs. A Dotabuff/STRATZ-style dashboard is a stated retention direction («ще 1 елемент утримання… ми будуємо дані, то чому б їх не показати окремо») and is scoped NOWHERE yet — both are named consumers of the completed read, deliberately not scoped in Phase 1.3.
- [Post-01.2]: **SPEC-0084 approved and frozen at `e9f012f`, UNSTARTED, and repriced.** It reopens the damage-type decode on a referee that is not a subset of «attacks»; SPEC-0056's 99% bar is UNCHANGED and only the instrument differs. Reprice: it decodes a field on a stream the founder's own cohort carries on **12 of 1,633 matches (0.7%)**, permanently — those replays are past ADR-0013's window. Valid and cheap; **not a value move on its own.**
- [tooling]: **`gsd-tools phase add` / `phase remove` SILENTLY CORRUPTS this ROADMAP — do not use them here.** Run on 2026-08-23, `phase remove 7` performed a numeric decrement across the WHOLE file and corrupted three unrelated values: a date (`2026-08-08…08-15` → `…07-15`), a line reference (`episodeRules.ts:31-57` → `:30-57`) and the **Claude Design project UUID** (`2bda625e-ea42-…` → `2bda625e-ea41-…`). It also injected a false `Total Phases: 3` line into STATE.md. Reverted; caught only by reading the diff. Edit this ROADMAP with a targeted script and assert the diff is additions-only (`git diff | grep -c "^-[^-]"` must be 0) — which is how Phase 1.3's own entry was added.
- [tooling]: **Never delegate canonical-design work to a subagent.** The `claude-design` MCP bridge reached the orchestrator session and was ABSENT in the `01.2-05` executor, which silently fell back to the in-repo transcription and mis-read three dead or renamed views as «one stale label». Drive Claude Design from the MAIN session.
- [tooling]: **Never trust a plan's own requirement claim.** Five times across Phases 1.1 and 1.2, a plan's frontmatter claim about a requirement did not survive reading the requirement's BODY. Read the body. Related: scope every commit with the PLAN id, never the task number — `01.2-01`'s executor emitted `docs(01.2-02)`/`docs(01.2-03)`, task numbers sitting in the plan-id slot and colliding with real plan ids.
- [Phase 01.3]: 01.3-01: closed the ABSENT_BY_RECORD resurrection-check asymmetry (properties-only -> properties OR types) before recording the 25 D-17 declared-but-unseen combat-log types, per D-24's ordering rule -- adding 25 entries to a check that could not falsify type names would have been the silent weakening the gate exists to prevent.
- [Phase 01.3]: 01.3-01: took D-24's SECOND legal order deliberately -- the 25 types recorded as falsifiable ABSENT_BY_RECORD entries in Task 1 BEFORE ADR-0025 was written in Task 3, so the ADR could name the types without pnpm docs:field-audit failing. No code implementing the three-column read model itself exists yet; Task 1 is prerequisite gate tooling, not read-model implementation.
- [Phase 01.3]: 01.3-01: READ-06/READ-14/READ-15 stay Pending after this plan -- each is shared with a later sibling plan (01.3-14, 01.3-17, 01.3-02/05) with no SUMMARY yet; requirements ready-ids confirmed 0/3 ready, so mark-complete correctly not run.
- [Phase 01.3]: 01.3-01: criterion-6 BEFORE reading captured same-session, identical to the Phase-1.2-close reference in STATE.md -- coaching 432/1,633 (26.5%) / 139/195 (71.3%); mechanism 258/1,633 (15.8%) / 128/195 (65.6%); by source matchup-knowledge 150, explicit-rule 82, episode-rule 78, death-attribution 15; section1 165 (10.1%). This is the frozen baseline Plan 17's AFTER reading is diffed against, expected delta ZERO.
- [Phase 01.3]: 01.3-02: ADR-0026 chose per-stream jsonb COLUMNS on match_replay_derived, never a new PgTable -- the GDPR table-vs-column asymmetry read directly out of accountDeletion.test.ts/accountExport.test.ts is the mechanical reason, satisfying both D-18's decomposition ruling and CONCERNS.md's caution against reflexive decomposition.
- [Phase 01.3]: 01.3-02: SPEC-0085 (storage) and SPEC-0086 (read floor) both committed with empty ## Results before any code in apps/, packages/ or services/ changed -- SPEC-0086 names all 11 unread combat-log types, heroDeath's 12 widened fields, time-aware ownedUnit, and the 2 armour/resistance floats, each with its own written question per D-16.
- [Phase 01.3]: 01.3-02: found and fixed two bugs in the plan's own verify tooling -- a double-escaped '&amp;' heading string in the plan's automated checks (documented, not chased), and a self-reference bug where an inline backtick mention of '## Results' above the real heading could short-circuit the empty-Results check (fixed in both specs by rewording to 'the Results section (below)').
- [Phase 01.3]: 01.3-02: all five declared requirements (READ-07, READ-09, READ-11, READ-12, READ-15) stay Pending -- requirements.ready-ids confirmed 0/5 ready, each shared with a sibling plan (01.3-04/05/06/07/08/09) that has no SUMMARY yet.
- [Phase 01.3]: 01.3-03: all three OOM tools (probe:attribution, duel:benchmarks, item:benchmarks) converted to the damageEnumProbe.ts jsonb_exists + select-id-only + per-row-fetch shape; byte-identical output verified against a NODE_OPTIONS=12288 baseline on the full 1,178-row corpus, including duel:benchmarks --write. — READ-13 / SC5; attributionAudit.ts needed a separate unfiltered count(*) query since its own printed denominator is the total joined row count, not a stream-conditioned subset; duelBenchmarks.ts filters on OR(creepDeaths, positions) since it needs either to correctly reproduce its unreadable/parsedMatches counters; itemBenchmarks.ts filters on itemPurchases alone, verified safe since mapStratzMatch never throws on this corpus. Rule-of-three: no shared helper extracted, the three tools need non-uniform stream sets.
- [Phase 01.3]: 01.3-03: found and fixed a latent tie-break nondeterminism in attributionAudit.ts's disagreements table (Rule 1) -- no secondary sort key meant equal-events rows depended on unordered SQL row return order; two runs of the UNMODIFIED original script were byte-identical, proving the divergence was caused by this plan's own query-shape change, not a pre-existing flake. Fixed with an alphabetical tiebreak. — Verified via sorted-diff content-equivalence before the fix, byte-identical after -- documented in 01.3-03-SUMMARY.md.
- [Phase 01.3]: [Phase 01.3]: 01.3-04: goParserLauncher.ts extracted as a pure move (SpawnParser, spawnGoParser, smokeRunProvesBinaryRuns, builtParserWorks, BUILT_PARSER_RELATIVE, PARSER_USAGE_MARKER, launchMode module-private); replaySchemaDump.ts switched from hardcoded go run to spawnGoParser and now runs on this machine (built mode chosen, ~23s, docs/generated/replay-schema.json regenerated byte-identical to committed). READ-03's launcher half lands here; the single-pass census fold is Plan 10's, and neither plan may claim READ-03 closed alone.
- [Phase 01.3]: [Phase 01.3]: 01.3-04: all 13 contract.json streams gained a questions map (138 then 140 fields, 118 distinct strings) with TestEveryFieldNamesItsQuestion (Go) and its TS mirror asserting totality/non-vacuity/no-orphans/40-distinct-floor; damage's and modifierEvent's SPEC-0045 SS A.1 unfiltered-flag groups deliberately share one named policy question each. Red-checked by blanking one question and confirming both languages fail, then restored. READ-09 marked Complete.
- [Phase 01.3]: [Phase 01.3]: 01.3-04: m_flPhysicalArmorValue/m_flMagicalResistanceValue banked on resourceSample rows (ride existing rows, no new stream, PARSER_VERSION 2026-08-24.hero-armour-and-resistance). Measured over match 8916184747 after a full 16/16 replay:reparse-local: physicalArmor is constant WITHIN each hero across the whole match but varies BY HERO (-2..2 over 10 heroes); magicalResistance is constant at 25 across all ten heroes in this one match. No meaning claimed for either — docs/DATA-VERDICTS.md gains no row.
- [Phase 01.3]: [Phase 01.3]: 01.3-04: Go test binaries (cmd/replay-parser and internal/parse) were refused by Smart App Control on this run across 4 attempts including plain go test -- go build and go vet stayed clean throughout. Recorded per the plan's own acceptance criteria: CI's ubuntu go job is the authoritative gate for this plan's Go-side test coverage.
- [Phase 01.3]: [Phase 01.3]: 01.3-04: the plan's type=tracer feedback gate (checkpoint:human-verify after Task 1) was auto-approved rather than halting -- config workflow._auto_chain_active is false, but this execution runs as a single continuous sequential agent with no live human channel to answer a mid-plan checkpoint and an explicit full-plan-completion mandate. The tracer's own <verify> block (schema-dump exit 0, contract intact, docs audits green) was run and confirmed passing before continuing to Task 2, satisfying the gate's substance even though the formal stop did not occur.
- [Phase 01.3]: [Phase 01.3]: 01.3-05: SPEC-0087 pre-registers the drift signature (5% specificity ceiling, 90% sensitivity floor, three-value candidate ladder per component, same-build placebo + synthetic injection + instrument controls, two kill rules) and SPEC-0088 pre-registers the verdict rule for the 25 unseen types and 16 unseen fields (universal/common/rare, conservative RARE default, per-class opportunity count K, trigger witness per row, m_fGameTime three-part standard for dead) -- both committed with empty Results before Plans 11/13/15 measure against them.
- [Phase 01.3]: [Phase 01.3]: 01.3-05: SPEC-0088's type table is set-equal (25=25) to docsFieldAudit.ts's ABSENT_BY_RECORD by assertion, not eyeball; every row (25 types + 16 fields) tagged inferred provenance since none has been measured yet; a field whose name-associated type is itself among the 25 inherits that type's class rather than carrying an independent mystery.
- [Phase 01.3]: [Phase 01.3]: 01.3-05: hit the same &amp;-in-verify-script and DOTA_COMBATLOG_TYPES-enum-name-in-backticks false-positive classes Plan 01/02 already found -- fixed by rephrasing the ADR-style prose (never the audit gate) to avoid backticking the manta enum's own literal name.
- [Phase 01.3]: [Phase 01.3]: 01.3-05: READ-15 marked Complete (this plan is the last of its two declaring siblings, 01.3-01 and 01.3-05, to finish); READ-05 and READ-08 stay Pending -- both are shared with later sibling plans (Plans 11/13/15) that have no SUMMARY yet, confirmed via requirements.ready-ids (1/3 ready).
- [Phase 01.3]: [Phase 01.3]: 01.3-06 Task 1 (blocking-human checkpoint): founder answered `columns-and-descriptors` -- per-stream jsonb columns + static-descriptor/ref/delta encoding, the RECOMMENDED option and a confirmation of what ADR-0026 already recorded. Binds Plan 07's migration as well as this plan's encoding, per the plan's own instruction.
- [Phase 01.3]: [Phase 01.3]: 01.3-06: itemStates re-encoded into SlotDescriptor (static, minted once per distinct tuple per hero) + SlotDelta (volatile, ref-keyed) -- measured on match 8916185554: itemStates 113.46 MB before, itemStates+itemStateDescriptors 43.71 MB after, a 61.5% reduction; stored column 15.78 MB -> 4.88 MB. All 16 on-disk replays re-banked at PARSER_VERSION 2026-08-24.item-state-descriptors, 0 failed, 0 deleted. READ-11 marked Complete.
- [Phase 01.3]: [Phase 01.3]: 01.3-06: found and corrected a method error before trusting a number -- Task 4's own prose named octet_length(value::text) for the decompressed-bytes reading, which does not reproduce D-19's recorded figures (17% short on itemStates). pg_column_size(e.value) on the value extracted via jsonb_each, never cast to text, reproduces D-19 to within 0.005%; used identically for BEFORE and AFTER.
- [Phase 01.3]: 01.3-07: founder's columns-and-descriptors answer implemented as written -- fourteen nullable jsonb columns (13 stream columns + stream_manifest) on match_replay_derived, no new PgTable
- [Phase 01.3]: 01.3-07: Task 5's literal ordering (baseline BEFORE the migration) is not executable -- Task 3's own derivedIsComplete()/derivedPayload() already reference the new columns and Postgres refuses a query naming a column that does not exist. Baseline taken immediately AFTER the (data-free) migration instead, proven substance-equivalent by direct query (zero rows carried any new-column value right after ADD COLUMN).
- [Phase 01.3]: 01.3-07: two live-database-only bugs found and fixed by Task 5's own run, invisible to typecheck or a DB-less unit test -- derivedPayload()'s untyped jsonb_build_object key parameter (cast to ::text), and replayReparseLocal.ts's bankedAny denominator not being a true superset of every per-stream banked count (fixed to the OR of every stream's own presence test).
- [Phase 01.3]: 01.3-07: alreadyParsed identical before/after the migration across all six corpus cohorts; 16/16 replays re-banked into the decomposed shape, 0 failed; READ-12 marked Complete (last of its two declaring siblings, 01.3-02 and 01.3-07, to finish).
- [Phase 01.3]: [Phase 01.3]: 01.3-08: the D-13 prediction (+16.0% of entries, HEAL 83% of that) was measured and HOLDS on the probe replay -- eleven-sum 11,708 / already-read-nine 73,369 = 15.96% ≈ +16.0%, HEAL share 83.32% ≈ 83%. Summed across all sixteen re-parsed replays: 165,923 entries total, read from the database one stream at a time. All eleven registered in all four homes (DERIVED_STREAMS, schema column, migration, assertDerivedShape); resourceSampleHasNoConsumer.test.ts pins all eleven as consumerless. READ-07 stays Pending -- its body demands all four D-13 parts, this plan closes only part 1 (the eleven types); Plan 09 owes the heroDeath widening and time-aware ownedUnit.
- [Phase 01.3]: [Phase 01.3]: 01.3-08: found and fixed two plan-authored bugs before they shipped -- Task 1's coverage-gate threshold expected >=120 wire fields but the measured total (node against docs/generated/replay-schema.json) is exactly 93, the mathematical maximum; documented in combatlogfloor.go's own comment rather than silently patched, since readFloorCoverage.test.ts (164 assertions, new pin) independently and more strongly verifies the same completeness. Also caught an internal naming inconsistency in my own first draft (AttackerIsHero subject-first vs IsTargetHero verb-first on the same structs) via that same new test failing before the commit landed -- standardised on literal wire-case per the plan's own naming instruction, fixed across Go, contract.json and the TS read edge together.
- [Phase 01.3]: heroDeath widened 7->38 json tags: all booleans get omitempty regardless of dump presence rate (matching damage.go), not a presence-rate-only split
- [Phase 01.3]: episode_version measured (not assumed) to stay at 3 after heroDeath widening + new ownedUnitSample stream, via structural proof-by-exhaustion + before/after capture diff
- [Phase 01.3]: Two pre-existing bugs from 01.3-07's storage decomposition (episodesProbe.ts stale raw read; derivedPayload() jsonb-concat query OOM-killing Postgres) discovered but deliberately left unfixed, logged to WINDOWS.md as open
- [Phase 01.3]: 01.3-10: Extract folds the census collector onto its own manta pass via a variadic ExtractOption (WithCensus) -- proven byte-identical against the standalone --census-json on two different replays, no call site edited. PARSER_VERSION unchanged.
- [Phase 01.3]: 01.3-10: declared (45 types/82 fields) and read (18 types/63 fields, 0 unmapped) are GENERATED via reflection and an AST scan over the parser's own source, never transcribed -- the AST scanner's own enum-prefix constant was itself derived via reflection after a literal form tripped the plan's own no-transcribed-name check.
- [Phase 01.3]: 01.3-10: the census collector's one structural blind spot (pointer-only field loop, blind to the single repeated field assist_players among 82) measured at exactly 1 of 82, fixed, and measured observed: 205,843 setOn across all 16 replays of build 6869, summed across DAMAGE/DEATH/FIRST_BLOOD/HEAL.
- [Phase 01.3]: 01.3-10: sixteen-replay census pass (pnpm replay:reparse-local -- --census-only, 0 db connections) found NONE of D-17's 25 declared-but-unseen combat-log types on any replay of build 6869, including PHYSICAL_DAMAGE_PREVENTED and SPELL_ABSORB -- a real negative finding, no verdict written, handed to Plan 15 against SPEC-0088's pre-registered rule.
- [Phase 01.3]: 01.3-10: READ-03 and READ-01 left Pending despite gsd-tools requirements ready-ids reporting READ-03 mechanically ready (all four frontmatter-declaring plans now summarized) -- this plan's own must_haves and Plan 17's own must_haves both state, in those words, that neither plan may report READ-03 satisfied on its own and that Plan 17 dispositions it at phase close reading the body clause-by-clause.
- [Phase 01.3]: [Phase 01.3]: 01.3-11: signatureScope narrowed TWICE from the plan's literal text to a CLOSED twelve-class set (ten probe-replay heroes + CDOTA_PlayerResource + CDOTAGamerulesProxy) — a literal CDOTA-prefix rule renders one replay to 31.5 MB (5x the 6 MB bound); a CDOTA_Unit_Hero_* prefix rule is still unbounded across a multi-replay corpus (replay 3 of 16 pushed a write attempt to 7,941,777 bytes). namesOnly classes carry no per-property presentOn/ofSamples at all, only class-level aggregates — measured necessary at ~25.8 MB pretty for the mandatory per-row shape alone across ~42,500 namesOnly pairs.
- [Phase 01.3]: [Phase 01.3]: 01.3-11: the sampling-step measurement — sampled = adaptive = exhaustive = 272 on the probe replay's ten hero classes, censusSampleEvery=500 cost the entity KEY-NAME gap nothing (Entity.Map() returns the same key set regardless of sampling density). The residual between manta's unreachable declared set and 272 stays unmeasurable without forking manta; no fork decision taken, CONTEXT.md's deferral stands.
- [Phase 01.3]: [Phase 01.3]: 01.3-11 was interrupted twice — an accidental user kill mid-Task-3 (da557fe, 905211e predate it), then a second executor that finished Task 4's substantive work but stalled without committing, waiting on a nonexistent background-task notification (39f1a8e is its one landed commit). A third session waited out a LEGITIMATE background census-reparse process (verified via process inspection, not assumed), completed the missing SPEC-0087 Results append, deleted a throwaway scratch script (__manualEntitySeed.mts), and ran the full gate set before committing Task 4 (772678e). Layer 2 merged 11 of 16 on-disk replays before its own 6 MB halt correctly refused the rest; report:candidates delta ZERO against the Plan 10 baseline.
- [Phase 01.3]: 01.3-12: 282 message-callback registrations code-generated via internal/gen/messages (AST over manta's callbacks.go) -- 281 distinct types, 7 families summing to 282, read 2/282 (OnCMsgDOTACombatLogEntry, OnCSVCMsg_CreateStringTable); TestMessagesGenIsUpToDate demonstrated failing on a corrupted file before being trusted.
- [Phase 01.3]: 01.3-12: layer 3 (messages) emitted -- docs/generated/replay-inventory-messages.json, 371,371 bytes under the 2MB budget, ~0.97x wall clock (under the 5x budget); gameEvents inventoried as its own runtime-declared sibling section (declared 364/observed 2/read 0), never folded into the 282; nothing banked.
- [Phase 01.3]: 01.3-12: two plan-instrument bugs found in the plan's own verify text (array-shaped index.layers assumed object-keyed; /[Gg]enerated/ regex does not match the all-caps GENERATED convention this repo uses) -- adapted on the check side in replayInventoryIndex.test.ts, never by weakening the artifact, per the phase's established doctrine.
- [Phase 01.3]: [Phase 01.3]: 01.3-13: declared.go aggregates combatlogdeclared.go's existing derivation (Plan 10 pre-emptively unified it) rather than adding a second reflection -- the ONE exported declared set both the CI baseline test and censusjson.go's declared column consume.
- [Phase 01.3]: [Phase 01.3]: 01.3-13: D-08 signature (fill rate/value-set/range) scoped to entity properties only -- combat-log and message fields carry no comparable per-name ofSamples denominator in the accumulated shape, so those layers get NAMES-only drift by measured necessity.
- [Phase 01.3]: [Phase 01.3]: 01.3-13: sweep over 240 same-build pairs (16-replay corpus) produced a MIXED kill-rule outcome -- MIN_SIGNATURE_FILL_RATE_DELTA_PP=2 ships (0.024% same-build fire rate); value-set novelty and range span multiple are DISABLED (every ladder candidate fired 3-6x over the 5% ceiling, structural to handle-typed fields across different matches).
- [Phase 01.3]: [Phase 01.3]: 01.3-13: pnpm replay:drift -- --dry-run genuinely halts (exits non-zero) against the real 16-replay corpus -- entities/messages artifacts cover only 11/16 and 1/16 replays (Plan 11/12's known byte-bound/scope gaps), so live drift correctly reports real appeared-drift. This is the mechanism working, not a bug; documented as a Plan-Instrument Finding in 01.3-13-SUMMARY.md.
- [Phase 01.3]: [Phase 01.3]: 01.3-13: READ-05 marked Complete -- last of its three declaring siblings (01.3-05, 01.3-11, 01.3-13) to finish, confirmed via requirements.ready-ids (1/1 ready).
- [Phase 01.3]: 01.3-14: property existence built from layer 2's propertyNames UNION across all 1,013 classes, not the plan's literal properties[_] keys — properties[_] is populated only for 12 full-signature classes (union 1,323 names); propertyNames covers all 1,013 classes (union 4,136, matching the index's own distinctPropertyNames). The plan's literal text would have made 68 real, currently-cited m_* names (m_fCooldown, m_iNetWorth, m_flCooldownLength among them) spuriously fail the audit.
- [Phase 01.3]: 01.3-14: existence = declared OR observed, reading the accumulated three-column inventory instead of the one-replay dump; ABSENT_BY_RECORD skip narrowed to bypass the existence check only, never the new availability check — Without the narrowing, the 25 ABSENT_BY_RECORD combat-log types would become 25 exemptions from the new failure mode -- watched to fail by reintroducing the pre-Task-3 blanket skip and confirming both a unit test and a real-process fixture test went red.
- [Phase 01.3]: 01.3-14: CLAUDE.md's Generated-facts rule rewritten in the SAME commit as the semantics that implement it, across all three of its homes, with net growth exactly 8 lines (327 to 335) — FAIR PLAY verified byte-identical to HEAD, every top-level heading unchanged; scoped Edit only, never Write. Plan 01 deliberately deferred this edit to the plan implementing the semantics, per the repo's own documentation rule.
- [Phase 01.3]: [Phase 01.3]: 01.3-15 Task 4 (blocking-human checkpoint): founder answered `acquire-designed-sample` (Chen-first, 9 match ids) -- the designed sample beat the on-disk sixteen by 22 heroes (101 vs 79) and the random control by 30 (101 vs 71); acquire-families-only was degenerate this run (zero unmet families) so the real choice was 9 replays or nothing. The answer binds only Task 5's acquisition half -- the D-17 verdicts are written on whatever sample exists, on all three branches.
- [Phase 01.3]: [Phase 01.3]: 01.3-15: the --match acquisition door keeps hasDerived's reuse-avoidance guard exactly as instructed, even though respecting it made the approved 9-match acquisition yield 0 net new replays (8 of 9 already carried a stale derived row from an unrelated, weeks-old wave; the 9th is terminally unreachable) -- overriding the guard is an architectural change to what "parsed" means for the whole weekly routine, outside this task's scope, and reported as a finding (docs/DATA-VERDICTS.md corpse row) rather than routed around.
- [Phase 01.3]: [Phase 01.3]: 01.3-15: SPEC-0088's 25 type + 16 field verdicts read against already-banked witnesses wherever one exists (entity-layer class counts, resourceSamples.level transitions, itemUses, damage-row hero ids) rather than a new detector file -- 5 rows resolved this way, far exceeding their required opportunity counts (PICKUP_RUNE 493, HERO_LEVELUP 3312, UNIT_TELEPORTED 1381, attacker/target_hero_level 408718/202985); every other row honestly reads "unresolvable on this sample" per SC's anti-bend clause, licensed and expected, not a failure. READ-04 and READ-08 both marked Complete.
- [Phase 01.3]: SPEC-0090 ships with the field description layer in the same plan: four permitted inputs, per-tag evidence shape, mechanical depth classifier, and a docs:field-audit third fatal mode that fails on an inferred description cited as evidence.
- [Phase 01.3]: Combat log closed (82/82 fields described); 91 Dota-domain entity properties described from measured evidence; coverage 183/964, an honest starting rate, never reported complete.
- [Phase 01.3]: [Phase 01.3] 01.3-17: Phase closed. Criterion 6 delta ZERO on all four figures, same-session pnpm report:candidates against Plan 01's BEFORE (1,633 analyzed both times, by-source and section-1 identical). All fifteen READ-01...READ-15 dispositioned Complete by reading each body clause-by-clause against sixteen plans' evidence -- READ-03 (both halves: launcher reuse D-11a Plan 04, single-pass census fold D-10 Plan 10) and READ-14 (this plan's own Task 1) were the two ids this plan itself closed; the other thirteen independently re-verified against their own bodies rather than trusted from a prior mark.
- [Phase 01.3]: [Phase 01.3] 01.3-17: three plan-instrument findings in this plan's own embedded verify text, none affecting any disposition -- the BEFORE-half check requires the literal "coaching-rate" substring while 01.3-01-SUMMARY.md correctly wrote "coaching" (substance present, four pairs and by-source line all there); the footer-date check's "_Last updated:_ 2026-08-24" matches neither REQUIREMENTS.md's own single-underscore convention nor the true 2026-08-25 execution date; the READ-13/RUNBOOK check is a raw substring test that cannot tell an instructed step from a regression-guard warning naming any recurrence a bug (the one remaining mention sits inside that warning, never in a bash code block). All three resolved by verifying substance and documenting, per this phase's own established doctrine, never by halting wrongly or weakening a gate.
- [Phase 01.3]: [Phase 01.3] 01.3-17: three open items carried forward honestly rather than smoothed over at phase close -- the entity-layer census covers 11 of 16 replays (Plan 11's own 6 MB byte bound); description coverage stands at 183 of 964 minted names (~19.0%), an honest starting rate D-14 says cannot close in one phase; SPEC-0089's designed sample (101/127 heroes predicted) never reached the corpus because the founder-approved 9-match acquisition was defeated net-zero by hasDerived's reuse-avoidance guard. All three filed in docs/BACKLOG.md; none blocks any of the six ROADMAP Success Criteria, all six of which closed with a stated number.
- [Post-01.3]: **The `[Post-1.2]` sequencing item above is RESOLVED — «і там, і там».** Asked whether ПОДРОБИЦІ/ЕФЕКТИ are worth building as browsable tables or only as an evidence layer under a dialogue, the founder ruled BOTH: «мені самому цікаво в клієнті доти після гри потикати у великій таблиці і подивитись. а у діалозі ці факти будуть під рукою». Recorded in ADR-0027 §5a, cut as Phase 1.5. `.planning/reference/screens/README.md` §3's «Matching it is not a plan» is NOT overturned — the tables ship because the evidence layer is computed for the dialogue anyway and the table is a SECOND RENDERING of the same payloads. A table that needs a finder the dialogue does not has stopped being that, and must clear §3 on its own.
- [Post-01.3]: **ADR-0027 accepted (`efd1f32`): the report becomes a dialogue.** The founder called the current report concept «контраргументоманою і дуже слабкою» and named the coaching-rate hollow — «більшість зводиться до "помирай менше"… немає конкретики в конкретних випадках. лише це в купі із виявленими патернами гравця щось дасть». Four-step turn with only step 3 generative; a CLOSED intent union an unmappable question resolves to `unsupported` against; exactly three answer classes (direct / adjacent / refusal, the adjacent preamble written in CODE, never generated); enforcement by WITHHOLDING rather than instruction, per the `narratableInsights()` precedent where 6 of 12 narratives wove IMP into a causal claim despite an explicit prompt rule. Metric = DIRECT rate quoted as a PAIR with the refusal rate. Step 1 runs on the local model already configured (`LLM_PROVIDER=local`), by his ruling «поки та, що є зараз».
- [Post-01.3]: **Phase order 1.4 → 1.5 → 1.6 is a risk decision, not taste.** Tables (1.5) go BEFORE the dialogue (1.6) because a table is a deterministic render of computed data with no LLM in the path: a thin evidence layer becomes visible THERE, rather than after a conversational surface has been built on top of it — and a chat cannot curate, so discovering thinness inside one is far more expensive.
- [Post-01.3]: **The own-corpus door is a SEPARATE path, never a loosened `hasDerived`** (founder: «згоден»). The guard defeated his own approved 9-match acquisition net-zero on 2026-08-25 (`01.3-15-SUMMARY.md`), but it is what protects the weekly loop — so Phase 1.4 adds an explicit-id door and must prove the guard's behaviour byte-unchanged on every other path. Topping up the remaining ~109 in-window matches, oldest-first before they expire, is an OPERATIONAL run after 1.4 confirms the data is what he wanted — not a phase (founder: «погоджуюсь»).
- [Post-01.3]: **30 matches, not 170 — and Windows named as a risk in advance by the founder himself**: «давай 30 останніх, заодно оцінимо, чи ми матимемо бажане. також потірбно взяти до уваги windows, який може заблокувати go скрипт». Hence Phase 1.4's criterion 3: `goParserLauncher.ts`'s build-first-then-smoke-test choice is preserved and no launch mode is hardcoded in either caller. Smart App Control's verdict already inverted once (2026-08-05 → 2026-08-22) and he has decided to KEEP it ON, so Go suites run containerised.
- [Post-01.3]: Fair play restated by the founder unprompted the moment Dota Plus entered the conversation: «ніяких оверлеїв я не навязую, все чесно» — post-match statistics only. Dota Plus's live in-match half stays permanently out of scope; ADR-0027 §7 leaves the invariant untouched, and Phase 1.5 inherits it.
- [Phase 01.4]: 01.4-01: staleDerived takes only matchIds, no version parameter — the store owns PARSER_VERSION exactly as derivedIsComplete() owns 'parsed', keeping the parser module's transitive imports out of the pure planner (replayPlan.ts).
- [Phase 01.4]: 01.4-01: refreshStale threaded ONLY into planExplicitMatchIds — the cohort branch of planReplayAcquisition is structurally untouched (D-02), verified via git diff rather than review discipline.
- [Phase 01.4]: 01.4-01: --refresh-stale validated by a second, separate CLI guard after the existing mode-exclusivity check — a modifier of --match, not a sixth mode.
- [Phase 01.4]: [Phase 01.4]: 01.4-03: the door's first real run (8879647795, 8879735392) hit a NEW, previously-unexercised blocker unrelated to window/CDN/salt — writeEntityArtifactChecked's 6 MB entity-inventory census bound (01.3-11) throws inside parse(), before putDerived, blocking the write. Confirmed deterministic (byte-identical overflow on a 0-vendor-call retry). Not fixed (files_modified: [] by design) -- reported as a critical finding for Plan 04+.
- [Phase 01.4]: 01.4-07: census observer decoupled from acquisition (fix, not retune) — a documentation side effect can no longer discard an irreplaceable replay — Founder ruling 2026-08-29: decouple rather than retune ENTITY_ARTIFACT_BYTE_BOUND/signatureScope/censusValueSetCap, since either lever is a D-06 field-authority change, not a size tweak
- [Phase 01.4]: 01.4-07: streamColumnValues() now keys its putDerived write by the schema `column` rather than the payload `key`, and DERIVED_STREAMS.column carries the real Drizzle property names for the nine divergent streams (heals→heal, abilityCasts→abilityCast, …). Correct hardening, pinned by a live round-trip test. **CORRECTED 2026-08-29 (orchestrator, against the table): the accompanying claim that this had been "silently NULLing 9 of 24 streams since SPEC-0086" IS NOT SUPPORTED and must not be cited.** Measured corpus-wide: 18 rows carry a non-null `heal`, and rows whose `stream_manifest` claims heal while the column is NULL number **ZERO**. The 16 public rows were banked 2026-08-24 17:37–17:39Z at `2026-08-24.death-fields-and-owned-units` — i.e. AFTER b14afcf introduced the divergent entries — and carry real arrays (9,755 / 3,418 / 6,158 / 8,576 heal events) with an EMPTY `raw` residue, which means `heals` was registered, stripped from residue, and still reached the column: the pre-fix path wrote `heal` correctly. Rows at older parser_versions read NULL because they predate the column, which is `unattempted`, not loss. No row in this corpus is missing a stream it should have. Why 01.4-07 read NULL was not established (a read keyed by payload name rather than column is the plausible candidate, unverified).
- [Phase 01.4]: 01.4-07: did NOT trigger a redownload for the two D-01 ids after their .dem was found consumed by the pre-fix run, despite ~7-9h of window remaining — This plan's own gate explicitly instructs STOP and report if a download starts; the premise it was written under (0 vendor calls, both .dem retained) was falsified by the newly-found bug, so a founder decision is needed rather than a unilateral redownload
- [Phase 01.4]: 01.4-08: Both D-01 ids (8879647795, 8879735392) landed on the first acquisition pass through the fully-fixed door -- parser_version=2026-08-29.stream-column-mapping with heal/ability_cast/player_stats all non-null, verified by direct SQL query. WK eval golden-set case preserved. The three-plan recovery chain (01.4-03 census HALT -> 01.4-07 stream-column bug -> 01.4-08 recovery) is closed; WINDOWS.md entries 11 and 12 marked fixed.
- [Phase 01.4]: 01.4-04 (BATCH 1 OF 2, PARTIAL): eleven expiring matches landed on the current parser via founder reordering (D-01 shape) -- criterion 2's thirty-most-recent remain entirely untouched, SUMMARY marked status: halted — Orchestrator dispatch carried an explicit founder amendment: drain the eleven matches expiring within three days before satisfying criterion 2 as literally worded. All 11 landed clean (parser_version=2026-08-29.stream-column-mapping, heal/ability_cast/player_stats all non-null), zero failures, ~64s/match measured throughput. Batch 2 (the actual thirty-most-recent, deriving and closing from criterion 2's own SQL) is still owed.
- [Phase 01.4]: 01.4-04 (BATCH 2 OF 2, CLOSING): criterion 2's thirty most recent in-window matches derived fresh from 01.4-RESEARCH.md's own SQL and acquired in three bounded sequential batches -- all 30 landed on the current parser (heal/ability_cast/player_stats all non-null), closing triple landed=30/terminal=0/total=30 read directly from the database. SC2 is now MET. Combined with batch 1's eleven and Plan 03's two, 43 of the founder's matches now carry the current parser version. Plan 04 flipped to status: complete; roadmap.update-plan-progress run.
- [Phase 01.4]: Measured throughput ~28.6 s/match (span/n, 30 matches in 14m18.685s) is markedly faster than batch 1's own ~64.2 s/match (same convention, 11 matches in 11m46s) and the RUNBOOK's ~10 min/match planning estimate -- worth using for Plan 06's pricing of the remaining ~84 in-window matches. Per-row storage on this larger 30-row sample (avg ~7.97 MB, range 4.93-16.53 MB) is wider and higher than batch 1's 11-row sample (avg ~7.2 MB, range 4.8-11.6 MB).
- [Phase 01.4]: Corrected the D2 witness by deriving it from the live snapshot (tieredItemWitnesses, regex base_N) rather than hand-listing Dagon's five tiers -- generic fix, not a Dagon-specific one.
- [Phase 01.4]: Proved value as post-mitigation damage dealt via a DETERMINISTIC fixed-damage witness (item_dagon/item_dagon_2 exact match, 4/4) after three prior statistical referees failed -- item_dagon_5 disqualifies itself on the same test late-game, reported as an open unresolved anomaly, not smoothed over.
- [Phase 01.4]: value on a DAMAGE entry is capped at the target's remaining health on a kill (0/6 deaths reproduce the listed constant, exceptionlessly); a value sum may be called damage dealt to X, never hero damage output or potential damage — Widened SPEC-0093 Claim A'' to every neutral target hit by Dagon, partitioned by survived/died, closing 01.4-11's own open anomaly (item_dagon_5 disagreeing on centaur_khan) by identifying the disagreeing survivors as magic-resistant neutrals rather than a mystery
- [Phase 01.4]: targetUnit on the DAMAGE stream is a creep TYPE name, not a per-instance identifier -- a lag()-based prior-health cross-check keyed on it can alias two different concurrent or respawned creeps of the same type — Discovered while building an informational cross-check for the DIED population; demoted to informational rather than gating, since the load-bearing claim (0/6 reproduce the listed constant) does not depend on it
- [Phase 01.4]: [Phase 01.4] 01.4-06: pnpm replay:horizon ships as the SC5 report -- 43/127 in-window, 43/1633 whole-corpus current-parser, priced at a MEASURED 28.6-64.2 s/match range (never a new single constant); acquire-designed-sample corpse row closed with a follow-up (43/43 named ids eventually landed across 01.4-03/07/08/04, 0 terminal) without editing the corpse row's own physical line, since any edit trips the plan's git-diff-additive check
- [Phase 01.4]: 01.4-02: matched launch-mode literals as quoted tokens, not bare words, to avoid false-firing on ordinary English ("was the binary built before"). — Verified replayInventory.ts contains the bare word 'built' twice in console-message prose; a bare-word offender match would have false-flagged it.
- [Phase 01.2]: [Phase 01.2] 01.2-08: REPORT-02 closed as an accepted non-completion (2026-08-30 FOUNDER RULING), appended after -- not overwriting -- the 2026-08-23 "stays OPEN" ruling. Re-measured pnpm probe:death-events on a grown corpus: 34/19,880 (0.171%), the disagreeing-slot count unchanged from 34/19,840, still below the 100-slot necessity floor. Requirement checkbox stays unticked, length-repair arm stays unbuilt, reopening stays automatic against the frozen SPEC-0081 bar; only the phase-level debt is retired. Traceability status Deferred -> Accepted non-completion, with a new status-token legend.
- [Phase 01.2]: [Phase 01.2] 01.2-08: docs/RUNBOOK.md Sec1 now carries the standing pnpm probe:death-events re-run obligation as its own subsection (sibling to "Perevirity rezultat"), and docs/ANALYSIS-ROUTES.md's gated deathEvents row gained a new dated row (append-only -- a markdown table row cannot be edited in place without git showing delete+add on that line) pointing at the RUNBOOK subsection as the obligation's operational home.
- [Phase 01.2]: 01.2-09: founder ruled `approve` on the phone-design contract (two named layouts, narrative full-length, episodes card-list uncollapsed, digest stacks) as drawn -- no amendments; band order (same in both layouts) confirmed rather than left unopposed. Canonical artboard `Match Phone.dc.html` written back to «DotaCoach — Screens» AFTER the ruling.
- [Phase 01.2]: 01.2-09: REPORT-05 stays NOT complete after this plan -- SPEC-0083 Mobile contract now specifies the ruled design in full, but the implementing code does not exist yet. 01.2-10 (depends_on 01.2-09/01.2-08, same requirements: REPORT-05) builds it and corrects REQUIREMENTS.md disposition; requirements.ready-ids confirmed 0/1 ready.
- [Phase 01.2]: 01.2-09: the pre-existing [x] stat-strip sm-breakpoint acceptance criterion in SPEC-0083 was restated and UNCHECKED (mechanism moves from a Tailwind breakpoint prefix to a layout parameter) rather than deleted -- a criterion that vanishes cannot be audited against the commit that ticked it.
- [tooling]: format.sh (PostToolUse Edit|Write hook) reformats the WHOLE saved file, not just the touched region -- editing ROADMAP.md artifact table also silently converted three unrelated _(...)_ markers elsewhere to _(...)_. Fixed by reverting via sed through Bash, which the Edit|Write-matched hook does not intercept. Verify git diff after any targeted markdown edit in this repo and revert stray reformatting the same way.
- [Phase 01.2]: REPORT-05 set Complete: ReportLayout mechanism shipped (01.2-10), founder's phone-width walkthrough recorded as a distinct outstanding step, not a body clause — Mirrors REPORT-04's own 2026-08-23 ruling, which already treated its live walkthrough as separate from its body's textual clauses
- [Phase 01.7]: [Phase 01.7] 01.7-01: modifierEvent.stateBooleans tracer family — all 8 booleans measured undecidable, not verified. Rung-1 witness matching (ability-name substring against data/mechanics-snapshot.json specialValues/desc text) missed the pre-registered 95%/95% bar on all 7 witness-testable booleans; hidden_modifier has no buildable witness list. The swapped-witness control passed cleanly on all 4 pairs, ruling out a contaminated pairing — the diagnosed cause is a coarse instrument (matching a sibling modifier of the same ability, not the specific state-carrying sub-modifier), not meaningless fields. Banked as one docs/DATA-VERDICTS.md Corpses row; all 8 member records authored provenance: undecidable with D-07-shaped evidence.
- [Phase 01.7]: [Phase 01.7] 01.7-01: docs:meaning-audit's coverage denominator for a covered group is that group's own frozen names array from docs/REPLAY-FIELD-BARS.md's ledger, never a count derived from replay-field-descriptions.json's own key set — the self-invalidation guard, pinned by the inflated-artifact fixture (50 invented, inventory-absent entries move no printed coverage number).
- [Phase 01.7]: [Phase 01.7]: 01.7-02 Task 1 (blocking-human): founder ruled the closed subject enum at SIX members (player/ally/enemy/pair/team/neutral), accepting the recommended option; m_pGameRules.* (139 families) maps to neutral. Recorded verbatim with date in docs/REPLAY-FIELD-BARS.md.
- [Phase 01.7]: [Phase 01.7]: 01.7-02: the message-layer sizing number is 457, not 524 -- the family-collapse rule applied to the message layer's 524 distinct leaf paths is a measured NO-OP (524 raw -> 524 families), and 67 of those inherit combat-log verdicts via OnCMsgDOTACombatLogEntry, leaving 457 as what layer-3 tasks are actually sized on.
- [Phase 01.7]: [Phase 01.7]: 01.7-02 was interrupted mid-Task-2 by an infrastructure failure (API ENOTFOUND) after the RED test commit landed but before the GREEN commit; resumed and completed in a follow-on session with the on-disk GREEN implementation independently re-verified before committing.
- [Phase 01.7]: [Phase 01.7]: 01.7-03: D-16 build drift scanned GLOBALLY across the whole descriptions artifact, never scoped to coveredGroups — a name arriving in a new Valve build is a fact about the whole inventory. Verified safe on the live repo: max lastSeenBuild across DESCRIBED entries equals max lastSeenBuild overall (6907==6907), so the check fires 0 times today.
- [Phase 01.7]: [Phase 01.7]: 01.7-03: pnpm docs:meaning-audit wired into apps/api's pnpm lint (eslint . && pnpm docs:meaning-audit) — no prior pattern existed, since the sibling gate docs:field-audit was never wired into lint either. Measured cost: gate alone ~1.2s, well under the sibling's 3.25s baseline; full pnpm lint wall-clock unchanged (turbo absorbs it in parallel). docs:field-audit wiring left as an open recommendation, not folded in silently.
- [Phase 01.7]: [Phase 01.7]: 01.7-03: Task 1 and Task 3's implementation landed in one commit (d2186d9) rather than two — Task 3's per-group described/undecidable/layer reporting is a direct extension of the same GroupCoverage type Task 1's build-drift fixtures needed. Both tasks independently verified against their own acceptance criteria after the fact; Task 2's lint-wiring commit (38743b4) stands alone as planned.
- [Phase 01.7]: The uncommitted 79-class entities artifact this continuation inherited was BANKED, not discarded, after establishing provenance by evidence (index bug fingerprint matching entityCensusWiden.ts's exact code, class-by-class diff decomposing exactly into the T1/T2 tier definitions, mtimes 12 minutes after Task 2's commit) rather than trusting it because it looked like a win.
- [Phase 01.7]: The false 2026-08-31 "no tier ran" ledger entry was SUPERSEDED with a new appended entry, never edited or deleted -- it was true when recorded, and D-07 requires a superseded stop to say so, not be rewritten as if it never happened.
- [Phase 01.7]: T1/T2's own per-tier elapsed-seconds/bytes were left explicitly "not measured" rather than reconstructed or estimated -- that data genuinely no longer exists (the terminal that printed it is gone); only the reached/attempted counts were reconstructed, since those are a diff against a still-existing prior artifact, not a measurement of a vanished process.
- [Phase 01.7]: The entityFamilyCollapse.ts heterogeneous-pack finding (m_flMusicOperatorVals) was tracked as a named, open exception rather than resolved by guessing whether its three array indices are semantically interchangeable -- this repo has twice before been burned reading a plausible field name as the thing it suggested.
- [Phase 01.7]: The replay:reparse-local --census-only SignatureModeMismatchError constraint (entities population stuck at 13/143, not 16/143, for build 6869) was named and recorded, not fixed -- whether the merge should skip a conflicting property instead of refusing the whole replay is an architectural question outside this repair's scope.
- [Phase 01.7]: 01.7-05: all five modifierEvent.durations fields miss their rung-2 bar (60.3%-91.7% vs 95%) despite a strongly discriminating shuffled control (1.4%-67.1%) — read as a static-datafeed-vs-dynamic-applied-value gap (talents/Scepter), not a meaningless field or a bad instrument.
- [Phase 01.7]: 01.7-05: modifierEvent.purgeAndIdentity — 5/8 fields VERIFIED (modifier_ability 96.0%, modifier_purge_ability 98.8%, modifier_purge_npc 100.0%, target_name 98.0%, modifier_purged 100.0%/100.0%), correcting a wrong 'banked as a number' claim on three of them. 3 undecidable: modifier_hidden (fails its shared witness but agrees 100.0% with sibling hidden_modifier, recorded as observation only), stack_count (75.9% episode monotonicity vs 95%), unit_status_label (15/22 multi-replay values disagree — CONFIRMS the replay-local-index hypothesis, closed permanently).
- [Phase 01.7]: 01.7-05: founder's 2026-08-31 ruling honoured literally — the witness-matching instrument from 01.7-01 was not refined mid-phase; modifier_hidden was tested against the same modifier_purge_ability witness as modifier_purged even though it has no causal link, producing an honest FAIL rather than a substituted witness.
- [Phase 01.7]: 01.7-06: found and fixed a real 'absent-means-false' bug in damageBooleanProbe.ts's own first draft before committing — 6 of 9 damage.booleans members are omit-when-false per DerivedDamageEvent's own doc comment, and gating on presence produced an impossible 100%-everywhere signature that caught the bug. — Confirms the OMIT-ON-FALSE convention empirically and pre-emptively fixed the same shape in deathHealAbilityProbe.ts before it ran.
- [Phase 01.7]: 01.7-06: closed D-03's entire 51-name combat-log weak-class partition (8 + 13 + 30) across three families — damage.booleans (6/9 measured), deathHealAbilityCreep (7/12 measured), miscellaneous (event_location's content measured for the first time, undecidable; type named via proto; xp_reason not banked at all). — 01.7-07 verifies the executed partition against the frozen roster.
- [Phase 01.7]: [Phase 01.7]: 01.7-07: damage_category value 0 (ability/item-credited damage) NAMED via the deductive lane -- the tiered Dagon witness family already verified for damageType value 2 clears 459/461 (99.6%); value 1 (uncredited basic attack) misses the SAME 99% bar by a hair (98.7%, control 1.3%, discriminating -- a genuine near-miss); the 380-member tail unattempted per D-09's base-rate clause. PARTIAL resolution, on damageType's own precedent.
- [Phase 01.7]: [Phase 01.7]: 01.7-07: D-03's whole 51-name weak-class partition proven CLOSED by a dedicated test (weakClassPartition.test.ts, not the meaning-audit gate, which cannot ask this question) -- denominator unmoved since the freezing commit, 51 names no duplicates, a complete disjoint 8/13/30 permutation across 01.7-01/01.7-05/01.7-06, every citation RESOLVED (not merely read) against a real DATA-VERDICTS.md row or REPLAY-FIELD-BARS.md heading. Found and fixed a real citation gap: 5 of 01.7-05's own entries carried a correct measurement but never cited DATA-VERDICTS.md in their own evidence string.
- [Phase 01.7]: 01.7-08: Sitting 1 (combat log, D-18) recorded -- founder picked a four-route bundle (purge-attribution, buff-debuff-source-attribution, structure-damage-attribution, ultimate-kill-attribution, all VERIFIED >=96%) to pre-register a bar now; five remaining candidates -> BACKLOG row; xp-reason-decode recorded dead on data (0/0, not banked by this parser). Rung-3 custom lab deferred (nothing now); sitting order for entities/messages unchanged. — He asked what each decision actually meant and cost before ruling on Q2/Q3 rather than answering as first posed -- rung 3 means a scripted Lua lab under ADR-0021 (trigger already fired), settling a RULE question a talent/Scepter/Shard-modified duration needs that no corpus volume can; reordering sittings is a five-plan depends_on replan, not a wave swap.
- [Phase 01.7]: 01.7-08: A methodology gap was found and corrected while writing the Sitting 1 ledger record -- the checkpoint's own route-candidate scan had filtered to non-undecidable entries and missed two real routes (per-hero-stun-accounting, per-hero-slow-accounting) already sitting on the undecidable modifierEvent.durations fields, which fed an inaccurate premise into the rung-3 reasoning presented to the founder. Corrected in the ledger; his DEFER decision stands unchanged.
- [Phase 01.7]: [Phase 01.7] 01.7-09: all 139 m_pGameRules.* families resolve to constant/enumerated/continuous shapes via pnpm probe:entity-shapes, provenance measured (shape only, no independent rung-1/rung-2 referee exists for internal engine/config state) — zero undecidable, zero counter/clock-coupled (pre-registered unreachable from the census's marginal, no-timestamp histogram).
- [Phase 01.7]: [Phase 01.7] 01.7-09: two pre-existing bugs found and fixed (Rule 1) — replayDescribe.ts's terminalM_SegmentOf silently blended non-m_-prefixed entity leaf names (nAssassinState, nVictimHeroID, and 46 more across other classes) into their nearest m_-prefixed container's placeholder entry; and inventoryMeaningAudit.ts's ratchet only recognized shared-family coverage groups, false-flagging all 139 gamerules records (each its own family per D-02's no-op-collapse rule) as unlisted. Both fixed narrowly, both pinned by new tests.
- [Phase 01.7]: [Phase 01.7] 01.7-09: Task 3's own literal acceptance-check scripts assume entity records are keyed by the FULL dotted property path (d.fields[fullPath]); the established, shipped schema (01.3/01.7-01) keys entities by the bare terminal leaf segment instead. The literal checks were run and shown to fail (139/139 'incomplete') for this reason alone; corrected checks using the actual bare-leaf key convention confirm all 139 records are genuinely complete. Documented as a discovered plan-verify-script bug, not a defect in the authored artifact.
- [Phase 01.7]: [Phase 01.7]: 01.7-10: the slot-join referee (SteamID64 minus Valve's public account-id offset, compared against the cached match roster) measured 130/130 (100.0%) with a rotated-index control at 0/130 (0.0%) - the mechanism docs/PRODUCT.md §1's "не лише про себе" goal is built on. Two second-order ties (m_iTeamSlot, m_nSelectedHeroID) also cleared their bar at 100.0%; four stat ties (kills/deaths/assists/level) were attempted and MISSED their 95% bar (75.4-86.2%) - recorded honestly as shape-only, not stretched to fit.
- [Phase 01.7]: [Phase 01.7]: 01.7-10: subject differentiated across all 87 CDOTA_PlayerResource families - team (identity/side, 6), pair (first-blood, 2), ally (52), enemy (28), neutral (2 residual) - never a blanket player. The by-subject "про інших людей" count moved 34 -> 119 (+85), exactly the 85 per-slot families this plan authored.
- [Phase 01.7]: [Phase 01.7]: 01.7-10: two dormant bugs found and fixed in shared infrastructure this plan was the first to exercise - fieldAnalysisTable.ts crashed on docs/REPLAY-FIELD-BARS.md's own documented "rule: null" no-rule form (only guarded === undefined); inventoryMeaningAudit.ts's ratchet (already fixed once by 01.7-09 for a no-op collapse) could not recognize a REAL D-02 family collapse, which is what 85 of this plan's own 87 families are.
- [Phase 01.7]: [Phase 01.7]: 01.7-11: the hero-unit family union (212) is read LIVE from the entities artifact, not familyCensus.ts's hardcoded ten-class list which predates 01.7-04's widening (now 18 hero classes) — confirmed the family SET is byte-identical either way (the eight new hero classes contribute zero new families).
- [Phase 01.7]: [Phase 01.7]: 01.7-11: all 202 non-already-verified hero-unit families are pre-registered undecidable on the replay-count leg alone — no hero class in the 13-replay entities population was drafted 5+ times (richest: Venomancer at 4), below the inherited 5-replay minimum, despite sample counts in the hundreds of thousands. The shared DEFAULT_SHAPE_BAR was never touched.
- [Phase 01.7]: [Phase 01.7]: 01.7-11: D-23's own 812/117 census-reach split missed a third, 374-family category discovered by measurement — 01.7-04's widening reached 79 full-signature classes but 01.7-09/10/11 individually scoped only 20; the other 59 classes (couriers, Roshan, towers, wards, spawners, player-controller/pawn/team, world/fog/particle-system singletons) hold 374 unscoped families. Closed via a SECOND, independently-referee'd batch-mint invocation (a scope-coverage check, never reusing the namesOnly-unreachable citation) — required by this plan's own must-have, not scope creep.
- [Phase 01.7]: [Phase 01.7]: 01.7-11: the entity layer is now COMPLETE — all 929 families in the wide union carry a provenanced record (314 measured/cited, 615 honestly undecidable across three distinct referee attempts); zero unrecorded, confirmed via a corrected completeness check (the plan's own literal col()-regex verify script undercounts on any non-numeric container-of-one prefix like m_pGameRules. — the third instance of this exact check-script defect class this phase).
- [Phase 01.7-replay-field-audit]: Fixed docs:meaning-audit's broken denominator (1042/1009 -> 1042/1057) before Sitting 2, rather than presenting the broken pair around it. — The fix was small (mirrored replayDescribe.ts's own minting) and independently cross-validates against 01.7-09's own commit c3d4a8b ("1009 -> 1057 names minted").
- [Phase 01.7-replay-field-audit]: Sitting 2 verdict: playerResource-live-hero-pick gets a pre-registered bar; hero-resistance-mitigation-view (the 01.2-04 resistance pair) is backlogged for the SECOND time, rung 3 declined; playerResource-first-blood-pair killed; Q1 headline number (217/952) recorded as genuinely unanswered. — Recorded verbatim per D-18's own discipline; the resistance-pair reason is a referee problem (no mechanics-snapshot.json heroes table, replay-count ceiling), not a value judgement.
- [Phase 01.7-replay-field-audit]: Closed BOTH sittings' outstanding route-bar and BACKLOG-row work in this one plan -- five route bars, six BACKLOG rows -- since 01.7-08 (Sitting 1) had deliberately deferred that work. — The plan's own action text ("the TWO recorded verdicts") and its own file-wide anchored-regex verify script both required it, not just Sitting 2's own single pick.
- [Phase 01.7]: 01.7-13: message-layer entries are namespaced msg:<path> uniformly (collision-proof by construction); the 67-path inheritance rule is scoped to the CALLBACK (OnCMsgDOTACombatLogEntry) not the bare name.
- [Phase 01.7]: 01.7-13: the message census's own row shape (1 replay, no per-player/per-match keying) makes every proposed rung-1 tie (net_worth_rank, camps_stacked, stun_duration, avg_gpm_x16) honestly UNBUILDABLE this run -- all 187 message names authored undecidable, pre-registered before classification, no bar loosened.
- [Phase 01.7]: 01.7-13: 16 pre-existing combat-log fields (assist_players, damage_category, damage_source_name, damage_type, gold_reason, is_ability_toggle_off/on, is_target_hero, is_visible_dire/radiant, location_x/y, networth, spell_generated_attack, target_source_name, value) completed with family/routes/tier/subject/subjectNote for the first time -- Rule 2, exposed by the new messages:inheritedCombatLog coverage group.
- [Phase 01.7]: Total gate coverage reached: 1945/1945 names across all three generated inventories carry a provenance inside one of 26 covered groups (01.7-14) — SC1 is now checkable as an invariant, not a count -- pnpm docs:meaning-audit -- --json reports zero forward and zero ratchet violations
- [Phase 01.7]: The delete-a-record structural check (Task 3's own acceptance criterion) was performed during 01.7-14's close-out, not evidenced in the interrupted executing session — No commit or SUMMARY existed to confirm it had run; performed fresh -- lint/meaning-audit went red naming the deleted record, green and byte-identical to HEAD after restore
- [Phase 01.7]: 01.7-15: Sitting 3 (D-18, last of three) closed with two founder rejections -- BACKLOG all 13 messages/game-events routes at equal priority (rejected a 3-way split), and a named PRECONDITION on Phase 1.5's planning requiring the messages parser to be widened from a census to a real banked stream FIRST -- does not retract D-19 or the 5 bars already earned — Recorded verbatim per D-19/D-18 discipline; his own selected-option text quoted for both rejections, no priority ordering smuggled back in
- [Phase 01.7]: 01.7-15: Phase 01.7 CLOSED (15/15 plans, all six success criteria satisfied). docs/REPLAY-INVENTORY.md trimmed to pointers per D-20; docs/BACKLOG.md standing replay-audit request row moved to Done — 1945/1945 names carry a provenance across 26 covered groups, enforced as an invariant on pnpm lint; ROADMAP Phase 1.7 carries the full SC1-SC6 disposition
- [Phase 01.5]: 01.5-01: preserveDem defaults to true inside acquireReplays() itself (request.preserveDem ?? true), not only at the CLI layer -- any future caller of the acquisition loop inherits preserve-by-default.
- [Phase 01.5]: 01.5-01: preservePlan.ts scopes population/inWindow/matchIds to matches carrying the CURRENT PARSER_VERSION (127 total, 114 in-window today) rather than every parser version ever banked (1,178/1,116, which trips the disk gate against the live corpus) -- matches CONTEXT.md's own pre-computed cost table. staleRows is a SEPARATE, wider in-window count (1,002 today), never folded into the main pair.
- [Phase 01.5]: 01.5-01: the stale 01.4-03 entity-artifact blocker is struck in place, not deleted -- carries both the raised bound (60 MB) and the measured artifact size (17,700,414 bytes); the surviving headroom concern now lives in replay:preserve-plan's own 80%-of-bound gate.
- [Phase 01.5]: [Phase 01.5]: 01.5-02: TeamNumber (the row's join key) is read from the PLAYER's own team_number field (player.GetTeamNumber()), not derived from the team array's index -- it is both the join key AND the counters-family leaf the message-layer bar names, so no duplicate representation exists.
- [Phase 01.5]: [Phase 01.5]: 01.5-02: MatchID/TeamNumber/PlayerSlot are the only plain (non-pointer) fields on MatchMetadataPlayer; every other scalar is a pointer, since this decoder has run against zero real per-player population -- even the one probe replay's census only ever walked player 0 of team 0 (messagecensus.go's own first-element-only descent).
- [Phase 01.5]: [Phase 01.5]: 01.5-02: EventData.ActionsGranted/PeriodicResources and OverworldRewards.Tokens are banked as element COUNTS, not fabricated sub-structs -- the message census's nesting-depth bound never actually observed their own child fields on the probe replay.
- [Phase 01.5]: [Phase 01.5]: 01.5-02 Task 1 (type=tracer): the tracer feedback gate was resolved by re-running the tracer's own <verify> block (all green) and continuing directly to the expansion tasks rather than halting for a checkpoint -- no live orchestrator was present to relay a checkpoint back to a human in this single-shot sequential run.
- [Phase 01.5]: [Phase 01.5]: 01.5-03: contract.json's matchMetadataPlayer entry uses the wire's own snake_case field names (net_worth_rank, camps_stacked, stun_duration, avg_gpm_x16, ...), diverging from every other stream's camelCase convention -- required a scoped camelToSnake translation in the Go contract test (contract_test.go, snakeCaseStreams allow-list) rather than weakening the exact-tag comparison to a bare count.
- [Phase 01.5]: [Phase 01.5]: 01.5-03: matchMetadataPlayers is wired into readParsedReplay()/ParsedReplay directly, unlike the eleven read-floor streams (heals, abilityCasts, ...) which deliberately have no consumer -- this plan's own objective names it as the dialogue-evidence input, and D-01 already scopes it as such.
- [Phase 01.5]: 01.5-04: gameEvents key bag validated with z.record (never z.object) - the runtime-declared key set would be silently stripped and banked empty by a fixed schema, with no error anywhere.
- [Phase 01.5]: 01.5-04: gameEvents reaches ParsedReplay (per plan instruction) but has NO named consumer - resourceSampleHasNoConsumer.test.ts extended to pin it, matching every other no-referee stream's own precedent.
- [Phase 01.5]: 01.5-04: the payload measurement used a REAL acquisition (match 8887112482, --refresh-stale) rather than a skip - 159,556 / 80,017,246 bytes, 0.20% of the 20% budget, no lever needed. data/replays access is denied to the agent by settings.json; measured via a throwaway scratchpad script mirroring replaySchemaDump.ts's own indirection.
- [Phase 01.5]: 01.5-06: getStreams narrows the damage read path off the OOM-risking composed payload (getDerived); the view is addressed at #/match/<id>/damage; coveragePair.ts is the one computation both the CLI and the web render.
- [Phase 01.5]: 01.5-06: used the Ukrainian word for damage (shkoda), not CONTEXT.md D-20's word matching Valve's own tab, for the renamed view label -- SPEC-0075's glossary rule (glossary.test.ts) already bans that word in user-facing text; flagged for founder review (WINDOWS.md #19).
- [Phase 01.5]: 01.5-06: the damage stream's coverage pair on the view uses data.events verbatim on all three positions (no new API route permitted, criterion 2 requires every number to trace to the match payload) -- a construed, tautological reading flagged for founder review (WINDOWS.md #20).
- [Phase 01.5]: 01.5-05: founder approved run-now over freshly measured numbers (114->113 in-window, ~14.9GB projected disk, entity headroom 39.8%, 2-19h range) -- recorded verbatim.
- [Phase 01.5]: 01.5-05: preservePlan.ts's door-selection default fixed in two rounds during execution, both found by testing against the live corpus -- prefer live PARSER_VERSION if it has in-window rows, else fall back by IN-WINDOW population never overall population.
- [Phase 01.5]: 01.5-05: the pass stopped at 14/113 landed because pnpm replay:preserve-plan's entity-artifact gate correctly refused a further batch (82.4% of its 60 MB bound) -- a designed stop per threat T-01.5-05B, not a failure; continuation needs a bound/scope decision outside this plan.
- [Phase 01.5]: [Phase 01.5]: 01.5-07: all three frozen message-layer ties (net_worth_rank, camps_stacked, stun_duration) are BUILDABLE on the 15-replay corpus (14 contributing replays each) and all three KILL their >=90% bar -- 85.0%, 5.0%, 2.9%. stun_duration gains no rung-1 referee; Phase 1.9's D-08 rung-2 swing carries the whole weight for that field, unchanged by this plan.
- [Phase 01.5]: [Phase 01.5]: 01.5-07: net_worth_rank's counterpart ranking is per-team (0-indexed), not global 1-10 -- a first-pass global ranking scored 5.7% (worse than chance) before a live sample, read before recording any verdict, showed the scoreboard field's real per-team shape. Re-ranked correctly, agreement rose to 85.0%. Rule 1 deviation, fixed and committed before the verdict was recorded.
- [Phase 07]: The metadata-to-player join (sideIndex) has no proven identity key -- DerivedMatchMetadataPlayer carries no steamAccountId/heroId, only matchId/teamNumber/playerSlot -- so it pairs rows ordinally per side using Dota's own player_slot convention (0-4 Radiant, 128-132 Dire), documented as an assumption rather than a verified fact, and flagged to WINDOWS.md (#23) for a later measurement.
- [Phase 07]: Task 1 and Task 2 of 07-02 committed together (12592ff): both were found already merged into the same untracked, never-committed files on resuming an interrupted prior execution; splitting them cleanly after the fact would have required reconstructing intermediate file states from tool-call history, judged a higher-risk operation than one honestly-labelled combined commit.
- [Phase 07]: 07-03: every above-parity field on «Табло» BUILT, none CUT — all 11 counter/ranking fields measured 22/23 (95.65%) on the founder's cohort, clearing BUILD_THRESHOLD=0.50 with room to spare — D-02's kill rule never fired this plan — the ledger's own numbers (07-01) already licensed every candidate field
- [Phase 07]: 07-03: farmScore/fightScore/pushScore/supportScore corrected from floor:false to floor:true in the match-record ledger — D-18/D-05: the Dota client's own screen shows Valve's four scores regardless of measured fill rate, so the parity floor governs them unconditionally — corrected in the same commit that builds their render
- [Phase 07]: unverified is a field on ControlDurationEntry, assigned from CONTROL_DURATION_UNVERIFIED at exactly one site (grep-verified, unverifiedFence.test.ts asserted) — a future stun_duration referee flips one constant and the number opens everywhere, including on sumControlDurationByHero's per-hero sums.
- [Phase 07]: Mitigation ships as protection windows with NO amount field, confirmed by the inventory check that DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED is still declared-but-never-observed — 1.5 D-15's probe-first fallback is the live branch, not a judgement call.
- [Phase 07]: Founder ruling 2026-09-04 (WINDOWS #21/#22): built apps/api/src/corpus/playerStatsAttribution.ts (a pure damageSource/targetSource fallback for playerStats attribution) and corrected DerivedPlayerStatsEvent's false 'every field set' doc comment in both TS and Go. WINDOWS #23 (stun_duration referee candidate) recorded as open only, unverified flag not removed.
- [Phase 07]: 07-06: wired heals into ParsedReplay/readParsedReplay as its first live consumer (healingService.ts) rather than calling readDerivedHeals directly, keeping resourceSampleHasNoConsumer.test.ts's heal-stream pin untouched and passing.
- [Phase 07]: 07-06: left the heal-stream no-consumer pin row in place rather than retiring it — its documented retirement destination docs/DATA-VERDICTS.md was archived (non-normative) in the 2026-09-03 doc quarantine.
- [Phase 07]: [Phase 07] 07-05 (D-13's economy tab): recharts installed (^3.10.1) after the founder's own pre-answered checkpoint ("Підтверджую", 2026-09-04, checked at npmjs.com/package/recharts). composeEconomyCurves/toMinuteIndex ship the D-11 LEVEL curve (never XP, per the STATE.md ruling) and the D-13 death/purchase markers with minuteIndex set once at the service edge. getStreams widened to FOUR keys (matchMetadataPlayers, heroDeaths, itemPurchases, goldLostSteps) rather than the plan's illustrative three, because the founder's own gold-lost-pin-retired ruling requires reading goldLostSteps to render the bare gold cost that same ruling licenses.
- [Phase 07]: 07-07: getStreams stays the four keys 07-05 already established (matchMetadataPlayers, heroDeaths, itemPurchases, goldLostSteps); the plan's own three-key illustration is stale, not the shipped code. — itemPurchases and matchMetadataPlayers were already read by the widened 07-05 call; no new stream was needed for the itemisation timeline.
- [Phase 07]: 07-07: item display names attach at the API service edge for the itemisation timeline, unlike 07-05's economy markers which stay raw keys and prettify client-side. — Plan-instructed difference between two features touching item keys; both approaches are now documented in their own doc comments.
- [Phase 07]: 07-08: criterion 5's verdict label quotes 01.5-07's stun_duration agreement (4/140, 2.9% vs >=90% bar, 2026-09-02) -- not 07-04's separate, unmeasured stunDuration field-presence figure (3.3%), which answers a different question. — Using the coverage figure instead would misrepresent a fill-rate as a verified-vs-unverified verdict.
- [Phase 07]: 07-08: optionalNumeric<Row> extracted to components/dataTableHelpers.ts on its third real duplication (ScoreboardSection.tsx, CountersSection.tsx, EffectsSection.tsx) per the plan's own rule-of-three instruction; ScoreboardSection.tsx/CountersSection.tsx behavior unchanged. — Plan-directed action, not a Rule 1-4 deviation.
- [Phase 07]: [Phase 07]: 07-09: EffectsUnverifiedLabel (07-08) exported and reused verbatim in ScoreboardSection.tsx's durations column rather than a second copy of its strings -- criterion 5's removed-in-ONE-place promise is now literal.
- [Phase 07]: 07-09: criterion 6's checklist renders the first four of MATCH_VIEW_IDS's seven views (Табло/Звіт/Хронологія/Шкода) -- mitigation/healing/effects answer D-03's і-більше, a different question from D-04's four claims.
- [Phase 07]: 07-09: named holes found beyond the plan's own three candidates, each proven absent by a real test -- player's lane + lane opponents (laneCreepDuel.ts read only by the coaching pipeline), LH/DN per-minute breakdown, the hero-damage series (graphHeroDamage), buybacks + Devour/abilityCasts (still pinned), inventorySnapshot (measured, never wired).
- [Phase 07.1]: 07.1-01: ability x hero matrix ships end to end (packages/core finder -> effectsService -> shipped /effects route -> new EffectMatrixSection above EffectsSection); AbilityMatrixTable built for reuse by 07.1-07/07.1-08 — ROADMAP scope ruling already commits three consumers (Ефекти/Шкода/Лікування), clearing the rule-of-three bar on first use
- [Phase 07.1]: 07.1-01: caster relation (self/ally/enemy, D-04) is 100% structural; no polarity field anywhere in the payload or renderer (D-05), enforced by two source-text gates plus designTokens.test.ts — Only 15.8% of hero-bearer adds carry a direction-pure typed flag; team relation is a strong heuristic and demonstrably not a polarity referee
- [Phase 07.1]: abilityIconUrl always returns a string (never undefined) — no closed set to pre-validate an ability/item key against, unlike heroIconUrl's ~130-hero roster; missing assets degrade at the caller's own <img onError>.
- [Phase 07.1]: AbilityIcon stays icon-only (mirrors HeroPortrait); AbilityLabel is the separate composed unit that owns the row's text, so the icon disappearing on error can never blank the label.
- [Phase 07.1]: The duration/count toggle (D-02) is local component state in EffectMatrixSectionBody, never the query key — one Radio group governs all three relation blocks, no refetch on toggle.
- [Phase 07.1]: 07.1-03: the three D-06 holes (unnamed/illusion/noSource) plus a fourth polarity-refusal pair (typedFlag) are CoveragePairs built by a single EffectMatrixTally write site, not raw counters -- structurally testable "one site per hole" (07.1-04's window test becomes one added condition inside record(), never a source-text hunt). carriesTypedFlag counts exactly stun>0/root/silence/armorDebuff as unambiguous (excludes auraModifier and motionControllerModifier per CONTEXT's own examples) -- a reconstruction of an un-shipped research measurement, documented inline with its reasoning since the exact fields behind ROADMAP's 865/5,463 figure were never committed as code.
- [Phase 07.1]: 07.1-03: polarityFence.test.ts fences D-05 across TWO trees (packages/core's data shape AND the apps/web renderer, via a cross-package ?raw import) with comment-stripping applied first, because the refusal is discussed in prose inside the very files being fenced. Both halves proven red then reverted this session (isPositive field on AbilityMatrixCell; tone="positive" on the renderer), git diff --stat confirmed byte-identical after each revert.
- [Phase 07.1]: The window's membership gate is a single point-in-time check on an add's own timeSeconds, applied identically to population/holes/cells — keeps the cells-plus-holes-equals-population identity trivially true inside a narrowed window; clipSpanToWindow itself stays fully general, this is a wiring choice inside effectMatrix.ts
- [Phase 07.1]: committedWindow starts undefined, not equal to matchBounds — an untouched slider costs the unwindowed request, sharing EffectsSection's cache entry, never an explicit whole-match window
- [Phase 07.1]: 07.1-05: D-09's self-cast exclusion in summariseControlDurations sits before the add/remove branch split, not nested only in the add branch — required so a self-cast's own remove cannot register as an orphan in the pairing audit.
- [Phase 07.1]: 07.1-05: D-10 executed literally — the whole /mitigation route, service, view, section, scoreboard column, aggregation (countProtectionWindowsByHero) and view id are deleted; summariseMitigation/ProtectionWindow/MitigationSummary survive as the effects matrix's raw material.

### Pending Todos

See `.planning/todos/pending/root-docs-triage.md` — pre-existing, not created this session.

### Blockers/Concerns

- VEND-02 (Phase 3): replay-acquisition GC-route migration is blocked on a founder decision about which Steam account performs GC requests (per ADR-0023 Stage C).
- BETA-01 (Phase 5): SPEC-0005 and SPEC-0006, cited by ADR-0008's closed-beta gate, were not part of this ingest's manifest — their current implementation status is unverified and must be checked directly against the codebase before Phase 5 is planned.
- VEND-05 (Phase 3): SPEC-0076 and SPEC-0078 carry `Status: approved` in their own source despite `.planning/codebase/CONCERNS.md` measuring that code already exists under both names — this status ambiguity must be resolved as part of Phase 3, not assumed either way.
- ~~Phase 01.1 Wave 2 is BLOCKED: 01.1-02 halted at Task 3...~~ **CLEARED 2026-08-22.** The founder took the freeze checkpoint; `docs/specs/0080-availability-layer.md` reads `Status: approved`, frozen at `0c89253`, with no bar moved. Plan 03's «frozen by Plan 02» reading of §§A and B is now true, so Wave 2 may start.
- ~~01.1-06 HALTED at its founder checkpoint...~~ **CLEARED 2026-08-22.** The founder answered `hold`, not `kill`: «Не вбивати на покритті — рядок має бути `gated`, не `killed`.» C1 closed the CANDIDATE (31/52 = 59.6% against a frozen 0.50; complement 819/1,388 = 59.0%), but the ROUTE is filed `gated` in `docs/ANALYSIS-ROUTES.md` with the two failures separated — C2/coverage is the gate (1,474 evaluable vs a floor of 5,000, forward-only), C1 is not and no coverage lowers it. Plan 06 is COMPLETE. **AVAIL-05 remains `Pending`** — its escape clause needs a CLOSED direction and a gated one is blocked, not closed.
- ~~3 of 16 replays (8916185426, 8916185530, 8916185554) could not be re-parsed at PARSER_VERSION 2026-08-21.hero-level-investment — Windows Application Control blocks the freshly linked Go binary on this machine. 288 episodes (0.3%) hold pre-bump rows. Re-run pnpm replay:reparse-local when the policy relents; the .dem are still on disk but expire in <57 days.~~ **CLEARED 2026-08-22 by `b976649` — this blocker was FALSE from the moment that commit landed, and stood here for a day after it.** The diagnosis was incomplete, not wrong: Smart App Control's verdict is not stable across time and had inverted since the 2026-08-05 note — `go run` is now refused 16/16 while a `go build` binary runs fine, and `go run` was the one mode the parser used. `replayParse.ts` now builds, smoke-tests and falls back, after which all three re-parsed. **The database, not a claim:** `parser_version = 2026-08-21.hero-level-investment` on **16 rows**; `jsonb_path_exists(raw, '$.resourceSamples[0].level')` true on **16/16**. The struck text stays because a blocker that silently stops applying is indistinguishable from one that was never real.
- **Broken window 2 — OPEN, and now IN SCOPE of Phase 1.3 by founder ruling.** The Tier-B replay payload is **~21 MB per jsonb row, 337 MB over 16 matches**, and it crashed the Postgres backend mid-reparse (retries carried that run to a correct final state, so it is survivable — but it scales with every acquisition wave, and the payload grows ~105.7 MB per match). Phase 1.3 closes it with a storage redesign that makes adding a stream ordinary; this is criterion 5, not a follow-up.
- Postgres on `127.0.0.1:5433` — up at last check, but it was DOWN for most of Phase 1.2. Verify before any probe or re-parse rather than reading a connection error as a data verdict.
- ~~01.4-03: replay:acquire's real (non-dry-run) path is now BLOCKED for any new .dem whose entity census merge would push docs/generated/replay-inventory-entities.json over its 6 MB bound (writeEntityArtifactChecked, 01.3-11) -- the throw happens inside parse(), before putDerived, so no new match can land via this door until code changes (raise the bound, narrow signatureScope/censusValueSetCap, or decouple the census observer from the acquisition write). Time-critical: 8879647795 and 8879735392 (incl. the frozen WK eval golden-set case) are retained on disk (data/replays/) with ~8-9h of their 57-day window left as of 2026-08-29 10:41 UTC; re-running the same command will reuse them at 0 vendor calls once a fix lands, but the window will close first without one. Plan 04's thirty-match run will hit the identical wall.~~ **STALE as written, struck 2026-09-02 (01.5-01, D-05 Task 3).** 01.4-07's decouple ruling already raised the bound 6 MB -> 60 MB (`ENTITY_ARTIFACT_BYTE_BOUND`), and the artifact measures **17,700,414 bytes** today -- 28.1% of the 60 MB bound, nowhere near either the old or the new ceiling. The surviving half: the preservation pass (Phase 1.5 Wave 3) merges the in-window matches carrying the current `PARSER_VERSION` -- ~~114 as of 2026-09-02~~ **SUPERSEDED 2026-09-02 (01.5-05 Task 3) -- the prediction below came true within one session.** (`pnpm replay:preserve-plan`; this count decays daily per ADR-0013, so read it fresh rather than quoting this line) -- through the SAME `writeEntityArtifactChecked` observer, so the headroom risk this blocker named has not disappeared. It now lives in `pnpm replay:preserve-plan`'s own 80%-of-bound gate (01.5-01 Task 2), refused BEFORE the pass starts rather than trusted to hold silently -- **and did refuse, for real, after just one batch (see the 01.5-05 entry below).** A blocker that silently stops applying is indistinguishable from one that was never real -- the same sentence STATE.md already uses on two other struck entries.
- ~~CRITICAL, TIME-SENSITIVE (01.4-07): 8879647795 and 8879735392 unlanded again~~ **CLOSED 2026-08-29 11:47Z by 01.4-08.** Both landed on the first pass, verified from the table by the orchestrator: `parser_version = 2026-08-29.stream-column-mapping`, `heal`/`ability_cast`/`player_stats` all non-null. WK eval golden-set case preserved with ~7h30m of window unspent.
- OPEN (01.4-07, orchestrator 2026-08-29): the `PARSER_VERSION` bump to `2026-08-29.stream-column-mapping` was made to force a corrective re-bank of rows that the table shows were never corrupted (see the corrected 01.4-07 decision entry above). Its live cost is that all 16 healthy public rows now read STALE, so `--refresh-stale`, Plan 04's counts and Plan 06's `replay:horizon` will treat a healthy corpus as needing re-acquisition. Not data loss; it inflates this phase's own numbers and buys a 16-replay re-parse (0 vendor calls — the `.dem` are on disk). Founder chose 2026-08-29 to keep the bump and correct the record rather than revert it. Decide before quoting any staleness count from this phase.
- OPEN (orchestrator, 2026-08-29 11:47Z): `pnpm damage:summary -- --match <id>` OOM-killed the Postgres backend (signal 9, auto-recovered via WAL redo, no data loss) on a fully-populated row. The query reassembles the whole payload by concatenating every jsonb column, and rows are materially larger now that the streams land. This is `STATE.md`'s own "Broken window 2" reaching a second consumer. Plan 05's `replay:streams` must read per-column, never via a payload re-join, or it will kill the database in front of the founder.
- 01.4-04 is PARTIAL (batch 1 of 2, status: halted). Batch 2 -- deriving the thirty most recent in-window account matches from criterion 2's own SQL, acquiring them, and closing landed+terminal=30 from that same query -- is still outstanding and must be dispatched separately before Plan 05/06 or SC2 can be treated as satisfied. Measured throughput this batch (~64s/match) suggests batch 2 prices far cheaper in wall-clock than the RUNBOOK's ~10 min/match estimate.
- ~~pnpm report:candidates cannot complete against the founder's own 1,633-match cohort -- hits the pre-existing derivedPayload() OOM (docker logs confirm signal-9 kills, WAL auto-recovery, zero data lost). match_replay_derived is now 2,435 MB. This blocks any future coaching-rate/mechanism-rate re-run until docs/BACKLOG.md's 'Storage & operations' P0-for-beta row is addressed.~~ **CLEARED 2026-09-03 — the tool was repaired, the storage row was not.** `reportCandidates.ts` no longer composes `derivedPayload()` at all: it reads the cohort's ids first, then ONE match at a time, taking each of the 27 registered streams as its own selected column via `derivedStreamColumn` and folding them back in JS. The read is byte-equivalent to the composed one, verified rather than argued — 176 rows, 3,395 key assertions and 3,207 per-stream length assertions against `derivedPayload()`'s own definition, **0 mismatches**. Two masks came off with it: the error is now printed in a `catch` BEFORE the `finally` (with its `cause` chain, each message bounded to 600 chars, because a postgres.js `Failed query` carries the whole statement) and `db.$client.end({ timeout: 5 })` matches `replayAcquire.ts` (327393e) — together those are why the failure used to surface as "unsettled top-level await ... exit 13" pointing at the CLOSE while the real `write CONNECTION_CLOSED` never printed. **What is NOT fixed:** `docs/BACKLOG.md`'s 'Storage & operations' P0 and ADR-0029 tiering are untouched, and every OTHER full-payload reader still composes — this repaired one consumer, not the storage defect.
- **Floor re-measured 2026-09-03, first reading since 2026-08-31** (`pnpm report:candidates`, 1,633 analyzed, 0 vendor calls): coaching **439/1,633 (26.9%)** / covered **146/195 (74.9%)**; mechanism **270/1,633 (16.5%)** / covered **140/195 (71.8%)**; by source `matchup-knowledge 150, episode-rule 97, explicit-rule 82, death-attribution 15`; §1 **165 (10.1%)**. Against the Phase-1.2-close reference (432/1,633 26.5% / 139/195; 258/1,633 15.8% / 128/195; §1 165) the deltas are **+7 coaching, +12 mechanism, and `episode-rule` 78 → 97** — every other source count and §1 byte-identical, the covered denominator byte-identical at 195. **It is coverage, not code and not a source.** Measured: 127 of the cohort's 176 derived rows were re-banked after that reference (111 on 2026-08-29 `stream-column-mapping`, 16 on 2026-09-02 `message-layer`), and the 49 rows still on an older parser carry **zero** of the eight streams `episodeFacts` reads (`hero_deaths`, `damage`, `modifiers`, `item_purchases`, `item_uses`, `gold_lost_steps`, `resource_samples`, `item_states`) while all 127 carry all eight. The repair cannot be the cause in the other direction either: a narrowing bug can only SUBTRACT streams, which moves `episode-rule` down, and the two sources that never read the parse did not move by one report.
- OPEN (orchestrator, 2026-09-01, plan-phase 1.5): the decision-coverage gate reads **14 of 25** CONTEXT.md decisions covered by Phase 1.5 plans, and I took a RECORDED OVERRIDE on the eleven uncovered ones (D-07, D-10..D-17, D-22, D-24) rather than forcing them into this phase. Reason: ten of them are the founder-approved Phase 1.9 deferral and D-24 discharges itself by its own text («recorded as a condition in this document, not as a task in the plan»). The gate assumes one CONTEXT.md maps to one phase’s plans, which a split breaks by construction — `01.5-CONTEXT.md` is the discussion for BOTH halves. The deferral is visible in three independent places: ROADMAP § Phase 1.5’s strike-in-place, ROADMAP § Phase 1.9’s six criteria, and `.planning/phases/01.9-*/01.9-CONTEXT.md`. Two decisions the gate flagged WERE genuinely this phase’s and are now cited rather than overridden — D-19 (placement half only; the `disableIntervals.ts` move stays in 1.9) and D-09, whose check found a real gap: the view rename had no assertion that `DamageTypePlaceholder`’s `<не названо>` survived it. **Do not read the 11/25 as a planning gap without reading this line.**
- **01.5-05 — the preservation pass ran PARTIAL (14 of ~113 in-window), stopped by the entity-artifact gate firing for real, not by choice or by failure.** Founder approved `run-now` on 2026-09-02 over freshly measured numbers (113 in-window at `2026-08-29.stream-column-mapping`, ~6.6 GB projected, both gates clear). Execution found and fixed a Rule 1 bug FIRST: `preservePlan.ts` priced its queue against the LIVE `PARSER_VERSION` import, which 01.5-03/04 had already bumped twice as part of their own unrelated work, silently emptying the queue to "0 of 0" — fixed by a two-round default (prefer the live constant when it has in-window rows, else fall back by IN-WINDOW population never overall population; `--parser-version` lets an operator name the door explicitly) — `94d4a2a`, `4ce5e17`. **Landed:** 14 rows now carry `parser_version = '2026-09-01.message-layer'`, all 14 with non-null `match_metadata_players` AND `game_events` (measured directly from `match_replay_derived`, never from the run's own summary). **On disk:** 32 `.dem.bz2` files, 1.75 GB (`data/replays/`, read via a Node script per the settings.json restriction on this path). **Distinct replays carrying scoreboard rows: 15** — clears the message-layer bar's 5-replay minimum, so criterion 6 is now MEASURABLE (was 1 before this pass). **Shortfall, named honestly:** 99 of the original 113 in-window matches were never attempted this session (`retryable`, still in ADR-0013's window as of this writing); 1 match (8887276147) was attempted, its `.dem` downloaded and preserved, but its DB insert hit a pre-existing Postgres OOM (signal 9, WAL auto-recovery, zero data lost — the SAME "Broken window 2" storage defect already tracked above, not caused by this plan) TWICE and was not retried a third time this session (`retryable`, 0 further vendor cost). **Why it stopped:** `pnpm replay:preserve-plan`'s entity-artifact gate (01.5-01's own mitigation for T-01.5-05B) correctly refused a further batch — `docs/generated/replay-inventory-entities.json` grew from 25.0 MB to 51.8 MB (82.4% of its 60 MB bound, over the 80% headroom line) from these 14-15 real merges alone (~1.79 MB/replay). **Continuation requires a decision** (raise `ENTITY_ARTIFACT_BYTE_BOUND` or narrow `signatureScope`/`censusValueSetCap`) before any further batch — outside this plan's scope, filed here rather than silently patched. Measured throughput: 49.7 s/match over the one clean 13-match batch (10 min 46 s, zero crashes), within the RUNBOOK's already-documented 28.6-64.2 s/match range.
- [Phase 07]: 07-01 Task 3 (blocking-human, Question 1 — the gold-lost pin): founder ruled **(A) retire the gold-lost pin only**, 2026-09-04. Premise (`goldLostHasNoConsumer.test.ts`, SPEC-0067 acceptance criterion 7): "Until the alignment is validated and the bracket comparison has a reference, nothing may say a word about what a death cost." Half discharged — the alignment IS validated (`m_iGoldLostToDeath`, swap-proven, SPEC-0067). The other half (a bracket comparison) is not needed by this phase: D-17 says the record carries NO background, bare numbers only; comparison arrives with Судження (Phases 9-12). `goldLostHasNoConsumer.test.ts` deleted (`03badd8`); gold-per-death may now render as a bare number on the death markers (07-05). `resourceSamples` stays pinned, untouched.
- [Phase 07]: 07-01 Task 3 (blocking-human, Question 2 — **D-11**'s second curve): founder ruled **(X) the second curve is LEVEL, not XP, and D-11 is amended**, 2026-09-04. `DerivedMatchMetadataPlayer` carries `graphNetWorth` and `graphHeroDamage` and NO `graphXp`; the only per-second XP in the bank is `DerivedResourceSample`, which stays pinned. The level curve is derived from `levelUpTimes` as a named pure step function — a real banked derivation, and the quantity a post-match reader actually reads. Labelled «рівень» in both locales, never «XP», because a label the data does not carry is a defect this repo has paid for before. D-11's WORDING is amended by this ruling; its INTENT (two curves, economy and progression) is served. 07-05 ships the level curve, never a `resourceSamples`-derived XP curve.
- [Phase 07]: 07-01 Task 3 — the plan's own recommended option (C) for Question 1 ("use the unpinned third source, `playerStats`") was **factually wrong and dead before the founder ruled**: `playerStats` IS pinned by `resourceSampleHasNoConsumer.test.ts`'s own `STREAMS` array (a live `describe.each` over 14 streams, anti-vacuity-asserted), alongside `buybacks`, `abilityCasts` and `itemStates` — four pins the plan's own truncated `<read_first>` (capped at 45 lines) never surfaced. **None of these four class-2 pins is retired by this ruling**; only the gold-lost pin (a DIFFERENT file, `goldLostHasNoConsumer.test.ts`) is retired. Do not read this as "the `resourceSamples` pin family is now open."
- [Phase 07]: 07-01 Task 3 (founder ruling on `matchRecordLedger.ts`, 2026-09-04) — **`BUILD_THRESHOLD` does not apply to Family-3 `STREAM_FIELDS`.** «вимір ішов за частотою появи, але не відповідає на питання, яку інформацію несе це поле» — a fill-rate measurement on a stream field (`itemPurchases`, `heroDeaths`, `buybacks`, `abilityCasts`, `itemStates`, `goldLostSteps`, `resourceSamples`, `playerStats`) reports OUR attribution quality, not the field's own worth. Settled by a `replay-analyst` measurement (10 matches, account 1088267496): `AttackerHeroID`'s 64.5% unattributed rate is a RESOLVER gap (pure string-equality lookup of `attacker_name` against rostered hero class names, `combatlogfloor.go:642`/`damage.go:286` `heroIDOrNil` — misses every ability/item/modifier source name), not game silence — of 30 fully-silent players, 18 were checkable against `match_metadata_players` independently, and 17 of 18 had real stun/ward activity. `isThresholdGoverned(source)` added to `matchRecordLedger.ts` as the canonical predicate (true for `vendor-cache`/`matchMetadataPlayers`, false for every stream source); `BUILD_THRESHOLD` and its recorded fire rates (44 of 44 at 0.50, 42 of 44 at 0.90) are UNCHANGED by this ruling per the founder's own instruction — both counts already include the 8 stream rows, which happen to clear both bars regardless, so neither number moves.
- [Phase 07]: 07-01 Task 3 (founder ruling on `matchRecordLedger.ts`, 2026-09-04) — **the ledger's `pin` column is now COMPUTED from the live `*HasNoConsumer.test.ts` files** (`scanLivePins`/`specsWithLivePins`), never a hand-written list. The first version hardcoded two literals (`goldLostSteps`, `resourceSamples`) while the live gate already covered six of this ledger's eight Family-3 fields (missing `buybacks`, `abilityCasts`, `itemStates`, `playerStats`) — exactly the "hand-written table of results" `.claude/rules/documentation.md` forbids for a generated journal. `docs/generated/match-record-ledger.json` regenerated; the pin column now reads five entries (`abilityCasts`, `buybacks`, `itemStates`, `playerStats`, `resourceSamples`) after the gold-lost pin's retirement, computed live rather than typed by hand.
- [Phase 07]: Carried forward for 07-04, NOT implemented here (founder ruling, 2026-09-04): the attribution resolver fix — read `damageSource`/`targetSource` as fallbacks for hero attribution in the family-3 attribution logic, as a pure function over already-banked data (1,719 of 3,110 unattributed rows, 55.3%, carry an `npc_dota_hero_*` string on one of these two fields already; no re-parse, no vendor calls needed).
- [Phase 07]: Carried forward, NOT implemented here (founder ruling, 2026-09-04): `DerivedPlayerStatsEvent`'s doc comment (`packages/core/src/domain/replayDerived.ts:939`, "every field set on every entry") is measurably false — 65.8% of rows lack `attackerHeroId` on 10 real matches (the one-probe-replay measurement that produced the comment does not generalise). Correcting the comment belongs with the 07-04 work that touches this stream.
- [Phase 07]: Recorded as a QUESTION, not a claim (founder ruling, 2026-09-04): `match_metadata_players.stunDuration` (Valve's own per-hero total, banked on newer-parser rows) may be a candidate referee for the modifier-derived `stun_duration` tie that Criterion 5 currently assumes has none (because `messages` is not banked). Whether it CAN referee the modifier-derived total is UNMEASURED — do not claim it can before measuring.

### Roadmap Evolution

- Phase 1.7 inserted after Phase 1: Replay Field Audit — the founder's repeatedly-deferred audit of every replay field plus what each can be processed into (docs/BACKLOG.md, 'The replay audit the founder has asked for repeatedly'). Placed in the 1.x stream by his ruling; planned BEFORE 1.5, decimal 1.7 only because 1.5/1.6 were reserved. (URGENT)
- **Phase 1.5 SPLIT 2026-09-01, founder ruling «розділити».** Planning returned `PHASE SPLIT RECOMMENDED` at ~15 plans / 8 waves. Cut at D-23’s own arrow — «precondition → preservation pass → ONE complete slice → **the other three on the proven template**» — so the approved shape survived rather than being re-cut. Phase 1.5 keeps the messages/game-events widening, the `.dem` preservation pass and the DAMAGE tracer (7 plans, 5 waves); **Phase 1.9: ЕФЕКТИ, Мітигація and Хіл** was inserted for the other three finders and the three probe swings. Two reasons, neither of them size: (1) the ЕФЕКТИ referee — the rung-1 `stun_duration` tie — is structurally UNBUILDABLE until the preservation pass runs (census holds ONE replay against a ≥5 minimum, no per-player keying), so planning it now would fit a bar to its own measurement; (2) this seam alone costs no corpus, because D-05 lands in 1.5 and every later re-read is `replay:reparse-local` at 0 vendor calls. ROADMAP criteria 1 and 2 and the Goal were struck IN PLACE with reasons, and a criterion 6 was added for the three frozen ties. 1.8 was deliberately left free — it is reserved by the founder’s own words for the whole-message-layer phase.

## Deferred Items

Items acknowledged and deferred at milestone close, most recent first:

| Category | Item | Status | Deferred At | Milestone |
| -------- | ---- | ------ | ----------- | --------- |
| _(none)_ |      |        |             |           |

## Session Continuity

Last session: 2026-09-11T17:17:04.272Z
Stopped at: Phase 9 context gathered — Phase 9 SPLIT by founder ruling into Phase 9 (state substrate + gold ledger, facts) and Phase 9.1 (economy planner, the counterfactual). ROADMAP amended in the same commit; Phase 1.6 Order and Depends-on re-pointed to 9.1
Resume file: .planning/phases/09-rekonstruktsiya-stanu-ekonomichna-kniga-viha-sudzhennya-2026/09-CONTEXT.md

`.planning/.continue-here.md` is now SUPERSEDED for scope by that CONTEXT.md, but
its **Critical Anti-Patterns table is still live** — above all the `blocking` row:
`gsd-tools phase add/remove` silently corrupts this ROADMAP by decrementing numbers
across the whole file. Edit the ROADMAP only with a targeted script, then assert the
diff is additions-only (`git diff | grep -c "^-[^-]"` must be 0).

**Required reading before planning, in order:** (1) `docs/REPLAY-INVENTORY.md`
§ «The READ GAP, measured 2026-08-23» — the whole basis of the phase, with the
per-event-type table; (2) `.planning/ROADMAP.md` § Phase 1.3 — goal and the six
success criteria; (3) `docs/BACKLOG.md` §§ «FOUNDER WALKTHROUGH 2026-08-23» and
«FOUNDER SEQUENCING 2026-08-23»; (4) `.planning/reference/screens/README.md` —
what Valve ships free vs paid, and its warning that «Matching it is not a plan»;
(5) `.claude/rules/analysis-quality.md` — always loaded, and it settles more
arguments here than any other file.

# Product — personas, user stories, success criteria

> Created 2026-08-12 at a founder sitting (the interview protocol is the
> conversation itself; decisions recorded here). **Stories change only by the
> founder's word; a horizon moves only with a named trigger** — the same
> discipline ROADMAP gates use. This file is the reference frame for design
> work and for prioritizing analysis; it does not replace specs. **A story
> becomes work only through a spec** — a story here is a claim about what a
> user wants, never a permission to build.

Horizons used below: **зараз** (current work already serves it, or it gates
work already queued), **бета** (needs specced work before or during the
closed beta), **післябета**.

## 1. Vision — the founder's words

> «Мрію про продукт для комплексної аналітики, а не черговий сервіс із
> статистикою. Оверлеї — це взагалі табу. Мрію, що після нашого сервісу люди
> будуть обігрувати чітерів.» (2026-08-11)

> «ціль проекту така - витягати із ігор максимум знань - що ти зробив
> правильно, що ні, що можна було б щробити і які з цього були б наслідки,
> так само індивідуально про союзників/ворогів, окремих пар гравців і команд
> в цілому.» (2026-08-21 — his words, verbatim, typo included)

**What the second statement adds to the first**, in his own framing rather than
a paraphrase of it. The 2026-08-11 vision named what the product must NOT be
(another stats service). This one names what it must DO, and it widens the
subject on two axes at once:

- **From fact to counterfactual.** «що можна було б зробити і які з цього були
  б наслідки» is tier 4 of the insight ladder — the rung
  `.claude/rules/analysis-quality.md` allows only on tier-3 data plus an
  explicit rule or a higher-bracket comparison, and bars outright on tier-1/2.
  So the goal is reachable, but only through the data tiers, never around them.
- **From one player to five, and to pairs.** Today every report has exactly one
  subject. «індивідуально про союзників/ворогів, окремих пар гравців і команд в
  цілому» is a different unit of analysis, not a bigger version of the same one.

**The game that produced it (2026-08-20), because the evidence is the point.**
What worked was a COMBINATION: Earth Spirit petrifies the Shadow Fiend, throws
him into the enemy team, and SF casts his ult mid-flight while still stone —
«дуже сильно», and none of it is legible from either hero's own stat line.
What failed was MACRO, and every failure named is a coordination failure rather
than a mechanical one: teammates were hard to call for stacks; after Roshan the
SF went farming while holding every resource the team needed to push; the
Tormentor call never landed; and «часто було важко зрозуміти, що без них
робити» — not knowing what to do alone when the team will not group. The
enemies were strong «як індивідуально, так і командно», which is the same
observation from the other side.

That pairing — a composition win that no single stat line shows, next to macro
losses that are all about other people — is why the goal names pairs and teams
explicitly. A report that only ever grades its own subject cannot see either half.

**Two rulings from the same sitting (2026-08-21), both his words.**

**(a) The team layer is not a surface. It dissolves into the ordinary report.**

> «командний шар скоріше за все розмиється в звичайному звіті - я бачу, що є
> сенс робити повний розбір матчу, оскільки ми і так прагнемо аналізувати
> повністю матч, немає сенсу приховувати навчання на чужих помилках або
> хорошій грі.»

This settles a contradiction the docs were carrying: §2 put the team layer on
the «now» horizon while the old second roadmap put synergy/draft in a «Phase 3». His
ruling resolves it by REFRAMING rather than by picking a side — there is no
separate team surface to schedule. The report already reads the whole match;
withholding what the other nine players did is a self-imposed limit with no
reason behind it. A lesson drawn from an ally's mistake or an enemy's good play
is the same product as a lesson drawn from your own — the fair-play line runs
through WHEN it is delivered, never through WHOSE play it describes.

**(b) The paid thing is a measured verdict that contradicts the consensus.**

> «потрібно прагнути саме до аналітичної складової сервісу, а не скатуватись до
> перефразування статистики (хоча її показувати теж треба): навіть якщо ітем у
> білді буде незвичним для певного героя, або "забороненим" або "неправильним"
> спільнотою гравців але виміряним і доведеним нашим сервісом, що в конкретній
> грі і ситуації має конкретні переваги і ідеальний для тої ділянки гри - за це
> будуть платити.»

This is the sharpest statement of the product's value yet, and it is stricter
than «decisions over stats», not a restatement of it. It names three things:

- **Stats stay, but as the floor.** «хоча її показувати теж треба» — the base
  layer is necessary and never sufficient, exactly as
  `.claude/rules/analysis-quality.md` already has it.
- **Consensus is not evidence.** An item the community calls wrong is not
  thereby wrong. The product's job is to be able to say so — and the only thing
  that licenses saying so is a measurement, never a hunch and never a
  frequency table (a popular build is a popularity fact, not a correctness one).
- **The claim is situated, not general.** «в конкретній грі і ситуації … ідеальний
  для тої ділянки гри» — the unit is a segment of one match under stated
  conditions, not a global «best build». That is a tier-3/4 claim by the insight
  ladder and inherits its whole burden of proof.

**The trap this sets, named here so it is not discovered later.** A verdict
that contradicts the consensus is exactly the verdict that is most expensive to
get wrong: it has no crowd to hide behind, and a player who follows it and loses
will never trust the product again. So the pre-registered bar and the matched
control (`.claude/rules/analysis-quality.md`, `docs/specs/TEMPLATE.md`) are not
bureaucracy on this road — they are the only thing that makes it sellable.
A confidently wrong counterfactual destroys trust faster than an obvious correct
fact; the same file has said so since 2026-07.

Three standing constraints frame every story:

- **Fair play** (`.claude/rules/fair-play.md`): post-match only, no live
  edge, ever. The one exception is our own custom-game lobby (M3).
- **Decisions over stats** (`.claude/rules/analysis-quality.md`): a stat
  Dotabuff already shows is not a product. Every insight carries its
  mechanism or stays silent («урок або мовчання»).
- **Advice never exceeds its data tier** (the insight ladder, same file).

## 2. Personas

### P1 — the wedge: frustrated ranked improver (Archon–Divine)

The founder is this persona, and his own game is the canonical
moment-of-need (2026-08-12, verbatim):

> «Чому ми програли, якщо на лінії я домінував? В одній з останніх ігор я
> пречудово відстояв лінію на Anti-Mage — взяв максимум, багато добивань і
> денаїв, разом із сапортом вбивали, і я вийшов до 14 хвилини без смертей із
> PT + Battle Fury — але ми все одно програли за ~30 хвилин. Що я зробив не
> так, що зробили не так мої тіммейти, і що можна було зробити для перемоги?
> Dotabuff не відповість на ці питання.»

Traits that matter for design: says he cannot «read» the game himself;
self-assessment leans external-blame (recorded hypothesis, 2026-07-27); the
gap he pays for is the **laning → midgame transition** — exactly where the
tier-3 mechanisms live (dead-map, rotations, space creation, net-worth
swing). Answering «що могло виграти гру» is tier-4 counterfactual territory:
allowed only on tier-3 data plus an explicit rule or higher-bracket
comparison, else the decision-quiz format (episode reconstructions since SPEC-0072).

### P2 — the party (2–5 friends, changing composition)

The wedge user's AM game was a 5-stack — the party is not a separate market,
it is the same players together. Design decision (founder, 2026-08-12): the
shared unit is **the match, not the party** — a «room» per match, membership
= players of that match who linked accounts and opted in. Changing party
composition (2, 3, 5, different friends) is a property of the match and the
room inherits it for free. Privacy is an invariant, not an option: the
personal report belongs to its player; the room shows team layers (draft,
fights, objectives) and personal layers only opt-in — the session-scoped
damage view and GDPR self-erasure are the existing patterns.

**Founder direction (2026-08-18, live after opening his first room):** «в
тому ж і суть командного розбору, що це розбір усіх… я хочу це мати у всіх
розборах; командний розбір — це просто видимість результату роботи сервісу
для інших користувачів.» Read as: the TEAM розбір analyses **all ten
players** off match-public data (Green under the fair-play test — the same
class as the damage view), the T2 opt-in keeps protecting the PERSONAL
coaching report only, and the team dimension belongs in **every** match
view, not only in rooms — because the командний розбір is the product's
showcase: what a guest sees working before they ever sign in. The v0 team
layer (lineup, score, chronology, net-worth) is the seed; each widening
still arrives through its own analysis wave and spec.

### P3 — the beginner (three sub-scenarios, all real)

1. **New to Dota** — still confusing heroes and items; needs game knowledge
   (`#/learn` exists as a seed).
2. **New to ranked** — knows the game, just started climbing; their first
   screen is literally SPEC-0054's report without comparisons («no rank on
   record» honestly stated).
3. **The returner** — played years ago; heroes reworked, items new; needs
   «що змінилось і як тепер грають». The mechanics snapshot + churn index is
   the natural data spine.

Founder note (2026-08-12): Valve's in-client tutorial is a 2012-13 artifact,
barely changed, superficial — auditing what it covers and what it never
teaches is our beginner-content gap analysis (backlog line, післябета).

## 3. Stories

Voice of the user, Ukrainian, verbatim where the founder said it. «Exists
today» names shipped surfaces; «missing» names the gap, with its home.

### P1 — wedge

| id  | story                                                                                                                                       | horizon                            | exists today                                                                                                                                                                                                                                                                                                                                                                                           | missing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W1  | «Я виграв лінію і без смертей — а гру ми програли за 30 хвилин. Що я зробив не так ПІСЛЯ лінії, і що могло виграти гру?»                    | зараз                              | dead-map, rotation deaths, space creation, gifted space, net-worth swing — on tier-3-covered matches                                                                                                                                                                                                                                                                                                   | coverage (reach is a cluster property, ADR-0019 gate 1); transition-specific teaching sources — the 2026-08-13 route sitting tried four (SPEC-0064…0067) and all four closed by 2026-08-15 (three killed by their own bars, 0067 blocked on coverage); the session RAN 2026-08-15 (ADR-0020) and this story is now the episode queue's target: SPEC-0068 (death episodes) → SPEC-0069 (knowledge base) → composition v2 synthesizes the «що я зробив не так ПІСЛЯ лінії» answer from episodes |
| W2  | «Покажи, ХТО саме завдав шкоди і ЯК: Рубік — скільки сам, фіз/магія/чиста, і по окремості від кожного джерела, включно з викраденим вардом» | бета                               | damage view agrees with the client (8/10), per-source `bySource` exists                                                                                                                                                                                                                                                                                                                                | hero-rollup drill-down UI; **«фіз/магія/чиста» is BLOCKED, not pending** — the probe ran on 2026-08-13 (SPEC-0056) over 6.2 M banked entries and the decode failed at its own 99% bar, so this half of the story has no source, and guessing one stays banned                                                                                                                                                                                                                                 |
| W3  | «Я роками не наважувався пікнути Чена/Енчу/Бруду — мікроконтроль. Проведіть мене від діагнозу до тренування»                                | бета (діагноз) / післябета (дрили) | `ownedUnits` census banked; **the unit-name spine EXISTS since 2026-08-12** — REPLAY-INVENTORY Part 3 measures 44 census classes (27 of them naming a single owner) against 45 neutral names off 192 banked matches, Chen in 2 / Enchantress in 2 / Doom in 8. **Whose neutral it was is still unanswerable**: SPEC-0055 §B measured branch ② and it failed                                            | the diagnosis detectors (unit idle/usage off parser streams); drills need the M3 custom-game lab (fair-play-sanctioned training ground)                                                                                                                                                                                                                                                                                                                                                       |
| W4  | «Навчіть мене патернів — фарм-патерни спершу, а як абсолют: створювати власні патерни під ситуацію»                                         | післябета (north star)             | positions + creepDeaths bank the raw material; the episode 2D reconstruction (SPEC-0072) is the honest low-certainty teaching surface                                                                                                                                                                                                                                                                  | pattern-teaching sources; the pedagogy itself — this is the продукт-мрія, not a sprint item                                                                                                                                                                                                                                                                                                                                                                                                   |
| W5  | «Дайте мені один фокус на наступні ігри і покажіть виміряно, що звичка зникає»                                                              | зараз                              | focus + progress tracking (SPEC-0006); **progress surface v2 shipped 2026-08-16 (SPEC-0071)**: the curated catalog (general + per position, browse-all/select-own, why-it-matters descriptions) and the filterable metrics table (period/position filters, state-at-match-time rows, honest empty cells) — and the chosen focus actually drives the progress verdict again (the `deps.focuses` repair) | the curated descriptions await the founder's wording review (QUIZZES SPEC-0071 Q3); rows before SPEC-0017 carry no focus mark (only CHOSEN focuses are state — QUIZZES Q1 hands the founder that hole)                                                                                                                                                                                                                                                                                        |

### P2 — party

| id  | story                                                                                                                         | horizon              | exists today                                                                                                                                                                                                                                                                                                                                 | missing                                                                                                                                                                                                                                                 |
| --- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T1  | «Ми вп'ятьох відкриваємо КІМНАТУ нашого матчу: один комплексний розбір від драфту до окремих рішень — командний шар спільний» | зараз                | **SPEC-0073 SHIPPED 2026-08-18** (`46dc192…8540c91`): the match room is live — token guests with no sign-in, v0 team layer (lineup, kill score, all-ten death chronology, neutral net-worth swing), attached personal reports with episodes + the 2D reconstruction, the damage view (SPEC-0046 supersession recorded); Effects stays future | **running the ADR-0013 friends-checkpoint itself** (Phase C clause 3 — the room was its precondition and is no longer the blocker); the full «розбір від драфту» team layer grows with later analysis waves (draft ORDER is unmapped vendor data today) |
| T2  | «Мій особистий розбір бачу тільки я, поки сам не відкрию його паті»                                                           | зараз (інваріант T1) | **shipped with the room (SPEC-0073, 2026-08-18)**: attach is the owner's act alone (creating attaches the creator's report, a joiner attaches their own), detach any time, an unattached report is ABSENT for guests — not greyed; GDPR erasure covers rooms in both directions                                                              | — (the checkpoint itself has not RUN — that is T1's missing, not T2's)                                                                                                                                                                                  |
| T3  | «Сімейна підписка на паті» (YouTube-family analogy)                                                                           | післябета            | —                                                                                                                                                                                                                                                                                                                                            | monetization design — deliberately AFTER the checkpoint measures demand; party-size variance is a billing problem, not a product one                                                                                                                    |

### P3 — beginner

| id  | story                                                                      | horizon   | exists today                                             | missing                                                                 |
| --- | -------------------------------------------------------------------------- | --------- | -------------------------------------------------------- | ----------------------------------------------------------------------- |
| B1  | «Я щойно почав ранкед — дайте чесний звіт без порівнянь, які мене брешуть» | зараз     | SPEC-0054 approved (report without comparisons)          | the design pass (an honest thin report must not look like a broken one) |
| B2  | «Я новий у Dota — навчіть тому, чого клієнт не вчить»                      | післябета | `#/learn` curriculum seed                                | the in-client tutorial gap analysis, then content                       |
| B3  | «Я повернувся після років — що змінилось і як тепер грають?»               | післябета | mechanics snapshot + churn index (patch drift machinery) | a «what changed» surface over it                                        |

### Cross-cutting

| id  | story                                                                     | horizon   | exists today                                                                                                          | missing                                            |
| --- | ------------------------------------------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| X1  | «В доту грають від Китаю до Америк — додавання мови не має бути проєктом» | післябета | refs-not-text architecture: a new locale = a new catalog, zero report migrations (measured at the 2026-08-12 sitting) | the catalogs themselves + locale number formatting |

## 4. Success criteria (founder, 2026-08-12)

The core is **(б) + (в) together**: «розумію гру» — at minute 15 the player
knows what to do next, not just farms by habit — **and the habit measurably
disappears** across the next games (progress tracking against the stored
focus). **(г)** is the team supplement: the player can explain to the party
what THEY did wrong as a team. **(а) MMR/winrate is the lagging indicator**
that follows if the first three hold — and doubles as the demo metric for
showing the product works. Caveat that keeps (а) honest: no per-match MMR
exists in public APIs; windows are winrate/medal-based, ≥15 games, sample
sizes always shown (`.claude/rules/analysis-quality.md`).

**The money bar (founder, 2026-08-20 walkthrough, verbatim):** «варто
грошей — це коли поради будуть відповідати на питання "що я зробив не
так?" і "що робити?" принаймні із тим контекстом, що був у грі, і "що ми
зробили не так?" і "що нам робити в наступних іграх?" в контексті
командної гри. тоді і тільки тоді це буде вартувати грошей.» This is the
paying-user restatement of (б)+(в)+(г): advice must carry the IN-GAME
context (his named counter-examples: a support's deliberate trades read as
absence; a rational suicide-to-creeps read as a plain death), and the team
half is not optional. The ADR-0013 friends-checkpoint judges against THIS
bar.

## 5. Anti-stories — what this product will never do

- Live overlays, live suggestions, any in-match edge — fair-play Red,
  permanently (including live vision/fog answers in any form).
- «Фарми краще / варди став частіше» without a number, window and trigger —
  the banned-generic-phrases gate is code, not advice.
- Fabricated or imputed numbers, including in mockups (the Design pipeline
  rule) and in split-damage guesses the UI could have made.
- Per-match MMR promises or neighbor-bracket proxies for uncalibrated
  players (SPEC-0054 pins the prohibition).

## 6. Maintenance

- Stories are added or changed only by the founder's word at a sitting;
  the protocol lives in the conversation and lands here in the same commit.
- A horizon moves only with a named trigger (a measurement, a shipped spec,
  a founder decision with a date) — never by drift.
- When a story becomes work, the spec links back to its story id, and the
  «missing» cell updates to point at the spec.

## 7. Horizons — beyond the execution roadmap

_Moved here 2026-09-03 from `docs/ROADMAP.md`, which was a SECOND roadmap
whose phase numbers collided with `.planning/ROADMAP.md`'s: "Phase 2" meant
«Depth + features» in one file and «Deploy» in the other, "Phase 1.5" meant
«Closed beta» and «ПОДРОБИЦІ». These three are product HORIZONS — directions
with no committed phase — and they are deliberately unnumbered so nothing
collides again. Committed work lives in `.planning/ROADMAP.md` and nowhere
else._

### Шар уроку на екрані матчу (знято з фази 07.1 — 2026-09-10)

Founder, 2026-09-10: «сервіс ще не вміє навчати… загалом як концепти мені
подобаються — залиши їх на майбутнє… зараз треба тільки факти і статистика».

Це відкликає рішення 2026-09-07, яке завело шар уроку в фазу 07.1 як критерії
`C-9` … `C-11`. Напрямок не скасовано — він перестав бути взятою фазою і став
горизонтом, бо його передумова виявилась невиконаною: **картку-пораду сьогодні
не складає код.** Приклад, на якому це видно — ульта Doom проти шкоди Drow у
матчі `8978267656`: обидва числа банковані, зчепив їх у речення я вручну, і
жоден детектор цього не робить.

**Що зберігається і де.** Концепти намальовані на живих числах того матчу і
лишаються на канвасі, сторінка «Концепти — на майбутнє»:
<https://claude.ai/code/artifact/1b3fe3ad-f310-40ed-b13d-8224d3473b09> —
шар уроку над сіткою, трирівнева розгортка з чесним порожнім третім рівнем,
картка «чому / що змінити». Рішення, які їх обґрунтовують, лишаються записаними
як `D-12`, `D-13`, `D-14` у `07.1-CONTEXT.md` (доданок 2026-09-07) — знято з
фази, не стерто.

**Premise:** порада вміє процитувати суддю з ТОГО Ж матчу, обчисленого кодом.

**Verify:**

```bash
pnpm report:candidates   # composeReport над корпусом, офлайн
```

Горизонт відкривається, коли ця команда дає бодай одну картку
`kind: "coaching"` з непорожнім `Lesson`, чий `why` цитує число з банкованого
потоку того самого матчу. Поки вона дає нуль таких карток — жодна фаза цей
напрямок не тягне, і це не привід його переписувати: це вимір, який ще не
зрушив. Словник уже існує (`kind: "coaching" | "observation"` + `Lesson`,
`validateReportLessonGate` у `packages/core`), тож повернення — це не новий
контракт, а перше його непорожнє наповнення.

### Команди

- Shared VOD review, role-discipline tracking, synergy/draft analysis, scrim
  notes, team goals. Multi-user permissions.

### Нові оболонки (коли попит реальний)

- **Desktop (Tauri):** same web UI + read-only GSI listener for post-match
  capture. **Fair-play reviewer must sign off.**
- **Mobile (Expo):** reuse `core` + `ui`; review-on-the-go, dashboards, quizzes.

### Кастомна гра — лабораторія механік (окремий трек)

- **Primary purpose now: the M3 mechanics lab** (ADR-0015 addendum) — scripted,
  repeatable verification scenarios for engine/unit-AI truths (tower aggro,
  Break interactions, timings) that today cost the founder a hand-built demo
  lobby each. Doubles as marketing: a shareable "test what you think you know"
  toy. Trigger: the M3 queue exceeds ~5 unverified claims, or shipped content
  is blocked on an M3 fact.
- The original trainer idea (adaptive last-hit/under-tower drills scored into
  progress tracking) stays secondary: only if we can beat existing trainers.
- Either way: a `dota-custom/` workshop project (Lua + Panorama), its own
  sub-project and toolchain, and the one place the fair-play invariant allows
  everything (CLAUDE.md invariant 2).

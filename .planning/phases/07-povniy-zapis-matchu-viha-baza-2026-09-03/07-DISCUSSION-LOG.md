# Phase 7: Повний запис матчу (Віха «База», 2026-09-03) - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-09-03
**Phase:** 07 — Повний запис матчу (Віха «База», 2026-09-03)
**Areas discussed:** Обсяг запису, Де живе запис, Економіка за хвилинами, Непрочитане і покриття, Фон і порівняння, Скори від Valve, Склад колонок

**Scoping note.** `01.9-CONTEXT.md` states that the 25 decisions inherited from
Phase 1.5 cover Tasks 1-3 only and that the parity half is a
`/gsd:discuss-phase 7` input, "scoped to the parity half; re-discussing the
three finders is how a split leaks scope". This discussion honoured that: no
question re-opened `1.5 D-06`…`1.5 D-18`.

---

## Todo cross-reference

| Option               | Description                                      | Selected |
| -------------------- | ------------------------------------------------ | -------- |
| Ні, залишити в черзі | Documentation housekeeping, not the match record | ✓        |
| Так, загорнути       | Fold `root-docs-triage.md` into Phase 7          |          |

**User's choice:** not folded.
**Notes:** the match scored 0.6 on generic keywords only ("2026", "later", "everything").

---

## Обсяг запису

### Q1 — what is the material of the record

| Option                  | Description                                                          | Selected |
| ----------------------- | -------------------------------------------------------------------- | -------- |
| Спершу вимір, потім різ | Measure `matchMetadataPlayers` fill rate first, cut scope against it | ✓        |
| Дзеркало metadata       | Ship exactly what the stream holds, defer "and more"                 |          |
| Дзеркало + бойовий лог  | Add combat-log damage/heal/positions on top                          |          |

**User's choice:** measure first (D-01).
**Notes:** driven by a finding surfaced in-session — `docs/generated/field-coverage-ledger.json` covers combatlog and entities and contains **none** of `graphNetWorth`, `graphHeroDamage`, `levelUpTimes`, `abilityUpgrades`, `inventorySnapshot`, `stunDuration`. Postgres was down (5433 refused) so `pnpm replay:streams --match 8978267656` could not run.

### Q2 — what rule turns the measurement into a scope cut

| Option            | Description                                                   | Selected |
| ----------------- | ------------------------------------------------------------- | -------- |
| Два різні питання | Threshold decides BUILD; per-match presence decides SHOW      | ✓        |
| Тільки per match  | No global threshold at all; pure doctrine, risks dead columns |          |
| Глобальний поріг  | One threshold for both; contradicts "coverage is per match"   |          |

**User's choice:** two questions (D-02).

### Q3 — what "і більше" means

| Option                      | Description                                                           | Selected |
| --------------------------- | --------------------------------------------------------------------- | -------- |
| Рівно Tasks 1-3             | Mitigation, healing, durations — already in the phase, zero new scope | ✓        |
| Шкода за типами й джерелами | Damage broken out beyond the client's single number                   |          |
| Густіша економіка           | `resourceSamples` at higher resolution than the client's series       |          |

**User's choice:** exactly Tasks 1-3 (D-03).

### Q4 — criterion 6's shape

| Option                | Description                                                  | Selected |
| --------------------- | ------------------------------------------------------------ | -------- |
| Одна претензія-проба  | Founder names a claim; the record must contain what tests it | ✓        |
| Список полів наперед  | Mechanical checklist of expected fields                      |          |
| Порівняння з клієнтом | Open the Dota post-match screen side by side                 |          |

**User's choice:** probe claim (D-04).
**Notes:** he then supplied four claims rather than one, verbatim: «мені не вдалось задомінувати ранню гру на лінії і по грі вцілому. багато помирав, не зміг вифармитись. незнав, чи доречно було купувати радік у тій грі. і взагалі який білд грати». The fifth (Radiance / build) was identified as a counterfactual belonging to «Судження».

### Interrupt — the founder paused for a definition

**User's words:** «тут призупинемось: дай визначення, що робить ця фаза. бо якщо по виконанню її ми не отримаємо постматчевий аналог dota plus (саме статистику), значить цілі фази 1.9 можуть згубитись. якщо фаза 9 уже матиме змогу коучити, то тут критично мало описаного.»

**Answered with:** the roadmap's own wording ("All ten players at Dota Plus parity"), confirmation that 1.9's three finders are criterion 1 verbatim, a claim-to-phase mapping showing Phase 9 answers only ONE of his four claims, and the roadmap's own reason for moving Phase 1.6 to after Phase 9. Two consequences followed as new questions.

### Q5 — a parity floor

| Option                     | Description                                       | Selected |
| -------------------------- | ------------------------------------------------- | -------- |
| Dota Plus недоторканна     | The measurement may cut only what is ABOVE parity | ✓        |
| Підлога = чотири претензії | Only what tests his four claims is protected      |          |
| Без підлоги                | Measurement decides everything                    |          |

**User's choice:** parity is a floor (D-05).
**Notes:** this closes the hole D-01 had opened — the exact mechanism behind his worry that 1.9's goals could get lost.

### Q6 — the itemisation-judgement gap

| Option                     | Description                                                   | Selected |
| -------------------------- | ------------------------------------------------------------- | -------- |
| Записати як дірку роадмапу | Record as deferred; a new «Судження» phase decided separately | ✓        |
| Закласти входи в Phase 7   | Phase 7 explicitly guarantees the inputs, no verdict          |          |
| Зараз не чіпати            | Record nothing                                                |          |

**User's choice:** record as a roadmap gap (D-06 → `<deferred>`).
**Notes:** verified against `.planning/ROADMAP.md` — Phase 9 is economy, 10 episode feasibility, 11 space and role, 12 pairs and teams. No phase judges items or builds. Phase 1.3 had already listed "meta heroes and item builds" among what it does not decide.

---

## Де живе запис

### Q1 — where the parity record lives

| Option                            | Description                                 | Selected |
| --------------------------------- | ------------------------------------------- | -------- |
| Одна нова «Табло»                 | One new view, first in the row; seven total | ✓        |
| «Табло» + таймлайн у «Хронологію» | Reuse the existing timeline for purchases   |          |
| Секціями в «Звіт»                 | Keep six views, fold parity into the report |          |

**User's choice:** one new view (D-07).
**Notes:** `1.5 D-20` already fixes six views and none of them covers parity. The rejected reuse option risked the one surface the founder has praised.

### Q2 — table orientation

| Option                       | Description                                 | Selected |
| ---------------------------- | ------------------------------------------- | -------- |
| Дві команди, гравець = рядок | Radiant and Dire blocks, metrics as columns | ✓        |
| Твій гравець зверху          | His row first and highlighted               |          |
| Метрика = рядок              | Ten player columns                          |          |

**User's choice:** team blocks, row per player (D-08).

### Q3 — itemisation timeline shape

| Option                    | Description                                          | Selected |
| ------------------------- | ---------------------------------------------------- | -------- |
| Спільна вісь часу         | One row per player on a shared axis                  | ✓        |
| Список на гравця          | Ten separate lists with timestamps                   |          |
| Твій рядок + зріз ворогів | His timeline plus an inventory snapshot per purchase |          |

**User's choice:** shared time axis (D-09).

---

## Економіка за хвилинами

### Q1 — which source is the record

| Option                        | Description                                                 | Selected |
| ----------------------------- | ----------------------------------------------------------- | -------- |
| Ряд клієнта, фолбек на парсер | `graphNetWorth` is the record; `resourceSamples` fills gaps | ✓        |
| resourceSamples               | Our own sampling, higher resolution                         |          |
| Обидва, розходження видне     | Show both and mark disagreement                             |          |

**User's choice:** client series with parser fallback (D-10).

### Q2 — what "economy" includes

| Option                   | Description                                  | Selected |
| ------------------------ | -------------------------------------------- | -------- |
| Нетворт + досвід         | Two curves; LH/DN and GPM stay table columns | ✓        |
| Тільки нетворт           | One curve                                    |          |
| Нетворт + досвід + LH/DN | Three series per player                      |          |

**User's choice:** net worth and XP (D-11).

### Q3 — how ten players appear on the curves

| Option                      | Description                     | Selected |
| --------------------------- | ------------------------------- | -------- |
| Десять ліній, твоя виділена | All present, nine muted         | ✓        |
| Командні суми + твоя лінія  | Two aggregates plus his line    |          |
| Перемикач гравців           | Default to him and his opponent |          |

**User's choice:** ten lines (D-12).

### Q4 — event markers on the curve

| Option                 | Description                                                | Selected |
| ---------------------- | ---------------------------------------------------------- | -------- |
| Смерті так, покупки ні | Deaths explain the dips; purchases have their own timeline |          |
| Обидва                 | The curve becomes the full economic history                | ✓        |
| Жодних міток           | Clean curves                                               |          |

**User's choice:** both (D-13).
**Notes, verbatim:** «Крива стає повною історією економіки в одному місці. Ризик візуального шуму. можна зробити окремою вкладкою в таблиці» — the founder resolved his own noise objection by making the chart a separate tab inside «Табло».

---

## Непрочитане і покриття

### Q1 — which denominator

| Option             | Description                                      | Selected |
| ------------------ | ------------------------------------------------ | -------- |
| Гравці цього матчу | "7 of 10" — ten is the denominator               | ✓        |
| Корпусна пара      | Reuse `coveragePair` unchanged, "N of M matches" |          |
| Обидві             | Both rows side by side                           |          |

**User's choice:** ten players (D-14).

### Q2 — how an unread cell looks

| Option            | Description                         | Selected |
| ----------------- | ----------------------------------- | -------- |
| Тире, нуль окремо | `—` unread, `0` a real zero         | ✓        |
| Порожня клітинка  | Indistinguishable from a layout bug |          |
| Текст у клітинці  | Explicit but bloats a ten-row table |          |

**User's choice:** dash and zero as distinct marks (D-15).

### Q3 — self-describing caption

| Option             | Description                                              | Selected |
| ------------------ | -------------------------------------------------------- | -------- |
| Слово в шапці      | "прочитано 7 з 10 гравців", shown only when not 10 of 10 |          |
| Підказка на тире   | Hover explanation; impossible on a phone                 |          |
| Рядок під таблицею | One summary line                                         |          |

**User's choice:** none — **deferred** (D-16).
**Notes, verbatim:** «якщо щось не прочитано - значить того або немає, або щось у парсері зламано. поки відкласти підпис». He had first challenged the bare fraction: «я вже який раз бачу 7 з 10. та що це значить? 7 гравців з 10? їх ж завжи 10» — the explanation given was that ten players always exist and the pair says for how many of them the metric was readable.

---

## Фон і порівняння

| Option                       | Description                                                      | Selected |
| ---------------------------- | ---------------------------------------------------------------- | -------- |
| Голі числа, фон у Судженні   | No background in the record; comparison arrives with consequence | ✓        |
| Фон = решта дев'ятьох        | Compare only inside this match                                   |          |
| Твої авераджі все ж показати | Full Dota Plus parity, would need a rules edit                   |          |

**User's choice:** bare numbers (D-17).
**Notes:** a collision was surfaced first — `matchMetadataPlayers` banks `avgGpmX16`, `avgXpmX16`, `bestGpmX16`, `avgStatsCalibrated`, which Dota Plus does show, so D-05's parity floor appeared to pull them in against his own 2026-09-03 ruling in `.claude/rules/analysis-quality.md`. His rule won; no rules edit is needed.

---

## Скори від Valve

| Option                   | Description                                                | Selected |
| ------------------------ | ---------------------------------------------------------- | -------- |
| Помітити як оцінку Valve | Render, explicitly labelled as Valve's undocumented number | ✓        |
| Показати як у клієнті    | No label                                                   |          |
| Не показувати            | Would breach D-05's parity floor                           |          |

**User's choice:** labelled as Valve's opinion, in their own block (D-18).
**Notes, verbatim:** «наразі просто цікаво, що це вхагалі за метрика така. можливо для демо просто окремо це показувати, щоб я на сайті це бачив. і приймаю 1 варіант». He was told the formula is not published and that only a corpus probe could characterise it — recorded as a deferred idea.

---

## Склад колонок

### Q1 — column order

| Option             | Description                                                    | Selected |
| ------------------ | -------------------------------------------------------------- | -------- |
| Як у клієнті Доти  | Level, K/D/A, net worth, GPM/XPM, LH/DN, damage, then the rest | ✓        |
| Під твої претензії | Farm first, then deaths, then lane                             |          |
| За роллю гравця    | Columns vary by position                                       |          |

**User's choice:** the client's order (D-19).

### Q2 — finder columns on «Табло»

| Option                  | Description                                     | Selected |
| ----------------------- | ----------------------------------------------- | -------- |
| Так, по одній колонці   | «Табло» becomes the index into the detail views | ✓        |
| Ні, тільки у своїх view | Keep «Табло» pure parity                        |          |
| Тільки хіл і мітигація  | Durations excluded as unverified                |          |

**User's choice:** one summary column per finder (D-20).
**Notes:** the duration column carries its visible verdict label per criterion 5; `1.5 D-07`'s structural fence is unaffected — it forbids the value reaching a `CoachInsight` or a Phase 1.6 answer payload, not rendering.

---

## Claude's Discretion

- Task and wave decomposition, file layout, test placement.
- The «Табло» view label and route slug (D-07 fixes the SET, not the spelling).
- Which metrics fill the "rest" of D-19's order, and the grouping of support counters.
- D-02's concrete threshold and how the plan states its fire rate.
- Whether D-14's ten-player pair extends `coveragePair.ts` or lands beside it.
- The phone shape of «Табло» — offered twice, declined twice; `1.5 D-25`'s floor stands.

## Deferred Ideas

- **Itemisation judgement has no phase in the roadmap** — his own «чи доречно було купувати радік… і взагалі який білд грати» is unanswerable by the committed roadmap. Recorded as a roadmap gap by his ruling.
- **A probe characterising Valve's four scores** — the formula is undocumented; only a corpus probe can say what they measure.
- **A phone-specific shape for «Табло»** — `1.5 D-25`'s floor stands; REPORT-05 remains the accepted gap.
- **`root-docs-triage.md`** — reviewed, not folded.

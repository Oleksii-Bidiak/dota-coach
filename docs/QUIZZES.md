# Handoff quizzes — async acceptance log

The `implement-spec` skill (Step 5) ends every spec implementation with a
short quiz: the work is accepted only after the founder answers correctly.
This file makes that asynchronous — a session records its quiz here, the
founder answers whenever he has time (inline, under each question), and
the next session reads the answers and adjusts the work / explanations.

**How to use (founder):** write your answer in your own words under each
`> Відповідь:` line — Ukrainian is fine, 1–3 sentences each. Wrong or
unsure answers are useful signal, not a failure: they tell the next
session what to re-explain or redesign.

**How to use (session):** on session start, check for `status: awaiting
answers` quizzes that now have answers filled in. Grade them honestly,
correct misunderstandings, apply any work corrections that follow, then
flip the status to `accepted` (or `reworked — <what changed>`) with the
date. New quizzes are appended at the top.

---

## SPEC-0005 §1+§3 — teaching sources (2026-07-13, commit `a4b0be7`)

**Status:** awaiting answers

Контекст: звіт отримав перші два джерела уроків — атрибуцію смертей
(хто і звідки тебе вбивав на лайнінгу) та порівняння з вищим брекетом.
Обидва навмисно консервативні: мовчать, коли патерну нема.

**1.** Твій друг подивився звіт по твоєму WK-матчу (8879735392) і питає:
«А де поради? Тільки факти». Що ти йому відповіси — чому в цьому
конкретному матчі порад нема, і це фіча, а не баг?

> Відповідь:

**2.** У наступній грі тебе **один раз** убив мідер, який прийшов на твою
лінію на 4-й хвилині. Звіт напише про це урок «став вард проти ротацій»?
Чому так/ні?

> Відповідь:

**3.** Уяви: на якомусь герої гравці Legend+Ancient вмирають у середньому
5.15 разів, твоя пара — 5.21. Звіт скаже «грай як Legend»? Що зроблено з
цим випадком і який у тебе є важіль, якщо не згоден?

> Відповідь:

---

## SPEC-0003 — «урок або мовчання» (2026-07-12, commit `b971a2c`)

**Status:** awaiting answers (розгорнуті пояснення-відповіді вже дано в
сесії 2026-07-13 на прохання фаундера — тож тут мета не «вгадай», а
«перекажи своїми словами», щоб перевірити, що пояснення зайшло)

**1.** Детектор бачить: гравець помер 9 разів при середніх ~5 по брекету,
і **більше нічого не знає**. Що він має право емітити після 0003 — і чого
не має?

> Відповідь:

**2.** У SPEC-0005 хтось напише coaching-інсайт з
`action: "Плейся обережніше навколо роамера"` (без жодної цифри). Що
станеться з ним (а) у продакшні для користувача і (б) при `pnpm eval`?

> Відповідь:

**3.** Чому у звіті може взагалі **не бути** фокуса, і чому це вважається
правильною поведінкою, а не багом?

> Відповідь:

**4.** LLM переписує наратив і додає речення «You should also rotate mid
more often» — жодної цифри. Що з ним зробить гейт? _(Умова оновлена
2026-07-13: «відома дірка» з оригінального питання вже закрита в
SPEC-0005 — перевірка тепер діє на рівні кожного речення.)_

> Відповідь:

**5.** Навіщо текст-резюме (narrative) **перебудовується заново** після
санітизації інсайтів, хоча картки вже очищені?

> Відповідь:

# Phase 1: A Sixth Teaching Source - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-08-20
**Phase:** 1-a-sixth-teaching-source
**Areas discussed:** Route and lesson, Swing budget, Source class, Re-measurement scope

---

## Gray area selection

| Option               | Description                                      | Selected |
| -------------------- | ------------------------------------------------ | -------- |
| Route and lesson     | Which `open` route, and what lesson it must give | ✓        |
| Swing budget         | One route, or a pre-authorised second on a kill  | ✓        |
| Source class         | Episode-attached vs standalone detector          | ✓        |
| Re-measurement scope | Targeted vs full population sweep                | ✓        |

**User's choice:** all four.

---

## Todo cross-reference

| Option          | Description                                                                                           | Selected |
| --------------- | ----------------------------------------------------------------------------------------------------- | -------- |
| Do not fold     | `root-docs-triage.md` is root-docs triage with its own gates and STOP-list; folding dilutes the phase | ✓        |
| Fold into phase | Its quiz types 2–3 verdict points at discuss-phase                                                    |          |

**User's choice:** do not fold.
**Notes:** matched at score 0.6 on generic keywords only («docs», «written», «2026»).

---

## Route and lesson

| Option                                               | Description                                                                                                                                           | Selected |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Fog at the moment of death (Claude's recommendation) | `visibleToRadiant`/`visibleToDire`, tier 3, banked since 08-11 and read by nothing, 0 vendor calls, anchors on a death, fair-play already ruled Green |          |
| Purchases as a decision                              | `stats.itemPurchases`, ~420,400 events, no detector at all, durable population — but the comparison axis is era-not-skill                             |          |
| Objective conversion                                 | `TEAM_BUILDING_KILL`, discrete event, but costs a parser extension before the first number and needs a team denominator                               |          |
| Runes                                                | 8,060 playback events with no detector; cheap but tier 2 and perishable                                                                               |          |
| **Other (free text)**                                | The founder declined single-route selection                                                                                                           | ✓        |

**User's choice (verbatim):** «давай включимо ці і інші події (їх 17 здається), що в
минулій сесії визначили і проаналізуємо, яким чином можна їх поєднувати і
комплексно аналізувати»

**Notes:**

- The count was verified rather than accepted: `docs/ANALYSIS-ROUTES.md` holds
  exactly 17 `open` rows (2 cache + 3 banked-unread + 8 unbanked-replay +
  3 vendor + 1 content).
- Claude named the tension explicitly rather than silently reinterpreting:
  ROADMAP success criterion 1 says "One route is chosen from the `open` set",
  and the founder's answer redefines "route" as the join. Ruled in his favour.
- Honest constraints stated before the decision: 8 of the 17 are not banked at
  all, 1 (trees) has no source, 3 sit on perishable vendor data, 1 is content —
  so "combine 17" is not available today at zero cost; and combining signals is
  the easiest route to post-hoc fishing.

### Second turn — the founder's own critique, unprompted

He raised two things in one message, and both were checked against sources
rather than agreed with:

1. **Experience as a missing factor.** Checked by `grep` against
   `docs/generated/replay-schema.json` per the house rule. Result: the whole
   level/XP/ability-level/talent/facet/attribute layer is present in the replay
   (`m_iCurrentLevel`, `m_iCurrentXP`, `m_iAbilityPoints`, `m_flStrength|Agility|Intellect`
   and their `...Total` twins, `m_iLevel` on 170 `CDOTA_Ability_*` classes, 12
   `CDOTA_Ability_Special_Bonus_*` talent classes, `m_nHeroFacetKey`,
   `DOTA_COMBATLOG_XP` ×3,620), the parser extracts none of it (zero grep hits
   in `services/replay-parser`), and `docs/ANALYSIS-ROUTES.md` carries **no row
   for it at all** — an eighteenth route the index missed. Talents additionally
   cannot be named: `data/mechanics-snapshot.json` (7.41e) has 734 abilities and
   zero `special_bonus_*`.
2. **`laning.deaths` is trade-blind.** Checked against
   `packages/core/src/analysis/detectors.ts:226-299`. Confirmed: the trigger is
   a count, severity is keyed on the count, the focus is `laningDeaths <= 1`,
   and there is no input about what the death bought — while the title asserts
   «лінія грала без тебе». Second independent hit on a defect already in
   `docs/BACKLOG.md`.

His fairness test, verbatim: «він би був справедливий, якщо я помилився і
намагаючись щось зробити просто так віддався, тоді так».

**Resolution:** the two critiques are one thesis — a fact without its
consequence is a stat. The route became `trade-outcome`, with `laning.deaths`
as first consumer, and level investment as the named second candidate.

**Final choice:** `trade-outcome`, розмін first.

---

## Swing budget

| Option                                    | Description                                                                                              | Selected |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------- | -------- |
| One + pre-authorised second (recommended) | On a kill, level investment goes next with no new approval round; hard ceiling of two                    | ✓        |
| Exactly one                               | As ROADMAP reads literally; half the phase size; a kill still yields the `laning.deaths` correctness win |          |

**User's choice:** one + pre-authorised second.
**Notes:** rationale offered and accepted — three of four prior probe waves
killed their route, and a kill on swing one would leave the founder's own
question («чи буде це продукт, який мені подобається») unanswered.

---

## Source class

| Option                                            | Description                                                                                                                                            | Selected |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| Episode factor + sixth union member (recommended) | New `EpisodeFacts` factor plus `trade-outcome` in `LessonSource`, citable by any detector; reuses `partial` semantics; feeds ADR-0020 §9 gate clause 2 | ✓        |
| Another KB rule                                   | Cheaper in code, but adds no union member — fails SOURCE-03                                                                                            |          |
| Standalone detector                               | Own insight id, episodes untouched; forfeits `partial` semantics and the Phase C gate                                                                  |          |

**User's choice:** episode factor + sixth member.

---

## Re-measurement scope

| Option                                          | Description                                                                                                            | Selected |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------- |
| Intersection + population refresh (recommended) | One pass: which signals co-exist on the same match, plus refresh the ANALYSIS-ROUTES populations table; 0 vendor calls | ✓        |
| Intersection only                               | Faster, but the other 16 rows keep quoting week-old figures and the next choice starts blind                           |          |

**User's choice:** intersection + population refresh.

---

## Claude's Discretion

- Probe file layout, CLI name and flags.
- Spec number and section lettering in `docs/specs/`.
- Which reusable control (SPEC-0065 placebo window vs SPEC-0055 shuffled
  assignment) matches the final trigger shape — justified in the spec before
  numbers exist.

## Deferred Ideas

- The other 16 `open` routes.
- Level investment / skill build / talents / facets — second swing only; its
  `ANALYSIS-ROUTES.md` row is written this phase regardless.
- Dealt-vs-mitigated damage (already a BACKLOG row, same thesis).
- Raw `npc_dota_neutral_*` ids in report text.
- The deliberate suicide-to-creeps misread (tier-4 counterfactual candidate).
- `pnpm probe:attribution` heap fix.
- `root-docs-triage.md` (reviewed, not folded).

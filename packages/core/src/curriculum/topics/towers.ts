import type { ContentProvenance } from "../../mechanics/types";
import type { CurriculumTopic } from "../types";

/**
 * Seed topic (SPEC-0016 §D): tower mechanics, chosen in 2026-07 as the most
 * patch-stable of the catalog's ten topics — at the time content invalidation
 * did not exist, so a topic had to age well by construction. Since 2026-08-03
 * every claim carries `emergent` provenance (SPEC-0020 §A), so ageing is now
 * watched rather than merely hoped for.
 *
 * Every claim here is a RULE, never a value: no cooldowns, no regeneration
 * rates, no damage or armour numbers. The content test enforces that
 * mechanically so the discipline does not rest on review alone.
 *
 * Provenance: authored by the agent, reviewed by the founder 2026-07-29, who
 * also supplied the patch number — the agent had no trustworthy way to read the
 * live patch and inventing one would be the fabrication this repo bans.
 *
 * TWO CLAIMS ARE DELIBERATELY ABSENT because neither party can confirm them
 * (founder review, 2026-07-29), and an unverified mechanic in teaching content
 * is worse than a thinner topic:
 *   1. that a tower's aggro radius is slightly SMALLER than its attack range —
 *      founder's impression, explicitly not confirmed by him;
 *   2. that tower aggro can be pulled onto creeps the way lane creep aggro can
 *      — the agent believes it cannot (a tower holds its target until that
 *      target leaves range or dies), so the two of us disagree. If this turns
 *      out to be true, the card `aggro-does-not-release-itself` and the
 *      question `q-release-aggro` are both WRONG and must change together.
 * Both are settleable in a demo lobby, which fair play treats as green.
 */
const AUTHORED = "Authored 2026-07-29 by agent, founder-reviewed same day.";
const PATCH = "7.41d";

/**
 * Every claim in this topic is tier-`emergent` (ADR-0015 M3): tower behaviour
 * exists in no datafeed — the mechanics snapshot holds hero abilities and items
 * only, and SPEC-0020 §E measured the patch-note general section saying "aggro"
 * ZERO times over sixteen patches. So provenance here is a verification record
 * plus a keyword watch, and the age rule is the real guard.
 *
 * Four letter patches is roughly a quarter at the feed's measured cadence
 * (16 patches over 17 months, SPEC-0020 §E). A quarterly demo-lobby recheck is
 * a cost the one verifier can actually pay; queueing every patch would drown
 * the operator queue, and a yearly interval would let a reworked mechanic
 * teach wrong for a year.
 */
const RECHECK_AFTER_PATCHES = 4;

const REVIEWED =
  "agent-authored; founder knowledge review 2026-07-29 — no lobby run yet";
const DISPUTED = `${REVIEWED}; the protocol's creep-pull check can falsify this claim (header note 2)`;

/**
 * `topics` are deliberately NARROW phrases: bare "tower" matched 41 general
 * notes over the measured window (§E) — a queue that cries wolf every patch
 * protects nothing. The quiet phrases miss some real notes ("Tower attack
 * priority changed" contains no watched word); that miss is priced in, and
 * `RECHECK_AFTER_PATCHES` is what actually catches it. Only "tower" and
 * "aggro" carry §E-measured hit rates; "backdoor"/"glyph"/"tower gold"/
 * "tower bounty" follow the same narrow-phrase heuristic unmeasured — a
 * deliberate economy, since the age recheck is the real guard for all of
 * them (code review, 2026-08-03).
 */
function emergent(
  topics: readonly [string, ...string[]],
  sourceNote: string,
  by: string = REVIEWED,
): ContentProvenance {
  return {
    tier: "emergent",
    verifiedBy: {
      protocol: "docs/protocols/tower-aggro.md",
      onPatch: PATCH,
      by,
      recheckAfterPatches: RECHECK_AFTER_PATCHES,
    },
    topics,
    sourceNote,
  };
}

export const TOWER_TOPIC: CurriculumTopic = {
  id: "towers",
  title: {
    uk: "Механіка веж",
    en: "Tower mechanics",
  },
  cards: [
    {
      id: "aggro-is-drawn-by-an-attack",
      title: {
        uk: "Аґро вежі притягує атака",
        en: "Tower aggro is drawn by an attack",
      },
      body: {
        uk: "Вежа переключається на тебе тієї миті, коли ти атакуєш ворожого героя в її радіусі. Спрацьовує саме атака з руки — сам факт, що ти стоїш під вежею, аґро не дає.",
        en: "A tower switches to you the moment you attack an enemy hero inside its range. It is the right-click attack that draws it — merely standing under the tower does not.",
      },
      provenance: emergent(
        ["aggro"],
        `Core tower-aggro rule, long-standing. ${AUTHORED} ${PATCH}`,
      ),
    },
    {
      id: "aggro-does-not-release-itself",
      title: {
        uk: "Аґро не спадає саме собою",
        en: "Aggro does not release on its own",
      },
      body: {
        uk: "Щойно вежа переключилась на тебе, вона б'є, поки ти лишаєшся в її радіусі. Припинити атакувати недостатньо — щоб зняти аґро, треба вийти за межу радіусу.",
        en: "Once a tower has switched to you it keeps attacking while you stay inside its range. Stopping your attacks is not enough — to shed the aggro you have to leave the range.",
      },
      provenance: emergent(
        ["aggro"],
        `Aggro persistence rule. ${AUTHORED} ${PATCH}`,
        DISPUTED,
      ),
    },
    {
      id: "backdoor-protection",
      title: {
        uk: "Захист від бекдору",
        en: "Backdoor protection",
      },
      body: {
        uk: "Будівля, поруч з якою немає кріпів атакувальника, отримує менше шкоди і відновлює здоров'я. Тому пуш без своєї хвилі кріпів іде значно повільніше, ніж здається.",
        en: "A building with none of the attacker's creeps nearby takes reduced damage and regenerates. That is why pushing without your own creep wave is far slower than it looks.",
      },
      provenance: emergent(
        ["backdoor"],
        `Backdoor protection — existence and effect only, no rates. ${AUTHORED} ${PATCH}`,
      ),
    },
    {
      id: "glyph",
      title: {
        uk: "Гліф",
        en: "Glyph",
      },
      body: {
        uk: "Гліф робить твої будівлі невразливими на короткий час. Кулдаун спільний на всю команду, тож щойно його витратив хтось один, кнопка зникає для всіх.",
        en: "The glyph makes your buildings invulnerable for a short time. The cooldown is shared by the whole team, so once one player spends it the button is gone for everyone.",
      },
      provenance: emergent(
        ["glyph"],
        `Glyph effect and shared cooldown, no duration. ${AUTHORED} ${PATCH}`,
      ),
    },
  ],
  questions: [
    {
      id: "q-attack-under-tower",
      stem: {
        uk: "Ти атакуєш ворожого героя, який стоїть під своєю вежею. Що зробить вежа?",
        en: "You attack an enemy hero standing under their own tower. What does the tower do?",
      },
      options: [
        {
          id: "switches",
          text: {
            uk: "Переключиться на тебе",
            en: "It switches to you",
          },
        },
        {
          id: "nothing",
          text: {
            uk: "Нічого — вежі б'ють лише кріпів",
            en: "Nothing — towers only hit creeps",
          },
        },
        {
          id: "once",
          text: {
            uk: "Вдарить один раз і повернеться до кріпів",
            en: "It hits you once, then goes back to the creeps",
          },
        },
        {
          id: "only-on-kill",
          text: {
            uk: "Переключиться, лише якщо ти доб'єш героя",
            en: "It switches only if you land the kill",
          },
        },
      ],
      correctOptionId: "switches",
      explanation: {
        uk: "Атака по ворожому герою в радіусі вежі переводить її на тебе. Це базове правило аґро, і саме воно робить розмін під вежею дорогим.",
        en: "Attacking an enemy hero inside a tower's range turns the tower onto you. That is the base aggro rule, and it is what makes trading under a tower expensive.",
      },
      provenance: emergent(
        ["aggro"],
        `Follows the aggro card. ${AUTHORED} ${PATCH}`,
      ),
    },
    {
      id: "q-spell-does-not-draw-aggro",
      stem: {
        uk: "Ти кинув закляття у ворожого героя під його вежею, але не атакував з руки. Вежа переключиться на тебе?",
        en: "You cast a spell on an enemy hero under their tower but never right-click them. Does the tower switch to you?",
      },
      options: [
        {
          id: "no",
          text: {
            uk: "Ні — аґро притягує саме атака",
            en: "No — it is the attack that draws aggro",
          },
        },
        {
          id: "yes-any-damage",
          text: {
            uk: "Так, будь-яка шкода притягує аґро",
            en: "Yes, any damage draws aggro",
          },
        },
        {
          id: "yes-on-lasthit",
          text: {
            uk: "Так, але лише якщо закляття добило крипа",
            en: "Yes, but only if the spell last-hit a creep",
          },
        },
      ],
      correctOptionId: "no",
      explanation: {
        uk: "Аґро вежі викликає атака з руки, а не закляття. Тому почати розмін під вежею закляттями безпечніше, ніж почати його атаками.",
        en: "Tower aggro comes from a right-click attack, not from a spell. That is why opening a trade under a tower with spells is safer than opening it with attacks.",
      },
      provenance: emergent(
        ["aggro"],
        `Follows the aggro card. ${AUTHORED} ${PATCH}`,
      ),
    },
    {
      id: "q-release-aggro",
      stem: {
        uk: "Вежа б'є тебе. Ти припинив атакувати й лишився стояти на місці. Що буде далі?",
        en: "A tower is hitting you. You stop attacking and stay where you are. What happens next?",
      },
      options: [
        {
          id: "keeps-hitting",
          text: {
            uk: "Вежа битиме тебе, поки ти в її радіусі",
            en: "The tower keeps hitting you while you are in range",
          },
        },
        {
          id: "returns",
          text: {
            uk: "Вежа одразу повернеться до кріпів",
            en: "The tower goes back to the creeps immediately",
          },
        },
        {
          id: "one-more",
          text: {
            uk: "Вежа вдарить ще раз і переключиться",
            en: "The tower hits once more, then switches",
          },
        },
      ],
      correctOptionId: "keeps-hitting",
      explanation: {
        uk: "Аґро тримається на тобі, поки ти в радіусі вежі. Зняти його можна тільки виходом за межу — стояти й не бити не допомагає.",
        en: "The aggro stays on you as long as you are inside the tower's range. The only way to shed it is to leave — standing still and not attacking does nothing.",
      },
      provenance: emergent(
        ["aggro"],
        `Follows the aggro-persistence card. ${AUTHORED} ${PATCH}`,
        DISPUTED,
      ),
    },
    {
      id: "q-backdoor-push",
      stem: {
        uk: "Твоя команда б'є ворожу вежу, своїх кріпів поруч немає. Чому вона падає так повільно?",
        en: "Your team is hitting an enemy tower with none of your creeps nearby. Why is it going down so slowly?",
      },
      options: [
        {
          id: "backdoor",
          text: {
            uk: "Спрацював захист від бекдору: менше шкоди і відновлення здоров'я",
            en: "Backdoor protection: reduced damage and the building regenerates",
          },
        },
        {
          id: "armor",
          text: {
            uk: "У веж завжди однакова броня, незалежно від ситуації",
            en: "Towers always have the same armour, whatever the situation",
          },
        },
        {
          id: "creeps-only",
          text: {
            uk: "Бо вежу можуть бити лише кріпи",
            en: "Because only creeps can damage a tower",
          },
        },
      ],
      correctOptionId: "backdoor",
      explanation: {
        uk: "Захист від бекдору вмикається, коли поруч із будівлею немає кріпів атакувальника. Саме тому пуш майже завжди йде разом із хвилею, а не замість неї.",
        en: "Backdoor protection kicks in when the attacker has no creeps near the building. That is why a push almost always goes with the wave rather than instead of it.",
      },
      provenance: emergent(
        ["backdoor"],
        `Follows the backdoor card. ${AUTHORED} ${PATCH}`,
      ),
    },
    {
      id: "q-glyph",
      stem: {
        uk: "Що дає гліф?",
        en: "What does the glyph do?",
      },
      options: [
        {
          id: "invuln-shared",
          text: {
            uk: "Робить твої будівлі невразливими на короткий час, кулдаун спільний на команду",
            en: "Makes your buildings invulnerable briefly, on a team-shared cooldown",
          },
        },
        {
          id: "heals",
          text: {
            uk: "Лікує твої будівлі до повного здоров'я",
            en: "Heals your buildings to full",
          },
        },
        {
          id: "creeps-only",
          text: {
            uk: "Робить невразливими твоїх кріпів, але не будівлі",
            en: "Makes your creeps invulnerable, but not your buildings",
          },
        },
        {
          id: "per-player",
          text: {
            uk: "Дає кожному гравцеві власний окремий кулдаун",
            en: "Gives every player their own separate cooldown",
          },
        },
      ],
      correctOptionId: "invuln-shared",
      explanation: {
        uk: "Гліф — це коротка невразливість будівель і одна кнопка на всю команду. Витратив хтось один — немає ні в кого.",
        en: "The glyph is a short building invulnerability and one button for the whole team. One player spending it removes it for everyone.",
      },
      provenance: emergent(
        ["glyph"],
        `Follows the glyph card. ${AUTHORED} ${PATCH}`,
      ),
    },
    {
      id: "q-tower-gold",
      stem: {
        uk: "Команда знищила ворожу вежу, останній удар зробив не ти. Ти отримаєш золото?",
        en: "Your team destroys an enemy tower and you were not the one who landed the last hit. Do you get gold?",
      },
      options: [
        {
          id: "team-plus-bonus",
          text: {
            uk: "Так — золото за вежу отримує вся команда, а той, хто добив, ще й додаткове",
            en: "Yes — the whole team gets gold, and whoever landed the last hit gets extra on top",
          },
        },
        {
          id: "lasthitter-only",
          text: {
            uk: "Ні, золото отримує лише той, хто добив",
            en: "No, only the player who landed the last hit gets gold",
          },
        },
        {
          id: "none",
          text: {
            uk: "Ні, за вежі золота не дають узагалі",
            en: "No, towers give no gold at all",
          },
        },
      ],
      correctOptionId: "team-plus-bonus",
      explanation: {
        uk: "Знищена вежа дає золото всій команді, а добивання додає бонус тому, хто його зробив. Тому забирати вежу самому — питання бонусу, а не самого золота.",
        en: "A destroyed tower pays the whole team, and the last hit adds a bonus for whoever took it. Taking the tower yourself is about the bonus, not about whether you get paid.",
      },
      provenance: emergent(
        ["tower gold", "tower bounty"],
        `Tower bounty split. ${AUTHORED} ${PATCH}`,
      ),
    },
  ],
};

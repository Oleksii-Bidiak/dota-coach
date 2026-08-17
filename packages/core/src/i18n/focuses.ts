import { FOCUS_HOLD_RATE } from "../domain/progress";
import type { FocusGroupId } from "../focuses/catalog";
import type { Locale } from "./locale";
import { ukPlural } from "./plural";

/**
 * Focus-catalog content strings (SPEC-0017).
 *
 * CONTENT only — the goal sentence and the reason a goal cannot be offered
 * yet. Screen chrome (titles, button labels) lives in `apps/web/src/i18n.tsx`,
 * the same split SPEC-0016 drew: a sentence that carries a number belongs
 * beside the number, everything else belongs to the screen.
 *
 * A separate catalog from `i18n/detectors.ts` on purpose — that file has one
 * owner per wave, and keeping this one out of it is what let the catalog be
 * built beside SPEC-0019 in the same wave.
 */
export interface FocusMessages {
  /**
   * The goal sentence. `games` is the window the target came from and is part
   * of the SENTENCE, not a footnote: a target whose sample size a caller can
   * drop is a number the player cannot check (SPEC-0017 §B).
   */
  goalText: (metricId: string, target: number, games: number) => string;
  /** Shown instead of a goal when the window is too thin to read one off. */
  notEnoughGames: (metricId: string, games: number, needed: number) => string;
  /**
   * Curated «why this goal matters for this group» (SPEC-0071 §A). CONTENT of
   * the SPEC-0016 §D class: coach-voiced prose with NO patch-volatile numbers
   * — item/lane/role names are fine, cooldowns/damage/timings are not.
   * Founder-reviewed wording; empty only for a (group, metric) pair the
   * catalog never constructs.
   */
  groupDescription: (groupId: FocusGroupId, metricId: string) => string;
  /** The metric's short display name — table headers, coverage lines. */
  metricLabel: (metricId: string) => string;
}

/** How many games in ten the goal asks for — derived, never typed by hand. */
const HOLD_IN_TEN = Math.round(FOCUS_HOLD_RATE * 10);

const EN_METRIC: Record<string, string> = {
  deaths: "deaths",
  laningDeaths: "deaths before 10:00",
  csAtTen: "cs@10",
  killParticipation: "kill participation",
  gpm: "GPM",
};

const UK_METRIC: Record<string, string> = {
  deaths: "смерті",
  laningDeaths: "смерті до 10:00",
  csAtTen: "cs@10",
  killParticipation: "участь у вбивствах",
  gpm: "GPM",
};

/**
 * The curated why-it-matters prose (SPEC-0071 §A), keyed group → metric. The
 * pairs here are exactly the ones `FOCUS_GROUP_METRICS` constructs; the
 * content test asserts every constructed entry resolves to a non-empty
 * sentence in both locales.
 */
const EN_GROUP_DESCRIPTION: Partial<
  Record<FocusGroupId, Record<string, string>>
> = {
  general: {
    deaths:
      "A death is more than the respawn timer: the enemy gains gold, experience and a free map. Fewer deaths means more of you in the game, on any position.",
    laningDeaths:
      "Lane deaths are the most expensive ones: they hand your direct opponent a lead and break your own start. A stable lane is the foundation for every role.",
  },
  pos1: {
    csAtTen:
      "A carry wins with items, and items are creeps last-hit. Steady lane farm is position 1's main job in the early game.",
    gpm: "GPM is the pace toward your item timings. For a carry it is the clearest sign the map is being turned into gold.",
  },
  pos2: {
    csAtTen:
      "A mid who wins the lane in creeps sets the map's tempo: the experience lead buys rune control and the first rotations.",
    gpm: "Mid runs on tempo: gold becomes early items, and early items become pressure across the map before opponents are ready.",
  },
  pos3: {
    csAtTen:
      "An offlaner does not have to out-farm the carry — but every creep secured under pressure makes the enemy carry's lane harder.",
    gpm: "Position 3 is alive while it has items to initiate and survive. A sagging GPM means the fights start without you.",
  },
  pos4: {
    killParticipation:
      "Position 4 is the most mobile role: your value is measured by how many of your team's fights happen with you in them, not by your farm.",
  },
  pos5: {
    killParticipation:
      "Position 5 keeps the team alive: kill participation shows you are there when the team fights, not only when it wards.",
  },
};

const UK_GROUP_DESCRIPTION: Partial<
  Record<FocusGroupId, Record<string, string>>
> = {
  general: {
    deaths:
      "Кожна смерть — це більше, ніж пауза на респавні: ворог отримує золото, досвід і вільну карту. Менше смертей — більше тебе у грі, на будь-якій позиції.",
    laningDeaths:
      "Смерті на лінії найдорожчі: вони дарують перевагу прямому опоненту і ламають твій власний старт. Стабільна лінія — фундамент для будь-якої ролі.",
  },
  pos1: {
    csAtTen:
      "Керрі виграє гру предметами, а предмети — це добиті крипи. Рівний фарм на лінії — головна робота першої позиції в ранній грі.",
    gpm: "GPM — це темп виходу на твої таймінги. Для керрі це найясніший показник того, чи перетворюється карта на золото.",
  },
  pos2: {
    csAtTen:
      "Мідер, що виграє лінію по крипах, диктує темп карти: перевага в досвіді дає контроль рун і перші ротації.",
    gpm: "Мід живе темпом: золото стає ранніми предметами, а ранні предмети — тиском на всю карту, поки суперники ще не зібрані.",
  },
  pos3: {
    csAtTen:
      "Офлейнеру не треба перефармлювати керрі — але кожен добитий під тиском крип робить лінію ворожого керрі важчою.",
    gpm: "Третя позиція не лише фармить — вона створює простір: ганяє героїв і відкриває союзникам атаки. Просілий GPM означає, що на предмети для ініціації та виживання темпу нема — і файти починаються без тебе.",
  },
  pos4: {
    killParticipation:
      "Четвірка — найрухливіша роль: твоя цінність вимірюється тим, скільки боїв команди відбувається з тобою, а не твоїм фармом.",
  },
  pos5: {
    killParticipation:
      "П'ятірка тримає команду живою: участь у вбивствах показує, чи ти поруч, коли команда б'ється, а не лише на вардах.",
  },
};

const en: FocusMessages = {
  goalText: (metricId, target, games) => {
    const goal =
      metricId === "deaths"
        ? `finish with at most ${target} deaths`
        : metricId === "laningDeaths"
          ? `die at most ${target} times before 10:00`
          : metricId === "csAtTen"
            ? `reach at least ${target} last hits by 10:00`
            : metricId === "killParticipation"
              ? `take part in at least ${Math.round(target * 100)}% of your team's kills`
              : `average at least ${target} gold per minute`;
    return `In ${HOLD_IN_TEN} games out of 10, ${goal} — target from your last ${games} games.`;
  },
  notEnoughGames: (metricId, games, needed) =>
    `${EN_METRIC[metricId] ?? metricId}: ${games} of the ${needed} games needed carry this data.`,
  groupDescription: (groupId, metricId) =>
    EN_GROUP_DESCRIPTION[groupId]?.[metricId] ?? "",
  metricLabel: (metricId) => EN_METRIC[metricId] ?? metricId,
};

const deathsUk = (n: number): string =>
  ukPlural(n, "смерть", "смерті", "смертей");
const gamesUk = (n: number): string => ukPlural(n, "гри", "ігор", "ігор");
const lastHitsUk = (n: number): string =>
  ukPlural(n, "ластхіт", "ластхіти", "ластхітів");

const uk: FocusMessages = {
  goalText: (metricId, target, games) => {
    const goal =
      metricId === "deaths"
        ? `завершувати гру щонайбільше з ${target} ${deathsUk(target)}`
        : metricId === "laningDeaths"
          ? `помирати щонайбільше ${target} ${ukPlural(target, "раз", "рази", "разів")} до 10:00`
          : metricId === "csAtTen"
            ? `набирати щонайменше ${target} ${lastHitsUk(target)} до 10:00`
            : metricId === "killParticipation"
              ? `брати участь щонайменше у ${Math.round(target * 100)}% убивств команди`
              : `тримати щонайменше ${target} золота за хвилину`;
    return `У ${HOLD_IN_TEN} іграх із 10 — ${goal}. Ціль із твоїх останніх ${games} ${gamesUk(games)}.`;
  },
  notEnoughGames: (metricId, games, needed) =>
    `${UK_METRIC[metricId] ?? metricId}: даних є у ${games} ${gamesUk(games)} з потрібних ${needed}.`,
  groupDescription: (groupId, metricId) =>
    UK_GROUP_DESCRIPTION[groupId]?.[metricId] ?? "",
  metricLabel: (metricId) => UK_METRIC[metricId] ?? metricId,
};

export const focusMessages: Record<Locale, FocusMessages> = { en, uk };

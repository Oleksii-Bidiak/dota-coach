import { FOCUS_HOLD_RATE } from "../domain/progress";
import type { Locale } from "./locale";
import { ukPlural } from "./plural";

/**
 * Focus-catalog strings (SPEC-0017).
 *
 * A separate catalog from `i18n/detectors.ts` on purpose — that file has one
 * owner per wave, and keeping this one out of it is what let the catalog be
 * built beside SPEC-0019 in the same wave.
 */
export interface FocusMessages {
  /**
   * The goal sentence. `games` is the window the target came from and is part
   * of the SENTENCE, not a footnote: a target whose sample size can be dropped
   * by a caller is a number the player cannot check (SPEC-0017 §B).
   */
  goalText: (metricId: string, target: number, games: number) => string;
  /** Shown instead of a goal when the window is too thin to read one off. */
  notEnoughGames: (games: number, needed: number) => string;
  /** Section and control labels for the catalog screen. */
  screenTitle: string;
  screenLead: string;
  activeLabel: string;
  chooseAction: string;
  noRole: string;
}

/** How many games in ten the goal asks for — derived, never typed by hand. */
const HOLD_IN_TEN = Math.round(FOCUS_HOLD_RATE * 10);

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
  notEnoughGames: (games, needed) =>
    `${games} of the ${needed} games needed carry this metric.`,
  screenTitle: "Your focus",
  screenLead:
    "Pick one goal to work on. Every target is a number you already reach in some of your recent games.",
  activeLabel: "Current focus",
  chooseAction: "Make this my focus",
  noRole:
    "Your position could not be resolved from recent games, so no goals are offered — a role-blind goal would suggest farm targets to a support.",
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
  notEnoughGames: (games, needed) =>
    `Ця метрика є у ${games} ${gamesUk(games)} з потрібних ${needed}.`,
  screenTitle: "Твій фокус",
  screenLead:
    "Обери одну ціль, над якою працюватимеш. Кожна ціль — це число, якого ти вже досягаєш у частині останніх ігор.",
  activeLabel: "Поточний фокус",
  chooseAction: "Зробити моїм фокусом",
  noRole:
    "Позицію не вдалося визначити з останніх ігор, тому цілі не пропонуються — ціль без ролі радила б саппорту фармові показники.",
};

export const focusMessages: Record<Locale, FocusMessages> = { en, uk };

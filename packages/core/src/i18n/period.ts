import type { Locale } from "./locale";
import { ukPlural } from "./plural";

/**
 * User-facing text of the period analysis (SPEC-0002, SPEC-0007): factor
 * titles, window labels, insights, focuses, coverage notes and the two
 * typed error messages. Statistical-hygiene rule carries over: every
 * insight is a correlation to test — none of these strings may contain a
 * causal connective (uk texts avoid «бо/тому що/через/завдяки/оскільки»).
 */
export interface PeriodMessages {
  errorNoHistory: (min: number, actual: number) => string;
  /**
   * The shuffled-null gate refused the report: the real best-vs-worst gap
   * (in percentage points) sits within what reshuffles of the player's own
   * results produce. Quotes both numbers — a refusal the player cannot
   * verify against their own data is as bad as a fabricated finding.
   */
  errorWindowsIndistinguishable: (
    realGapPp: number,
    noiseP95Pp: number,
    shuffles: number,
  ) => string;
  coverageShortHistory: (games: number) => string;
  coverageWindowsOverlap: string;
  droppedRoles: string;
  droppedParty: string;
  droppedPerformance: string;
  /**
   * Named metrics that exist inside the two windows but not across the history
   * between them, so they carry no "vs your own median" comparison.
   */
  droppedPerformanceBaseline: (metrics: string) => string;
  heroPoolTitle: string;
  heroPoolLabel: (distinct: number, topSharePct: string) => string;
  heroPoolDirectionEqual: (bestPct: string, worstPct: string) => string;
  heroPoolDirectionNarrower: string;
  heroPoolDirectionWider: string;
  /** Wraps a direction fragment into the correlation-to-test sentence. */
  correlationInsight: (direction: string) => string;
  heroPoolFocus: (distinct: number) => string;
  roleStabilityTitle: string;
  roleStabilityLabel: (sharePct: string, role: string) => string;
  roleStabilityInsightBetter: string;
  roleStabilityInsightWorse: string;
  roleStabilityFocus: (role: string, sharePct: string) => string;
  cadenceTitle: string;
  cadenceLabelRequeue: (pct: string) => string;
  cadenceLabelNight: (pct: string) => string;
  cadenceInsight: string;
  cadenceFocusRequeue: string;
  cadenceFocusNight: string;
  partyTitle: string;
  partyLabel: (pct: string) => string;
  partyInsight: string;
  partyFocus: (withParty: boolean) => string;
  performanceTitle: string;
  /** Metric shorthands by MatchFacts key; GPM/cs@10/KP stay English. */
  performanceShorts: Record<
    "goldPerMinute" | "deaths" | "lastHitsAtTen" | "killParticipation",
    string
  >;
  /**
   * @param historyGames games the median was actually computed over — the
   *   sample size the statistical-hygiene rule demands next to a comparison.
   */
  performanceInsight: (
    short: string,
    historyMedian: string,
    historyGames: number,
  ) => string;
  performanceFocusDeaths: (value: string) => string;
  performanceFocusHold: (short: string, value: string) => string;
  durationTitle: string;
  durationLabel: (medianMinutes: string, longSharePct: string) => string;
  durationInsight: string;
  durationFocus: string;
  warmupTitle: string;
  warmupLabel: (
    openWins: number,
    openGames: number,
    restWins: number,
    restGames: number,
  ) => string;
  /** History-wide split with both sample sizes (statistical-hygiene rule). */
  warmupInsight: (
    openPct: string,
    openGames: number,
    restPct: string,
    restGames: number,
  ) => string;
  warmupFocus: (openersWorse: boolean) => string;
  droppedWarmup: string;
}

const en: PeriodMessages = {
  errorNoHistory: (min, actual) =>
    `Period analysis needs at least ${min} ranked matches; this account has ${actual}. Play more ranked games and try again.`,
  errorWindowsIndistinguishable: (realGapPp, noiseP95Pp, shuffles) =>
    `Your best–worst stretch gap (${realGapPp} pp) is within what ${shuffles} reshuffles of your own results produce (p95: ${noiseP95Pp} pp) — no stretch stands out from your normal variance yet, so there is nothing honest to compare. Check back after more ranked games.`,
  coverageShortHistory: (games) =>
    `short history (${games} games) — windows are noisier than usual`,
  coverageWindowsOverlap: "best and worst windows overlap",
  droppedRoles: "player roles unresolved in too many games",
  droppedParty: "party/solo flag unavailable from the data source",
  droppedPerformance: "no performance metric present on enough games",
  droppedPerformanceBaseline: (metrics) =>
    `${metrics} measured inside the two stretches only — no history to compare them against`,
  heroPoolTitle: "Hero pool",
  heroPoolLabel: (distinct, topSharePct) =>
    `${distinct} heroes (top hero ${topSharePct} of games)`,
  heroPoolDirectionEqual: (bestPct, worstPct) =>
    `top-hero focus was ${bestPct} vs ${worstPct}`,
  heroPoolDirectionNarrower: "the winning stretch ran on a narrower hero pool",
  heroPoolDirectionWider: "the winning stretch actually used more heroes",
  correlationInsight: (direction) =>
    `${direction} — a correlation to test, not a proven cause.`,
  heroPoolFocus: (distinct) =>
    `Next 10 ranked games: stick to at most ${distinct} heroes — the pool your best stretch ran on.`,
  roleStabilityTitle: "Role stability",
  roleStabilityLabel: (sharePct, role) => `${sharePct} on ${role}`,
  roleStabilityInsightBetter:
    "the better stretch stayed closer to one role — a correlation to test, not a proven cause.",
  roleStabilityInsightWorse:
    "role focus was actually higher in the slump — role alone doesn't explain this history.",
  roleStabilityFocus: (role, sharePct) =>
    `Next 10 games: queue only ${role} — your best stretch was ${sharePct} on it.`,
  cadenceTitle: "Session cadence",
  cadenceLabelRequeue: (pct) => `requeue <10min after a loss: ${pct}`,
  cadenceLabelNight: (pct) => `night games (00–06): ${pct}`,
  cadenceInsight:
    "queue habits differed between the stretches — a correlation to test, not a proven cause.",
  cadenceFocusRequeue:
    "For the next 2 weeks: after a loss, wait at least 10 minutes before queuing again.",
  cadenceFocusNight:
    "For the next 2 weeks: no ranked games between midnight and 6:00 — then compare winrates.",
  partyTitle: "Party vs solo",
  partyLabel: (pct) => `${pct} in party`,
  partyInsight:
    "queue mode differed between the stretches — a correlation to test, not a proven cause.",
  partyFocus: (withParty) =>
    `Next 10 games: queue ${withParty ? "with a party" : "solo"}, like in your best stretch.`,
  performanceTitle: "Performance vs your own median",
  performanceShorts: {
    goldPerMinute: "GPM",
    deaths: "deaths",
    lastHitsAtTen: "cs@10",
    killParticipation: "KP",
  },
  performanceInsight: (short, historyMedian, historyGames) =>
    `${short} moved the most between the stretches (your median over ${historyGames} games is ${historyMedian}) — a correlation to test, not a proven cause.`,
  performanceFocusDeaths: (value) =>
    `Next 10 games: keep deaths at or below ${value} — your best-stretch median.`,
  performanceFocusHold: (short, value) =>
    `Next 10 games: hold ${short} at your best-stretch level (${value}).`,
  durationTitle: "Game length",
  durationLabel: (medianMinutes, longSharePct) =>
    `${medianMinutes} min median (${longSharePct} over 45 min)`,
  durationInsight:
    "game length distribution differed between the stretches — a correlation to test, not a proven cause.",
  durationFocus:
    "Next 10 games: when you are ahead, look for a closing push before the 45-minute mark instead of letting the game drift.",
  warmupTitle: "Session warm-up",
  warmupLabel: (openWins, openGames, restWins, restGames) =>
    `first game of a session: ${openWins}/${openGames} won · later games: ${restWins}/${restGames}`,
  warmupInsight: (openPct, openGames, restPct, restGames) =>
    `session openers won ${openPct} (${openGames} games) vs ${restPct} in later games (${restGames} games) across this history — a correlation to test, not a proven cause.`,
  warmupFocus: (openersWorse) =>
    openersWorse
      ? "For the next 2 weeks: one unranked warm-up game before the first ranked game of a session — then compare your game-1 winrates."
      : "For the next 2 weeks: note how you start sessions (your openers already run above the rest) and repeat that start — then check the split again.",
  droppedWarmup:
    "too few session openers to compare first games against the rest (needs 3 per stretch, 10 across the history)",
};

const CORRELATION_UK = "кореляція для перевірки, не доведена причина.";

const uk: PeriodMessages = {
  errorNoHistory: (min, actual) =>
    `Аналіз періоду потребує щонайменше ${min} ранкед-матчів; на цьому акаунті ${actual}. Зіграй більше ранкед-ігор і повернись.`,
  errorWindowsIndistinguishable: (realGapPp, noiseP95Pp, shuffles) =>
    `Розрив між найкращим і найгіршим відрізком (${realGapPp} пп) — у межах того, що дають ${shuffles} перемішувань твоїх же результатів (p95: ${noiseP95Pp} пп). Жоден відрізок поки не виділяється з твого власного шуму, тож чесно порівнювати нема чого. Повернись після нових ранкед-ігор.`,
  coverageShortHistory: (games) =>
    `коротка історія (${games} ${ukPlural(games, "гра", "гри", "ігор")}) — вікна шумніші за звичайні`,
  coverageWindowsOverlap: "найкраще і найгірше вікна перетинаються",
  droppedRoles: "ролі гравця не визначені в занадто багатьох іграх",
  droppedParty: "прапорець паті/соло недоступний із джерела даних",
  droppedPerformance: "жодна метрика продуктивності не покриває достатньо ігор",
  droppedPerformanceBaseline: (metrics) =>
    `${metrics} — виміряні лише всередині двох відрізків, порівнювати з історією нема з чим`,
  heroPoolTitle: "Пул героїв",
  heroPoolLabel: (distinct, topSharePct) =>
    `${distinct} ${ukPlural(distinct, "герой", "герої", "героїв")} (топ-герой у ${topSharePct} ігор)`,
  heroPoolDirectionEqual: (bestPct, worstPct) =>
    `фокус на топ-героя: ${bestPct} проти ${worstPct}`,
  heroPoolDirectionNarrower: "переможний відрізок ішов на вужчому пулі героїв",
  heroPoolDirectionWider:
    "переможний відрізок насправді використовував більше героїв",
  correlationInsight: (direction) => `${direction} — ${CORRELATION_UK}`,
  heroPoolFocus: (distinct) =>
    `Наступні 10 ранкед-ігор: щонайбільше ${distinct} ${ukPlural(distinct, "герой", "герої", "героїв")} — пул твого найкращого відрізка.`,
  roleStabilityTitle: "Стабільність ролі",
  roleStabilityLabel: (sharePct, role) => `${sharePct} на ${role}`,
  roleStabilityInsightBetter: `кращий відрізок тримався ближче до однієї ролі — ${CORRELATION_UK}`,
  roleStabilityInsightWorse:
    "фокус на ролі був насправді вищим у програшному відрізку — сама роль не пояснює цю історію.",
  roleStabilityFocus: (role, sharePct) =>
    `Наступні 10 ігор: у черзі тільки ${role} — найкращий відрізок був ${sharePct} на ній.`,
  cadenceTitle: "Ритм сесій",
  cadenceLabelRequeue: (pct) =>
    `перезахід у чергу <10 хв після поразки: ${pct}`,
  cadenceLabelNight: (pct) => `нічні ігри (00–06): ${pct}`,
  cadenceInsight: `звички черги відрізнялися між відрізками — ${CORRELATION_UK}`,
  cadenceFocusRequeue:
    "Наступні 2 тижні: після поразки — пауза щонайменше 10 хвилин перед новою чергою.",
  cadenceFocusNight:
    "Наступні 2 тижні: жодних ранкед-ігор між північчю та 6:00 — потім порівняй вінрейти.",
  partyTitle: "Паті чи соло",
  partyLabel: (pct) => `${pct} у паті`,
  partyInsight: `режим черги відрізнявся між відрізками — ${CORRELATION_UK}`,
  partyFocus: (withParty) =>
    `Наступні 10 ігор: черга ${withParty ? "у паті" : "соло"}, як у найкращому відрізку.`,
  performanceTitle: "Показники проти власної медіани",
  performanceShorts: {
    goldPerMinute: "GPM",
    deaths: "смерті",
    lastHitsAtTen: "cs@10",
    killParticipation: "KP",
  },
  performanceInsight: (short, historyMedian, historyGames) =>
    `${short} — найбільший рух між відрізками (медіана за ${historyGames} ${ukPlural(historyGames, "гру", "гри", "ігор")} — ${historyMedian}); ${CORRELATION_UK}`,
  performanceFocusDeaths: (value) =>
    `Наступні 10 ігор: смерті не вище ${value} — медіана твого найкращого відрізка.`,
  performanceFocusHold: (short, value) =>
    `Наступні 10 ігор: ${short} на рівні найкращого відрізка (${value}).`,
  durationTitle: "Тривалість гри",
  durationLabel: (medianMinutes, longSharePct) =>
    `медіана ${medianMinutes} хв (${longSharePct} довше 45 хв)`,
  durationInsight: `розподіл тривалості ігор відрізнявся між відрізками — ${CORRELATION_UK}`,
  durationFocus:
    "Наступні 10 ігор: із перевагою — завершальний пуш до 45-ї хвилини, без дрейфу гри.",
  warmupTitle: "Розігрів сесії",
  warmupLabel: (openWins, openGames, restWins, restGames) =>
    `перша гра сесії: ${openWins}/${openGames} виграно · наступні ігри: ${restWins}/${restGames}`,
  warmupInsight: (openPct, openGames, restPct, restGames) =>
    `перші ігри сесій: ${openPct} перемог (${openGames} ${ukPlural(openGames, "гра", "гри", "ігор")}) проти ${restPct} у наступних (${restGames} ${ukPlural(restGames, "гра", "гри", "ігор")}) по всій історії — ${CORRELATION_UK}`,
  warmupFocus: (openersWorse) =>
    openersWorse
      ? "Наступні 2 тижні: одна гра поза ранкедом перед першою ранкед-грою сесії — потім порівняй вінрейти перших ігор."
      : "Наступні 2 тижні: зафіксуй, як починаєш сесії (перші ігри вже йдуть краще за наступні), і повторюй такий старт — потім перевір розподіл знову.",
  droppedWarmup:
    "замало перших ігор сесій для порівняння з наступними (потрібно 3 на відрізок, 10 по історії)",
};

export const periodMessages: Record<Locale, PeriodMessages> = { en, uk };

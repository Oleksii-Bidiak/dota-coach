import type { Role } from "../domain/player";
import type { Locale } from "./locale";
import { ukPlural } from "./plural";

/**
 * User-facing text of the match detectors (SPEC-0007). Formatter functions,
 * not templates — params are type-checked and Ukrainian plurals are plain
 * code. Hero names, bracket names and metric shorthands (GPM, XPM, cs@10,
 * IMP) stay English in both locales (domain-standard, founder decision
 * 2026-07-18).
 *
 * Translation guardrail: uk strings use NOUN phrasing («щонайбільше 5
 * смертей»), never imperative stems from OBSERVATION_ADVICE_BLACKLIST /
 * BANNED_GENERIC_PHRASES — detectors.test.ts sweeps every firing detector's
 * output against OBSERVATION_ADVICE_BLACKLIST in both locales.
 */
export interface DetectorMessages {
  deathlessLaningTitle: string;
  deathlessLaningEvidence: string;
  deathlessLaningFocus: string;
  laningDeathsTitleMajor: string;
  laningDeathsTitleMinor: string;
  laningDeathsEvidence: (count: number, clocks: string) => string;
  laningDeathsFocus: string;
  lastHitsTitleMajor: string;
  lastHitsTitleMinor: string;
  lastHitsTitleStrength: string;
  lastHitsEvidence: (cs: number, role: Role) => string;
  /** cs@10 against the bracket's own minute-10 average (SPEC-0009 §D). */
  lastHitsBenchmarkEvidence: (
    cs: number,
    bench: number,
    pairLabel: string,
    role: Role | undefined,
    sample: number,
    deltaPct: number,
  ) => string;
  lastHitsFocus: (target: number) => string;
  farmTitleStrength: string;
  farmTitleDeficit: string;
  /**
   * Names the window and the exact pool the aggregate came from: "for the pool"
   * is load-bearing, because the number describes a population at a timestamp,
   * never a person (SPEC-0009).
   */
  farmEvidence: (
    lastHits: number,
    clock: string,
    bench: number,
    pairLabel: string,
    role: Role | undefined,
    sample: number,
    deltaPct: number,
  ) => string;
  farmFlatlineTitle: string;
  /**
   * Localizes the deficit in time — the whole point of SPEC-0024. `deathClocks`
   * is present only when deaths were frequent enough in the window to
   * plausibly account for it; it names WHEN they happened, never how long the
   * player stayed dead (`timeDead` is not a field we fetch, and estimating a
   * respawn timer would be fabrication).
   */
  farmFlatlineEvidence: (
    from: string,
    to: string,
    playerGain: number,
    bracketGain: number,
    deathClocks: string[] | undefined,
  ) => string;
  laneCsDiffTitleAhead: string;
  laneCsDiffTitleBehind: string;
  /** Both numbers plus the opponent's hero — the reference is a real player. */
  laneCsDiffEvidence: (mine: number, theirs: number, hero: string) => string;
  deathsTitleStrength: string;
  deathsTitleDeficit: string;
  /**
   * `clock` names the window both numbers were read at (SPEC-0009).
   * `total` is the whole-game count, printed only when it differs — the
   * player checks the report against a scoreboard that shows the total, so a
   * windowed number alone reads as wrong (analysis-quality: a finding a
   * player can't verify against their own game is a bug).
   */
  deathsEvidence: (
    deaths: number,
    bench: number,
    bracket: string,
    clock: string,
    total: number,
  ) => string;
  deathsFocus: (bench: number, clock: string) => string;
  killParticipationTitleStrength: string;
  killParticipationTitleDeficit: string;
  killParticipationEvidence: (
    involved: number,
    teamKills: number,
    sharePct: number,
  ) => string;
  killParticipationFocus: string;
  impTitlePositive: string;
  impTitleNegative: string;
  impEvidence: (imp: number) => string;
  visionTitleStrength: string;
  visionTitleDeficit: string;
  /**
   * The RATE is observers only (SPEC-0025 §B) — sentries are counter-vision and
   * folding them in would loosen a shipped threshold. They appear in the
   * sentence because omitting them described under a third of the player's
   * warding, and a number a player cannot recognize reads as broken data.
   */
  visionEvidence: (
    wards: number,
    sentries: number,
    clock: string,
    per10: string,
    role: Role,
  ) => string;
  visionFocus: string;
  visionGapTitle: string;
  /**
   * `previous` is absent for the stretch before the team's FIRST observer —
   * there is no earlier placement to name, and inventing one would be a
   * different (and false) claim.
   */
  visionGapEvidence: (
    from: string,
    to: string,
    dark: string,
    previous: string | undefined,
    mine: number,
    teamTotal: number,
  ) => string;
  rotationsTitle: string;
  /**
   * `topRotator` is absent when no single hero produced two of the kills —
   * naming a "most active" rotator out of a set where everyone did it once
   * would be a pattern claim the data does not support.
   */
  rotationsEvidence: (
    inLane: number,
    clocks: string,
    topRotator: string | undefined,
    topCount: number,
    enemyTotal: number,
    teamTotal: number,
  ) => string;
  /**
   * Dead-map deaths (SPEC-0028). The claim is about the TEAM's ward state —
   * «ти не бачив»/"you couldn't see" is forbidden phrasing (per-player vision
   * is not in the data), and «ротація» waits for wave-10 region semantics.
   * `darkSince` is absent when the team had not placed a single observer yet.
   */
  deadMapTitle: (count: number) => string;
  deadMapDeathLine: (
    clock: string,
    killer: string,
    mapSharePct: number,
    darkSince: string | undefined,
  ) => string;
  deadMapWhy: (count: number) => string;
  /**
   * `wardLifetime` is `formatMatchClock(OBSERVER_LIFETIME_SECONDS)` threaded
   * from the detector — a category-2 constant must not be re-stated as prose
   * (analysis-quality: content wearing the clothes of logic goes stale
   * silently when Valve moves the number).
   */
  deadMapAction: (
    wardLifetime: string,
    firstDarkSince: string | undefined,
  ) => string;
}

const signed = (deltaPct: number): string =>
  `${deltaPct > 0 ? "+" : ""}${deltaPct}`;

const en: DetectorMessages = {
  deathlessLaningTitle: "Deathless laning phase",
  deathlessLaningEvidence: "No deaths before 10:00.",
  deathlessLaningFocus: "Keep the laning phase deathless again next game.",
  laningDeathsTitleMajor: "The lane was lost at the respawn timer",
  laningDeathsTitleMinor: "Early deaths cost lane momentum",
  laningDeathsEvidence: (count, clocks) =>
    `Died ${count}× before 10:00 (at ${clocks}).`,
  laningDeathsFocus: "Die at most once before the 10:00 mark next game.",
  lastHitsTitleMajor: "Laning economy fell behind",
  lastHitsTitleMinor: "Last hits at 10:00 have room",
  lastHitsTitleStrength: "Strong lane economy",
  lastHitsEvidence: (cs, role) => `${cs} last hits by 10:00 as ${role}.`,
  lastHitsBenchmarkEvidence: (cs, bench, pairLabel, role, sample, deltaPct) =>
    `${cs} cs@10 vs ~${bench} for the ${pairLabel}` +
    `${role === undefined ? "" : ` ${role}`} pool on this hero ` +
    `(${role === undefined ? "all roles, " : ""}n=${sample}, ${signed(deltaPct)}%).`,
  lastHitsFocus: (target) => `Hit ${target} last hits by 10:00 next game.`,
  farmTitleStrength: "Farm speed above your bracket",
  farmTitleDeficit: "Farm speed below your bracket",
  farmEvidence: (lastHits, clock, bench, pairLabel, role, sample, deltaPct) =>
    `${lastHits} last hits at ${clock} vs ~${bench} for the ${pairLabel}` +
    `${role === undefined ? "" : ` ${role}`} pool on this hero ` +
    `(${role === undefined ? "all roles, " : ""}n=${sample}, ${signed(deltaPct)}%).`,
  farmFlatlineTitle: "Your farm stalled for a stretch",
  farmFlatlineEvidence: (from, to, playerGain, bracketGain, deathClocks) =>
    `${from}–${to}: ${playerGain} last hits, vs ~${bracketGain} for your bracket ` +
    `over the same minutes` +
    `${deathClocks === undefined ? "" : ` — you died at ${deathClocks.join(", ")}`}.`,
  laneCsDiffTitleAhead: "You won the lane on creeps",
  laneCsDiffTitleBehind: "You lost the lane on creeps",
  laneCsDiffEvidence: (mine, theirs, hero) =>
    `${mine} cs@10 against ${theirs} for ${hero}, your lane opponent.`,
  deathsTitleStrength: "You gave the enemy very little",
  deathsTitleDeficit: "Deaths fed the enemy's tempo",
  deathsEvidence: (deaths, bench, bracket, clock, total) =>
    `${deaths} deaths by ${clock} vs ~${bench} average for ${bracket} on this hero` +
    `${total === deaths ? "" : ` (${total} in the full game)`}.`,
  deathsFocus: (bench, clock) =>
    `Keep it to at most ${bench} deaths by ${clock} next game.`,
  killParticipationTitleStrength: "You were in the fights that mattered",
  killParticipationTitleDeficit: "The map moved without you",
  killParticipationEvidence: (involved, teamKills, sharePct) =>
    `Part of ${involved} of the team's ${teamKills} kills (${sharePct}%).`,
  killParticipationFocus:
    "Be part of at least half of your team's kills next game.",
  impTitlePositive: "Above-expectation impact",
  impTitleNegative: "Impact landed below expectation",
  impEvidence: (imp) =>
    `IMP ${imp > 0 ? `+${imp}` : imp} for this match (STRATZ contribution score, −100..100).`,
  visionTitleStrength: "The map stayed lit",
  visionTitleDeficit: "The team played blind",
  visionEvidence: (wards, sentries, clock, per10, role) =>
    `${wards} observer wards and ${sentries} sentries in ${clock} ` +
    `(~${per10} observers per 10 min) as ${role}.`,
  visionFocus: "Place at least 2 observer wards every 10 minutes next game.",
  visionGapTitle: "The map went dark for a stretch",
  visionGapEvidence: (from, to, dark, previous, mine, teamTotal) =>
    `${from}–${to}: no observer alive anywhere on the map (${dark}). ` +
    `${
      previous === undefined
        ? `Your team's first observer was placed at ${to}`
        : `The previous one was placed at ${previous}, the next at ${to}`
    }. You placed ${mine} of your team's ${teamTotal} observers.`,
  rotationsTitle: "Rotations into your lane",
  rotationsEvidence: (inLane, clocks, topRotator, topCount, enemy, team) =>
    `${inLane} kills from enemy rotations landed in your lane before 15:00 ` +
    `(${clocks}).` +
    (topRotator === undefined
      ? ""
      : ` Most active: ${topRotator} (${topCount}).`) +
    ` Across the map: ${enemy} kills from their rotations against ${team} from yours.`,
  deadMapTitle: (count) =>
    count === 1 ? "A death on a dark map" : "Deaths on a dark map",
  deadMapDeathLine: (clock, killer, mapSharePct, darkSince) =>
    `${clock}: ${killer} covered ~${mapSharePct}% of the map in the final minute` +
    (darkSince === undefined
      ? " — your team had not placed a single observer yet."
      : ` — no allied observer alive since ${darkSince}.`),
  deadMapWhy: (count) =>
    count === 1
      ? "At that moment your team had zero observers alive anywhere, so the killer crossed the map with nothing there to show it."
      : `At each of these ${count} moments your team had zero observers alive anywhere, so the killers crossed the map with nothing there to show it.`,
  deadMapAction: (wardLifetime, firstDarkSince) =>
    firstDarkSince === undefined
      ? `An observer lives ${wardLifetime} — until the first one is down, treat every far position as watched by nobody and hold nearer your tower.`
      : `An observer lives ${wardLifetime} — when the last one expires (like at ${firstDarkSince}), a new one goes down or you step back until it does.`,
};

const deathsUk = (n: number): string =>
  ukPlural(n, "смерть", "смерті", "смертей");
const lastHitsUk = (n: number): string =>
  ukPlural(n, "ластхіт", "ластхіти", "ластхітів");
/** «сентрі» is indeclinable, so only observers need a plural. */
const observersUk = (n: number): string =>
  ukPlural(n, "обсервер", "обсервери", "обсерверів");
const killsUk = (n: number): string =>
  ukPlural(n, "вбивство", "вбивства", "вбивств");

const uk: DetectorMessages = {
  deathlessLaningTitle: "Лайнінг без жодної смерті",
  deathlessLaningEvidence: "Жодної смерті до 10:00.",
  deathlessLaningFocus:
    "Знову лайнінг без жодної смерті наступної гри — утримай власний стандарт.",
  laningDeathsTitleMajor: "Лінія програлася на таймері відродження",
  laningDeathsTitleMinor: "Ранні смерті коштували темпу на лінії",
  laningDeathsEvidence: (count, clocks) =>
    `${count} ${deathsUk(count)} до 10:00 (о ${clocks}).`,
  laningDeathsFocus: "Щонайбільше 1 смерть до позначки 10:00 наступної гри.",
  lastHitsTitleMajor: "Економіка лайнінгу відстала",
  lastHitsTitleMinor: "Ластхіти на 10:00 мають запас",
  lastHitsTitleStrength: "Сильна економіка на лінії",
  lastHitsEvidence: (cs, role) =>
    `${cs} ${lastHitsUk(cs)} до 10:00 на ролі ${role}.`,
  lastHitsBenchmarkEvidence: (cs, bench, pairLabel, role, sample, deltaPct) =>
    `${cs} cs@10 проти ~${bench} у пулі ${pairLabel}` +
    `${role === undefined ? "" : ` ${role}`} на цьому герої ` +
    `(${role === undefined ? "усі ролі, " : ""}n=${sample}, ${signed(deltaPct)}%).`,
  lastHitsFocus: (target) =>
    `${target} ${lastHitsUk(target)} до 10:00 наступної гри.`,
  farmTitleStrength: "Швидкість фарму вища за твій брекет",
  farmTitleDeficit: "Швидкість фарму нижча за твій брекет",
  farmEvidence: (lastHits, clock, bench, pairLabel, role, sample, deltaPct) =>
    `${lastHits} ластхітів на ${clock} проти ~${bench} у пулі ${pairLabel}` +
    `${role === undefined ? "" : ` ${role}`} на цьому герої ` +
    `(${role === undefined ? "усі ролі, " : ""}n=${sample}, ${signed(deltaPct)}%).`,
  farmFlatlineTitle: "Фарм провалився на відрізку",
  farmFlatlineEvidence: (from, to, playerGain, bracketGain, deathClocks) =>
    `${from}–${to}: ${playerGain} ${lastHitsUk(playerGain)} проти ~${bracketGain} ` +
    `у твоєму брекеті за ті самі хвилини` +
    `${deathClocks === undefined ? "" : ` — смерті на ${deathClocks.join(", ")}`}.`,
  laneCsDiffTitleAhead: "Ти виграв лінію по крипах",
  laneCsDiffTitleBehind: "Ти програв лінію по крипах",
  laneCsDiffEvidence: (mine, theirs, hero) =>
    `${mine} cs@10 проти ${theirs} у ${hero} — твого опонента по лінії.`,
  deathsTitleStrength: "Ти віддав ворогу дуже мало",
  deathsTitleDeficit: "Смерті годували темп ворога",
  deathsEvidence: (deaths, bench, bracket, clock, total) =>
    `${deaths} ${deathsUk(deaths)} до ${clock} проти ~${bench} у середньому для ${bracket} на цьому герої` +
    `${total === deaths ? "" : ` (${total} за всю гру)`}.`,
  deathsFocus: (bench, clock) =>
    `Щонайбільше ${bench} ${deathsUk(bench)} до ${clock} наступної гри.`,
  killParticipationTitleStrength: "Ти був у файтах, які вирішували",
  killParticipationTitleDeficit: "Карта рухалася без тебе",
  killParticipationEvidence: (involved, teamKills, sharePct) =>
    `Участь у ${involved} з ${teamKills} вбивств команди (${sharePct}%).`,
  killParticipationFocus:
    "Участь щонайменше в половині вбивств команди наступної гри.",
  impTitlePositive: "Вплив вище очікування",
  impTitleNegative: "Вплив нижче очікування",
  impEvidence: (imp) =>
    `IMP ${imp > 0 ? `+${imp}` : imp} за цей матч (оцінка внеску STRATZ, −100..100).`,
  visionTitleStrength: "Карта лишалася підсвіченою",
  visionTitleDeficit: "Команда грала наосліп",
  visionEvidence: (wards, sentries, clock, per10, role) =>
    `${wards} ${observersUk(wards)} і ${sentries} сентрі за ${clock} ` +
    `(~${per10} обсерверів на 10 хв) на ролі ${role}.`,
  visionFocus: "Щонайменше 2 обсервери кожні 10 хвилин наступної гри.",
  visionGapTitle: "Карта згасла на відрізку",
  visionGapEvidence: (from, to, dark, previous, mine, teamTotal) =>
    `${from}–${to}: жодного живого обсервера на карті (${dark}). ` +
    `${
      previous === undefined
        ? `Перший обсервер команди — о ${to}`
        : `Попередній поставлено о ${previous}, наступний — о ${to}`
    }. Твоїх обсерверів — ${mine} з ${teamTotal} командних.`,
  rotationsTitle: "Ротації у твою лінію",
  rotationsEvidence: (inLane, clocks, topRotator, topCount, enemy, team) =>
    `У твоїй лінії до 15:00 — ${inLane} ${killsUk(inLane)} з ворожих ротацій ` +
    `(о ${clocks}).` +
    (topRotator === undefined
      ? ""
      : ` Найактивніший — ${topRotator} (${topCount}).`) +
    ` По всій карті: ${enemy} ${killsUk(enemy)} з їхніх ротацій проти ` +
    `${team} з ваших.`,
  deadMapTitle: (count) =>
    count === 1 ? "Смерть на темній мапі" : "Смерті на темній мапі",
  deadMapDeathLine: (clock, killer, mapSharePct, darkSince) =>
    `${clock}: ${killer} пройшов ~${mapSharePct}% мапи за останню хвилину` +
    (darkSince === undefined
      ? " — команда ще не поставила жодного обсервера."
      : ` — жодного живого обсервера з ${darkSince}.`),
  deadMapWhy: (count) =>
    count === 1
      ? "У той момент у команди не було жодного живого обсервера — кілер перетнув мапу, і цього не було чому показати."
      : `У кожен із цих ${count} моментів у команди не було жодного живого обсервера — кілери перетинали мапу, і цього не було чому показати.`,
  deadMapAction: (wardLifetime, firstDarkSince) =>
    firstDarkSince === undefined
      ? `Обсервер живе ${wardLifetime} — поки не стоїть перший, вважай кожну далеку позицію непроглянутою і тримайся ближче до своєї вежі.`
      : `Обсервер живе ${wardLifetime} — коли останній згасає (як о ${firstDarkSince}), ставиться новий або відступай, доки його немає.`,
};

export const detectorMessages: Record<Locale, DetectorMessages> = { en, uk };

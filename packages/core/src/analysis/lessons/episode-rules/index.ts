import type { EpisodeRule, GlossaryEntry, HeroSpike } from "../episodeRules";

/**
 * The knowledge base v1 batch (SPEC-0069) — committed content, reviewed like
 * code, validated like a claim. DELIBERATELY NARROW: three Anti-Mage rules
 * (the hero whose report started ADR-0020) and one Slark rule, because the
 * deliverable of v1 is the LOOP — author → etalon-validate → founder-review →
 * ship — not breadth. Widening is content waves, each through the same loop.
 *
 * Status discipline: everything here is born `draft`. The validation probe
 * (`pnpm probe:episode-rules -- --validate`) writes the etalon numbers and
 * may lift a rule to `validated`; only the founder's wording review lifts
 * `validated` → `shipped`, and only `shipped` rules ever fire in the product.
 *
 * Text rules inherited from the matchup cards verbatim: `why` explains and
 * never prescribes; `action` MUST carry a number/window/trigger; no
 * patch-volatile numbers in user-facing text (SPEC-0016 §D) — item and
 * ability NAMES are fine, cooldowns/damage values are not.
 */

export const EPISODE_RULES: readonly EpisodeRule[] = [
  {
    id: "episode:antimage:pre-spike-teamfight",
    heroIds: [1], // Anti-Mage
    positionScope: ["pos1"],
    phaseScope: "before-spike",
    conditions: { minEnemiesSameRegion: 2 },
    why: {
      en: "Anti-Mage's curve runs on farm: before Battle Fury he brings mobility to a fight, not burst and not durability. A team fight before the spike trades your most valuable resource — farming minutes — for a fight the hero does not yet swing.",
      uk: "Анті-мейджа тягне крива фарму: до Battle Fury він приносить у бій лише мобільність — ні бурсту, ні запасу міцності. Командний бій до спайку розмінює твій найцінніший ресурс — хвилини фарму — на бій, який герой ще не підсилює.",
    },
    action: {
      en: "Before your first major item, join a fight only if 4+ of your team are already committed; if you would arrive 3rd or earlier, keep farming and ping retreat once so the team plans without you.",
      uk: "До першого великого предмета заходь у бій лише коли там уже 4+ твоїх; якщо ти прийшов би 3-м чи раніше — фарми далі й дай 1 пінг на відхід, щоб команда планувала без тебе.",
    },
    sourceNote:
      "Anti-Mage is the canonical farm-dependent pos1: his fight contribution before Battle Fury/Manta is mobility only (Blink), with no burst, no save and no aura — an archetype fact stable across patches; wording checked against 7.41. Behavioral half awaits etalon validation.",
    verifiedBy: "etalon-corpus",
    status: "draft",
  },
  {
    id: "episode:antimage:farming-deep-alone",
    heroIds: [1], // Anti-Mage
    positionScope: ["pos1"],
    phaseScope: "before-spike",
    conditions: {
      mapHalf: "enemy",
      minEnemiesSameRegion: 2,
      minNearestAllyDistance: 40,
    },
    why: {
      en: "Farming the enemy half is a legitimate Anti-Mage plan — but it rests on an exit path and on knowing where the enemies are. Dying in their jungle with 2+ enemies on you and every ally far away means the route had neither.",
      uk: "Фарм у ворожій половині — легальний план Анті-мейджа, але він тримається на шляху відходу і на знанні, де вороги. Смерть у їхньому лісі з 2+ ворогами поруч і союзниками далеко означає, що маршрут не мав ні того, ні іншого.",
    },
    action: {
      en: "Enter the enemy jungle only when you can see 3+ enemies on the minimap or your Blink is ready as the exit; otherwise take the camp on your own side of the river and cross later.",
      uk: "Заходь у ворожий ліс лише коли бачиш 3+ ворогів на мінікарті або Blink готовий як вихід; інакше бери камп на своєму боці річки й переходь пізніше.",
    },
    sourceNote:
      "Enemy-jungle farming trades safety for camp access and is punished exactly when the map is dark and Blink is down; the exit-dependency is an archetype fact, wording checked against 7.41. Behavioral half awaits etalon validation.",
    verifiedBy: "etalon-corpus",
    status: "draft",
  },
  {
    id: "episode:antimage:chain-controlled-fight",
    heroIds: [1], // Anti-Mage
    positionScope: ["pos1"],
    conditions: { minEnemiesSameRegion: 3, minUnionDisabledSeconds: 2 },
    why: {
      en: "Anti-Mage's survival is Blink, not a health pool — and Blink does not cast while you are stunned. Against a team that can chain control, he is the first target, and one committed stun turns mobility into a countdown.",
      uk: "Виживання Анті-мейджа — це Blink, а не запас здоровʼя, і Blink не кастується під станом. Проти команди з ланцюгом контролю він — перша ціль, і один вкладений стан перетворює мобільність на зворотний відлік.",
    },
    action: {
      en: "Against 2+ reliable stuns, enter active fights only after Manta or Black King Bar is in the inventory — and until then commit Blink only once you have seen 2 key stuns spent on allies.",
      uk: "Проти 2+ надійних станів заходь в активні бої лише після Manta або Black King Bar — а до того вкладай Blink тільки коли побачив, що 2 ключові стани вже витрачені на союзників.",
    },
    sourceNote:
      "Blink (like all point-target mobility) is uncastable while stunned; Manta Style's active applies a basic dispel and Black King Bar prevents most control while active — stable mechanics, names only, no numbers; checked against 7.41. Behavioral half awaits etalon validation.",
    verifiedBy: "etalon-corpus",
    status: "draft",
  },
  {
    id: "episode:slark:outnumbered-brawl",
    heroIds: [93], // Slark
    positionScope: ["pos1"],
    conditions: { minEnemiesSameRegion: 3 },
    why: {
      en: "Slark is built to catch players who are alone: against 1–2 targets Essence Shift stacks pile up and Shadow Dance covers the exit. In a 3+ brawl the odds of eating a control chain grow faster than the stacks do, and the exit window closes before it opens.",
      uk: "Slark створений ловити тих, хто сам: проти 1–2 цілей стаки Essence Shift накопичуються, а Shadow Dance прикриває вихід. У бійці проти 3+ шанс зловити ланцюг контролю росте швидше, ніж стаки, і вікно виходу закривається раніше, ніж відкриється.",
    },
    action: {
      en: "Do not initiate into groups of 3+; pick the target who has drifted 1 screen or more from their allies, and keep an exit — 1 creep wave or a treeline — within Pounce range before you commit.",
      uk: "Не ініціюй у групи з 3+; обирай ціль, що відійшла на 1 екран і більше від союзників, і тримай вихід — 1 хвилю кріпів або дерева — в радіусі Pounce, перш ніж вкладатись.",
    },
    sourceNote:
      "Essence Shift steals attributes per attack (rewards extended contact with few targets), Dark Pact self-dispels on a delay and Shadow Dance breaks targeting — the isolation-hunter kit; names only, no numbers; checked against 7.41. Behavioral half awaits etalon validation.",
    verifiedBy: "etalon-corpus",
    status: "draft",
  },
];

/**
 * Spike definitions the `phase` factor reads (SPEC-0068). The FIRST purchase
 * of ANY listed item ends the hero's farm phase. Content: patch-stamped,
 * founder-reviewable, deliberately minimal — a hero appears here only when
 * the spike is uncontroversial.
 */
export const HERO_SPIKES: readonly HeroSpike[] = [
  {
    heroId: 1, // Anti-Mage
    items: ["item_bfury", "item_manta"],
    sourceNote:
      "Battle Fury is Anti-Mage's farm-phase exit in essentially every build across years of patches; Manta listed as the alternate first-major for the rare bfury-skip build.",
    patch: "7.41",
  },
];

/**
 * Glossary — the terms the rule texts lean on, defined for a player on ~10
 * games a week (founder requirement, 2026-08-15: «спайк» meant nothing to
 * him). Coverage is pinned by the content test: a term used by a shipped
 * rule's text must have an entry here.
 */
export const EPISODE_GLOSSARY: readonly GlossaryEntry[] = [
  {
    term: "спайк",
    definition: {
      en: "A power spike: the moment a hero's strength jumps — usually a key item or level. Before it you fight at a discount; after it, at full price.",
      uk: "Стрибок сили героя — зазвичай ключовий предмет або рівень. До спайку ти бʼєшся «зі знижкою», після нього — на повну.",
    },
  },
  {
    term: "бурст",
    definition: {
      en: "Burst: a large amount of damage landed in a short window, faster than healing or escapes can answer.",
      uk: "Великий обсяг урону за короткий проміжок — швидше, ніж встигає відповісти лікування чи втеча.",
    },
  },
  {
    term: "стак",
    definition: {
      en: "A stack: one unit of a repeatable, accumulating effect (e.g. each Essence Shift hit adds a stack).",
      uk: "Одна «сходинка» ефекту, що накопичується повторами (наприклад, кожен удар Essence Shift додає стак).",
    },
  },
  {
    term: "ініціювати",
    definition: {
      en: "To initiate: to be the one who starts the fight and therefore absorbs the enemy's first spells.",
      uk: "Починати бій першим — і тому приймати на себе перші ворожі здібності.",
    },
  },
  {
    term: "ланцюг контролю",
    definition: {
      en: "A control chain: stuns and disables timed one after another so the target never gets to act.",
      uk: "Стани й дизейбли, накладені один за одним так, що ціль не встигає діяти взагалі.",
    },
  },
];

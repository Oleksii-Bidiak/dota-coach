import type { EpisodeRule, GlossaryEntry, HeroSpike } from "../episodeRules";

/**
 * The knowledge base v1 batch (SPEC-0069) — committed content, reviewed like
 * code. DELIBERATELY NARROW: the deliverable of v1 is the LOOP — author →
 * validate → founder-review → ship — not breadth.
 *
 * **The first validation pass (2026-08-15) reshaped this file**, and the
 * record stays here so the next author does not re-learn it: four drafts ran
 * the etalon comparison and NONE passed — three pointed the OPPOSITE way
 * (Divine players die MORE accompanied, MORE deep in the enemy half, MORE
 * chain-controlled), because **death-shape frequencies measure the enemy's
 * quality, not the victim's mistake** (SPEC-0057 §C generalised to the rule
 * level). The founder's hybrid decision followed: rules whose `why` is
 * MECHANICS ship on the matchup-card basis (provenance + relevance trigger +
 * founder review, no bracket claim anywhere in the text); rules whose claim
 * is behavioral-statistical need the etalon bar, which no death-shape rule
 * can meet. One draft (`episode:antimage:farming-deep-alone`) was KILLED
 * outright rather than reworked: its trigger marks a behavior higher
 * brackets exhibit MORE (9.5% vs 5.8%), so surfacing it as a fix would
 * coach against correct play.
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
      en: "Anti-Mage's kit brings no team-fight tool before items: Mana Break burns one target at melee range, Counterspell protects only himself, and Blink is an escape, not an engage. A fight before Battle Fury trades farming minutes for a fight the kit does not yet swing.",
      uk: "Набір Анті-мейджа до предметів не має інструмента для командного бою: Mana Break палить одну ціль впритул, Counterspell захищає лише його самого, а Blink — це вихід, не вхід. Бій до Battle Fury розмінює хвилини фарму на бій, який його набір ще не підсилює.",
    },
    action: {
      en: "Before your first major item, join a fight only if 4+ of your team are already committed; if you would arrive 3rd or earlier, keep farming and ping retreat once so the team plans without you.",
      uk: "До першого великого предмета заходь у бій лише коли там уже 4+ твоїх; якщо ти прийшов би 3-м чи раніше — фарми далі й дай 1 пінг на відхід, щоб команда планувала без тебе.",
    },
    sourceNote:
      "Kit facts off the datafeed: Mana Break is a single-target melee attack modifier, Counterspell is self-only, Blink is point-target mobility with no damage on arrival — so pre-item Anti-Mage adds no AoE, no save and no lockdown to a team fight; checked against 7.41. Ships on the matchup-card basis (founder decision 2026-08-15); the etalon comparison is a diagnostic, not a claim — measured 2026-08-15, death-shape frequencies do not separate brackets.",
    verifiedBy: "datafeed",
    dependsOn: [
      { kind: "ability", id: 5003, field: "desc" },
      { kind: "ability", id: 7314, field: "desc" },
      { kind: "ability", id: 5004, field: "desc" },
    ],
    status: "shipped",
    founderReviewed: "2026-08-15",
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
      "Mechanics off the datafeed: Blink (point-target mobility) is uncastable while stunned; Manta Style's active applies a basic dispel; Black King Bar suppresses most control while active — names only, no numbers; checked against 7.41. Ships on the matchup-card basis (founder decision 2026-08-15). Diagnostic note: the chain-controlled death share GROWS with bracket (22.0% target → 62.5% Divine, 2026-08-15) — enemy coordination, never quoted to the user.",
    verifiedBy: "datafeed",
    dependsOn: [
      { kind: "ability", id: 5004, field: "desc" },
      { kind: "item", id: 147, field: "desc" },
      { kind: "item", id: 116, field: "desc" },
    ],
    status: "shipped",
    founderReviewed: "2026-08-15",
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
      "Kit facts off the datafeed: Essence Shift steals attributes per attack (rewards extended contact with few targets), Dark Pact is a delayed self-dispel, Shadow Dance breaks targeting, Pounce is the committed gap-closer — names only, no numbers; checked against 7.41. Ships on the matchup-card basis (founder decision 2026-08-15); the 2026-08-15 etalon diagnostic (43.6% vs 46.8%) separates in the right direction but under any honest bar, and is never quoted to the user.",
    verifiedBy: "datafeed",
    dependsOn: [
      { kind: "ability", id: 5496, field: "desc" },
      { kind: "ability", id: 5494, field: "desc" },
      { kind: "ability", id: 5497, field: "desc" },
      { kind: "ability", id: 5495, field: "desc" },
    ],
    status: "shipped",
    founderReviewed: "2026-08-15",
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

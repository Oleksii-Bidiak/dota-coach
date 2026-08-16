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

  // -------------------------------------------------------------------------
  // The v2 content wave (2026-08-16) — the founder's pool (Wraith King pos3)
  // plus the golden-case heroes, one rule each. ALL DRAFT: the mechanics
  // basis is authored and the diagnostics are attached, and nothing here
  // fires until the founder's wording review at the batch sitting flips a
  // rule to `shipped` (the loop's gate, SPEC-0069).
  // -------------------------------------------------------------------------
  {
    id: "episode:wraithking:solo-second-life",
    heroIds: [42], // Wraith King
    positionScope: ["pos1", "pos3"],
    conditions: { mapHalf: "enemy", maxAlliesSameRegion: 0 },
    why: {
      en: "Reincarnation turns a Wraith King death into a trade — but only when someone is there to collect on it. Alone across the river, the second life buys time for nobody: the enemies simply kill him twice on the spot, and the only thing they spend is seconds.",
      uk: "Reincarnation робить смерть Рейс Кінга розміном — але лише коли є кому цей розмін забрати. Сам-один за рікою друге життя не купує часу нікому: вороги просто вбивають його двічі на місці, і єдине, що вони витрачають, — секунди.",
    },
    action: {
      en: "Take fights with Reincarnation up only where at least 1 ally shares your region; alone on the enemy half, back off the moment 2+ enemies show — a second life with no follow-up is just dying twice.",
      uk: "Приймай бій з готовою Reincarnation лише там, де в твоєму регіоні є хоча б 1 союзник; сам на ворожій половині відходь, щойно зʼявились 2+ ворогів — друге життя без підтримки — це просто померти двічі.",
    },
    sourceNote:
      "Kit facts off the datafeed: Reincarnation revives the hero in place after death; Wraithfire Blast is a single-target stun; Mortal Strike is a passive crit — no escape, no team save anywhere in the kit, so the ult's value is the time it forces enemies to spend, which only allies can convert. Names only, no numbers; checked against 7.41. Etalon diagnostic (2026-08-16, vs public:DIVINE): 12.2% vs 12.8% — flat, the registered verdict (death shapes measure the enemy) reproduced. DRAFT — queued to the founder's wording review (2026-08-16 wave).",
    verifiedBy: "datafeed",
    dependsOn: [
      { kind: "ability", id: 5089, field: "desc" },
      { kind: "ability", id: 5086, field: "desc" },
      { kind: "ability", id: 5088, field: "desc" },
    ],
    status: "draft",
  },
  {
    id: "episode:necrophos:control-outruns-sustain",
    heroIds: [36], // Necrophos
    positionScope: ["pos2", "pos3"],
    conditions: { minEnemiesSameRegion: 2, minUnionDisabledSeconds: 2 },
    why: {
      en: "Necrophos wins long fights, not locked ones: Heartstopper Aura and Death Pulse pay out per second he is alive and acting, and Ghost Shroud heals him harder while also letting magic hit him harder. A control chain flips every one of those — the sustain stops ticking, and the Shroud turns into an amplifier for the burst that kills him.",
      uk: "Некрофос виграє довгі бої, а не бої під замком: Heartstopper Aura і Death Pulse платять за кожну секунду, поки він живий і діє, а Ghost Shroud лікує його сильніше — і водночас пропускає в нього більше магії. Ланцюг контролю перевертає все це разом: сустейн перестає тікати, а Shroud стає підсилювачем бурсту, який його вбиває.",
    },
    action: {
      en: "Against 2+ reliable stuns, enter the fight second — after the first stun lands on an ally — and hold Ghost Shroud until the control is spent: shrouding INTO a stun window feeds the burst instead of healing through it.",
      uk: "Проти 2+ надійних станів заходь у бій другим — після того, як перший стан упав у союзника, — і тримай Ghost Shroud, поки контроль не витрачено: Shroud ПІД стан годує бурст замість лікувати крізь нього.",
    },
    sourceNote:
      "Kit facts off the datafeed: Heartstopper Aura is a passive per-second drain; Death Pulse heals allies and damages enemies around him; Ghost Shroud amplifies both his own healing and incoming magic damage while active — names only, no numbers; checked against 7.41. Etalon diagnostic (2026-08-16): 43.9% vs 52.9% — right direction at 0.83x, under the behavioral bar; diagnostic only. DRAFT — queued to the founder's wording review (2026-08-16 wave).",
    verifiedBy: "datafeed",
    dependsOn: [
      { kind: "ability", id: 5159, field: "desc" },
      { kind: "ability", id: 5158, field: "desc" },
      { kind: "ability", id: 1270, field: "desc" },
    ],
    status: "draft",
  },
  {
    id: "episode:venomancer:spells-not-the-body",
    heroIds: [40], // Venomancer
    positionScope: ["pos4", "pos5"],
    conditions: { mapHalf: "enemy", minEnemiesSameRegion: 2 },
    why: {
      en: "Venomancer's whole contribution is cast from range and keeps working without him: Plague Wards fire on their own, Venomous Gale and Poison Sting tick long after the throw. His body adds nothing his spells have not already added — and with no escape in the kit, standing where the enemies are converts his poke into their gold.",
      uk: "Весь внесок Веномансера кидається з дистанції і працює без нього: Plague Wards стріляють самі, Venomous Gale і Poison Sting тікають ще довго після кидка. Його тіло не додає нічого, чого вже не додали його спели, — а без жодної втечі в наборі стояти там, де вороги, означає перетворити свій тиск на їхнє золото.",
    },
    action: {
      en: "Plant Plague Wards and throw Gale from the EDGE of the fight region, then step 1 region back; cross into the enemy half only when 3+ enemies are already tied up fighting your team.",
      uk: "Став Plague Wards і кидай Gale з КРАЮ регіону бою, а потім відходь на 1 регіон назад; на ворожу половину заходь лише коли 3+ ворогів уже звʼязані боєм із твоєю командою.",
    },
    sourceNote:
      "Kit facts off the datafeed: Plague Ward is a ranged summon that attacks on its own; Venomous Gale and Poison Sting are damage-over-time; the kit carries no mobility and no self-save — names only, no numbers; checked against 7.41. Etalon diagnostic (2026-08-16): 29.4% vs 30.4% — flat. DRAFT — queued to the founder's wording review (2026-08-16 wave).",
    verifiedBy: "datafeed",
    dependsOn: [
      { kind: "ability", id: 5180, field: "desc" },
      { kind: "ability", id: 5178, field: "desc" },
      { kind: "ability", id: 5179, field: "desc" },
    ],
    status: "draft",
  },
  {
    id: "episode:weaver:first-lock-window",
    heroIds: [63], // Weaver
    positionScope: ["pos1"],
    conditions: { minUnionDisabledSeconds: 2 },
    why: {
      en: "Weaver does not die to damage, he dies to locks: Shukuchi and Time Lapse are his whole defense, and neither casts while he is stunned. The first hard control of a fight is the last moment Time Lapse is still his to press — under a control chain, the second chance never arrives.",
      uk: "Вівер помирає не від урону, а від замка: Shukuchi і Time Lapse — увесь його захист, і жодне з двох не кастується під станом. Перший жорсткий контроль у бою — це останній момент, коли Time Lapse ще його; під ланцюгом контролю другого шансу вже не буде.",
    },
    action: {
      en: "Press Time Lapse on the 1st hard stun the moment it ends — not «save it for later»; against a draft with 2+ reliable stuns, add a dispel item to the build before extending fights.",
      uk: "Тисни Time Lapse на 1-й жорсткий стан, щойно він спав, — не «збережи на потім»; проти драфту з 2+ надійними станами додай у білд предмет із диспелом, перш ніж затягувати бої.",
    },
    sourceNote:
      "Kit facts off the datafeed: Shukuchi is self-mobility, Time Lapse rewinds his own recent state; both are actives and uncastable while stunned — names only, no numbers; checked against 7.41. Etalon diagnostic (2026-08-16): cells too thin (8 reference episodes in scope) — no read. DRAFT — queued to the founder's wording review (2026-08-16 wave).",
    verifiedBy: "datafeed",
    dependsOn: [
      { kind: "ability", id: 5290, field: "desc" },
      { kind: "ability", id: 5292, field: "desc" },
    ],
    status: "draft",
  },
  {
    id: "episode:phantom-assassin:evasion-is-not-magic",
    heroIds: [44], // Phantom Assassin
    positionScope: ["pos1"],
    conditions: { minEnemiesSameRegion: 2, minUnionDisabledSeconds: 1 },
    why: {
      en: "Blur dodges attacks, not spells: against right-clicks Phantom Assassin barely exists as a target, but every stun and every magic burst goes through the evasion at full weight. Dying under control is not bad luck with the dice — it is the part of the game where Blur is simply not playing.",
      uk: "Blur ухиляється від атак, а не від заклять: проти правого кліку Фантомка майже не існує як ціль, але кожен стан і кожен магічний бурст проходить крізь ухилення на повну. Смерть під контролем — це не невдача з кубиком, це та частина гри, в якій Blur просто не бере участі.",
    },
    action: {
      en: "Count the enemy controls before you jump: against 2+ reliable stuns, commit Phantom Strike only after they are spent on allies — or with Black King Bar in the inventory.",
      uk: "Порахуй ворожі контролі до стрибка: проти 2+ надійних станів вкладай Phantom Strike лише після того, як їх витратили на союзників, — або з Black King Bar у слоті.",
    },
    sourceNote:
      "Kit facts off the datafeed: Blur grants evasion against attacks; Phantom Strike is a committed gap-closer; Black King Bar suppresses most control while active — names only, no numbers; checked against 7.41. Etalon diagnostic (2026-08-16): 53.8% vs 64.0% — right direction, reference cell thin (26). DRAFT — queued to the founder's wording review (2026-08-16 wave).",
    verifiedBy: "datafeed",
    dependsOn: [
      { kind: "ability", id: 5192, field: "desc" },
      { kind: "ability", id: 5191, field: "desc" },
      { kind: "item", id: 116, field: "desc" },
    ],
    status: "draft",
  },
  {
    id: "episode:pangolier:shell-into-a-crowd",
    heroIds: [120], // Pangolier
    positionScope: ["pos2", "pos3"],
    conditions: { minEnemiesSameRegion: 3, maxAlliesSameRegion: 1 },
    why: {
      en: "Rolling Thunder gives Pangolier an entrance nobody can refuse — and no exit: when the shell ends inside a region with 3+ enemies, what remains is Swashbuckle, and its distance does not cross a fight. Initiating without the team is not an initiation, it is a delivery.",
      uk: "Rolling Thunder дає Панголіру вхід, якому ніхто не може відмовити, — і жодного виходу: коли ролл закінчується в регіоні з 3+ ворогами, лишається тільки Swashbuckle, а його дистанція бою не перетинає. Ініціювати без команди — це не ініціація, це доставка себе.",
    },
    action: {
      en: "Roll into 3+ enemies only when 2+ allies are one region away and already moving in behind you; without that follow-up, spend Rolling Thunder as the EXIT after Swashbuckle trades, not as the entrance.",
      uk: "Ролль у 3+ ворогів лише коли 2+ союзники за один регіон від тебе і вже заходять слідом; без цієї підтримки витрачай Rolling Thunder як ВИХІД після розмінів Swashbuckle, а не як вхід.",
    },
    sourceNote:
      "Kit facts off the datafeed: Rolling Thunder is committed forced movement in shell form; Swashbuckle is short dash-and-strike mobility; Shield Crash's value scales with enemies hit — names only, no numbers; checked against 7.41. Etalon diagnostic (2026-08-16): 28.0% vs 29.4% — flat. DRAFT — queued to the founder's wording review (2026-08-16 wave).",
    verifiedBy: "datafeed",
    dependsOn: [
      { kind: "ability", id: 6343, field: "desc" },
      { kind: "ability", id: 6344, field: "desc" },
      { kind: "ability", id: 6461, field: "desc" },
    ],
    status: "draft",
  },
  {
    id: "episode:ogre-magi:hp-is-not-an-escape",
    heroIds: [84], // Ogre Magi
    positionScope: ["pos4", "pos5"],
    conditions: { mapHalf: "enemy", maxAlliesSameRegion: 0 },
    why: {
      en: "Ogre's health pool creates a feeling of safety the kit does not back: with no mobility and no save, a big bar alone on the enemy half is just a slower death under focus. What the team actually loses in that death is the part cast BEFORE fights — Bloodlust on the carry from the second line.",
      uk: "Запас здоровʼя Огра створює відчуття безпеки, якого набір не підкріплює: без мобільності й порятунку великий ХП-бар сам-один на ворожій половині — це просто повільніша смерть у фокусі. Що команда реально втрачає в цій смерті — це те, що кастується ДО боїв: Bloodlust на керрі з другої лінії.",
    },
    action: {
      en: "Hold the region where your carry is farming and put Bloodlust up before the fight starts; cross to the enemy half only together with 2+ allies.",
      uk: "Тримайся регіону, де фармить твій керрі, і вішай Bloodlust до початку бою; на ворожу половину заходь лише разом із 2+ союзниками.",
    },
    sourceNote:
      "Kit facts off the datafeed: Bloodlust is an ally-cast attack-speed buff; Fireblast is a single-target stun; the kit has no mobility and no save; Multicast is a passive amplifier — names only, no numbers; checked against 7.41. Etalon diagnostic (2026-08-16): 10.4% vs 9.8% — WEAKLY OPPOSITE (1.06x); flagged to the founder review rather than silently shipped. DRAFT — queued to the founder's wording review (2026-08-16 wave).",
    verifiedBy: "datafeed",
    dependsOn: [
      { kind: "ability", id: 5440, field: "desc" },
      { kind: "ability", id: 5438, field: "desc" },
      { kind: "ability", id: 5441, field: "desc" },
    ],
    status: "draft",
  },
  {
    id: "episode:lifestealer:rage-first-lock",
    heroIds: [54], // Lifestealer
    positionScope: ["pos1"],
    conditions: { minEnemiesSameRegion: 2, minUnionDisabledSeconds: 2 },
    why: {
      en: "Without Rage, Lifestealer is a slow melee hero with no way out: control switches off his attacks and the Feast healing that rides on them, both at once. Rage dispels and shrugs off magic — but only if it is pressed while the button is still his to press.",
      uk: "Без Rage Лайфстілер — повільний ближній герой без виходу: контроль вимикає його атаки і лікування від Feast, яке на них тримається, — одночасно. Rage знімає ефекти і не пускає магію — але лише якщо натиснутий, поки кнопка ще його.",
    },
    action: {
      en: "In fights against 2+ controls, press Rage on the 1st hard stun — do not bank it «for the kill»: under a control chain the button is no longer yours.",
      uk: "У боях проти 2+ контролів тисни Rage на 1-й жорсткий стан — не тримай його «на добивання»: під ланцюгом контролю кнопка вже не твоя.",
    },
    sourceNote:
      "Kit facts off the datafeed: Rage applies a self-dispel and spell immunity while active; Feast is lifesteal that only pays while attacks land; Open Wounds is his own slow, not an escape — names only, no numbers; checked against 7.41. Etalon diagnostic (2026-08-16): 16.7% vs 64.0% (2/12 vs 55/86) — strongly right direction, reference cell too thin for any claim. DRAFT — queued to the founder's wording review (2026-08-16 wave).",
    verifiedBy: "datafeed",
    dependsOn: [
      { kind: "ability", id: 5249, field: "desc" },
      { kind: "ability", id: 5250, field: "desc" },
      { kind: "ability", id: 5251, field: "desc" },
    ],
    status: "draft",
  },
  {
    id: "episode:jakiro:zones-outlive-the-body",
    heroIds: [64], // Jakiro
    positionScope: ["pos4", "pos5"],
    conditions: { minEnemiesSameRegion: 2, mapHalf: "enemy" },
    why: {
      en: "Jakiro's strength is zones: Ice Path and Macropyre control a region from full cast range and keep working after he has already stepped away. Slow and with no escape, his body inside the fight region loses more than it adds — the spells were the contribution, and they did not need him standing there.",
      uk: "Сила Джакіро — зони: Ice Path і Macropyre контролюють регіон з повної дистанції касту і працюють ще після того, як він відійшов. Повільний і без втечі, його корпус усередині регіону бою втрачає більше, ніж додає, — внеском були спели, і їм не потрібно, щоб він там стояв.",
    },
    action: {
      en: "Cast Ice Path across the enemy's exit line from maximum range and stay 1 region behind the front; step across the river only when 3+ enemies are already committed to the fight.",
      uk: "Кидай Ice Path поперек лінії відходу ворога з максимальної дистанції і тримайся за 1 регіон від фронту; за ріку заходь лише коли 3+ ворогів уже вклались у бій.",
    },
    sourceNote:
      "Kit facts off the datafeed: Ice Path is a ranged line stun zone; Macropyre is a ranged persistent damage zone; Dual Breath is a ranged cone; the kit carries no mobility and no self-save — names only, no numbers; checked against 7.41. Etalon diagnostic (2026-08-16): 24.8% vs 28.9% — right direction at 0.86x, under the behavioral bar; diagnostic only. DRAFT — queued to the founder's wording review (2026-08-16 wave).",
    verifiedBy: "datafeed",
    dependsOn: [
      { kind: "ability", id: 5298, field: "desc" },
      { kind: "ability", id: 5300, field: "desc" },
      { kind: "ability", id: 5297, field: "desc" },
    ],
    status: "draft",
  },
  {
    id: "episode:undying:strength-is-paired",
    heroIds: [85], // Undying
    positionScope: ["pos4", "pos5"],
    conditions: { maxAlliesSameRegion: 0 },
    why: {
      en: "Everything in Undying's kit is paired: Decay steals strength only when there is an enemy to take it from and an exchange to tilt, Tombstone turns a skirmish beside allies, and Soul Rip heals whoever stands close. Alone he is a slow strength hero with no escape — a death with nobody around is a death whose abilities never got to help anyone.",
      uk: "Усе в наборі Андаїнга парне: Decay краде силу лише коли є в кого її забрати і чий розмін перехилити, Tombstone перевертає сутичку поруч із союзниками, а Soul Rip лікує тих, хто стоїть близько. Сам він — повільний силовий герой без втечі, і смерть на самоті — це смерть, у якій його здібності так нікому й не допомогли.",
    },
    action: {
      en: "Move the map in a pair: a region with 0 of your allies in it is not your region; when the fight starts, plant Tombstone at the EDGE of the fight region so the zombies reach it and the stone is not the first thing focused.",
      uk: "Рухайся мапою в парі: регіон, де твоїх союзників 0, — не твій регіон; коли бій почався, став Tombstone на КРАЮ регіону бою — щоб зомбі діставали, а камінь не став першою ціллю.",
    },
    sourceNote:
      "Kit facts off the datafeed: Decay steals strength per cast from enemy heroes hit; Tombstone is a placed summon spawning zombies; Soul Rip heals or damages based on nearby units; no mobility, no self-save — names only, no numbers; checked against 7.41. Etalon diagnostic (2026-08-16): 31.5% vs 27.7% — WEAKLY OPPOSITE (1.14x), the deep-alone shape again; flagged to the founder review — his kill criterion decides, not a silent ship. DRAFT — queued to the founder's wording review (2026-08-16 wave).",
    verifiedBy: "datafeed",
    dependsOn: [
      { kind: "ability", id: 5442, field: "desc" },
      { kind: "ability", id: 5444, field: "desc" },
      { kind: "ability", id: 5443, field: "desc" },
    ],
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

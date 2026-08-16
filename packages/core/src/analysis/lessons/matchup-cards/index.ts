import type { MatchupCard } from "../matchupCards";

/**
 * Human-curated matchup knowledge (SPEC-0005 §2) — committed content, never
 * fetched or generated at runtime. Cards are reviewed like code and validated
 * by `cards.test.ts` (every action carries a number, no banal filler, the
 * whole card survives the SPEC-0003 lesson gate in both locales).
 *
 * Scope rule: a card teaches a STABLE mechanic (how an ability creates lane
 * kills and what beats it), never patch-volatile numbers (cooldowns, damage,
 * radii) — that keeps content honest between patches. `sourceNote` records the
 * mechanic each card rests on and the patch it was checked against.
 *
 * Seed order follows TRIGGER frequency measured over the founder's 1045-match
 * corpus (how often the hero actually killed him ≥2× in lane), not raw pick
 * rate — see the spec's §2 deviation note. Heroes whose lane kills cannot be
 * explained by a stable mechanic simply get no card: silence is correct.
 */
export const MATCHUP_CARDS: readonly MatchupCard[] = [
  {
    enemyHeroId: 14, // Pudge
    contextTag: "deaths-in-lane",
    why: {
      en: "Meat Hook grabs the first unit it touches, so it needs a clean line to you. Pudge waits in the treeline; Rot and Dismember do the killing once you are dragged in.",
      uk: "Meat Hook чіпляє першу ж ціль на шляху — йому потрібна чиста лінія до тебе. Pudge стоїть у деревах, а добивають уже Rot і Dismember, коли тебе притягнуло.",
    },
    action: {
      en: "Take last hits from behind your wave so at least 1 creep body sits in the hook line. When Pudge moves toward the trees, step out to the open lane instead of holding your spot.",
      uk: "Добивай з-за своєї хвилі, щоб між тобою і деревами завжди стояв щонайменше 1 крип. Щойно Pudge рушив у дерева — відходь у відкриту частину лінії, а не тримай точку.",
    },
    sourceNote:
      "Meat Hook collides with and drags the first unit in its path (creeps included) while Rot and Dismember supply the kill damage; collision behaviour checked against patch 7.39 as a stable mechanic.",
    dependsOn: [
      { kind: "ability", id: 5075, field: "desc" },
      { kind: "ability", id: 5076, field: "desc" },
      { kind: "ability", id: 5077, field: "desc" },
    ],
  },
  {
    enemyHeroId: 14, // Pudge
    contextTag: "deaths-from-rotation",
    why: {
      en: "A roaming Pudge hooks blind: Meat Hook needs no vision of you, only a clear path, so it lands out of river fog right after he leaves his own lane.",
      uk: "Роумер-Pudge кидає гак наосліп: Meat Hook не потребує візії на тебе, лише чистого шляху. Тому гак прилітає з туману біля річки одразу після того, як він зник з лінії.",
    },
    action: {
      en: "From the first minute Pudge is missing from the minimap, walk the far side of the lane away from the river treeline and keep 1 creep between you and the fog until he reappears.",
      uk: "З першої хвилини, коли Pudge зник з мінікарти, ходи дальньою від річки частиною лінії і тримай між собою й туманом хоча б 1 крипа, доки він не з'явиться знову.",
    },
    sourceNote:
      "Meat Hook is a point-targeted projectile that requires no vision of the victim, which is what makes fog hooks from a rotating Pudge land; checked against patch 7.39 as a stable mechanic.",
    dependsOn: [{ kind: "ability", id: 5075, field: "desc" }],
  },
  {
    enemyHeroId: 104, // Legion Commander
    contextTag: "deaths-in-lane",
    why: {
      en: "Duel locks YOUR items and abilities — no Salve, no TP, no stun once it lands — while she keeps casting; Press the Attack dispels and heals her right before she walks in.",
      uk: "Duel забирає саме в тебе предмети й здібності: після нього ні Salve, ні TP, ні стан. Сама вона кастує далі, а перед заходом лікується через Press the Attack.",
    },
    action: {
      en: "With LC in your lane take regen at 60% HP, not at 30%: after Duel lands your items are locked and she picks the moment. And don't stand inside the wave — Overwhelming Odds scales with units.",
      uk: "Поки LC на лінії, пий реген на 60% HP, а не на 30%: після Duel предмети вже недоступні, і момент вибирає вона. І не стій у гущі хвилі — Overwhelming Odds б'є тим сильніше, чим більше юнітів.",
    },
    sourceNote:
      "Duel is asymmetric — the dueled hero cannot use items or abilities, while Legion Commander is barred only from items and keeps casting (Press the Attack dispel/heal, Overwhelming Odds scaling per unit hit); checked against patch 7.39 as a stable mechanic.",
    dependsOn: [
      { kind: "ability", id: 5598, field: "desc" },
      { kind: "ability", id: 5596, field: "desc" },
      { kind: "ability", id: 5595, field: "desc" },
      { kind: "ability", id: 5595, field: "damage_per_unit" },
    ],
  },
  {
    enemyHeroId: 47, // Viper
    contextTag: "deaths-in-lane",
    why: {
      en: "Poison Attack stacks with every hit: each stack slows your movement and cuts your magic resistance, so you leave slower while magic lands harder — and it keeps ticking outside his range.",
      uk: "Poison Attack вішає стак з кожного удару: кожен стак сповільнює рух і зрізає твій магічний опір — тікаєш повільніше, а магія б'є сильніше. І отрута добиває вже поза його радіусом.",
    },
    action: {
      en: "Make 2 Poison Attack stacks your walk-back trigger, not half HP. And never drink a Salve while the poison is on you — hero damage cancels regen; wait the icon out, then heal.",
      uk: "Твій сигнал відходити — 2 стаки Poison Attack, а не половина HP. І не пий Salve, поки висить отрута: шкода від героя збиває реген — дочекайся, поки іконка згасне, і лікуйся.",
    },
    sourceNote:
      "Poison Attack applies a stacking debuff that slows movement speed and reduces magic resistance with a damage-over-time component, and hero-sourced damage cancels Salve/Clarity regen; checked against patch 7.39 as stable mechanics.",
    dependsOn: [
      { kind: "ability", id: 5218, field: "desc" },
      { kind: "ability", id: 5218, field: "movement_speed" },
      { kind: "ability", id: 5218, field: "magic_resistance" },
      { kind: "item", id: 39, field: "break_on_hero_damage" },
    ],
  },
  {
    enemyHeroId: 2, // Axe
    contextTag: "deaths-in-lane",
    why: {
      en: "Berserker's Call is a short circle around Axe, so he must walk into you. Once taunted, your own forced attacks plus the creeps hitting him keep triggering Counter Helix.",
      uk: "Berserker's Call — коротке коло навколо Axe, тож він мусить підійти впритул. А далі ти б'єш його примусово, і твої ж удари разом із крипами прокають Counter Helix.",
    },
    action: {
      en: "Hold your last-hit spot 1 creep behind your wave while Axe is on screen, and step forward only right after he burns Call. Below 50% HP give the creep away instead of walking in.",
      uk: "Поки Axe у полі зору, тримай точку добивання на 1 крип позаду хвилі, а вперед заходь лише одразу після витраченого Call. На ХП нижче 50% віддай крип, а не йди за ним.",
    },
    sourceNote:
      "Berserker's Call is a short-radius taunt that forces attacks onto Axe and Counter Helix triggers on Axe being attacked, so a taunt inside the creep wave compounds both; checked against patch 7.39 as stable mechanics.",
    dependsOn: [
      { kind: "ability", id: 5007, field: "desc" },
      { kind: "ability", id: 5007, field: "radius" },
      { kind: "ability", id: 5009, field: "desc" },
    ],
  },
  {
    enemyHeroId: 6, // Drow Ranger
    contextTag: "deaths-in-lane",
    why: {
      en: "Frost Arrows slow with every attack from her first skill point, so the first one that lands decides the chase; Gust silences and knocks you back, killing your TP or escape mid-cast.",
      uk: "Frost Arrows сповільнюють кожним ударом уже з першого скіл-поінта — перша ж стріла вирішує погоню. А Gust дає сайленс і відкидає назад, тож TP чи скіл на втечу просто зривається.",
    },
    action: {
      en: "Never start a TP inside her range — walk out for 2 seconds first, Gust cancels channels and shoves you back. Buy 1 Wind Lace before you upgrade Boots: once a Frost Arrow lands, only move speed saves you.",
      uk: "Ніколи не тисни TP у її радіусі — спершу відійди 2 секунди: Gust перериває каналювання і відкидає назад. І візьми 1 Wind Lace до апгрейду Boots — після Frost Arrow рятує лише швидкість.",
    },
    sourceNote:
      "Frost Arrows is a per-attack movement slow available from her first skill point and Gust applies a silence plus a knockback that interrupts channels; checked against patch 7.39 as stable mechanics.",
    dependsOn: [
      { kind: "ability", id: 5019, field: "desc" },
      { kind: "ability", id: 5019, field: "frost_arrows_movement_speed" },
      { kind: "ability", id: 5632, field: "desc" },
      { kind: "item", id: 244, field: "desc" },
    ],
  },
  {
    enemyHeroId: 70, // Ursa
    contextTag: "deaths-in-lane",
    why: {
      en: "Fury Swipes adds damage to every consecutive hit on the same target, so his sixth hit hurts far more than his first; Earthshock's slow keeps you inside his range while Overpower rushes the hits out.",
      uk: "Fury Swipes додає шкоду кожному наступному удару по одній цілі — шостий удар болить значно сильніше за перший. Earthshock сповільнює довкола, а Overpower розганяє серію ударів.",
    },
    action: {
      en: "Count his hits on you and break away after the 2nd — Fury Swipes stacks decay in seconds and the ramp restarts at zero. Below 70% HP keep the creep wave between you; Earthshock's slow removes your exit.",
      uk: "Рахуй його удари по тобі й розривай контакт після 2-го — стаки Fury Swipes спадають за кілька секунд, і розгін стартує з нуля. Нижче 70% ХП тримай між вами хвилю крипів: Earthshock забирає відхід.",
    },
    sourceNote:
      "Fury Swipes stacks bonus damage on consecutive attacks against the same target and the stacks expire after a gap in attacks, Earthshock slows in an area around Ursa, and Overpower grants an attack-speed burst; checked against patch 7.39 as stable mechanics.",
    dependsOn: [
      { kind: "ability", id: 5359, field: "desc" },
      { kind: "ability", id: 5359, field: "bonus_reset_time" },
      { kind: "ability", id: 5359, field: "damage_per_stack" },
      { kind: "ability", id: 5357, field: "desc" },
      { kind: "ability", id: 5358, field: "desc" },
    ],
  },
  {
    enemyHeroId: 21, // Windranger
    contextTag: "deaths-in-lane",
    why: {
      en: "Shackleshot gives its full stun only when a tree, creep or ally sits behind you in her line — hug the treeline and you hand her that stun, then Focus Fire finishes what Powershot started.",
      uk: "Shackleshot дає повний стан лише тоді, коли за твоєю спиною по її лінії є дерево, крип чи союзник. Тулишся до дерев — сам віддаєш їй стан, а далі Focus Fire добиває.",
    },
    action: {
      en: "Creeps in front, nothing at your back: Powershot loses damage through every unit it passes, and Shackleshot needs a body or a tree behind you. Give up the next 2 creeps rather than last-hit with trees behind.",
      uk: "Крипи перед тобою, за спиною — порожньо: Powershot втрачає шкоду на кожному юніті, а Shackleshot потребує опори позаду. Віддай наступні 2 крипи, але не добивай спиною до дерев.",
    },
    sourceNote:
      "Shackleshot needs a secondary unit or tree behind the primary target for the long stun, and Powershot loses damage for every unit it passes through; checked against patch 7.39 as stable mechanics.",
    dependsOn: [
      { kind: "ability", id: 5130, field: "desc" },
      { kind: "ability", id: 5130, field: "shackle_distance" },
      { kind: "ability", id: 5131, field: "desc" },
      { kind: "ability", id: 5131, field: "damage_reduction" },
    ],
  },
  {
    enemyHeroId: 85, // Undying
    contextTag: "deaths-in-lane",
    why: {
      en: "Every Decay takes max HP off you and gives it to Undying, widening the gap both ways; Tombstone zombies then chase you, Deathlust speeding them up as you drop, and their bodies block the way out.",
      uk: "Кожен Decay забирає в тебе макс. HP і віддає його Undying — розрив росте у дві сторони. А зомбі з Tombstone женуться: Deathlust розганяє їх, щойно ти просів по HP, і вони ж перекривають відхід.",
    },
    action: {
      en: "Tombstone lands — turn and hit it: it breaks after a fixed number of attacks, not from damage, so 2 of you kill it twice as fast. Leave when 2 Decay stacks are on you and Tombstone is up.",
      uk: "Впав Tombstone — бий саме його: він ламається від фіксованої кількості ударів, а не від шкоди, тож удвох ви зносите вдвічі швидше. Виходь, коли на тобі 2 стаки Decay й стоїть Tombstone.",
    },
    sourceNote:
      "Decay transfers max HP from the target to Undying for a duration, Tombstone is destroyed by a fixed number of attacks rather than by damage, and its zombies gain Deathlust bonus speed against low-health targets; checked against patch 7.39 as stable mechanics.",
    dependsOn: [
      { kind: "ability", id: 5442, field: "desc" },
      { kind: "ability", id: 5442, field: "str_steal" },
      { kind: "ability", id: 5444, field: "desc" },
      { kind: "ability", id: 5444, field: "hits_to_destroy_tooltip" },
    ],
  },
  {
    enemyHeroId: 26, // Lion
    contextTag: "deaths-in-lane",
    why: {
      en: "Lion needs no gank to kill you: Earth Spike straight into Hex is two disables back to back, and Hex blocks item use as well — after the first stun there is no TP, Blink or escape spell left.",
      uk: "Lion не потребує ганку: Earth Spike одразу в Hex — це два контролі поспіль, а під Hex ще й не працюють предмети. Після першого стану в тебе не лишається ні TP, ні Blink, ні скілу на втечу.",
    },
    action: {
      en: "Decide before he casts, not after: while Lion is on screen, give up any last hit that needs 2 steps past your creep line, and don't sit in lane under 50% HP — that gap is what his chain covers.",
      uk: "Рішення приймай до касту: поки Lion на екрані, не йди за ластхітами, заради яких треба ступити 2 кроки за лінію своїх крипів, і не стій нижче 50% HP — саме цю різницю добиває його чейн.",
    },
    sourceNote:
      "Earth Spike into Hex as a back-to-back disable chain, and Hex blocking item use as well as abilities, are named stable mechanics checked against patch 7.39.",
    dependsOn: [
      { kind: "ability", id: 5044, field: "desc" },
      { kind: "ability", id: 5045, field: "desc" },
    ],
  },
  {
    enemyHeroId: 26, // Lion
    contextTag: "deaths-from-rotation",
    why: {
      en: "A rotating Lion opens from the fog: Earth Spike is aimed at a point on the ground and needs no vision of you, so you are already held when the hero you never saw walks onto your screen.",
      uk: "Lion з чужої лінії відкриває з туману: Earth Spike кастується в точку на землі й не потребує бачити тебе — ти вже під станом, коли герой, якого ти не бачив, з'являється на екрані.",
    },
    action: {
      en: "The moment Lion is off your screen, give up the river: take the next 2 waves inside your own tower's range. You don't control whether his chain catches you — only the distance to that tower.",
      uk: "Щойно Lion зник з екрана — віддай ріку: наступні 2 хвилі бери в радіусі своєї вежі. Ти не контролюєш, чи спіймає тебе його чейн, — тільки відстань до вежі.",
    },
    sourceNote:
      "Earth Spike is a point-target line spell that requires no vision of the victim, so the stun can arrive out of fog ahead of the hero model; checked against patch 7.39 as a stable mechanic.",
    dependsOn: [{ kind: "ability", id: 5044, field: "desc" }],
  },
  {
    enemyHeroId: 35, // Sniper
    contextTag: "deaths-in-lane",
    why: {
      en: "Shrapnel is ground-targeted and static: it slows and ticks on the exact spot you have to stand to last-hit, and never follows you. From level 6 Assassinate finishes it from outside your view.",
      uk: "Shrapnel — статичне коло по землі: воно сповільнює й точить саме там, де тобі стояти під крипами, і ніколи не йде за тобою. А з 6 рівня Assassinate добиває з-поза екрана.",
    },
    action: {
      en: "Walk out of Shrapnel the moment it lands instead of finishing the wave — 2 last hits are cheaper than a death. Treat 40% HP as your leave line: Shrapnel ticks plus one Assassinate cover that gap.",
      uk: "Виходь із Shrapnel одразу, а не дофармовуй хвилю: 2 ластхіти дешевші за смерть. І вважай 40% HP межею відходу — тіки Shrapnel плюс один Assassinate якраз закривають цю різницю.",
    },
    sourceNote:
      "Shrapnel is a ground-targeted static area that slows and damages over time and never follows the target, and Assassinate's cast range exceeds the victim's vision; checked against patch 7.39 as stable mechanics.",
    dependsOn: [
      { kind: "ability", id: 5154, field: "desc" },
      { kind: "ability", id: 5157, field: "desc" },
      { kind: "ability", id: 5157, field: "AbilityCastRange" },
    ],
  },
  {
    enemyHeroId: 15, // Razor
    contextTag: "deaths-in-lane",
    why: {
      en: "Static Link drains your attack damage onto Razor for its whole duration — the second it attaches, any trade is you hitting weaker against a Razor carrying exactly what he took.",
      uk: "Static Link перекачує твою шкоду від атак на Razor на весь час дії — щойно лінк чіпляється, ти б'єш ослабленим, а він ще й твоєю шкодою зверху. Такий розмін уже програний.",
    },
    action: {
      en: "Break Static Link with your feet, not your fists: the instant it attaches, turn and walk until the beam snaps, even if the whole wave dies. Buy 1 Wind Lace on your first trip back.",
      uk: "Рви Static Link ногами, а не боєм: щойно причепився — розвертайся й іди, поки промінь не лусне, навіть якщо втратиш усю хвилю. У перший похід на базу візьми 1 Wind Lace.",
    },
    sourceNote:
      "Static Link is a leashed damage steal that breaks when the target leaves its radius, and the beam visibly snapping is the on-screen cue the victim can act on; checked against patch 7.39 as a stable mechanic.",
    dependsOn: [
      { kind: "ability", id: 5083, field: "desc" },
      // The break distance is cast range + this buffer — the "walk until the
      // beam snaps" mechanic. (`drain_length` is a 10-second temporal knob,
      // not the leash; declaring it was the wrong-field bug review caught.)
      { kind: "ability", id: 5083, field: "drain_range_buffer" },
      { kind: "ability", id: 5083, field: "drain_duration" },
      { kind: "item", id: 244, field: "desc" },
    ],
  },
  {
    enemyHeroId: 101, // Skywrath Mage
    contextTag: "deaths-in-lane",
    why: {
      en: "Skywrath burns you down from outside your attack range: Arcane Bolt chips for free, then Ancient Seal silences you and amplifies every magic hit that follows — Bolt and Mystic Flare included.",
      uk: "Skywrath випалює тебе з дистанції, куди ти не дістаєш: Arcane Bolt безкарно щипає HP, а Ancient Seal вішає сайленс і підсилює всю магію, що летить слідом, — і Bolt, і Mystic Flare.",
    },
    action: {
      en: "Break off at half HP, not a quarter: Seal into Bolt and Mystic Flare covers that gap on its own. Buy 1 Cloak or Magic Wand on your first trip back, and step on him the moment his mana is dry.",
      uk: "Відходь на половині HP, а не на чверті: Seal плюс Bolt і Mystic Flare самі покривають цю різницю. У перший похід на базу візьми 1 Cloak або Magic Wand, а щойно в нього сяде мана — заходь і бий руками.",
    },
    sourceNote:
      "Ancient Seal's silence plus magic-damage amplification is what converts Skywrath's long-range Arcane Bolt chip and Mystic Flare into a lane kill, while his low HP pool and heavy mana consumption are the standing weaknesses the counter-play exploits; checked against patch 7.39 as stable mechanics.",
    dependsOn: [
      { kind: "ability", id: 5581, field: "desc" },
      { kind: "ability", id: 5583, field: "desc" },
      { kind: "ability", id: 5583, field: "resist_debuff" },
      { kind: "ability", id: 5584, field: "desc" },
      { kind: "item", id: 31, field: "desc" },
      { kind: "item", id: 36, field: "desc" },
    ],
  },
  {
    enemyHeroId: 106, // Ember Spirit — golden-set case 8890274107
    contextTag: "deaths-in-lane",
    why: {
      en: "Ember's kills start with Searing Chains: rooted, you eat a full Sleight of Fist that returns him to where he stood, while Flame Guard eats the magic damage you answer with.",
      uk: "Ember вбиває через Searing Chains: щойно тебе прикувало, Sleight of Fist б'є всією його атакою і повертає Ember назад, а Flame Guard з'їдає твою магічну шкоду у відповідь.",
    },
    action: {
      en: "Only step up for a last hit when Flame Guard is not burning on his model, and buy a Magic Stick before 3:00 — Ember casts on every wave, so the charges are always there.",
      uk: "Виходь на ластхіт лише тоді, коли на Ember не горить Flame Guard, і купи Magic Stick до 3:00 — він кастує на кожній хвилі, тож заряди будуть завжди.",
    },
    sourceNote:
      "Rests on three stable Ember mechanics — Searing Chains rooting the target, Sleight of Fist returning him to his original position after the flurry, and Flame Guard absorbing magic damage while Ember spends mana every wave; checked against patch 7.39.",
    dependsOn: [
      { kind: "ability", id: 5603, field: "desc" },
      { kind: "ability", id: 5604, field: "desc" },
      { kind: "ability", id: 5605, field: "desc" },
      { kind: "item", id: 34, field: "desc" },
    ],
  },
  {
    enemyHeroId: 71, // Spirit Breaker — golden-set case 8842816425
    contextTag: "deaths-from-rotation",
    why: {
      en: "Charge of Darkness locks on from anywhere on the map and keeps you revealed the whole way, so fog and trees don't shake him — and the charge indicator is shown to his team, not to you.",
      uk: "Charge of Darkness чіпляє тебе з будь-якої точки карти й тримає видимим усю дорогу — туман і дерева не рятують. А значок чарджа бачить його команда, а не ти.",
    },
    action: {
      en: "No icon appears on you, so his exit from the minimap is the charge: from 2:00 keep a TP in the bag and take your creeps inside tower range until he shows up. After he lands there is no window.",
      uk: "Значка на тобі не буде, тож сигнал — його зникнення з мінікарти: з 2:00 тримай TP і бери крипів у радіусі вежі, доки він не з'явиться. Після приїзду стан і Greater Bash вікна не дадуть.",
    },
    sourceNote:
      "Charge of Darkness has global cast range and grants Spirit Breaker vision of the charged target through fog, its indicator is visible only to his own team, and arrival applies a stun followed by Greater Bash procs; checked against patch 7.39 as stable mechanics.",
    // No stun_duration ref on purpose: the card makes only existence claims
    // about the arrival ("no window"), so a retuned stun number must not
    // withhold a card whose text needs no change.
    dependsOn: [
      { kind: "ability", id: 5353, field: "desc" },
      { kind: "ability", id: 5355, field: "desc" },
    ],
  },
  {
    enemyHeroId: 86, // Rubick — golden-set case 8900951296
    contextTag: "deaths-in-lane",
    why: {
      en: "Rubick's kill is Telekinesis plus a follow-up: the lift disables you and the throw drops you closer to his tower or his ally, and Fade Bolt cuts the attack damage you would answer with.",
      uk: "Вбивство від Rubick — це Telekinesis і добивання: підйом вимикає тебе, кидок садить ближче до його вежі чи союзника, а Fade Bolt зрізає твою атаку, щоб ти не відповів.",
    },
    action: {
      en: "The lift kills you, not the throw: while Rubick and his lane partner are both on screen, last-hit from your own side of the wave and take regen at 60% HP. Buy 1 Magic Stick before 4:00 — each Fade Bolt charges it.",
      uk: "Вбиває підйом, а не кидок: поки Rubick і його союзник обидва на екрані, добивай зі свого боку хвилі й іди на реген уже на 60% HP. Візьми 1 Magic Stick до 4:00 — кожен каст Fade Bolt його заряджає.",
    },
    sourceNote:
      "Telekinesis is a unit-target lift that removes the victim's input and throws a bounded distance, Fade Bolt reduces the attack damage of heroes it hits, and Magic Stick gains charges from nearby enemy spell casts; checked against patch 7.39 as stable mechanics.",
    dependsOn: [
      { kind: "ability", id: 5448, field: "desc" },
      // "The lift kills you, not the throw" — the disable window is the
      // card's load-bearing claim, so its duration is watched too.
      { kind: "ability", id: 5448, field: "lift_duration" },
      { kind: "ability", id: 5448, field: "max_land_distance" },
      { kind: "ability", id: 5450, field: "desc" },
      { kind: "ability", id: 5450, field: "damage_reduction" },
      { kind: "item", id: 34, field: "desc" },
    ],
  },

  // ---------------------------------------------------------------------
  // Batch 2 (2026-07-29) — ranked by `pnpm cards:coverage`, which reads the
  // trigger off the SHIPPED attachment rule over the 1549-match corpus. These
  // eight heroes are the top of the "no card for the tag they trigger on"
  // column: 46 of the 266 uncovered triggers, 17%.
  //
  // PROVENANCE: authored by the agent, NOT yet founder-reviewed. Every
  // `sourceNote` below says so. The seed batch's notes say "checked against
  // patch 7.39" because the founder checked them; claiming the same here would
  // be inventing a review that did not happen. No user can see these yet — the
  // deploy is still open — and they must be reviewed before it lands.
  //
  // Review status 2026-08-03 (founder sitting): 8 of 9 reviewed; the Sniper
  // rotation card is lobby-gated (see its sourceNote) and remains the one
  // open deploy blocker in this batch.
  //
  // FOUNDER-REVIEW CAVEAT (his own words, recorded 2026-08-03): he is not a
  // professional player and his verdicts are plausibility checks by a
  // learning player, not final authority — one reason this service exists is
  // so he (and its users) can grow. Where a sourceNote asks for expert
  // re-review (e.g. Skywrath rotation), that ask stands.
  // ---------------------------------------------------------------------
  {
    enemyHeroId: 1, // Anti-Mage — 7 triggers, all while founder played pos3
    contextTag: "deaths-in-lane",
    why: {
      en: "Mana Break burns mana on every hit AND turns part of what it burns into extra damage — the escape you were saving is gone, and your health fell faster than his attacks alone explain.",
      uk: "Mana Break з кожним ударом палить ману Й частину спаленого перетворює на додаткову шкоду — скіл втечі вже недоступний, а здоров'я впало швидше, ніж пояснюють самі удари.",
    },
    action: {
      en: "Leave while you still have mana for 1 escape or disable — it runs out before your health does. Count the hits you take rather than the health bar: each one costs you mana and health at the same time.",
      uk: "Йди, поки мани вистачає щонайменше на 1 скіл втечі чи контролю — вона закінчиться раніше за здоров'я. Рахуй пропущені удари, а не смужку HP: кожен забирає і ману, і здоров'я одразу.",
    },
    sourceNote:
      "Mana Break is an attack modifier that burns a portion of the target's mana per hit and deals damage equal to a percentage of the mana burnt; Blink is a short-cooldown self-teleport. Authored 2026-07-29 by agent; FOUNDER REVIEW 2026-07-30 — he pointed out that the burn also deals damage, which the first version omitted entirely, so the card understated why health falls. Confirmed in Valve's datafeed (`percent_damage_per_burn`). A Magic Stick recommendation was REMOVED before it shipped: the stick charges on nearby enemy SPELL CASTS, and Mana Break is a passive attack modifier, so Anti-Mage barely charges one in lane — the same tip is correct on the Rubick/Ember/Skywrath cards precisely because those heroes cast every wave.",
    dependsOn: [
      { kind: "ability", id: 5003, field: "desc" },
      { kind: "ability", id: 5003, field: "mana_per_hit" },
      { kind: "ability", id: 5003, field: "percent_damage_per_burn" },
      { kind: "ability", id: 5004, field: "desc" },
    ],
  },
  {
    enemyHeroId: 8, // Juggernaut — 7 triggers, mostly against pos3
    contextTag: "deaths-in-lane",
    why: {
      en: "Blade Fury is damage in a circle around Juggernaut for a fixed time, and nothing you cast interrupts it — no stun and no slow applies while it spins. The only thing that lowers the damage you take is leaving the circle sooner.",
      uk: "Blade Fury — це шкода в колі навколо Juggernaut на фіксований час, і жоден твій скіл його не перерве: ані стан, ані сповільнення на нього не діють. Шкоду знижує лише одне — вийти з кола раніше.",
    },
    action: {
      en: "Do not answer the spin — you cannot. Buy 1 Wind Lace before you upgrade Boots: against Blade Fury movement speed is the only defence that does anything. Below 50% HP give up the creep and walk out early.",
      uk: "Не відповідай на обертання — ти не можеш. Візьми 1 Wind Lace до апгрейду Boots: проти Blade Fury швидкість руху — єдиний захист, який хоч щось дає. Нижче 50% HP віддай крип і виходь раніше.",
    },
    sourceNote:
      "Blade Fury renders Juggernaut DEBUFF immune with a large magic resistance bonus for a fixed duration, dealing damage in a radius around him. Authored 2026-07-29 by agent; CORRECTED 2026-07-30 against Valve's datafeed (debuff immunity plus resistance, not spell immunity — the first version claimed a mid-spin nuke 'does nothing at all', which is false). REWRITTEN 2026-07-30 on founder review: he rejected the original advice outright — 'if he is spinning you cannot stun him anyway', so telling a player to HOLD a disable teaches nothing. His counter-proposal, movement speed, is what ships. Note the justification is leaving the radius sooner, NOT out-running him: `bonus_movespeed` is an empty array on 7.41d, so the spin grants him no speed at all on this patch.",
    dependsOn: [
      { kind: "ability", id: 5028, field: "desc" },
      { kind: "ability", id: 5028, field: "immunity_resist" },
      { kind: "ability", id: 5028, field: "duration" },
      { kind: "ability", id: 5028, field: "blade_fury_radius" },
      { kind: "item", id: 244, field: "desc" },
    ],
  },
  {
    enemyHeroId: 22, // Zeus — 7 triggers across pos5/pos1/pos3
    contextTag: "deaths-in-lane",
    why: {
      en: "Zeus needs no approach: every point of damage he does in lane is a spell cast from max range, so distance is not safety. From level 6 Thundergod's Wrath reaches the whole map.",
      uk: "Zeus не мусить підходити: кожна одиниця його шкоди в лінії — це спел із максимальної дистанції, тож відстань не рятує. А з 6 рівня Thundergod's Wrath дістає всю карту.",
    },
    action: {
      en: "Buy 1 Infused Raindrops before your first big item: everything he does is a magic damage instance, which is exactly what the charges eat. Count his mana too — a Zeus without mana kills nobody at any range.",
      uk: "Візьми 1 Infused Raindrops до першого великого предмета: уся його шкода — це магічні інстанси, а саме їх з'їдають заряди. І рахуй його ману — Zeus без мани не вб'є з жодної відстані.",
    },
    sourceNote:
      "Zeus's laning damage comes from long-range targeted and chaining spells rather than attacks, and Thundergod's Wrath is a global-range ultimate. Infused Raindrops consumes a charge to block magic damage from instances over a threshold. Authored 2026-07-29 by agent; REWRITTEN 2026-07-30 on founder review — he proposed Raindrops, and it replaces the original advice 'do not sit below 30% HP anywhere on the map', which was formally true and impossible to act on minute by minute.",
    dependsOn: [
      { kind: "ability", id: 5113, field: "desc" },
      { kind: "ability", id: 5111, field: "desc" },
      { kind: "item", id: 265, field: "desc" },
    ],
  },
  {
    enemyHeroId: 30, // Witch Doctor — 7 triggers, 5 of them on pos3
    contextTag: "deaths-in-lane",
    why: {
      en: "Maledict ticks quietly while it is on you, then bursts at intervals for an amount set by how much health you have lost since it landed. Staying in the trade after the cast is what turns it into a kill.",
      uk: "Maledict тихо тікає шкодою, поки висить, а потім вибухає через рівні проміжки на суму, яку задає втрачене тобою відтоді здоров'я. Убиває саме розмін, у якому ти лишився після касту.",
    },
    action: {
      en: "The cast is the retreat signal, not the health bar: step out the second Maledict lands and take 0 further hits until it expires. Every hit you eat during it is paid twice.",
      uk: "Сигнал відходити — сам каст, а не смужка здоров'я: щойно Maledict повісився, виходь і до кінця його дії приймай 0 ударів. Кожен пропущений під ним удар оплачується двічі.",
    },
    sourceNote:
      "Maledict deals damage every second AND bursts at intervals for an amount scaling with the health lost since it was applied. Authored 2026-07-29 by agent; CORRECTED 2026-07-30 against Valve's own datafeed. The first version said it 'does not hurt when it lands', which is false — it carries per-second damage of its own. The burst half was right and the advice is unchanged. FOUNDER REVIEW 2026-08-03 — approved as corrected.",
    dependsOn: [
      { kind: "ability", id: 5140, field: "desc" },
      { kind: "ability", id: 5140, field: "ticks" },
      { kind: "ability", id: 5140, field: "bonus_damage" },
    ],
  },
  {
    enemyHeroId: 128, // Snapfire — 7 triggers, 4 while founder played pos5
    contextTag: "deaths-in-lane",
    why: {
      en: "Firesnap Cookie is fed to a creep, an ally or Snapfire herself, never thrown at you: the eater hops a short fixed distance the way it was moving at the cast, and the landing stuns the impact zone. The stun comes from the body beside you — or Snapfire herself.",
      uk: "Firesnap Cookie згодовують крипу, союзнику або самій собі: поїдач стрибає на коротку фіксовану відстань у напрямку свого руху в момент касту, і приземлення стенить усе в зоні удару. Стан прилітає від тіла поруч — або від самої Snapfire на власному печиві.",
    },
    action: {
      en: "While she is on screen keep 1 full creep-width from any of her units moving toward you — herself included: the hop needs a body within jump range of you. Below 50% HP take the last hit from outside the wave instead.",
      uk: "Поки Snapfire на екрані, тримай щонайменше 1 крипову дистанцію від будь-якого її юніта, що рухається на тебе, — включно з нею самою: стрибку потрібне тіло на відстані стрибка. Нижче 50% HP добивай з-поза хвилі.",
    },
    sourceNote:
      "Firesnap Cookie is cast on an allied unit, a creep or Snapfire herself (the desc's own first-named eater is Mortimer — her own mount), which hops a short fixed distance and stuns enemies in the landing zone. Authored 2026-07-29 by agent; AMENDED + FOUNDER REVIEW 2026-08-03 — self-cast added (desc-grounded), 'hops to where you stand' corrected to the fixed short hop, and the hop DIRECTION (the unit's movement direction at the moment of the cast) supplied by the founder from play experience: the desc is silent on aiming.",
    dependsOn: [
      { kind: "ability", id: 6483, field: "desc" },
      { kind: "ability", id: 6483, field: "impact_radius" },
      // "short fixed distance" is load-bearing for the keep-your-distance
      // advice — if Valve moves the hop range, the card must resurface.
      { kind: "ability", id: 6483, field: "jump_horizontal_distance" },
    ],
  },
  {
    enemyHeroId: 36, // Necrophos — 6 triggers, split 2 rotation / 4 lane
    contextTag: "deaths-in-lane",
    why: {
      en: "Two things punish the same state. Heartstopper drains a share of your max health just for standing near him, and Reaper's Scythe deals damage set by the health you are ALREADY missing — the lower you are, the harder it lands.",
      uk: "Дві речі карають той самий стан. Heartstopper стікає частку максимального HP просто за перебування поруч, а Reaper's Scythe б'є тим сильніше, чим більше здоров'я тобі ВЖЕ бракує.",
    },
    action: {
      en: "Against Necrophos your missing health IS his damage: top up before the trade, not after it. Once he has his ultimate, treat any moment below half HP as lethal and step out — 1 creep is cheaper than the kill.",
      uk: "Проти Necrophos твоє відсутнє здоров'я — це його шкода: доливай HP до розміну, а не після нього. Щойно він узяв ульт, вважай будь-який момент нижче половини смертельним і виходь — 1 крип дешевший за вбивство.",
    },
    sourceNote:
      "Heartstopper Aura applies continuous maximum-health-percentage degeneration to nearby enemies. Reaper's Scythe stuns and then deals damage based on the health the target is missing (`damage_per_health`). Authored 2026-07-29 by agent; REWRITTEN 2026-07-30 on founder review — he asked that the card teach the player to reckon the Scythe damage, which replaced an invented threshold ('drink regen at 70% HP') that no measurement supported. THE SCYTHE CLAUSE IS RESTORED: it was pulled in a425aad because a reviewer said the damage scales with Necrophos's intelligence and neither party could verify it. Valve's datafeed settles it — `damage_per_health` [0.7,0.8,0.9], a flat `stun_duration`, and no mention of intelligence anywhere in the ability. The original author was right and the reviewer was wrong.",
    dependsOn: [
      { kind: "ability", id: 5159, field: "desc" },
      { kind: "ability", id: 5159, field: "aura_radius" },
      { kind: "ability", id: 5159, field: "aura_damage" },
      { kind: "ability", id: 5161, field: "desc" },
      { kind: "ability", id: 5161, field: "damage_per_health" },
    ],
  },
  {
    enemyHeroId: 36, // Necrophos
    contextTag: "deaths-from-rotation",
    why: {
      en: "A Necrophos arriving from another lane brings Heartstopper with him — your health falls before he casts anything. And in Ghost Shroud attacks cannot touch him while his aura slows everyone around: only magic gets through, and it hits him harder in that form.",
      uk: "Necrophos з іншої лінії приносить Heartstopper із собою — здоров'я падає ще до першого касту. А під Ghost Shroud його не беруть атаки, поки аура сповільнює всіх довкола: пробиває цю форму лише магія, якої він у ній отримує більше.",
    },
    action: {
      en: "His disappearance from the minimap is the signal to top up to full, not to keep farming: the aura means you cannot start the fight at 60% HP and out-heal it. And plan for the walk-out, not the trade: a ward on his approach path buys the seconds you need to leave on foot.",
      uk: "Його зникнення з мінікарти — сигнал долити HP до повного, а не фармити далі: через ауру бійку з 60% HP просто не перелікувати. І розраховуй не на розмін, а на відхід: вард на його підхід дає секунди, за які ти виходиш ногами.",
    },
    sourceNote:
      "Heartstopper Aura is a passive radius effect that travels with the hero. Ghost Shroud makes Necrophos unable to attack or be attacked, emits a slowing aura, amplifies his own restoration — and he takes additional magic damage in that form. Authored 2026-07-29 by agent; CORRECTED 2026-07-30 against Valve's own datafeed (the first version pointed the magic-damage claim at the wrong hero). AMENDED + FOUNDER REVIEW 2026-08-03 — 'cannot be attacked at all / neither burst nor walk away' narrowed to attacks with the magic counter-window stated (the same datafeed fact, now aimed at the right consumer; existence-only claim, so no numeric ref — the Spirit Breaker precedent), and the return-to-lane sentence replaced by the founder's own advice: plan the walk-out and secure it with ward vision rather than wait to spot him elsewhere.",
    dependsOn: [
      { kind: "ability", id: 5159, field: "desc" },
      { kind: "ability", id: 1270, field: "desc" },
      { kind: "ability", id: 1270, field: "movement_speed" },
    ],
  },
  {
    enemyHeroId: 35, // Sniper — lane card exists; 3 rotation triggers had none
    contextTag: "deaths-from-rotation",
    why: {
      en: "Shrapnel is placed on the ground from far outside your vision, so the slow and the damage start before Sniper is anywhere on your screen. By the time he is visible you have already been walking slowly for seconds.",
      uk: "Shrapnel ставиться на землю здалеку, з-поза твоєї візії — сповільнення й шкода починаються ще до того, як Sniper з'явиться на екрані. Коли ти його побачив, ти вже кілька секунд ходиш повільно.",
    },
    action: {
      en: "The falling shards are the gank, not a nuisance: leave the circle immediately, even mid-animation, instead of finishing the 1 last hit you were standing for. From level 6 also break line of sight — his channel needs to see you.",
      uk: "Осколки, що падають — це вже ганк, а не дрібниця: виходь із кола негайно, навіть посеред анімації, а не дороблюй той 1 ластхіт, заради якого стояв. З 6 рівня ще й розривай лінію зору — його канал потребує бачити тебе.",
    },
    sourceNote:
      "Shrapnel is a ground-targeted area effect with long cast range that slows and damages units inside it, and Assassinate is a channelled shot requiring vision of the target. Authored 2026-07-29 by agent; FOUNDER REVIEW 2026-08-03 — DEFERRED to a demo-lobby run: the Assassinate line-of-sight claim ('his channel needs to see you') could not be verified — Valve's desc is silent on fog behaviour ('locks onto a target… after a short aiming duration' even weakly suggests the opposite) — and it is the same claim class the Reaper's Scythe dispute proved both agents and reviewers get wrong. Queued as lobby question 3 (docs/protocols/assassinate-los.md); this card stays the batch's one open deploy blocker until the run lands.",
    dependsOn: [
      { kind: "ability", id: 5154, field: "desc" },
      { kind: "ability", id: 5154, field: "AbilityCastRange" },
      { kind: "ability", id: 5157, field: "desc" },
    ],
  },
  {
    enemyHeroId: 101, // Skywrath Mage — lane card exists; 2 rotation triggers had none
    contextTag: "deaths-from-rotation",
    why: {
      en: "Ancient Seal comes first and it silences: the TP and the escape you were counting on are gone for its whole duration, and it raises the magic damage everything else then does to you.",
      uk: "Першим прилітає Ancient Seal — сайленс: TP і скіл втечі, на які ти розраховував, недоступні всю його тривалість. А ще він підвищує магічну шкоду, яка після цього по тобі проходить.",
    },
    action: {
      en: "While Skywrath is off the minimap, stand only where you could walk out on foot — the silence removes the TP before the damage arrives. Buy 1 Magic Stick: he casts on the wave constantly, so it is charged when the seal lands.",
      uk: "Поки Skywrath зник з мінікарти, стій лише там, звідки можеш вийти ногами — сайленс забирає TP ще до того, як прилетить шкода. І візьми 1 Magic Stick: він кастує по хвилі постійно, тож на момент сілу той уже заряджений.",
    },
    sourceNote:
      "Ancient Seal is a unit-target silence that also amplifies magic damage taken by the sealed hero, and Magic Stick gains charges from nearby enemy spell casts. Authored 2026-07-29 by agent; ACCEPTED by founder 2026-07-30 with a caveat he asked to be recorded: he does not consider himself strong at standing against heavy harass, so this card has his approval but not his expertise behind it. Worth re-checking against a player who plays the matchup well.",
    dependsOn: [
      { kind: "ability", id: 5583, field: "desc" },
      { kind: "ability", id: 5583, field: "resist_debuff" },
      { kind: "item", id: 34, field: "desc" },
    ],
  },
];

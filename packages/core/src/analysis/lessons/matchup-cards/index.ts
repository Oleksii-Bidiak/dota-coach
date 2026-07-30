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
      uk: "Твій сигнал відходити — 2 стаки Poison Attack, а не половина HP. І не пий Salve, поки висить отрута: урон від героя збиває реген — дочекайся, поки іконка згасне, і лікуйся.",
    },
    sourceNote:
      "Poison Attack applies a stacking debuff that slows movement speed and reduces magic resistance with a damage-over-time component, and hero-sourced damage cancels Salve/Clarity regen; checked against patch 7.39 as stable mechanics.",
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
      uk: "Впав Tombstone — бий саме його: він ламається від фіксованої кількості ударів, а не від урону, тож удвох ви зносите вдвічі швидше. Виходь, коли на тобі 2 стаки Decay й стоїть Tombstone.",
    },
    sourceNote:
      "Decay transfers max HP from the target to Undying for a duration, Tombstone is destroyed by a fixed number of attacks rather than by damage, and its zombies gain Deathlust bonus speed against low-health targets; checked against patch 7.39 as stable mechanics.",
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
  },
  {
    enemyHeroId: 15, // Razor
    contextTag: "deaths-in-lane",
    why: {
      en: "Static Link drains your attack damage onto Razor for its whole duration — the second it attaches, any trade is you hitting weaker against a Razor carrying exactly what he took.",
      uk: "Static Link перекачує твій урон від атак на Razor на весь час дії — щойно лінк чіпляється, ти б'єш ослабленим, а він ще й твоїм уроном зверху. Такий розмін уже програний.",
    },
    action: {
      en: "Break Static Link with your feet, not your fists: the instant it attaches, turn and walk until the beam snaps, even if the whole wave dies. Buy 1 Wind Lace on your first trip back.",
      uk: "Рви Static Link ногами, а не боєм: щойно причепився — розвертайся й іди, поки промінь не лусне, навіть якщо втратиш усю хвилю. У перший похід на базу візьми 1 Wind Lace.",
    },
    sourceNote:
      "Static Link is a leashed damage steal that breaks when the target leaves its radius, and the beam visibly snapping is the on-screen cue the victim can act on; checked against patch 7.39 as a stable mechanic.",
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
  },
  {
    enemyHeroId: 106, // Ember Spirit — golden-set case 8890274107
    contextTag: "deaths-in-lane",
    why: {
      en: "Ember's kills start with Searing Chains: rooted, you eat a full Sleight of Fist that returns him to where he stood, while Flame Guard eats the magic damage you answer with.",
      uk: "Ember вбиває через Searing Chains: щойно тебе прикувало, Sleight of Fist б'є всією його атакою і повертає Ember назад, а Flame Guard з'їдає твій магічний урон у відповідь.",
    },
    action: {
      en: "Only step up for a last hit when Flame Guard is not burning on his model, and buy a Magic Stick before 3:00 — Ember casts on every wave, so the charges are always there.",
      uk: "Виходь на ластхіт лише тоді, коли на Ember не горить Flame Guard, і купи Magic Stick до 3:00 — він кастує на кожній хвилі, тож заряди будуть завжди.",
    },
    sourceNote:
      "Rests on three stable Ember mechanics — Searing Chains rooting the target, Sleight of Fist returning him to his original position after the flurry, and Flame Guard absorbing magic damage while Ember spends mana every wave; checked against patch 7.39.",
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
  // ---------------------------------------------------------------------
  {
    enemyHeroId: 1, // Anti-Mage — 7 triggers, all while founder played pos3
    contextTag: "deaths-in-lane",
    why: {
      en: "Mana Break burns mana on every hit, so the escape or stun you were saving is simply not there when you need it — and Blink lets him open the fight from outside your vision and leave the same way.",
      uk: "Mana Break спалює ману з кожного удару — і скіл на втечу чи стан, який ти беріг, просто недоступний у потрібний момент. А Blink дозволяє йому почати бійку з-поза твоєї візії й так само зникнути.",
    },
    action: {
      en: "Treat mana, not HP, as your retreat trigger: leave while you still have enough for 1 escape or disable. It is his attacks that spend it, so count the hits you take rather than watching the health bar.",
      uk: "Сигнал відходити — мана, а не HP: йди, поки її вистачає щонайменше на 1 скіл втечі або контролю. Витрачають її саме його удари, тож рахуй пропущені удари, а не дивись на смужку здоров'я.",
    },
    sourceNote:
      "Mana Break is an attack modifier that burns a portion of the target's mana per hit and deals damage based on it; Blink is a short-cooldown self-teleport. Authored 2026-07-29 by agent, AWAITING FOUNDER REVIEW. A Magic Stick recommendation was REMOVED before it shipped: the stick charges on nearby enemy SPELL CASTS, and Mana Break is a passive attack modifier, so Anti-Mage barely charges one in lane — the same tip is correct on the Rubick/Ember/Skywrath cards precisely because those heroes cast every wave.",
    dependsOn: [
      { kind: "ability", id: 5003, field: "desc" },
      { kind: "ability", id: 5003, field: "mana_per_hit" },
      { kind: "ability", id: 5004, field: "desc" },
    ],
  },
  {
    enemyHeroId: 8, // Juggernaut — 7 triggers, mostly against pos3
    contextTag: "deaths-in-lane",
    why: {
      en: "While Blade Fury spins, Juggernaut cannot be stunned or slowed at all, and most magic damage aimed at him is absorbed. Your answer is spent for almost nothing while his damage keeps ticking on you.",
      uk: "Поки крутиться Blade Fury, Juggernaut не піддається ані стану, ані сповільненню, а більшість магічного урону по ньому гаситься. Твоя відповідь витрачається майже намарно, а його урон тікає по тобі далі.",
    },
    action: {
      en: "Hold your disable until the spin ends instead of answering with it; the spin has a fixed duration and he has to commit first. If it starts on you below 50% HP, leave the wave — 1 creep is cheaper than the buyback.",
      uk: "Тримай свій контроль до кінця обертання, а не відповідай ним одразу: тривалість фіксована, і заходити він мусить першим. Якщо Blade Fury почався на тобі нижче 50% HP — покинь хвилю, 1 крип дешевший за смерть.",
    },
    sourceNote:
      "Blade Fury renders Juggernaut DEBUFF immune with a large magic resistance bonus, and applies a strong dispel when the spin ends. Authored 2026-07-29 by agent; CORRECTED 2026-07-30 against Valve's own datafeed, which says debuff immunity plus resistance, not spell immunity. The first version claimed a nuke thrown mid-spin 'does nothing at all' — false, it lands reduced. The disable half of the advice survives because stuns genuinely do not apply. AWAITING FOUNDER REVIEW.",
    dependsOn: [
      { kind: "ability", id: 5028, field: "desc" },
      { kind: "ability", id: 5028, field: "immunity_resist" },
      { kind: "ability", id: 5028, field: "duration" },
    ],
  },
  {
    enemyHeroId: 22, // Zeus — 7 triggers across pos5/pos1/pos3
    contextTag: "deaths-in-lane",
    why: {
      en: "Zeus needs no approach: his lane damage is spell damage cast from max range, so distance is not safety. From level 6 Thundergod's Wrath reaches the whole map, and it finds you wherever you walked off to heal.",
      uk: "Zeus не мусить підходити: його урон у лінії — це спели з максимальної дистанції, тож відстань не рятує. А з 6 рівня Thundergod's Wrath дістає всю карту й знаходить тебе там, куди ти відійшов лікуватись.",
    },
    action: {
      en: "Count his mana, not his position — a Zeus without mana cannot kill you at any range. And once he hits 6, do not sit below 30% HP anywhere on the map: walk to the fountain or take the TP instead of regenerating in the trees.",
      uk: "Рахуй його ману, а не позицію: Zeus без мани не вб'є з жодної відстані. А щойно він узяв 6 рівень — не сиди нижче 30% HP ніде на карті: йди на фонтан або тисни TP, а не лікуйся в деревах.",
    },
    sourceNote:
      "Zeus's laning damage comes from long-range targeted and chaining spells rather than attacks, and Thundergod's Wrath is a global-range ultimate that damages every visible enemy hero. Authored 2026-07-29 by agent, AWAITING FOUNDER REVIEW.",
    dependsOn: [
      { kind: "ability", id: 5113, field: "desc" },
      { kind: "ability", id: 5111, field: "desc" },
    ],
  },
  {
    enemyHeroId: 30, // Witch Doctor — 7 triggers, 5 of them on pos3
    contextTag: "deaths-in-lane",
    why: {
      en: "Maledict ticks quietly while it is on you, then bursts at intervals for an amount set by how much health you have lost since it landed. Staying in the trade after the cast is what turns it into a kill.",
      uk: "Maledict тихо тікає уроном, поки висить, а потім вибухає через рівні проміжки на суму, яку задає втрачене тобою відтоді здоров'я. Убиває саме розмін, у якому ти лишився після касту.",
    },
    action: {
      en: "The cast is the retreat signal, not the health bar: step out the second Maledict lands and take 0 further hits until it expires. Every hit you eat during it is paid twice.",
      uk: "Сигнал відходити — сам каст, а не смужка здоров'я: щойно Maledict повісився, виходь і до кінця його дії приймай 0 ударів. Кожен пропущений під ним удар оплачується двічі.",
    },
    sourceNote:
      "Maledict deals damage every second AND bursts at intervals for an amount scaling with the health lost since it was applied. Authored 2026-07-29 by agent; CORRECTED 2026-07-30 against Valve's own datafeed. The first version said it 'does not hurt when it lands', which is false — it carries per-second damage of its own. The burst half was right and the advice is unchanged. AWAITING FOUNDER REVIEW.",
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
      en: "Firesnap Cookie is fed to a creep or an ally, not thrown at you: that unit hops to where you stand and the landing stuns everything under it. The stun arrives from the friendly-looking unit beside you.",
      uk: "Firesnap Cookie згодовують крипу чи союзнику, а не кидають у тебе: цей юніт стрибає туди, де ти стоїш, і приземлення стенить усе під ним. Стан прилітає від юніта, що стоїть поруч і виглядає нешкідливо.",
    },
    action: {
      en: "Keep 1 full creep-width between yourself and her nearest unit while she is on screen — the hop needs a body next to you to land on. Below 50% HP take the last hit from outside the wave instead.",
      uk: "Поки Snapfire на екрані, тримай між собою і її найближчим юнітом щонайменше 1 крипову дистанцію — стрибку потрібне тіло поруч із тобою. Нижче 50% HP добивай з-поза хвилі.",
    },
    sourceNote:
      "Firesnap Cookie is cast on an allied unit or creep, which leaps to the target location and stuns enemies in the landing area. Authored 2026-07-29 by agent, AWAITING FOUNDER REVIEW.",
    dependsOn: [
      { kind: "ability", id: 6483, field: "desc" },
      { kind: "ability", id: 6483, field: "impact_radius" },
    ],
  },
  {
    enemyHeroId: 36, // Necrophos — 6 triggers, split 2 rotation / 4 lane
    contextTag: "deaths-in-lane",
    why: {
      en: "Heartstopper Aura drains a share of your maximum health for as long as you stand near him, with nothing cast and nothing to dodge. The health you plan to top up later is being spent while you last-hit.",
      uk: "Heartstopper Aura стікає частку твого максимального здоров'я просто за перебування поруч — нічого не кастується і нічого не ухиляється. Здоров'я, яке ти збираєшся долити потім, витрачається просто поки ти добиваєш.",
    },
    action: {
      en: "Regen against Necrophos is spent at 70% HP, not 40%: the aura keeps draining while the Salve ticks, so a late one loses the race to a drain that never stops.",
      uk: "Проти Necrophos реген п'ється на 70% HP, а не на 40%: аура стікає й поки тікає Salve, тож пізній реген просто програє гонку стіканню, яке не спиняється.",
    },
    sourceNote:
      "Heartstopper Aura applies continuous maximum-health-percentage degeneration to nearby enemies. Authored 2026-07-29 by agent, AWAITING FOUNDER REVIEW. A Reaper's Scythe clause was REMOVED before it shipped: the author wrote that its damage scales with the target's missing health, a reviewer said the damage scales with Necrophos's intelligence and only the disable duration scales with missing health, and neither could verify which is true on the current patch. Settleable in a demo lobby; until then the card teaches only the aura, which both agreed on.",
    dependsOn: [
      { kind: "ability", id: 5159, field: "desc" },
      { kind: "ability", id: 5159, field: "aura_radius" },
      { kind: "ability", id: 5159, field: "aura_damage" },
    ],
  },
  {
    enemyHeroId: 36, // Necrophos
    contextTag: "deaths-from-rotation",
    why: {
      en: "A Necrophos arriving from another lane brings Heartstopper with him, so your health falls before he casts anything. And in Ghost Shroud he cannot be attacked at all while an aura slows everyone near him — you can neither burst him nor walk away.",
      uk: "Necrophos, що прийшов з іншої лінії, приносить Heartstopper із собою — здоров'я падає ще до першого касту. А під Ghost Shroud його взагалі не можна атакувати, поки аура сповільнює всіх довкола: ані вбити, ані відійти.",
    },
    action: {
      en: "His disappearance from the minimap is the signal to top up to full, not to keep farming: the aura means you cannot start the fight at 60% HP and out-heal it. Come back to the lane only after you have seen him elsewhere.",
      uk: "Його зникнення з мінікарти — сигнал долити HP до повного, а не фармити далі: через ауру бійку з 60% HP просто не перелікувати. Повертайся на лінію лише після того, як побачив його деінде.",
    },
    sourceNote:
      "Heartstopper Aura is a passive radius effect that travels with the hero. Ghost Shroud makes Necrophos unable to attack or be attacked, emits a slowing aura, and amplifies his own restoration. Authored 2026-07-29 by agent; CORRECTED 2026-07-30 against Valve's own datafeed. The first version said Ghost Shroud raises the magic damage YOU take — it is Necrophos who takes extra magic damage in that form, so the claim was pointed at the wrong hero. AWAITING FOUNDER REVIEW.",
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
      uk: "Shrapnel ставиться на землю здалеку, з-поза твоєї візії — сповільнення й урон починаються ще до того, як Sniper з'явиться на екрані. Коли ти його побачив, ти вже кілька секунд ходиш повільно.",
    },
    action: {
      en: "The falling shards are the gank, not a nuisance: leave the circle immediately, even mid-animation, instead of finishing the 1 last hit you were standing for. From level 6 also break line of sight — his channel needs to see you.",
      uk: "Осколки, що падають — це вже ганк, а не дрібниця: виходь із кола негайно, навіть посеред анімації, а не дороблюй той 1 ластхіт, заради якого стояв. З 6 рівня ще й розривай лінію зору — його канал потребує бачити тебе.",
    },
    sourceNote:
      "Shrapnel is a ground-targeted area effect with long cast range that slows and damages units inside it, and Assassinate is a channelled shot requiring vision of the target. Authored 2026-07-29 by agent, AWAITING FOUNDER REVIEW.",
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
      uk: "Першим прилітає Ancient Seal — сайленс: TP і скіл втечі, на які ти розраховував, недоступні всю його тривалість. А ще він підвищує магічний урон, який після цього по тобі проходить.",
    },
    action: {
      en: "While Skywrath is off the minimap, stand only where you could walk out on foot — the silence removes the TP before the damage arrives. Buy 1 Magic Stick: he casts on the wave constantly, so it is charged when the seal lands.",
      uk: "Поки Skywrath зник з мінікарти, стій лише там, звідки можеш вийти ногами — сайленс забирає TP ще до того, як прилетить урон. І візьми 1 Magic Stick: він кастує по хвилі постійно, тож на момент сілу той уже заряджений.",
    },
    sourceNote:
      "Ancient Seal is a unit-target silence that also amplifies magic damage taken by the sealed hero, and Magic Stick gains charges from nearby enemy spell casts. Authored 2026-07-29 by agent, AWAITING FOUNDER REVIEW.",
    dependsOn: [
      { kind: "ability", id: 5583, field: "desc" },
      { kind: "ability", id: 5583, field: "resist_debuff" },
      { kind: "item", id: 34, field: "desc" },
    ],
  },
];

import { EventEmitter } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtemp, writeFile } from "node:fs/promises";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createGoReplayParser,
  PARSE_TIMEOUT_MS,
  runWithRetries,
} from "./replayParse";
import type { SpawnParser } from "./goParserLauncher";

/**
 * The retry exists for a failure the machine produces at random — Windows
 * Application Control refusing a freshly linked binary — so it cannot be
 * exercised through a real parser. These tests are the only place its
 * behaviour is pinned.
 */
describe("runWithRetries", () => {
  it("returns the first success without spending another attempt", async () => {
    const attempt = vi.fn().mockResolvedValue("parsed");

    await expect(runWithRetries(3, attempt)).resolves.toBe("parsed");
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it("survives a launch that fails once — the case that cost six replays", async () => {
    const attempt = vi
      .fn()
      .mockRejectedValueOnce(new Error("replay-parser exited 3221225794"))
      .mockResolvedValue("parsed");
    const log = vi.fn();

    await expect(runWithRetries(3, attempt, log)).resolves.toBe("parsed");
    expect(attempt).toHaveBeenCalledTimes(2);
    // The operator has to be able to tell a flaky launch from a clean run:
    // silent retries would hide a machine that refuses every second spawn.
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("attempt 1/3 failed"),
    );
  });

  it("rethrows the LAST failure once the attempts are spent", async () => {
    const attempt = vi
      .fn()
      .mockRejectedValueOnce(new Error("first"))
      .mockRejectedValueOnce(new Error("second"))
      .mockRejectedValue(new Error("third"));

    await expect(runWithRetries(3, attempt)).rejects.toThrow("third");
    expect(attempt).toHaveBeenCalledTimes(3);
  });

  it("does not log after the final attempt — there is nothing left to retry", async () => {
    const log = vi.fn();

    await expect(
      runWithRetries(2, () => Promise.reject(new Error("boom")), log),
    ).rejects.toThrow("boom");
    expect(log).toHaveBeenCalledTimes(1);
  });
});

/**
 * A fake `go run`, which is what makes the branches below reachable at all.
 * The real spawn needs the Go toolchain, a 56 MB replay, and — for the case
 * that matters most — a parse that never finishes.
 */
class FakeParserProcess extends EventEmitter {
  readonly stdout = Object.assign(new EventEmitter(), {
    setEncoding: () => {},
  });
  readonly stderr = Object.assign(new EventEmitter(), {
    setEncoding: () => {},
  });
  readonly signals: (string | undefined)[] = [];

  /**
   * When true, SIGTERM is ignored and only SIGKILL ends it — which is the
   * whole reason the escalation exists. `go run` is a wrapper around the real
   * parser, and a wrapper busy waiting on a grandchild is exactly the process
   * that does not take a polite signal.
   */
  constructor(private readonly ignoresSigterm = false) {
    super();
  }

  kill(signal?: string): boolean {
    this.signals.push(signal);
    if (!this.ignoresSigterm || signal === "SIGKILL") {
      queueMicrotask(() => this.emit("close", null));
    }
    return true;
  }

  /** What a healthy run does: print its markers, then exit 0. */
  succeed(stdout = ""): void {
    if (stdout !== "") this.stdout.emit("data", stdout);
    this.emit("close", 0);
  }
}

describe("createGoReplayParser", () => {
  let outDir: string;

  beforeEach(async () => {
    vi.useFakeTimers();
    outDir = await mkdtemp(join(tmpdir(), "replay-parse-"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function parserWith(spawnParser: SpawnParser) {
    return createGoReplayParser(
      "/services/replay-parser",
      () => join(outDir, "positions.jsonl"),
      () => {},
      spawnParser,
    );
  }

  /** Writes the JSONL files a successful parse leaves behind. */
  async function writeStreams(
    positions: string,
    creeps: string,
    deaths = "",
    items = "",
    itemUses = "",
    damage = "",
    modifiers = "",
    ranks = "",
    goldLost = "",
    resources = "",
    itemState = "",
    itemStateDescriptors = "",
    // SPEC-0086 Task 2 (01.3-09). The time-aware ownership stream, off the
    // same per-second cadence as `resources`/`itemState` above.
    ownedUnitSamples = "",
    // SPEC-0086, D-13 part 1 (01.3-08). The eleven read-floor streams, on
    // the same "written even when empty" terms as every stream above —
    // the real parser always writes these once their flags are passed.
    heal = "",
    ability = "",
    abilityTrigger = "",
    criticalDamage = "",
    playerStats = "",
    teamBuildingKill = "",
    killstreak = "",
    multikill = "",
    buyback = "",
    firstBlood = "",
    gameState = "",
    // Phase 1.5, 01.5-03 (D-01/D-04). The message-layer scoreboard stream —
    // written even when empty, on the same terms as every stream above.
    matchMetadata = "",
    // Phase 1.5, 01.5-04 (D-02). The message-layer game-events stream — on
    // the same "written even when empty, once --game-events-out is passed"
    // terms as matchMetadata beside it.
    gameEvents = "",
  ) {
    await writeFile(join(outDir, "positions.jsonl"), positions, "utf8");
    await writeFile(join(outDir, "positions.jsonl.creeps"), creeps, "utf8");
    await writeFile(join(outDir, "positions.jsonl.deaths"), deaths, "utf8");
    // Written even when empty, because the real parser always writes the file
    // once `--items-out` is passed. Letting `readJsonl` tolerate a missing one
    // instead would turn "the parser never wrote this stream" into "nobody
    // bought anything" — the fabricated empty the row's optionality exists to
    // prevent (SPEC-0042 §B).
    await writeFile(join(outDir, "positions.jsonl.items"), items, "utf8");
    // Same reasoning one stream over (SPEC-0044 §B), and it bites harder here:
    // an absent file read as `[]` would say the player used no item, which is
    // the exact fabrication that withdrew `items.tp-discipline`.
    await writeFile(
      join(outDir, "positions.jsonl.item-uses"),
      itemUses,
      "utf8",
    );
    // And the same for the two SPEC-0045 streams. An absent file read as `[]`
    // would say a Dota match contained no damage, which is false for every
    // match ever played — a fabrication that is easier to spot than the item
    // one and exactly as easy to introduce.
    await writeFile(join(outDir, "positions.jsonl.damage"), damage, "utf8");
    await writeFile(
      join(outDir, "positions.jsonl.modifiers"),
      modifiers,
      "utf8",
    );
    // SPEC-0050, on the same terms: the real parser always writes this file
    // once `--ranks-out` is passed, and an absent one read as `[]` would say
    // the replay named no player's rank at all.
    await writeFile(join(outDir, "positions.jsonl.ranks"), ranks, "utf8");
    // SPEC-0067, and here an absent file read as `[]` would be the most
    // expensive fabrication of the six: «nobody ever died with gold in their
    // pocket» is a plausible-looking reading of an empty stream, and it is the
    // exact claim the probe exists to measure.
    await writeFile(
      join(outDir, "positions.jsonl.gold-lost"),
      goldLost,
      "utf8",
    );
    // Phase 1.1 Tier A, on the same terms as all seven above. An absent file
    // read as `[]` would say the parse looked and saw every hero at no health
    // at all — and this stream rides the POSITION cadence, so «empty» is a
    // claim about a match in which nobody was ever alive.
    await writeFile(
      join(outDir, "positions.jsonl.resources"),
      resources,
      "utf8",
    );
    // Phase 1.1 Tier B, on the same terms as all eight above, and the
    // fabrication it prevents is the sharpest of them: an absent file read as
    // `[]` would say the parse looked and found every hero holding NOTHING —
    // no items, no abilities, for the whole match. That is the same shape that
    // withdrew `items.tp-discipline`, aimed at a stream whose entire purpose is
    // answering «did he have it».
    await writeFile(
      join(outDir, "positions.jsonl.item-state"),
      itemState,
      "utf8",
    );
    // SPEC-0085 (01.3-06). The static-descriptor half of the same stream —
    // on the same terms as `itemState` beside it: the real parser always
    // writes this file once `--item-state-descriptors-out` is passed, and it
    // is REQUIRED whenever `itemState` is (the Go binary itself refuses to
    // run without it).
    await writeFile(
      join(outDir, "positions.jsonl.item-state-descriptors"),
      itemStateDescriptors,
      "utf8",
    );
    // SPEC-0086 Task 2 (01.3-09). Written even when empty, on
    // `resources`/`itemState`'s own terms — the real parser always writes
    // this file once `--owned-unit-samples-out` is passed.
    await writeFile(
      join(outDir, "positions.jsonl.owned-unit-samples"),
      ownedUnitSamples,
      "utf8",
    );
    // SPEC-0086, D-13 part 1 (01.3-08). The eleven read-floor files.
    await writeFile(join(outDir, "positions.jsonl.heal"), heal, "utf8");
    await writeFile(join(outDir, "positions.jsonl.ability"), ability, "utf8");
    await writeFile(
      join(outDir, "positions.jsonl.ability-trigger"),
      abilityTrigger,
      "utf8",
    );
    await writeFile(
      join(outDir, "positions.jsonl.critical-damage"),
      criticalDamage,
      "utf8",
    );
    await writeFile(
      join(outDir, "positions.jsonl.player-stats"),
      playerStats,
      "utf8",
    );
    await writeFile(
      join(outDir, "positions.jsonl.team-building-kill"),
      teamBuildingKill,
      "utf8",
    );
    await writeFile(
      join(outDir, "positions.jsonl.killstreak"),
      killstreak,
      "utf8",
    );
    await writeFile(
      join(outDir, "positions.jsonl.multikill"),
      multikill,
      "utf8",
    );
    await writeFile(join(outDir, "positions.jsonl.buyback"), buyback, "utf8");
    await writeFile(
      join(outDir, "positions.jsonl.first-blood"),
      firstBlood,
      "utf8",
    );
    await writeFile(
      join(outDir, "positions.jsonl.game-state"),
      gameState,
      "utf8",
    );
    // Phase 1.5, 01.5-03 (D-01/D-04). The message-layer scoreboard file —
    // the real parser always writes this once `--match-metadata-out` is
    // passed, on the same "written even when empty" terms as every stream
    // above.
    await writeFile(
      join(outDir, "positions.jsonl.match-metadata"),
      matchMetadata,
      "utf8",
    );
    // Phase 1.5, 01.5-04 (D-02). The game-events file — the real parser
    // always writes this once `--game-events-out` is passed, on
    // matchMetadata's own "written even when empty" terms.
    await writeFile(
      join(outDir, "positions.jsonl.game-events"),
      gameEvents,
      "utf8",
    );
  }

  it("kills a parse that never finishes, and says so", async () => {
    // The defect: nothing bounded this wait. Everything else that leaves the
    // process has a deadline, so an unattended weekly run could sit on one
    // wedged replay forever — not failing, just never returning.
    const children: FakeParserProcess[] = [];
    const parser = parserWith(() => {
      const child = new FakeParserProcess(true);
      children.push(child);
      return child as unknown as ReturnType<SpawnParser>;
    });

    const parsed = parser.parse("/data/replays/8925566573.dem.bz2");
    const failure = expect(parsed).rejects.toThrow(
      /exceeded .* and was killed/,
    );

    await vi.advanceTimersByTimeAsync(PARSE_TIMEOUT_MS);
    expect(children[0]?.signals).toEqual([undefined]);
    // The wrapper is `go run` and the parser is its grandchild, so SIGKILL
    // follows: a wrapper that ignores SIGTERM must still free the loop.
    await vi.advanceTimersByTimeAsync(5_000);
    expect(children[0]?.signals).toEqual([undefined, "SIGKILL"]);

    // A timeout is retried like any other launch failure, so every attempt is
    // spent before the failure surfaces.
    for (let attempt = 1; attempt < 3; attempt += 1) {
      await vi.advanceTimersByTimeAsync(PARSE_TIMEOUT_MS + 5_000);
    }
    await failure;
    expect(children).toHaveLength(3);
  });

  it("does not kill a parse that finishes in time", async () => {
    await writeStreams('{"timeSeconds":0,"heroId":8,"x":1,"y":2}\n', "");
    const children: FakeParserProcess[] = [];
    const parser = parserWith(() => {
      const child = new FakeParserProcess();
      children.push(child);
      queueMicrotask(() => child.succeed("owned-units: []\n"));
      return child as unknown as ReturnType<SpawnParser>;
    });

    const derived = await parser.parse("/data/replays/8925566573.dem.bz2");

    expect(children[0]?.signals).toEqual([]);
    expect(derived).toEqual({
      positions: [{ timeSeconds: 0, heroId: 8, x: 1, y: 2 }],
      ownedUnits: [],
      heroDeaths: [],
      itemPurchases: [],
      itemUses: [],
      damage: [],
      modifiers: [],
      playerRanks: [],
      goldLostSteps: [],
      resourceSamples: [],
      itemStates: [],
      itemStateDescriptors: [],
      ownedUnitSamples: [],
      heals: [],
      abilityCasts: [],
      abilityTriggers: [],
      criticalDamage: [],
      playerStats: [],
      teamBuildingKills: [],
      killStreaks: [],
      multiKills: [],
      buybacks: [],
      firstBloods: [],
      gameStates: [],
      matchMetadataPlayers: [],
      gameEvents: [],
      creepDeaths: [],
    });
    // A timer left armed would keep the process alive past the run; clearing
    // it is why this assertion is here rather than implied.
    expect(vi.getTimerCount()).toBe(0);
  });

  it("reads a withheld creep stream as a PARTIAL parse, not a failure", async () => {
    await writeStreams(
      '{"timeSeconds":0,"heroId":8,"x":1,"y":2}\n',
      "",
      '{"timeSeconds":840,"clockSeconds":840,"victimHeroId":8,' +
        '"killerKind":"wild-neutral","killerTeam":4,' +
        '"killerUnit":"npc_dota_neutral_black_dragon"}\n',
      "",
      '{"timeSeconds":900,"clockSeconds":900,"item":"item_tpscroll",' +
        '"userHeroId":8}\n',
      '{"timeSeconds":901,"clockSeconds":901,' +
        '"attackerUnit":"npc_dota_neutral_black_dragon",' +
        '"targetUnit":"npc_dota_hero_juggernaut","targetHeroId":8,' +
        '"attackerTeam":4,"targetTeam":2,"value":211,"health":0,' +
        '"damageType":1,"damageCategory":0,"networth":9750,"lastHits":0,' +
        '"damageSource":"npc_dota_neutral_black_dragon",' +
        '"targetSource":"npc_dota_hero_juggernaut","visibleToDire":false}\n',
      '{"timeSeconds":899,"clockSeconds":899,"event":"add",' +
        '"modifier":"modifier_stunned",' +
        '"bearerUnit":"npc_dota_hero_juggernaut","bearerHeroId":8,' +
        '"sourceUnit":"npc_dota_neutral_black_dragon",' +
        '"bearerTeam":2,"sourceTeam":4,"health":420,"stackCount":0,' +
        '"stunDuration":2.6}\n',
      // Two rows, and the second is the one that matters: a rank tier of 0 has
      // to arrive as 0 rather than be swallowed anywhere between the parser's
      // JSONL and the banked payload (SPEC-0050 §A).
      '{"slot":0,"rankTier":24}\n{"slot":6,"rankTier":0}\n',
      // And one gold-lost step, carrying the reading that matters: `from: 0`
      // has to arrive as 0 rather than be swallowed between the parser's JSONL
      // and the banked payload (SPEC-0067 §A).
      '{"slot":7,"heroId":42,"timeSeconds":601.5,"clockSeconds":601,' +
        '"from":0,"to":213}\n',
      // And one resource sample carrying THIS stream's dangerous readings:
      // `health: 0` is what dying looks like and `mana: 0` is what an emptied
      // pocket looks like, so both are values an `omitempty`, a zod guard or a
      // falsy check would each delete on its own (Phase 1.1 Tier A).
      '{"timeSeconds":901,"heroId":8,"health":0,"maxHealth":2200,' +
        '"mana":0,"maxMana":824.0008}\n',
      // And one possession row carrying THIS stream's dangerous readings
      // (Phase 1.1 Tier B), on the SPEC-0085 (01.3-06) wire shape: a `ref`
      // per slot pointing at the descriptor fixture below rather than a
      // full re-spelled snapshot. Two slots, and each still carries a value
      // some plausible guard would delete on its own:
      //   - the item's `cooldownLength: 0` (on its DESCRIPTOR, below) is the
      //     MEASURED wire-0 case — a Teleport Scroll 52.6 s from ready whose
      //     length the wire published as a literal zero. Anything reading
      //     that 0 as «no cooldown» is wrong about an item that is most of a
      //     minute away.
      //   - the ability's `playerOwnerId: null` (on its DESCRIPTOR) is not a
      //     gap: NO ability entity carries an owner property, so a `?? 0`
      //     anywhere on this path would credit every ability in every match
      //     to player slot 0.
      '{"timeSeconds":901,"heroId":8,"slots":[' +
        '{"ref":0,"cooldown":52.6,"frozenCooldown":false,"indefiniteCooldown":false},' +
        '{"ref":1,"cooldown":0,"frozenCooldown":false,"indefiniteCooldown":false}' +
        "]}\n",
      // The static half the two `ref`s above point at (SPEC-0085, 01.3-06) —
      // minted once, carrying the fields that no longer travel on the
      // per-tick row.
      '{"ref":0,"heroId":8,"kind":"item","slot":15,' +
        '"className":"CDOTA_Item_TeleportScroll","level":1,"manaCost":75,' +
        '"cooldownLength":0,"playerOwnerId":16}\n' +
        '{"ref":1,"heroId":8,"kind":"ability","slot":0,' +
        '"className":"CDOTA_Ability_Pudge_Dismember","level":2,"manaCost":150,' +
        '"cooldownLength":30,"playerOwnerId":null}\n',
    );
    const parser = parserWith(() => {
      const child = new FakeParserProcess();
      queueMicrotask(() =>
        child.succeed(
          "creep-deaths-unavailable: npc_dota_lone_druid_bear1\nowned-units: []\n",
        ),
      );
      return child as unknown as ReturnType<SpawnParser>;
    });

    const derived = await parser.parse("/data/replays/8925566573.dem.bz2");

    // The hero deaths survive a WITHHELD creep stream: an unresolvable creep
    // attacker says nothing about who killed a hero, and the parser emits this
    // stream before it reaches that verdict (SPEC-0041).
    expect(derived).toEqual({
      positions: [{ timeSeconds: 0, heroId: 8, x: 1, y: 2 }],
      ownedUnits: [],
      heroDeaths: [
        {
          timeSeconds: 840,
          clockSeconds: 840,
          victimHeroId: 8,
          killerKind: "wild-neutral",
          killerTeam: 4,
          killerUnit: "npc_dota_neutral_black_dragon",
        },
      ],
      // Purchases survive a withheld creep stream for the same reason the hero
      // deaths do: the verdict is about creep ATTACKERS and says nothing about
      // who bought what (SPEC-0042 §B).
      itemPurchases: [],
      // And uses on the same terms (SPEC-0044 §B) — with a real record rather
      // than an empty array, so this asserts the stream SURVIVED rather than
      // that its absence looks like its emptiness.
      itemUses: [
        {
          timeSeconds: 900,
          clockSeconds: 900,
          item: "item_tpscroll",
          userHeroId: 8,
        },
      ],
      // The two SPEC-0045 streams survive the same verdict, and this asserts
      // one more thing on top: `visibleToDire: false` arrives AS false. The
      // parser writes that explicitly because the wire sets the field on a
      // subset of entries, so absence and false are different answers — and the
      // read edge must not flatten them.
      damage: [
        {
          timeSeconds: 901,
          clockSeconds: 901,
          attackerUnit: "npc_dota_neutral_black_dragon",
          targetUnit: "npc_dota_hero_juggernaut",
          targetHeroId: 8,
          attackerTeam: 4,
          targetTeam: 2,
          value: 211,
          health: 0,
          damageType: 1,
          damageCategory: 0,
          networth: 9750,
          lastHits: 0,
          damageSource: "npc_dota_neutral_black_dragon",
          targetSource: "npc_dota_hero_juggernaut",
          visibleToDire: false,
        },
      ],
      modifiers: [
        {
          timeSeconds: 899,
          clockSeconds: 899,
          event: "add",
          modifier: "modifier_stunned",
          bearerUnit: "npc_dota_hero_juggernaut",
          bearerHeroId: 8,
          sourceUnit: "npc_dota_neutral_black_dragon",
          bearerTeam: 2,
          sourceTeam: 4,
          health: 420,
          stackCount: 0,
          stunDuration: 2.6,
        },
      ],
      // The rank stream survives the same verdict — it is read off entity state
      // and owes the combat log nothing — and the slot-6 zero survives with it.
      playerRanks: [
        { slot: 0, rankTier: 24 },
        { slot: 6, rankTier: 0 },
      ],
      // Entity state again (SPEC-0067 §A), and the `from: 0` survives with it.
      goldLostSteps: [
        {
          slot: 7,
          heroId: 42,
          timeSeconds: 601.5,
          clockSeconds: 601,
          from: 0,
          to: 213,
        },
      ],
      // Entity state a third time (Phase 1.1 Tier A) — and this stream is
      // emitted from the POSITION flush loop, so it survives the creep verdict
      // for an even more direct reason than the two above: it is finished
      // before the verdict is reached. The `health: 0` survives with it.
      resourceSamples: [
        {
          timeSeconds: 901,
          heroId: 8,
          health: 0,
          maxHealth: 2200,
          mana: 0,
          maxMana: 824.0008,
        },
      ],
      // Entity state a FOURTH time (Phase 1.1 Tier B), on the same flush loop
      // and surviving the creep verdict for the same reason. SPEC-0085
      // (01.3-06): this file is a raw pass-through, so what it stores is the
      // WIRE shape the parser wrote — a `ref` per slot, and the static half
      // (`cooldownLength: 0` on the item, `playerOwnerId: null` on the
      // ability) lives on `itemStateDescriptors` instead. The re-join into
      // the old ten-name slot shape happens at the READ edge
      // (`readDerivedPlayback.ts`), not here.
      itemStates: [
        {
          timeSeconds: 901,
          heroId: 8,
          slots: [
            {
              ref: 0,
              cooldown: 52.6,
              frozenCooldown: false,
              indefiniteCooldown: false,
            },
            {
              ref: 1,
              cooldown: 0,
              frozenCooldown: false,
              indefiniteCooldown: false,
            },
          ],
        },
      ],
      itemStateDescriptors: [
        {
          ref: 0,
          heroId: 8,
          kind: "item",
          slot: 15,
          className: "CDOTA_Item_TeleportScroll",
          level: 1,
          manaCost: 75,
          cooldownLength: 0,
          playerOwnerId: 16,
        },
        {
          ref: 1,
          heroId: 8,
          kind: "ability",
          slot: 0,
          className: "CDOTA_Ability_Pudge_Dismember",
          level: 2,
          manaCost: 150,
          cooldownLength: 30,
          playerOwnerId: null,
        },
      ],
      // SPEC-0086 Task 2 (01.3-09). Emitted from the SAME position flush
      // loop as `resourceSamples`/`itemStates` above, so it survives the
      // withheld-creep-stream verdict on the same terms.
      ownedUnitSamples: [],
      // SPEC-0086, D-13 part 1 (01.3-08). The eleven read-floor streams
      // survive the same withheld-creep-stream verdict on the same terms
      // as every stream above: whether a creep KILLER could be attributed
      // says nothing about who healed, cast, or bought back.
      heals: [],
      abilityCasts: [],
      abilityTriggers: [],
      criticalDamage: [],
      playerStats: [],
      teamBuildingKills: [],
      killStreaks: [],
      multiKills: [],
      buybacks: [],
      firstBloods: [],
      gameStates: [],
      matchMetadataPlayers: [],
      gameEvents: [],
      creepDeathsUnavailable: "npc_dota_lone_druid_bear1",
    });
  });

  it("reports a non-zero exit with the parser's own stderr", async () => {
    const parser = parserWith(() => {
      const child = new FakeParserProcess();
      queueMicrotask(() => {
        child.stderr.emit("data", "replay-parser: manta: not a demo file");
        child.emit("close", 1);
      });
      return child as unknown as ReturnType<SpawnParser>;
    });

    await expect(
      parser.parse("/data/replays/8925566573.dem.bz2"),
    ).rejects.toThrow("not a demo file");
  });

  // Task 1/4 (01.3-10, D-10). observeCensus is the fold's seam: undefined
  // means byte-for-byte the same behaviour as before this parameter
  // existed; supplied means the flag is passed, the file is read, and the
  // callback receives it — but the returned payload never carries a census
  // key, because putDerived would silently bank an OBJECT under an
  // unregistered key with nothing failing.
  describe("observeCensus", () => {
    it("does not pass --census-out when no callback is supplied", async () => {
      await writeStreams('{"timeSeconds":0,"heroId":8,"x":1,"y":2}\n', "");
      let capturedArgs: string[] = [];
      const parser = createGoReplayParser(
        "/services/replay-parser",
        () => join(outDir, "positions.jsonl"),
        () => {},
        (moduleDir, args) => {
          capturedArgs = args;
          const child = new FakeParserProcess();
          queueMicrotask(() => child.succeed("owned-units: []\n"));
          return child as unknown as ReturnType<SpawnParser>;
        },
        // observeCensus deliberately omitted
      );

      await parser.parse("/data/replays/8925566573.dem.bz2");

      expect(capturedArgs).not.toContain("--census-out");
    });

    it("passes --census-out, hands the callback the parsed document, and never puts census on the returned payload", async () => {
      await writeStreams('{"timeSeconds":0,"heroId":8,"x":1,"y":2}\n', "");
      const censusDoc = {
        source: {
          replay: "8925566573.dem.bz2",
          container: "bzip2",
          gameBuild: 6869,
        },
        declared: { manta: "v1.5.0", types: [], fields: [] },
        combatLog: {},
      };
      let capturedArgs: string[] = [];
      const observed: { census: unknown; demPath: string }[] = [];
      const parser = createGoReplayParser(
        "/services/replay-parser",
        () => join(outDir, "positions.jsonl"),
        () => {},
        (moduleDir, args) => {
          capturedArgs = args;
          const child = new FakeParserProcess();
          queueMicrotask(async () => {
            // The real parser writes the census file itself; the fake
            // stands in for that write before signalling success.
            await writeFile(
              join(outDir, "positions.jsonl.census"),
              JSON.stringify(censusDoc),
              "utf8",
            );
            child.succeed("owned-units: []\n");
          });
          return child as unknown as ReturnType<SpawnParser>;
        },
        (census, demPath) => {
          observed.push({ census, demPath });
        },
      );

      const derived = await parser.parse("/data/replays/8925566573.dem.bz2");

      expect(capturedArgs).toContain("--census-out");
      expect(observed).toHaveLength(1);
      expect(observed[0]?.census).toEqual(censusDoc);
      expect(observed[0]?.demPath).toBe("/data/replays/8925566573.dem.bz2");
      // The returned payload's key set is exactly what it was before this
      // parameter existed — no "census" key anywhere on it.
      expect(Object.keys(derived as Record<string, unknown>)).not.toContain(
        "census",
      );
    });

    // Task 1 (01.4-07). The regression this plan exists to prevent: 01.4-03
    // measured a throwing observer (the entity inventory's 6 MB byte bound)
    // discard two fully-downloaded, fully-parsed replays because the throw
    // propagated out of parse() before putDerived was ever reached.
    it("logs and swallows a throwing observer — parse() resolves with the byte-for-byte unchanged payload", async () => {
      await writeStreams('{"timeSeconds":0,"heroId":8,"x":1,"y":2}\n', "");
      const censusDoc = {
        source: {
          replay: "8925566573.dem.bz2",
          container: "bzip2",
          gameBuild: 6869,
        },
        declared: { manta: "v1.5.0", types: [], fields: [] },
        combatLog: {},
      };
      const logs: string[] = [];
      const haltMessage =
        "HALT: docs/generated/replay-inventory-entities.json would be " +
        "6,977,464 bytes, over the 6,291,456-byte bound. Two levers, not " +
        "taken by this run: narrow signatureScope further, or lower " +
        "censusValueSetCap. Not written.";
      const parser = createGoReplayParser(
        "/services/replay-parser",
        () => join(outDir, "positions.jsonl"),
        (message) => logs.push(message),
        () => {
          const child = new FakeParserProcess();
          queueMicrotask(async () => {
            // The real parser writes the census file itself, exactly as in
            // the passing-observer case above — the failure this test pins
            // happens strictly AFTER a good census file exists.
            await writeFile(
              join(outDir, "positions.jsonl.census"),
              JSON.stringify(censusDoc),
              "utf8",
            );
            child.succeed("owned-units: []\n");
          });
          return child as unknown as ReturnType<SpawnParser>;
        },
        () => {
          throw new Error(haltMessage);
        },
      );

      // (1) parse() RESOLVES rather than rejecting.
      const derived = await parser.parse("/data/replays/8925566573.dem.bz2");

      // (2) the payload is byte-for-byte what the undefined-observer path
      // produces on the SAME fixture (the "does not kill a parse that
      // finishes in time" case above) — the guard drops nothing.
      expect(derived).toEqual({
        positions: [{ timeSeconds: 0, heroId: 8, x: 1, y: 2 }],
        ownedUnits: [],
        heroDeaths: [],
        itemPurchases: [],
        itemUses: [],
        damage: [],
        modifiers: [],
        playerRanks: [],
        goldLostSteps: [],
        resourceSamples: [],
        itemStates: [],
        itemStateDescriptors: [],
        ownedUnitSamples: [],
        heals: [],
        abilityCasts: [],
        abilityTriggers: [],
        criticalDamage: [],
        playerStats: [],
        teamBuildingKills: [],
        killStreaks: [],
        multiKills: [],
        buybacks: [],
        firstBloods: [],
        gameStates: [],
        matchMetadataPlayers: [],
        gameEvents: [],
        creepDeaths: [],
      });

      // (3) the failure was logged — the match/dem named, "banked anyway"
      // stated, and the original HALT text (its own two named levers)
      // carried through verbatim so the guidance still reaches the operator.
      expect(logs).toHaveLength(1);
      expect(logs[0]).toContain("/data/replays/8925566573.dem.bz2");
      expect(logs[0]).toContain("banked anyway");
      expect(logs[0]).toContain(haltMessage);
    });
  });
});

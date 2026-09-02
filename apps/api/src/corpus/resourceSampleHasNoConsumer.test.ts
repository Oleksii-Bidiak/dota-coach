import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * **Nothing reads EITHER per-second entity-state stream** — the hero-resource
 * stream (Phase 1.1 Tier A) or the possession stream (Tier B). One file, two
 * streams since 2026-08-22, because the pin has one meaning and duplicating it
 * would let the two copies drift apart.
 *
 * Their standings differ, and neither reaches «a consumer may read this»:
 *
 * - **Tier A.** `m_iHealth`/`m_iMaxHealth` are now VERIFIED (SPEC-0080 §B,
 *   88.0 pp of placebo separation) and `m_flMana` is a banked CORPSE for the
 *   referee job (B4, 64.8% against a 0.75 bar). A stream half of whose keys
 *   failed their referee is not one a detector may reach for.
 * - **Tier B.** The JOIN carries a verdict; what the fields are WORTH does not,
 *   and §C of the same spec holds the pre-registered fire-rate bar that would
 *   decide it. Worse for the ability half: its ownership claim has NO
 *   falsifier — 0 of 170 `CDOTA_Ability_*` classes carry an owner property —
 *   and is banked as UNFALSIFIED rather than verified.
 *
 * That ordering is Criterion 3 of this phase, and it exists because this repo
 * has twice read a field as the thing its name suggested and been wrong:
 * `value` on a death entry is not gold (1.1% agreement), and `is_target_hero`
 * reads false on a purchase whose target IS the buying hero.
 *
 * **What this pin forbids:** an HTTP ROUTE, a SERVICE, or an ANALYZER reading
 * the banked stream.
 *
 * **What it does NOT forbid, and this half matters as much:** the episode-fact
 * extraction in `apps/api/src/corpus/` reading it. That is Plan 05's job and it
 * is inside the measurement boundary, not past it. Nor does this pin expire on
 * a date — it is retired by a verdict landing in `docs/DATA-VERDICTS.md` and
 * this file being deleted in the same commit, deliberately, by someone who has
 * read the number.
 *
 * The check is on IMPORTS and source substrings rather than on counters — the
 * SPEC-0037 way, copied from `goldLostHasNoConsumer.test.ts` and
 * `playerRankHasNoConsumer.test.ts`. A counter would say the stream is unused
 * today; a name nobody can reach says it stays that way, however the call would
 * be spelled.
 *
 * **SPEC-0086, D-13 part 1 (01.3-08). The eleven read-floor streams join the
 * same pin, in the same file, for the same reason.** They are banked with a
 * written question per field (D-16) and NO consumer: `Visible: NO` is
 * declared in advance for this phase (ROADMAP), and the named consumers —
 * the healing matrix, microcontrol, the damage/mitigation matrix — are
 * deferred by `01.3-CONTEXT.md` until the inventory is complete. Retirement
 * here is the same as above: a verdict in `docs/DATA-VERDICTS.md` and the
 * matching row deleted from `STREAMS` in the same commit, never a date.
 */

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../../..");

/**
 * Each stream as its reader and the payload key it returns rows out of. Both
 * are scanned by the SAME assertions below, so a stream added here is covered
 * everywhere at once and cannot be half-pinned.
 */
const STREAMS = [
  {
    name: "hero-resource stream (Tier A)",
    reader: "readDerivedResourceSamples",
    payloadKey: "resourceSamples",
  },
  {
    name: "possession stream (Tier B)",
    reader: "readDerivedItemStates",
    payloadKey: "itemStates",
  },
  // SPEC-0086, D-13 part 1 (01.3-08). The eleven read-floor streams.
  {
    name: "heal stream",
    reader: "readDerivedHeals",
    payloadKey: "heals",
  },
  {
    name: "ability-cast stream",
    reader: "readDerivedAbilityCasts",
    payloadKey: "abilityCasts",
  },
  {
    name: "ability-trigger stream",
    reader: "readDerivedAbilityTriggers",
    payloadKey: "abilityTriggers",
  },
  {
    name: "critical-damage stream",
    reader: "readDerivedCriticalDamage",
    payloadKey: "criticalDamage",
  },
  {
    name: "player-stats stream",
    reader: "readDerivedPlayerStats",
    payloadKey: "playerStats",
  },
  {
    name: "team-building-kill stream",
    reader: "readDerivedTeamBuildingKills",
    payloadKey: "teamBuildingKills",
  },
  {
    name: "kill-streak stream",
    reader: "readDerivedKillStreaks",
    payloadKey: "killStreaks",
  },
  {
    name: "multikill stream",
    reader: "readDerivedMultiKills",
    payloadKey: "multiKills",
  },
  {
    name: "buyback stream",
    reader: "readDerivedBuybacks",
    payloadKey: "buybacks",
  },
  {
    name: "first-blood stream",
    reader: "readDerivedFirstBloods",
    payloadKey: "firstBloods",
  },
  {
    name: "game-state stream",
    reader: "readDerivedGameStates",
    payloadKey: "gameStates",
  },
  // Phase 1.5, 01.5-04 (D-02). The dynamic game-events key bag — unlike
  // matchMetadataPlayers beside it in readParsedReplay's composition, this
  // stream has no named consumer yet: no name in this layer has a referee
  // (docs/REPLAY-FIELD-BARS.md § "The game-events bar"), the identical
  // "banked with a written question per field and NO consumer" posture the
  // eleven read-floor streams above carry.
  {
    name: "game-events stream",
    reader: "readDerivedGameEvents",
    payloadKey: "gameEvents",
  },
] as const;

function sourcesIn(
  dir: string,
  extension = ".ts",
): { file: string; source: string }[] {
  return readdirSync(dir)
    .filter((file) => file.endsWith(extension) && !file.endsWith(".test.ts"))
    .map((file) => ({
      file,
      source: readFileSync(join(dir, file), "utf8"),
    }));
}

describe.each(STREAMS)("the $name", ({ reader, payloadKey }) => {
  it("is not read by any HTTP route or service", () => {
    const offenders = [
      join(repoRoot, "apps/api/src/routes"),
      join(repoRoot, "apps/api/src/services"),
    ].flatMap((dir) =>
      sourcesIn(dir)
        .filter(({ source }) => source.includes(reader))
        .map(({ file }) => `${dir}/${file} reads ${reader}`),
    );

    expect(offenders).toEqual([]);
  });

  it("is not read by any analyzer", () => {
    // `packages/core` DECLARES the type (`domain/replayDerived.ts`), which is
    // not a consumer — the analysis directory is where a detector would be
    // written, and that is what this scans.
    const offenders = sourcesIn(join(repoRoot, "packages/core/src/analysis"))
      .filter(({ source }) => source.includes(payloadKey))
      .map(({ file }) => `analysis/${file} reads ${payloadKey}`);

    expect(offenders).toEqual([]);
  });

  it("is read by its own read edge — otherwise this pin proves nothing", () => {
    // The anti-vacuity half, and it is not decoration: both assertions above
    // pass trivially against a misspelled needle or a renamed directory. This
    // is the one place the SAME two strings must be FOUND, so a rename that
    // makes the pin vacuous fails here instead of passing everywhere.
    //
    // It points at the read edge rather than at a probe, which is where its
    // siblings point: this stream has no probe yet, because it has not been
    // measured yet. That is the whole reason the pin exists. When Plan 03's
    // probe lands, this assertion is the right place to add it.
    const readEdge = readFileSync(
      join(repoRoot, "apps/api/src/corpus/readDerivedPlayback.ts"),
      "utf8",
    );

    expect(readEdge).toContain(reader);
    expect(readEdge).toContain(payloadKey);
    expect(
      sourcesIn(join(repoRoot, "apps/api/src/routes")).length,
    ).toBeGreaterThan(5);
    expect(
      sourcesIn(join(repoRoot, "apps/api/src/services")).length,
    ).toBeGreaterThan(5);
    expect(
      sourcesIn(join(repoRoot, "packages/core/src/analysis")).length,
    ).toBeGreaterThan(5);
  });
});

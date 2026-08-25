import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  mergeMessageObservation,
  renderMessageInventory,
  type CensusDocument,
  type InventoryAcknowledgement,
  type MessageInventory,
} from "../corpus/inventoryMerge";

/**
 * The TypeScript half of layer 3's own contract (Task 2, 01.3-12) — reads
 * the COMMITTED `docs/generated/replay-inventory-messages.json` and asserts
 * the structural invariants Task 2's own verify gate checked at generation
 * time, PINNED so an edit that loses a message anywhere in the chain fails
 * here rather than only on the day it shipped. The D-02 accumulation
 * property (a synthetic prior-build entry survives a merge unchanged) is
 * tested separately below, against `mergeMessageObservation` directly.
 */

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "../../../..");
const artifactPath = join(
  repoRoot,
  "docs/generated/replay-inventory-messages.json",
);

function loadArtifact(): MessageInventory {
  return JSON.parse(readFileSync(artifactPath, "utf8")) as MessageInventory;
}

describe("replay-inventory-messages.json — structural invariants", () => {
  it("holds exactly 282 callback rows over 281 distinct message types, no NUL byte", () => {
    const raw = readFileSync(artifactPath);
    expect(raw.indexOf(0)).toBe(-1);
    const artifact = loadArtifact();
    const rows = Object.values(artifact.messages);
    expect(rows.length).toBe(282);
    const messageTypes = new Set(rows.map((row) => row.message));
    expect(messageTypes.size).toBe(281);
  });

  it("carries declared/family/domain/read on every row, family summing to the row count", () => {
    const artifact = loadArtifact();
    const rows = Object.values(artifact.messages);
    const byFamily: Record<string, number> = {};
    let domain = 0;
    let engine = 0;
    let declaredFieldTotal = 0;
    for (const row of rows) {
      expect(row.message).toBeTruthy();
      expect(row.enum).toBeTruthy();
      expect(row.family).toBeTruthy();
      expect(typeof row.domain).toBe("boolean");
      expect(typeof row.read).toBe("boolean");
      expect(typeof row.declared).toBe("object");
      byFamily[row.family] = (byFamily[row.family] ?? 0) + 1;
      if (row.domain) {
        domain += 1;
      } else {
        engine += 1;
      }
      declaredFieldTotal += Object.keys(row.declared).length;
    }
    const sum = Object.values(byFamily).reduce((a, b) => a + b, 0);
    expect(sum).toBe(rows.length);
    expect(domain + engine).toBe(rows.length);
    expect(domain).toBeGreaterThan(0);
    expect(engine).toBeGreaterThan(0);
    // The seven manta v1.5.0 families, exactly — an eighth would mean the
    // generator absorbed an unrecognised enum instead of halting on it.
    expect(Object.keys(byFamily).sort()).toEqual(
      [
        "EBaseEntityMessages",
        "EBaseGameEvents",
        "EBaseUserMessages",
        "EDemoCommands",
        "EDotaUserMessages",
        "NET_Messages",
        "SVC_Messages",
      ].sort(),
    );
    expect(declaredFieldTotal).toBeGreaterThan(0);
  });

  it("reports rows with observations, rows without, and the total declared field count", () => {
    const artifact = loadArtifact();
    const rows = Object.values(artifact.messages);
    const withObservations = rows.filter((row) => row.observed !== null).length;
    const withoutObservations = rows.length - withObservations;
    expect(withObservations).toBeGreaterThan(0);
    expect(withoutObservations).toBeGreaterThanOrEqual(0);
    expect(withObservations + withoutObservations).toBe(282);
  });

  it("reports exactly the two callbacks our own source registers as read", () => {
    const artifact = loadArtifact();
    const readCallbacks = Object.entries(artifact.messages)
      .filter(([, row]) => row.read)
      .map(([callback]) => callback)
      .sort();
    expect(readCallbacks).toEqual([
      "OnCMsgDOTACombatLogEntry",
      "OnCSVCMsg_CreateStringTable",
    ]);
  });

  it("carries the gameEvents mechanism as a sibling section, never folded into the 282", () => {
    const artifact = loadArtifact();
    const ge = artifact.gameEvents;
    expect(ge).toBeDefined();
    expect(ge.declared.note.toLowerCase()).toContain("runtime");
    expect(JSON.stringify(ge)).toContain("CMsgSource1LegacyGameEventList");
    expect(ge.read).toEqual([]);
    expect(Object.keys(ge.declared.events).length).toBeGreaterThan(0);
    expect(Object.keys(ge.observed).length).toBeGreaterThan(0);
  });

  it("stays under the 2 MB budget", () => {
    const raw = readFileSync(artifactPath);
    expect(raw.byteLength).toBeLessThan(2 * 1024 * 1024);
  });
});

describe("mergeMessageObservation — D-02 accumulation", () => {
  /** A minimal but valid layer-3 census, mirroring the real document's shape. */
  function census(overrides: Partial<CensusDocument> = {}): CensusDocument {
    return {
      source: {
        replay: "synthetic-replay.dem.bz2",
        container: "bzip2",
        gameBuild: 7000,
      },
      declared: { manta: "v1.5.0", types: [], fields: [] },
      combatLog: {},
      messages: {
        manta: "v1.5.0",
        callbacks: {
          OnCDemoStop: {
            message: "CDemoStop",
            enum: "EDemoCommands_DEM_Stop",
            family: "EDemoCommands",
            domain: false,
            read: false,
            declared: { arbitrary: { kind: "int32", cardinality: "optional" } },
            occurrences: 3,
            fields: { arbitrary: { setOn: 3, sample: "1" } },
          },
        },
        gameEvents: {
          declared: {
            note: "declared AT RUNTIME by this replay's own descriptor table",
            events: {
              dota_chase_hero: {
                eventId: 1,
                keys: [{ name: "hero", wireType: 4 }],
              },
            },
          },
          observed: { dota_chase_hero: 5 },
          read: [],
        },
      },
      ...overrides,
    };
  }

  it("a synthetic prior-build entry survives a merge with its counts unchanged", () => {
    // Seed a PRIOR build (6869 — the probe replay's own build) directly into
    // the accumulated shape, as if it had been merged by an earlier run.
    const priorBuild = {
      replays: [
        {
          replay: "prior-replay.dem.bz2",
          gameBuild: 6869,
          mergedAt: "2026-08-20",
        },
      ],
      manta: "v1.5.0",
      gameEventsRead: [],
      callbacks: {
        OnCDemoStop: {
          message: "CDemoStop",
          enum: "EDemoCommands_DEM_Stop",
          family: "EDemoCommands",
          domain: false,
          read: false,
          declared: { arbitrary: { kind: "int32", cardinality: "optional" } },
          byBuild: [
            {
              build: 6869,
              replays: 1,
              occurrences: 10,
              firstSeen: "2026-08-20",
              lastSeen: "2026-08-20",
            },
          ],
          fields: { arbitrary: { setOn: 10, sample: "0" } },
        },
      },
      gameEvents: {
        dota_chase_hero: {
          eventId: 1,
          keys: [{ name: "hero", wireType: 4 }],
          byBuild: [
            {
              build: 6869,
              replays: 1,
              fires: 40,
              firstSeen: "2026-08-20",
              lastSeen: "2026-08-20",
            },
          ],
        },
      },
    };

    const { merged, alreadyMerged } = mergeMessageObservation({
      previous: priorBuild,
      census: census(),
      observedOn: "2026-08-25",
    });

    expect(alreadyMerged).toBe(false);

    // The PRIOR build-6869 row survives untouched, beside the newly
    // observed build 7000 — this is D-02's whole point.
    const priorRow = merged.callbacks.OnCDemoStop?.byBuild.find(
      (row) => row.build === 6869,
    );
    expect(priorRow).toBeDefined();
    expect(priorRow?.occurrences).toBe(10);
    expect(priorRow?.replays).toBe(1);

    const newRow = merged.callbacks.OnCDemoStop?.byBuild.find(
      (row) => row.build === 7000,
    );
    expect(newRow).toBeDefined();
    expect(newRow?.occurrences).toBe(3);

    // Same property, for the game-event side.
    const priorEventRow = merged.gameEvents.dota_chase_hero?.byBuild.find(
      (row) => row.build === 6869,
    );
    expect(priorEventRow).toBeDefined();
    expect(priorEventRow?.fires).toBe(40);
    const newEventRow = merged.gameEvents.dota_chase_hero?.byBuild.find(
      (row) => row.build === 7000,
    );
    expect(newEventRow?.fires).toBe(5);
  });

  it("is idempotent by replay identity — merging the same replay twice is a no-op", () => {
    const first = mergeMessageObservation({
      previous: undefined,
      census: census(),
      observedOn: "2026-08-25",
    });
    const second = mergeMessageObservation({
      previous: first.merged,
      census: census(),
      observedOn: "2026-08-25",
    });
    expect(second.alreadyMerged).toBe(true);
    expect(second.merged).toEqual(first.merged);
  });

  it("refuses a census with no messages section", () => {
    const withoutMessages: CensusDocument = census();
    delete withoutMessages.messages;
    expect(() =>
      mergeMessageObservation({
        previous: undefined,
        census: withoutMessages,
        observedOn: "2026-08-25",
      }),
    ).toThrow(/messages is missing/);
  });

  it("refuses a census with gameBuild 0", () => {
    expect(() =>
      mergeMessageObservation({
        previous: undefined,
        census: census({
          source: { replay: "x.dem.bz2", container: "bzip2", gameBuild: 0 },
        }),
        observedOn: "2026-08-25",
      }),
    ).toThrow(/refusing to merge/);
  });

  it("renderMessageInventory carries D-09's acknowledgements through unchanged (Task 2, 01.3-13)", () => {
    const { merged } = mergeMessageObservation({
      previous: undefined,
      census: census(),
      observedOn: "2026-08-25",
    });
    const withoutAcks = renderMessageInventory({
      accumulated: merged,
      generatedOn: "2026-08-25",
    });
    expect(withoutAcks.acknowledgements).toEqual([]);

    const ack: InventoryAcknowledgement = {
      build: 7000,
      layer: "messages",
      appeared: ["OnCDOTAUserMsg_ChatMessage"],
      disappeared: [],
      signatureRows: [],
      date: "2026-08-25",
      reason: "callback observed for the first time, expected",
    };
    const withAcks = renderMessageInventory({
      accumulated: merged,
      generatedOn: "2026-08-25",
      acknowledgements: [ack],
    });
    expect(withAcks.acknowledgements).toEqual([ack]);
  });
});

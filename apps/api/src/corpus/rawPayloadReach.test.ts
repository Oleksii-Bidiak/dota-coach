/**
 * SC3's discriminating pin (`01.7-07` Task 1). The founder's own standing
 * requirement is not a formality: verify against the RAW payload, never
 * against a parsed/validated object, because zod STRIPS unknown keys and
 * nothing on the replay path carries `passthrough()`/`.strict()`/`catchall`.
 *
 * The load-bearing assertion is the SECOND one — a single payload run
 * through BOTH halves at once. A test that only asserts the audit half sees
 * a key proves nothing about stripping; the pair is what makes the claim
 * checkable.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { readDerivedDamage } from "./readDerivedPlayback";
import { AUDIT_PATH_MODULES, discoverLeafNames } from "./rawPayloadReach";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");

describe("discoverLeafNames", () => {
  it("walks a nested raw object and returns every leaf key path", () => {
    const payload = {
      damage: [
        {
          timeSeconds: 12.5,
          attackerUnit: "npc_dota_hero_pudge",
          nested: { deeper: "value" },
        },
      ],
    };
    const names = discoverLeafNames(payload);
    expect(names).toContain("damage.0.timeSeconds");
    expect(names).toContain("damage.0.attackerUnit");
    expect(names).toContain("damage.0.nested.deeper");
  });

  it("treats an empty object/array as a terminal leaf rather than vanishing silently", () => {
    const names = discoverLeafNames({ modifiers: [], flags: {} });
    expect(names).toContain("modifiers");
    expect(names).toContain("flags");
  });
});

describe("SC3 — the audit reaches a raw key the mapped read silently drops", () => {
  it("discoverLeafNames sees BOTH the declared and undeclared key; readDerivedDamage (zod) sees only the declared one", () => {
    // One raw payload, one declared key (`attackerUnit`, part of
    // `readDerivedPlayback.ts`'s own damage schema) and one undeclared key
    // (`inflictorIsStolenAbility_NEVER_SCHEMA_DECLARED`, a name no schema on
    // the replay path has ever named).
    const rawDamageEntry = {
      timeSeconds: 120.5,
      clockSeconds: 90.5,
      attackerUnit: "npc_dota_hero_pudge",
      targetUnit: "npc_dota_hero_axe",
      attackerTeam: 2,
      targetTeam: 3,
      value: 50,
      health: 400,
      damageType: 1,
      damageCategory: 0,
      networth: 1200,
      lastHits: 3,
      damageSource: "meat_hook",
      targetSource: "meat_hook",
      // The undeclared key — present on the wire (hypothetically), never
      // named by `damageSchema` in `readDerivedPlayback.ts`.
      inflictorIsStolenAbility_NEVER_SCHEMA_DECLARED: true,
    };
    const raw = { damage: [rawDamageEntry] };

    // Half 1 — the audit reach. Both keys are visible: nothing here
    // declares a shape, so nothing here strips.
    const discovered = discoverLeafNames(raw);
    expect(discovered).toContain("damage.0.attackerUnit");
    expect(discovered).toContain(
      "damage.0.inflictorIsStolenAbility_NEVER_SCHEMA_DECLARED",
    );

    // Half 2 — the mapped read. `readDerivedDamage` runs `raw` through
    // `damageSchema.safeParse` internally — a closed `z.object()` with no
    // passthrough. The declared key survives; the undeclared one is gone,
    // silently, with no error and no trace.
    const mapped = readDerivedDamage(raw, 1);
    expect(mapped).toBeDefined();
    const mappedEntry = mapped?.[0] as unknown as Record<string, unknown>;
    expect(mappedEntry.attackerUnit).toBe("npc_dota_hero_pudge");
    expect(
      Object.prototype.hasOwnProperty.call(
        mappedEntry,
        "inflictorIsStolenAbility_NEVER_SCHEMA_DECLARED",
      ),
    ).toBe(false);
  });
});

describe("AUDIT_PATH_MODULES — SC3's invariant: a mapped read cannot discover an unread field by construction", () => {
  it("no audit-path module imports readDerivedPlayback", () => {
    expect(AUDIT_PATH_MODULES.length).toBeGreaterThan(0);
    const offenders: string[] = [];
    for (const relativePath of AUDIT_PATH_MODULES) {
      const absolutePath = join(repoRoot, relativePath);
      const source = readFileSync(absolutePath, "utf8");
      // Matches any import/require statement naming readDerivedPlayback,
      // regardless of the exact relative path used to reach it.
      if (/from\s+["'][^"']*readDerivedPlayback["']/.test(source)) {
        offenders.push(relativePath);
      }
    }
    expect(
      offenders,
      "an audit-path module imports readDerivedPlayback — the audit must " +
        "never run name discovery through a schema that silently strips " +
        "an unread field",
    ).toEqual([]);
  });
});

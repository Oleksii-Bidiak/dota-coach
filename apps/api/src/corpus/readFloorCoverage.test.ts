import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * SPEC-0086, D-13 part 1 (01.3-08). The load-bearing pin for the read floor:
 * `docs/generated/replay-schema.json` is the INVENTORY (what the replay
 * carries), `services/replay-parser/contract.json` is what WE READ, and this
 * test is the only thing in the repo that compares them field for field, for
 * the eleven observed-but-unread combat-log types this plan closes.
 *
 * Two failure modes, both load-bearing:
 *
 * - A dump field with no `contract.json` entry — a field the wire carries
 *   that nothing in this parser reads, the exact gap this plan exists to
 *   close.
 * - A field the wire sets on only a SUBSET of a type's entries sitting on
 *   the `required` side of the contract — the plain/pointer split
 *   `damage.go`'s header states, applied here as an assertion rather than
 *   trusted as a comment: a subset field on `required` would collapse an
 *   explicit `false`/`0` and «the wire said nothing» into the same reading.
 */

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");

interface DumpField {
  setOn: number;
  sample: string;
}
interface DumpType {
  entries: number;
  fields: Record<string, DumpField>;
}
interface Dump {
  combatLog: Record<string, DumpType>;
}

interface StreamContract {
  goType: string;
  required: string[];
  optional: string[];
  questions: Record<string, string>;
}
interface ParserContract {
  streams: Record<string, StreamContract>;
}

const dump = JSON.parse(
  readFileSync(join(repoRoot, "docs/generated/replay-schema.json"), "utf8"),
) as Dump;
const contract = JSON.parse(
  readFileSync(join(repoRoot, "services/replay-parser/contract.json"), "utf8"),
) as ParserContract;

/** `DOTA_COMBATLOG_<TYPE>` -> the `contract.json` stream name it maps to. */
const ELEVEN: Record<string, string> = {
  HEAL: "heal",
  ABILITY: "abilityCast",
  ABILITY_TRIGGER: "abilityTrigger",
  CRITICAL_DAMAGE: "criticalDamage",
  PLAYERSTATS: "playerStats",
  TEAM_BUILDING_KILL: "teamBuildingKill",
  KILLSTREAK: "killStreak",
  MULTIKILL: "multiKill",
  BUYBACK: "buyback",
  FIRST_BLOOD: "firstBlood",
  GAME_STATE: "gameState",
};

/**
 * Fields whose contract name is NOT the generic snake-to-camel conversion of
 * the wire name — declared explicitly rather than left to a heuristic, so a
 * field this map does not cover falls through to the generic rule below
 * rather than being silently skipped.
 */
const RENAME_MAP: Record<string, string> = {
  attacker_name: "attackerUnit",
  target_name: "targetUnit",
  damage_source_name: "damageSource",
  target_source_name: "targetSource",
  inflictor_name: "inflictor",
  // The fog pair — damage.go's own established rename (`VisibleToRadiant`/
  // `VisibleToDire`, "visible to X" rather than a literal "is visible X"),
  // which combatlogfloor.go's eleven follow for consistency across every
  // stream that carries the pair.
  is_visible_radiant: "visibleToRadiant",
  is_visible_dire: "visibleToDire",
};

/**
 * The three wire fields carried otherwise, with the reason each is excluded
 * from the per-field comparison below — declared here rather than assumed,
 * so a fourth field nobody named this way fails loudly instead of being
 * silently treated as "carried otherwise" too.
 */
const CARRIED_OTHERWISE: Record<string, string> = {
  type: "the branch discriminator — never a struct field",
  timestamp: "becomes timeSeconds via resolveFloorEvents",
  timestamp_raw:
    "measured identical to timestamp on every entry of every one of the eleven",
};

/**
 * Fields the dump now OBSERVES that this comparison must not treat as a
 * read-floor gap (Task 2, 01.3-10). `assist_players` became visible in
 * `docs/generated/replay-schema.json` only because the census collector's
 * pointer-only field loop gained a slice branch — it is a fact about the
 * INVENTORY becoming honest, not a new field this parser was ever asked to
 * bank into `heal`/`firstBlood`/etc. Banking it would need its own D-16
 * question named first; this plan (01.3-10) deliberately writes none, so
 * the field stays excluded from THIS per-stream-struct comparison until a
 * future plan decides to bank it.
 */
const OBSERVED_BUT_NOT_READ_FLOOR_SCOPE: Record<string, string> = {
  assist_players:
    "newly OBSERVABLE (01.3-10 Task 2 fixed the census collector's " +
    "pointer-only blind spot on this one repeated field), not newly BANKED " +
    "— no read-floor struct claims it, and none should without its own " +
    "D-16 question",
};

/** snake_case -> camelCase, the generic rule every non-renamed field takes. */
function snakeToCamel(field: string): string {
  return field.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
}

/** `RENAME_MAP` first, the generic conversion otherwise — never a skip. */
function resolveContractName(wireField: string): string {
  return RENAME_MAP[wireField] ?? snakeToCamel(wireField);
}

describe("the read floor — dump vs contract, field for field", () => {
  for (const [type, streamName] of Object.entries(ELEVEN)) {
    describe(`DOTA_COMBATLOG_${type} -> ${streamName}`, () => {
      const dumpType = dump.combatLog[`DOTA_COMBATLOG_${type}`];
      const stream = contract.streams[streamName];

      it("is present in both the dump and the contract", () => {
        expect(dumpType, `the dump records no ${type}`).toBeDefined();
        expect(
          stream,
          `the contract has no stream ${streamName}`,
        ).toBeDefined();
      });

      // Guarded rather than an early return: a describe() callback is not a
      // loop body, so the rest of this block only runs when both halves
      // exist — the "is present" assertion above still fails loudly on its
      // own when one is missing.
      if (dumpType !== undefined && stream !== undefined) {
        const allContractFields = new Set([
          ...stream.required,
          ...stream.optional,
        ]);

        for (const [wireField, info] of Object.entries(dumpType.fields)) {
          if (wireField in CARRIED_OTHERWISE) {
            it(`${wireField} is carried otherwise (${CARRIED_OTHERWISE[wireField]})`, () => {
              expect(CARRIED_OTHERWISE[wireField]).toBeTruthy();
            });
            continue;
          }

          if (wireField in OBSERVED_BUT_NOT_READ_FLOOR_SCOPE) {
            it(`${wireField} is out of this comparison's scope (${OBSERVED_BUT_NOT_READ_FLOOR_SCOPE[wireField]})`, () => {
              expect(OBSERVED_BUT_NOT_READ_FLOOR_SCOPE[wireField]).toBeTruthy();
            });
            continue;
          }

          const resolved = resolveContractName(wireField);

          it(`${wireField} -> ${resolved} has a contract.json entry`, () => {
            expect(
              allContractFields.has(resolved),
              `${type}.${wireField} resolves to "${resolved}", which contract.json's ` +
                `${streamName} stream names in neither required nor optional`,
            ).toBe(true);
          });

          // The plain/pointer split, asserted rather than trusted: a field
          // the wire sets on a SUBSET of this type's entries must sit on
          // the OPTIONAL side, so an explicit false/0 stays distinguishable
          // from absence. A field set on every entry may legitimately be
          // optional too (every boolean carries `omitempty` regardless of
          // the split — damage.go's own convention), so only this one
          // direction is asserted.
          if (info.setOn < dumpType.entries) {
            it(`${wireField} -> ${resolved} is optional (set on ${info.setOn}/${dumpType.entries} entries)`, () => {
              expect(
                stream.optional.includes(resolved),
                `${type}.${wireField} is set on only ${info.setOn}/${dumpType.entries} ` +
                  `entries but "${resolved}" sits on the required side — an explicit ` +
                  `false/0 would collapse into absence`,
              ).toBe(true);
            });
          }
        }
      }
    });
  }

  it("covers all eleven read-floor types", () => {
    expect(Object.keys(ELEVEN)).toHaveLength(11);
  });
});

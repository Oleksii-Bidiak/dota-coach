import type { MechanicFacts } from "@dotacoach/core";
import { z } from "zod";

import { DotaClientError } from "../errors";

/**
 * Valve's own public datafeed — the one that powers dota2.com.
 *
 * This is a THIRD vendor alongside STRATZ and OpenDota, and the same rules
 * apply: server-side only, typed at the boundary, mapped to core types before
 * anything downstream sees it. Two differences worth stating, because they are
 * easy to mis-assume:
 *
 * - It needs no key and is **not** under `STRATZ_DAILY_CALL_BUDGET`. Calls here
 *   are free, which is why SPEC-0020 can afford a per-hero sweep.
 * - The human-readable pages (`dota2.com/hero/…`, `/patches/…`) are JavaScript
 *   shells with no content. Only these `datafeed` endpoints carry data.
 *
 * Every shape below was read from the live feed by `pnpm probe:valve-feed`, not
 * recalled. Re-run that probe before changing a schema here.
 */

const BASE = "https://www.dota2.com/datafeed";
const MAX_ATTEMPTS = 3;

/** One released patch, newest last in the feed's own ordering. */
export interface PatchRelease {
  /** e.g. `7.41d`. */
  readonly number: string;
  readonly timestamp: number;
}

/** What one patch touched, reduced to what SPEC-0020 reads. */
export interface PatchNotes {
  readonly patch: string;
  readonly timestamp: number;
  /**
   * Every line of the general section, flattened. Carries no ids — and it is
   * where a whole system is announced dead ("Facets removed from the game").
   */
  readonly generalNotes: readonly string[];
  /** From `heroes[].abilities[].ability_id`. */
  readonly touchedAbilityIds: readonly number[];
  /** From the item section's `ability_id`, kept separate — the ranges overlap. */
  readonly touchedItemIds: readonly number[];
}

export interface ValveDatafeedClient {
  fetchPatchList(): Promise<PatchRelease[]>;
  fetchPatchNotes(version: string): Promise<PatchNotes>;
  fetchHeroIds(): Promise<number[]>;
  /** Item ids from the index. Mechanics need a `fetchItem` call each. */
  fetchItemIds(): Promise<number[]>;
  /** Every ability of one hero — the whole reason a per-hero sweep is cheap. */
  fetchHeroAbilities(heroId: number): Promise<MechanicFacts[]>;
  /** One item. `itemlist` is only an index and carries no mechanics. */
  fetchItem(itemId: number): Promise<MechanicFacts | undefined>;
}

export interface ValveTransport {
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

/**
 * `behavior`, `immunity` and `dispellable` come back as NUMBERS from the hero
 * feed and as STRINGS from the item feed. Same field, same meaning, two types —
 * coerced here so a comparison downstream never silently compares `2` to `"2"`.
 */
const numeric = z.union([z.number(), z.string()]).transform(Number);

const specialValueSchema = z.object({
  name: z.string(),
  values_float: z.array(z.number()),
});

/**
 * The seven fields SPEC-0047 adds are all `.optional()`, and the census
 * (`docs/VENDOR-INVENTORY.md` Part 1) is why: the cost arrays come back empty
 * on most items and there is no promise every row carries every key. They are
 * typed as the census observed them (`cooldowns: [15]`, `item_cost: 2250`)
 * rather than through `numeric` — only `behavior`/`immunity`/`dispellable`
 * were seen arriving as strings, so widening the rest would hide a shape
 * change instead of failing on it.
 */
const abilitySchema = z.object({
  id: z.number(),
  name: z.string(),
  name_loc: z.string().optional(),
  desc_loc: z.string(),
  behavior: numeric,
  immunity: numeric,
  dispellable: numeric,
  cooldowns: z.array(z.number()).optional(),
  mana_costs: z.array(z.number()).optional(),
  gold_costs: z.array(z.number()).optional(),
  health_costs: z.array(z.number()).optional(),
  item_cost: z.number().optional(),
  item_initial_charges: z.number().optional(),
  special_values: z.array(specialValueSchema),
});

type RawAbility = z.infer<typeof abilitySchema>;

const noteLineSchema = z.object({ note: z.string() });

const patchNotesSchema = z.object({
  patch_number: z.string(),
  patch_timestamp: z.number(),
  general_notes: z
    .array(z.object({ generic: z.array(noteLineSchema).optional() }))
    .optional(),
  heroes: z
    .array(
      z.object({
        abilities: z.array(z.object({ ability_id: z.number() })).optional(),
      }),
    )
    .optional(),
  items: z.array(z.object({ ability_id: z.number() })).optional(),
});

const patchListSchema = z.object({
  patches: z.array(
    z.object({ patch_number: z.string(), patch_timestamp: z.number() }),
  ),
});

function toFacts(ability: RawAbility): MechanicFacts {
  return {
    id: ability.id,
    name: ability.name,
    displayName: ability.name_loc,
    desc: ability.desc_loc,
    behavior: ability.behavior,
    immunity: ability.immunity,
    dispellable: ability.dispellable,
    cooldowns: ability.cooldowns,
    manaCosts: ability.mana_costs,
    goldCosts: ability.gold_costs,
    healthCosts: ability.health_costs,
    itemCost: ability.item_cost,
    itemInitialCharges: ability.item_initial_charges,
    specialValues: Object.fromEntries(
      ability.special_values.map((value) => [value.name, value.values_float]),
    ),
  };
}

/**
 * The `result.data` wrapper holds exactly one array, under a key that differs by
 * endpoint (`heroes` for hero data, `itemabilities` for items). Reading the sole
 * array is deliberate: hardcoding both names would be two more strings to get
 * wrong, and the zod schema below still rejects anything of the wrong shape.
 */
function soleArray(payload: unknown): unknown[] {
  const data = (payload as { result?: { data?: Record<string, unknown> } })
    ?.result?.data;
  if (data === undefined || data === null) return [];
  const found = Object.values(data).find((value) => Array.isArray(value));
  return Array.isArray(found) ? found : [];
}

export function createValveDatafeedClient(
  transport: ValveTransport = {},
): ValveDatafeedClient {
  const fetchImpl = transport.fetchImpl ?? fetch;
  const sleep =
    transport.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  async function getJson(path: string): Promise<unknown> {
    const url = `${BASE}/${path}`;
    for (let attempt = 1; ; attempt += 1) {
      const response = await fetchImpl(url, {
        headers: { accept: "application/json" },
      });
      if (response.status === 429 || response.status >= 500) {
        if (attempt >= MAX_ATTEMPTS) {
          throw new DotaClientError(
            response.status === 429 ? "RATE_LIMITED" : "VENDOR_ERROR",
            `Valve datafeed responded with HTTP ${response.status}`,
          );
        }
        await sleep(1000 * 2 ** (attempt - 1));
        continue;
      }
      if (!response.ok) {
        throw new DotaClientError(
          "VENDOR_ERROR",
          `Valve datafeed responded with HTTP ${response.status}`,
        );
      }
      return response.json();
    }
  }

  function parseAbilities(payload: unknown, label: string): MechanicFacts[] {
    const rows = soleArray(payload);
    const abilities = rows.flatMap((row) => {
      const nested = (row as { abilities?: unknown }).abilities;
      return Array.isArray(nested) ? nested : [row];
    });
    const parsed = z.array(abilitySchema).safeParse(abilities);
    if (!parsed.success) {
      throw new DotaClientError(
        "VENDOR_ERROR",
        `Valve datafeed ${label} did not match the expected shape`,
        parsed.error.issues[0]?.message,
      );
    }
    return parsed.data.map(toFacts);
  }

  return {
    async fetchPatchList() {
      const parsed = patchListSchema.safeParse(
        await getJson("patchnoteslist?language=english"),
      );
      if (!parsed.success) {
        throw new DotaClientError(
          "VENDOR_ERROR",
          "Valve patch list did not match the expected shape",
          parsed.error.issues[0]?.message,
        );
      }
      return parsed.data.patches.map((patch) => ({
        number: patch.patch_number,
        timestamp: patch.patch_timestamp,
      }));
    },

    async fetchPatchNotes(version) {
      const parsed = patchNotesSchema.safeParse(
        await getJson(
          `patchnotes?version=${encodeURIComponent(version)}&language=english`,
        ),
      );
      if (!parsed.success) {
        throw new DotaClientError(
          "VENDOR_ERROR",
          `Valve patch notes for ${version} did not match the expected shape`,
          parsed.error.issues[0]?.message,
        );
      }
      const body = parsed.data;
      return {
        patch: body.patch_number,
        timestamp: body.patch_timestamp,
        generalNotes: (body.general_notes ?? []).flatMap((section) =>
          (section.generic ?? []).map((line) => line.note),
        ),
        touchedAbilityIds: (body.heroes ?? []).flatMap((hero) =>
          (hero.abilities ?? []).map((ability) => ability.ability_id),
        ),
        // `ability_id: -1` marks a shop-wide note that belongs to no item.
        touchedItemIds: (body.items ?? [])
          .map((item) => item.ability_id)
          .filter((id) => id > 0),
      };
    },

    async fetchHeroIds() {
      const rows = soleArray(await getJson("herolist?language=english"));
      const parsed = z.array(z.object({ id: z.number() })).safeParse(rows);
      if (!parsed.success) {
        throw new DotaClientError(
          "VENDOR_ERROR",
          "Valve hero list did not match the expected shape",
          parsed.error.issues[0]?.message,
        );
      }
      return parsed.data.map((row) => row.id);
    },

    async fetchItemIds() {
      const rows = soleArray(await getJson("itemlist?language=english"));
      const parsed = z.array(z.object({ id: z.number() })).safeParse(rows);
      if (!parsed.success) {
        throw new DotaClientError(
          "VENDOR_ERROR",
          "Valve item list did not match the expected shape",
          parsed.error.issues[0]?.message,
        );
      }
      return parsed.data.map((row) => row.id);
    },

    async fetchHeroAbilities(heroId) {
      return parseAbilities(
        await getJson(`herodata?language=english&hero_id=${heroId}`),
        `hero ${heroId}`,
      );
    },

    async fetchItem(itemId) {
      const facts = parseAbilities(
        await getJson(`itemdata?language=english&item_id=${itemId}`),
        `item ${itemId}`,
      );
      return facts[0];
    },
  };
}

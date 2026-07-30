/**
 * `pnpm probe:valve-feed` — read the shape of Valve's public datafeed instead of
 * guessing it.
 *
 * Same discipline as `probe:stratz-stats`: four wrong type-name guesses in one
 * session (ADR-0014) is why probes exist here. This one prints the envelope and
 * the field names of every endpoint SPEC-0020 depends on, so the client is
 * written against what came back rather than what was remembered.
 *
 * ZERO vendor calls in the budgeted sense — Valve's datafeed is not STRATZ and
 * not OpenDota, needs no key, and is not under `STRATZ_DAILY_CALL_BUDGET`.
 */

// This probe imports nothing — it deliberately reads the raw feed rather than
// going through the typed client, so it can still report a shape the client's
// schema would reject. The empty export makes it a module so top-level await
// is legal.
export {};

const BASE = "https://www.dota2.com/datafeed";

function shapeOf(value: unknown, depth = 0): string {
  if (value === null) return "null";
  if (Array.isArray(value)) {
    const first = value[0];
    return depth >= 2
      ? `array(${value.length})`
      : `array(${value.length}) of ${shapeOf(first, depth + 1)}`;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (depth >= 2) return `{${entries.length} keys}`;
    return `{ ${entries
      .slice(0, 40)
      .map(([k, v]) => `${k}: ${shapeOf(v, depth + 1)}`)
      .join(", ")} }`;
  }
  return typeof value;
}

async function probe(label: string, path: string): Promise<unknown> {
  const url = `${BASE}/${path}`;
  const response = await fetch(url, {
    headers: { accept: "application/json" },
  });
  if (!response.ok) {
    console.log(`\n## ${label}\n  HTTP ${response.status} — ${url}`);
    return undefined;
  }
  const body: unknown = await response.json();
  console.log(`\n## ${label}\n  ${url}\n  ${shapeOf(body)}`);
  return body;
}

const list = await probe("patchnoteslist", "patchnoteslist?language=english");
const notes = await probe(
  "patchnotes 7.41",
  "patchnotes?version=7.41&language=english",
);

// The keyed sections and the general section are what the volatility index and
// the keyword watch read. Their entry shapes are printed in full.
const notesBody = notes as
  Record<string, { [k: string]: unknown }[] | unknown> | undefined;
for (const section of ["general_notes", "heroes", "items", "neutral_creeps"]) {
  const rows = notesBody?.[section];
  if (!Array.isArray(rows) || rows.length === 0) continue;
  console.log(`\n## patchnotes.${section}[0]`);
  console.log("  " + JSON.stringify(rows[0]).slice(0, 400));
}
const heroRows = notesBody?.["heroes"];
if (Array.isArray(heroRows)) {
  const withAbilities = heroRows.find(
    (h: Record<string, unknown>) =>
      Array.isArray(h["abilities"]) && h["abilities"].length > 0,
  ) as Record<string, unknown> | undefined;
  if (withAbilities !== undefined) {
    console.log("\n## patchnotes.heroes[n].abilities[0]");
    console.log(
      "  " +
        JSON.stringify((withAbilities["abilities"] as unknown[])[0]).slice(
          0,
          400,
        ),
    );
  }
}
await probe("herolist", "herolist?language=english");
const hero = await probe(
  "herodata hero_id=6",
  "herodata?language=english&hero_id=6",
);
const itemList = await probe("itemlist", "itemlist?language=english");

// SPEC-0020 §B leaves this open: `itemdata` is addressed by `item_id`, while the
// item section of the patch notes carries `ability_id`. If those are different
// id spaces, joining them would attribute one item's change to another. Settled
// here by overlap rather than by assumption.
const itemsData = (
  itemList as { result?: { data?: Record<string, unknown> } } | undefined
)?.result?.data;
console.log(
  `\n## itemlist result.data keys: ${Object.keys(itemsData ?? {}).join(", ")}`,
);
const itemRows = Object.values(itemsData ?? {}).find((v) =>
  Array.isArray(v),
) as { id: number; name: string }[] | undefined;
if (itemRows !== undefined && itemRows.length > 0) {
  console.log(
    `## itemlist entry keys: ${Object.keys(itemRows[0] as object).join(", ")}`,
  );
}
const noteItemIds = (
  (notesBody?.["items"] as { ability_id: number }[] | undefined) ?? []
)
  .map((row) => row.ability_id)
  .filter((id) => id > 0);
if (itemRows !== undefined && noteItemIds.length > 0) {
  const known = new Set(itemRows.map((row) => row.id));
  const inside = noteItemIds.filter((id) => known.has(id));
  console.log(
    `## item id spaces: ${inside.length}/${noteItemIds.length} patch-note item ids exist in itemlist ` +
      `(${itemRows.length} items known)`,
  );
  const sample = noteItemIds.slice(0, 5).map((id) => {
    const hit = itemRows.find((row) => row.id === id);
    return `${id}→${hit?.name ?? "UNKNOWN"}`;
  });
  console.log(`## sample: ${sample.join(", ")}`);
}
await probe("itemdata item_id=168", "itemdata?language=english&item_id=168");

// One ability object in full: the field names are what `MechanicFacts` maps.
const abilities = (
  hero as
    { result?: { data?: { heroes?: { abilities?: unknown[] }[] } } } | undefined
)?.result?.data?.heroes?.[0]?.abilities;
if (Array.isArray(abilities) && abilities.length > 0) {
  console.log("\n## one ability, key names only");
  console.log("  " + Object.keys(abilities[0] as object).join(", "));
  const specials = (abilities[0] as { special_values?: unknown[] })
    .special_values;
  if (Array.isArray(specials) && specials.length > 0) {
    console.log("\n## one special_value");
    console.log("  " + JSON.stringify(specials[0]));
  }
} else {
  console.log(
    "\n## abilities NOT at result.data.heroes[0].abilities — read the shape above",
  );
}

if (list !== undefined) {
  console.log("\n## newest patch entries (raw)");
  console.log("  " + JSON.stringify(list).slice(-300));
}

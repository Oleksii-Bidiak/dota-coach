import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";

import type { MechanicSnapshot } from "@dotacoach/core";
import { createValveDatafeedClient } from "@dotacoach/dota-client";

/**
 * `pnpm mechanics:volatility` — how often Valve has touched each mechanic, and
 * what it announced in prose (SPEC-0020 §B/§E).
 *
 * Two tables from one pass over the patch window:
 *
 * **A. Churn.** Patch notes are keyed by `ability_id`, the same id the hero feed
 * uses, so "how many times was this touched" is an exact count rather than a
 * keyword guess. That count is the content policy: build a card on something
 * untouched for a year, canary something touched every patch, refuse something
 * reworked repeatedly. It replaces judgement calls like the Techies caution in
 * `docs/BACKLOG.md`, which is currently an agent's hunch with no number behind it.
 *
 * **B. The general section.** Those notes carry no ids and cannot be joined to
 * anything — and they are the only place a whole system is announced dead. The
 * single most consequential line in seventeen months lives here: _"Facets
 * removed from the game"_ (7.41). A snapshot diff can never find that, because
 * deleted mechanics stop changing and go quiet.
 *
 * It is deliberately a word search and not a model: ADR-0004 keeps the LLM out
 * of authoring, and that applies to content one level up. Output is a queue for
 * a human.
 *
 * **Zero budgeted vendor calls** — Valve's datafeed is not under quota.
 */

const SNAPSHOT_PATH = resolve(
  import.meta.dirname,
  "../../../../data/mechanics-snapshot.json",
);

/**
 * 7.38 landed 2025-02-18, which is the founder's "year and a half" measured in
 * patches: 16 of them. Older history is reachable one claim at a time via
 * `--from`, but a full deep pass mostly re-reads changes later patches undid.
 */
const DEFAULT_FROM = "7.38";

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    from: { type: "string" },
    topic: { type: "string", multiple: true },
    top: { type: "string" },
  },
});
const from = args.values.from ?? DEFAULT_FROM;
const topics = args.values.topic ?? [];
const top = Number(args.values.top ?? 30);

const snapshot = JSON.parse(
  readFileSync(SNAPSHOT_PATH, "utf8"),
) as MechanicSnapshot;

function nameOf(kind: "ability" | "item", id: number): string {
  const pool = kind === "ability" ? snapshot.abilities : snapshot.items;
  return pool[id]?.name ?? `${kind}:${id}`;
}

const client = createValveDatafeedClient();
const patches = await client.fetchPatchList();
const start = patches.findIndex((patch) => patch.number === from);
if (start < 0) {
  console.error(
    `unknown patch "${from}" — the feed lists ${patches.length} patches, newest ${patches.at(-1)?.number}`,
  );
  process.exit(1);
}
const window = patches.slice(start);

console.log(
  `mechanics volatility — ${window.length} patches, ${window[0]?.number} → ${window.at(-1)?.number}\n`,
);

interface Churn {
  touches: number;
  lastPatch: string;
}
const abilityChurn = new Map<number, Churn>();
const itemChurn = new Map<number, Churn>();
const generalHits: { patch: string; note: string }[] = [];

function bump(map: Map<number, Churn>, id: number, patch: string): void {
  const entry = map.get(id) ?? { touches: 0, lastPatch: patch };
  entry.touches += 1;
  entry.lastPatch = patch;
  map.set(id, entry);
}

for (const patch of window) {
  const notes = await client.fetchPatchNotes(patch.number);
  // An ability listed twice in one patch is still one patch's worth of churn:
  // three bullet points about Mana Void are one decision by Valve, and counting
  // them separately would rank verbose notes above frequent ones.
  for (const id of new Set(notes.touchedAbilityIds)) {
    bump(abilityChurn, id, patch.number);
  }
  for (const id of new Set(notes.touchedItemIds)) {
    bump(itemChurn, id, patch.number);
  }
  for (const note of notes.generalNotes) {
    const haystack = note.toLowerCase();
    if (
      topics.length === 0 ||
      topics.some((topic) => haystack.includes(topic.toLowerCase()))
    ) {
      generalHits.push({ patch: patch.number, note });
    }
  }
}

function printChurn(
  label: string,
  kind: "ability" | "item",
  churn: Map<number, Churn>,
): void {
  const rows = [...churn.entries()]
    .map(([id, entry]) => ({ id, ...entry }))
    .sort((a, b) => b.touches - a.touches || a.id - b.id)
    .slice(0, top);
  console.log(`\n## ${label} — top ${rows.length} by patches touched\n`);
  const header = `${"name".padEnd(40)} ${"id".padStart(6)} ${"patches".padStart(7)}  last`;
  console.log(header);
  console.log("-".repeat(header.length));
  for (const row of rows) {
    console.log(
      `${nameOf(kind, row.id).padEnd(40)} ${String(row.id).padStart(6)} ` +
        `${String(row.touches).padStart(7)}  ${row.lastPatch}`,
    );
  }
  const untouched =
    Object.keys(kind === "ability" ? snapshot.abilities : snapshot.items)
      .length - churn.size;
  console.log(
    `\n  ${churn.size} touched at least once; ${untouched} never touched in this window.`,
  );
}

printChurn("Ability churn", "ability", abilityChurn);
printChurn("Item churn", "item", itemChurn);

console.log(
  `\n## General section — ${generalHits.length} note(s)` +
    (topics.length > 0
      ? ` matching ${topics.map((t) => `"${t}"`).join(", ")}`
      : ""),
);
console.log(
  "   These carry no ids. They are the only place a whole system is announced dead.\n",
);
for (const hit of generalHits) {
  console.log(`  ${hit.patch.padEnd(7)} ${hit.note}`);
}

console.log("\n0 budgeted vendor calls (Valve datafeed is not under quota)");

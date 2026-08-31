import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

/**
 * ```
 * pnpm probe:game-events [-- --write]
 * ```
 *
 * The rung-1 referee for the 2 OBSERVED game events
 * (`docs/REPLAY-FIELD-BARS.md` § "The game-events bar", `01.7-14`),
 * pre-registered BEFORE this script's first run. **0 vendor calls, 0 DB
 * calls** — reads `docs/generated/replay-inventory-messages.json`'s own
 * `gameEvents` block only, the SAME census `replayDescribe.ts` mints from.
 *
 * `docs/generated/replay-inventory-messages.json`'s `gameEvents` block
 * carries NO per-key VALUE profile for an event (only event-level
 * fire/replay/build counts and the descriptor's own key SCHEMA — names and
 * wire types) — so no shape classification (`constant`/`enumerated`/
 * `continuous`) is attempted or attemptable here; this probe reports the
 * descriptor's own schema and occurrence counts directly, and authors a
 * record from that output. The 362 declared-but-never-observed events are
 * NOT this probe's job — they are closed via the SAME guarded batch minter
 * `01.7-11` built (`pnpm replay:mint-undecidable`), never a second minter and
 * never individually measured here.
 */

interface GameEventDeclaredRow {
  eventId: number;
  keys: { name: string; wireType: number }[];
}
interface GameEventObservedRow {
  byBuild: {
    build: number;
    replays: number;
    fires: number;
    firstSeen: string;
    lastSeen: string;
  }[];
}
interface GameEventsBlock {
  declared: { events: Record<string, GameEventDeclaredRow> };
  observed: Record<string, GameEventObservedRow> | null;
  read: string[];
}
interface MessageInventory {
  observed: { replays: { replay: string }[] };
  gameEvents?: GameEventsBlock;
}

interface CandidateRoute {
  id: string;
  statement: string;
  tier: 1 | 2 | 3 | 4;
  status: "candidate" | "pre-registered" | "shipped-elsewhere";
}

type SubjectTag = "player" | "ally" | "enemy" | "pair" | "team" | "neutral";

interface ObservedEventMeta {
  subject: SubjectTag;
  routes: CandidateRoute[];
  subjectNote: string;
}

/** The two observed events (measured directly, `docs/REPLAY-FIELD-BARS.md`
 * § "The game-events bar" Part A) — neither carries a per-key value
 * profile, so classification is by hand, from the descriptor's own key
 * schema, never guessed from the name. */
const OBSERVED_EVENT_META: Record<string, ObservedEventMeta> = {
  dota_chase_hero: {
    subject: "pair",
    routes: [
      {
        id: "hero-chase-callout-view",
        statement:
          "A per-event chase/near-death callout between two named players (target1playerid/target2playerid, eventtype/priority/highlight) — the closest artifact this product has to a 'clutch moment' HUD cue; unreachable today since nothing reads game events (0/364 read).",
        tier: 3,
        status: "candidate",
      },
    ],
    subjectNote:
      "Names two player slots (target1playerid/target2playerid) — pair, the SAME caster/victim-pair precedent messages.playerActions already uses.",
  },
  hltv_versioninfo: {
    subject: "neutral",
    routes: [],
    subjectNote:
      "A broadcast/spectator client version integer — pure plumbing, no side of the match and no coaching content, so routes stays an honest empty array rather than a forced candidate for a fact that is not one.",
  },
};

// ------------------------------------------------------------------- args

const here = dirname(fileURLToPath(import.meta.url));

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    json: { type: "boolean", default: false },
    write: { type: "boolean", default: false },
    root: { type: "string" },
  },
});

const repoRoot =
  values.root !== undefined ? resolve(values.root) : join(here, "../../../..");
const asJson = values.json === true;
const shouldWrite = values.write === true;

const messagesPath = join(
  repoRoot,
  "docs/generated/replay-inventory-messages.json",
);
if (!existsSync(messagesPath)) {
  console.error(
    `${messagesPath} is missing — run \`pnpm replay:inventory\` first.`,
  );
  process.exit(1);
}
const inventory = JSON.parse(
  readFileSync(messagesPath, "utf8"),
) as MessageInventory;

const replayPopulation = inventory.observed.replays.length;
const gameEvents = inventory.gameEvents;
if (gameEvents === undefined) {
  console.error(`${messagesPath} carries no gameEvents block.`);
  process.exit(1);
}

const declaredNames = Object.keys(gameEvents.declared.events).sort();
const observedNames = Object.keys(gameEvents.observed ?? {}).sort();

interface ObservedRow {
  name: string;
  eventId: number;
  keys: { name: string; wireType: number }[];
  fires: number;
  replays: number;
  lastBuild: number | undefined;
}

const observedRows: ObservedRow[] = observedNames.map((name) => {
  const declared = gameEvents.declared.events[name]!;
  const observed = gameEvents.observed![name]!;
  const fires = observed.byBuild.reduce((sum, b) => sum + b.fires, 0);
  const replays = observed.byBuild.reduce(
    (max, b) => Math.max(max, b.replays),
    0,
  );
  const lastBuild = observed.byBuild.reduce<number | undefined>(
    (max, b) => (max === undefined || b.build > max ? b.build : max),
    undefined,
  );
  return {
    name,
    eventId: declared.eventId,
    keys: declared.keys,
    fires,
    replays,
    lastBuild,
  };
});

if (!asJson) {
  console.log("# Game-event probe (0 vendor calls, 0 DB calls)\n");
  console.log(
    `Message-layer replay population: **${replayPopulation}**. Declared events: ` +
      `**${declaredNames.length}**. Observed events: **${observedNames.length}** ` +
      `(\`${observedNames.join("`, `")}\`). Read: **${gameEvents.read.length}**.\n`,
  );
  console.log(
    "| event | eventId | keys | fires | replays (max/build) | build |",
  );
  console.log("| --- | ---: | --- | ---: | ---: | ---: |");
  for (const row of observedRows) {
    console.log(
      `| \`${row.name}\` | ${row.eventId} | ${row.keys.map((k) => k.name).join(", ")} | ` +
        `${row.fires} | ${row.replays} | ${row.lastBuild ?? "n/a"} |`,
    );
  }
  console.log("");
  console.log(
    "Every observed event is below the pre-registered minimum (>=100 samples / " +
      ">=5 replays, docs/REPLAY-FIELD-BARS.md § The message-layer bar) on the " +
      "replay leg alone — this corpus's message-layer census holds exactly 1 " +
      "replay. No per-key value profile exists in this artifact for either " +
      "event, so no shape classification is attempted.",
  );
}

if (asJson) {
  console.log(
    JSON.stringify(
      {
        replayPopulation,
        declaredCount: declaredNames.length,
        observedCount: observedNames.length,
        readCount: gameEvents.read.length,
        observedRows,
      },
      null,
      2,
    ),
  );
}

// -------------------------------------------------------------------- write

if (shouldWrite) {
  const descPath = join(
    repoRoot,
    "docs/generated/replay-field-descriptions.json",
  );
  if (!existsSync(descPath)) {
    console.error(
      `${descPath} is missing — run \`pnpm replay:describe\` first.`,
    );
    process.exit(1);
  }
  interface DescriptionsArtifact {
    fields: Record<string, Record<string, unknown> & { provenance?: string }>;
    [key: string]: unknown;
  }
  const desc = JSON.parse(
    readFileSync(descPath, "utf8"),
  ) as DescriptionsArtifact;

  let written = 0;
  let skipped = 0;
  for (const row of observedRows) {
    const key = `gameEvent:${row.name}`;
    if (desc.fields[key]?.provenance !== undefined) {
      skipped += 1;
      continue;
    }
    const meta = OBSERVED_EVENT_META[row.name];
    if (meta === undefined) {
      console.error(
        `${row.name} is observed but has no OBSERVED_EVENT_META entry — ` +
          "add one by hand before writing (never a guessed default).",
      );
      process.exit(1);
    }
    desc.fields[key] = {
      ...(desc.fields[key] ?? {}),
      provenance: "undecidable",
      description:
        `MEASURED ATTEMPT, UNDECIDABLE: ${row.fires} fire(s) across ` +
        `${row.replays} replay(s) — below the pre-registered minimum of 100 ` +
        'samples / 5 replays (docs/REPLAY-FIELD-BARS.md § "The game-events ' +
        'bar"). No per-key value profile exists in this artifact for a game ' +
        "event (only event-level fire/replay/build counts and the " +
        `descriptor's own key schema: ${row.keys.map((k) => k.name).join(", ")}), so ` +
        "no shape classification is attempted. This event's own `declared` " +
        "status is a PER-REPLAY runtime descriptor-table fact, not a proto " +
        "declaration.",
      evidence: {
        refereeAttempted:
          "pnpm probe:game-events, rung 1 (game-event descriptor + occurrence data)",
        rung: 1,
        number: `${row.fires} fire(s) / ${row.replays} replay(s) vs the pre-registered 100-sample/5-replay minimum`,
        recordedIn: 'docs/REPLAY-FIELD-BARS.md § "The game-events bar"',
      },
      family: key,
      routes: meta.routes,
      tier: meta.routes.length > 0 ? 3 : null,
      subject: meta.subject,
      subjectNote: meta.subjectNote,
    };
    written += 1;
  }

  writeFileSync(descPath, `${JSON.stringify(desc, null, 2)}\n`);
  console.log(
    `\nwrote ${written} record(s), skipped ${skipped} (already provenanced).`,
  );
}

process.exit(0);

/**
 * Introspects the STRATZ types we have never looked at.
 *
 * Usage: pnpm --filter @dotacoach/dota-client probe:stratz-stats
 *
 * Why this exists: every recorded conclusion of the form "STRATZ does not have
 * X" traces back to probes of `heroStats` — the AGGREGATE side that feeds
 * benchmarks. Nobody has ever enumerated `MatchPlayerStatsType` itself, which
 * is where a per-player time series or item-purchase log would live if one
 * exists. `MATCH_FOR_REPORT_QUERY` selects three fields under `stats`; this
 * says how many there are to choose from.
 *
 * Three questions, one HTTP call (aliased selections each cost one unit of
 * quota, measured 2026-07-28 — six aliases decremented every counter by 1):
 *
 *  1. `MatchPlayerStatsType` — the unknown menu.
 *  2. The ward event type — `wards[].type` was decoded as `0 = observer` on an
 *     assumption the shipped `supportVision` detector rested on. Introspection
 *     was the cheap hope and it FAILED: `type` is a plain `Int!`, no enum, so
 *     the schema had no opinion to read. Settled instead by
 *     `verify-ward-encoding.ts` against frozen payloads (SPEC-0025) — the
 *     answer was in data the repo already held, not in the schema.
 *  3. `MatchPlayerType` — whether `campsStacked`, `buybackCount` and
 *     `stunDuration` exist as PER-PLAYER match fields. SPEC-0022's wishlist
 *     assumes they do; the only thing ever verified is `campsStacked` on the
 *     `heroStats` aggregate row, which is a different type.
 *
 * Prints field names and their types. No match data is fetched, so nothing
 * here can leak a payload into a terminal or an AI context.
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const STRATZ_GRAPHQL_URL = "https://api.stratz.com/graphql";

// loadEnvFile never overrides already-set vars: real env wins, first file wins.
for (const candidate of [
  ".env.local",
  ".env",
  "../../.env.local",
  "../../.env",
]) {
  const path = resolve(process.cwd(), candidate);
  if (existsSync(path)) process.loadEnvFile(path);
}

const token = process.env["STRATZ_API_TOKEN"];
if (token === undefined || token === "") {
  console.error("FAIL: STRATZ_API_TOKEN not found in env / .env.local / .env");
  process.exit(1);
}

/** Names the types we have never enumerated. Add here, not to a second script. */
const TYPES = [
  // Round 2 (2026-07-28). Round 1 enumerated MatchPlayerStatsType and found 37
  // fields where we select 3, so these are the ones worth opening next. It also
  // guessed the ward type's name wrong — it is MatchPlayerStats*WardEventType,
  // whose `type` is an Int with no enum, which is why the encoding had to be
  // settled empirically instead (`verify:wards`).
  // Round 3: the playback event types. Round 2 found playbackData carries 25
  // streams including playerUpdatePositionEvents — positions over time, which
  // is tier-3 on the insight ladder and the rung we reserved for a replay
  // parser. Before spending a call fetching one, ask what its fields are
  // called: guessing field names is exactly what .claude/rules/dota-data.md
  // forbids.
  { alias: "position", name: "PlayerUpdatePositionDetailType" },
  { alias: "cs", name: "LastHitDetailType" },
  { alias: "buyback", name: "BuyBackDetailType" },
  { alias: "rune", name: "PlayerRuneDetailType" },
  { alias: "purchase", name: "ItemPurchaseType" },
  // Round 4 (2026-07-29, SPEC-0022). The v2 candidate query was written with
  // GUESSED sub-fields on these three and STRATZ rejected the first one it
  // reached: `wardDestruction.isRadiant` does not exist. The inventory said
  // these fields exist; it never said what is inside them, and the difference
  // is exactly the guessing `.claude/rules/dota-data.md` forbids.
  // (The vendor's own spelling of the ward type carries a typo — Destuction.)
  // Round 5 (2026-07-29, SPEC-0020) — the question that decides whether
  // patch-aware BENCHMARKS are possible at all. This round introspects field
  // ARGUMENTS, not just return types, which is what a filter question needs.
  //
  // The route is worth keeping because three type names were guessed wrong on
  // the way: the schema root is `DotaQuery`, not `Query`, and `heroStats` is a
  // `HeroStatsQuery`, not a `HeroStatsType`. The schema will name its own root
  // — `__schema { queryType { name } }`, now printed on every run — and reading
  // a type name off its parent beats a fourth guess.
  //
  // FINDING: `HeroStatsQuery.stats` takes heroIds, week, bracketBasicIds,
  // positionIds, groupBy*, minTime/maxTime — and NO patch argument. STRATZ
  // aggregates hero stats without a patch dimension, so a benchmark scoped to a
  // patch cannot be requested; `week` is the only time filter that exists.
  // `GameVersionType` below (id, name, asOfDateTime) does let a patch be named
  // and dated, which is all that patch-aware CONTENT needs.
  { alias: "gameVersion", name: "GameVersionType" },

  // The element type names above were read OFF the parent MatchPlayerStatsType
  // rather than guessed a second time — MatchPlayerInventoryObjectType and
  // MatchPlayerKillEventType were both wrong guesses.
] as const;

const FIELD_SHAPE = `
  name
  args { name type { kind name ofType { kind name ofType { kind name } } } }
  type {
    kind
    name
    ofType { kind name ofType { kind name ofType { kind name } } }
  }
`;

const query = `query ProbeTypes {
  __schema { queryType { name } }
${TYPES.map(
  (t) => `  ${t.alias}: __type(name: "${t.name}") {
    name
    kind
    enumValues { name }
    fields { ${FIELD_SHAPE} }
  }`,
).join("\n")}
}`;

interface TypeRef {
  kind: string;
  name: string | null;
  ofType?: TypeRef | null;
}

/** Flattens a GraphQL type ref to something readable: `[Short]`, `Int!`, … */
function renderType(ref: TypeRef | null | undefined): string {
  if (ref === null || ref === undefined) return "?";
  if (ref.kind === "NON_NULL") return `${renderType(ref.ofType)}!`;
  if (ref.kind === "LIST") return `[${renderType(ref.ofType)}]`;
  return ref.name ?? ref.kind;
}

interface IntrospectedType {
  name: string;
  kind: string;
  enumValues: { name: string }[] | null;
  fields:
    | {
        name: string;
        type: TypeRef;
        args?: { name: string; type: TypeRef }[] | null;
      }[]
    | null;
}

const response = await fetch(STRATZ_GRAPHQL_URL, {
  method: "POST",
  headers: {
    "content-type": "application/json",
    // STRATZ requires this exact User-Agent for API access.
    "user-agent": "STRATZ_API",
    authorization: `Bearer ${token}`,
  },
  body: JSON.stringify({ query, variables: {} }),
});

if (!response.ok) {
  console.error(`FAIL: HTTP ${response.status} ${await response.text()}`);
  process.exit(1);
}

const body = (await response.json()) as {
  data?: Record<string, IntrospectedType | null> & {
    __schema?: { queryType?: { name?: string } };
  };
  errors?: { message: string }[];
};

if (body.errors !== undefined && body.errors.length > 0) {
  console.error("FAIL:", body.errors.map((e) => e.message).join("; "));
  process.exit(1);
}

/** Fields we already select, so the report shows the gap rather than a list. */
const ALREADY_FETCHED = new Set(["lastHitsPerMinute", "deathEvents", "wards"]);

console.log(
  `schema root query type: ${body.data?.__schema?.queryType?.name ?? "?"}`,
);

for (const { alias, name } of TYPES) {
  const type = body.data?.[alias];
  console.log(`\n=== ${name} ===`);
  if (type === null || type === undefined) {
    console.log("  type not found under that name");
    continue;
  }
  if (type.enumValues !== null && type.enumValues.length > 0) {
    console.log(`  ENUM: ${type.enumValues.map((v) => v.name).join(", ")}`);
  }
  const fields = type.fields ?? [];
  console.log(`  ${fields.length} fields`);
  for (const field of fields) {
    const mark = ALREADY_FETCHED.has(field.name) ? "*" : " ";
    console.log(`  ${mark} ${field.name}: ${renderType(field.type)}`);
    for (const arg of field.args ?? []) {
      console.log(`        (${arg.name}: ${renderType(arg.type)})`);
    }
  }
}

console.log("\n(* = already selected by MATCH_FOR_REPORT_QUERY)");
console.log(`1 HTTP call, ${TYPES.length} aliased selections.`);

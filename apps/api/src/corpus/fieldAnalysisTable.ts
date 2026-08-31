/**
 * D-17 (`01.7-08`) — the generated reading surface a founder verdict sitting
 * reads FROM. Pure module: no `node:` import, no filesystem, no clock — data
 * in, data out, the same split `docsFieldClaims.ts`/`entityFamilyCollapse.ts`
 * already establish in this directory. All I/O (reading the four artifacts,
 * writing the rendered markdown, `--check`) lives in the sibling script
 * `apps/api/src/scripts/replayFieldTable.ts`.
 *
 * **One source, never re-derived twice (T-01.7-30).** `apps/api/src/scripts/replayFieldQuery.ts`
 * (`pnpm replay:fields`) imports `buildFieldRecords`/`selectFieldRecords` from
 * THIS module rather than re-deriving its own filtered view — the doc and the
 * CLI read the identical `FieldRecord[]` and can never disagree about a
 * count.
 *
 * **Determinism.** `renderFieldAnalysisMarkdown` is a pure function of its
 * input: the same `descriptionFields`/`existence`/`coveredGroups` (and the
 * same `meta.generatedOn`, since the CALLER supplies the clock reading, never
 * this module) always produces byte-identical markdown. A `git diff` after a
 * regenerate means the DATA moved, never the renderer.
 */

import { collapseToFamily } from "./entityFamilyCollapse";
import type { CoveredGroup } from "./inventoryMeaningAudit";

// ---------------------------------------------------------------- subject

/** D-13 (`01.7-02` Task 1) — the closed subject enum, ruled by the founder
 * on 2026-08-31 as exactly six members. */
export const SUBJECT_TAGS = [
  "player",
  "ally",
  "enemy",
  "pair",
  "team",
  "neutral",
] as const;
export type SubjectTag = (typeof SUBJECT_TAGS)[number];

function isSubjectTag(value: string | undefined): value is SubjectTag {
  if (value === undefined) return false;
  return (SUBJECT_TAGS as readonly string[]).includes(value);
}

// ------------------------------------------------------------------ routes

/** D-10/D-11/D-12 — a candidate or pre-registered analysis route for a name,
 * exactly as authored in `docs/generated/replay-field-descriptions.json`. */
export interface RouteDecision {
  id: string;
  statement?: string;
  tier: number;
  /** `docs/REPLAY-FIELD-BARS.md` § "The record shapes" documents a route
   * with no rule as literal `"rule": null` (its own worked example), never
   * an omitted key — so this is `string | null`, not merely optional. A
   * check that only tested `=== undefined` would pass a real `null` through
   * to `.trim()` uncaught (found 01.7-10, the first records to actually use
   * the documented `null` form). */
  rule?: string | null;
  status?: string;
}

/** True when `rule` carries no usable text — covers both the documented
 * `null` form and an omitted/empty-string one, so every caller has ONE
 * place to ask "is there a rule" rather than repeating the null/undefined
 * pair at each call site. */
function hasNoRule(rule: string | null | undefined): boolean {
  return rule === undefined || rule === null || rule.trim() === "";
}

// --------------------------------------------------------- description entry

/** The subset of a `replay-field-descriptions.json` entry this table reads.
 * Every field beyond `layer` is optional because a minted-but-ungraded name
 * carries none of them. */
export interface FieldAnalysisEntry {
  layer: string;
  description?: string;
  provenance?: string;
  evidence?: unknown;
  family?: string;
  routes?: RouteDecision[];
  tier?: number | null;
  subject?: string;
  subjectNote?: string;
}

// -------------------------------------------------------------- existence

/**
 * One name's existence facts against the accumulated three-column
 * inventory. `declared`/`read` are `null` when the LAYER carries no such
 * column at all — entity properties have no declared column (D-23: manta
 * does not export the serializer), never `false` (which would claim a
 * measured negative that was never checked).
 */
export interface ExistenceRow {
  declared: boolean | null;
  observed: boolean;
  read: boolean | null;
}

export interface CombatLogInventoryRow {
  declared: boolean;
  observed: unknown;
  read: boolean;
}

export interface CombatLogInventoryLike {
  fields: Record<string, CombatLogInventoryRow>;
  types: Record<string, CombatLogInventoryRow>;
}

export interface EntityInventoryLike {
  classes: Record<string, { propertyNames: string[] }>;
}

/** The namespace prefix a combat-log TYPE name carries as a
 * `replay-field-descriptions.json` key — mirrors `replayDescribe.ts`'s own
 * `TYPE_NAME_PREFIX`, copied rather than imported so this module stays free
 * of any `node:`-importing sibling. */
export const TYPE_NAME_PREFIX = "type:";

/**
 * Flattens the combat-log (fields + types) and entities inventories into one
 * existence index, keyed EXACTLY the way `replayDescribe.ts` mints
 * `replay-field-descriptions.json` keys — a combat-log type as
 * `type:DOTA_COMBATLOG_XXX`, everything else by its own bare name. Mirrors
 * `inventoryMeaningAudit.ts`'s own `m_`-segment extraction for entities
 * (the SAME logic, not a divergent re-derivation) so a name this index marks
 * "observed" is a name that module's own gate already agrees exists.
 */
export function buildExistenceIndex(params: {
  combatLog: CombatLogInventoryLike;
  entities: EntityInventoryLike;
}): Record<string, ExistenceRow> {
  const index: Record<string, ExistenceRow> = {};
  for (const [name, row] of Object.entries(params.combatLog.fields)) {
    index[name] = {
      declared: row.declared,
      observed: row.observed !== null && row.observed !== undefined,
      read: row.read,
    };
  }
  for (const [name, row] of Object.entries(params.combatLog.types)) {
    index[`${TYPE_NAME_PREFIX}${name}`] = {
      declared: row.declared,
      observed: row.observed !== null && row.observed !== undefined,
      read: row.read,
    };
  }
  for (const entityClass of Object.values(params.entities.classes)) {
    for (const path of entityClass.propertyNames) {
      for (const segment of path.split(".")) {
        if (!segment.startsWith("m_")) continue;
        if (index[segment] === undefined) {
          index[segment] = { declared: null, observed: true, read: null };
        }
      }
    }
  }
  return index;
}

// ---------------------------------------------------------------- records

/** One name, fully joined: its authored/machine description fields plus its
 * existence facts. The ONE shape both the doc renderer and the filtering CLI
 * read — never two separate derivations of the same figures. */
export interface FieldRecord {
  name: string;
  layer: string;
  family: string;
  declared: boolean | null;
  observed: boolean;
  read: boolean | null;
  provenance?: string;
  description?: string;
  routes: RouteDecision[];
  tier: number | null;
  subject?: SubjectTag;
  subjectNote?: string;
  evidence?: unknown;
}

/**
 * A tier-4 route with no named rule cannot be rendered — the SAME invariant
 * `replayDescribe.ts`'s own validator and `docs:meaning-audit`'s gate already
 * enforce at write time (D-15 rule (a)). Enforced again HERE because a table
 * generator that silently rendered such a route would launder a data defect
 * into a document nobody would then catch it in.
 */
function assertTierFourRoutesCarryARule(
  name: string,
  routes: RouteDecision[],
): void {
  for (const route of routes) {
    if (route.tier === 4 && hasNoRule(route.rule)) {
      throw new Error(
        `${name}: route "${route.id}" is tier 4 with no rule — a tier-4 route ` +
          "requires a named referee rule (.claude/rules/analysis-quality.md).",
      );
    }
  }
}

export function buildFieldRecords(params: {
  descriptionFields: Record<string, FieldAnalysisEntry>;
  existence: Record<string, ExistenceRow>;
}): FieldRecord[] {
  const records: FieldRecord[] = [];
  for (const [name, entry] of Object.entries(params.descriptionFields)) {
    const routes = entry.routes ?? [];
    assertTierFourRoutesCarryARule(name, routes);
    const existenceRow = params.existence[name] ?? {
      declared: null,
      observed: false,
      read: null,
    };
    records.push({
      name,
      layer: entry.layer,
      // D-02: a name with no siblings still carries a family key equal to
      // its own name. `collapseToFamily` is a no-op on names that carry no
      // numeric per-instance index segment (every current entity-layer key,
      // already reduced to its bare `m_` leaf segment by `replayDescribe.ts`'s
      // own minting) and is exactly what D-02 asks for on any future name
      // that DOES carry one.
      family: entry.family ?? collapseToFamily(name),
      declared: existenceRow.declared,
      observed: existenceRow.observed,
      read: existenceRow.read,
      provenance: entry.provenance,
      description: entry.description,
      routes,
      tier: entry.tier ?? null,
      subject: isSubjectTag(entry.subject) ? entry.subject : undefined,
      subjectNote: entry.subjectNote,
      evidence: entry.evidence,
    });
  }
  records.sort((a, b) => a.name.localeCompare(b.name));
  return records;
}

// ------------------------------------------------------------- selection

/** `pnpm replay:fields`'s own filter shape — every flag combines with AND. */
export interface FieldFilter {
  subject?: SubjectTag;
  tier?: 1 | 2 | 3 | 4;
  noRoute?: boolean;
  undecidableOnly?: boolean;
  layer?: string;
  family?: string;
}

export function selectFieldRecords(
  records: readonly FieldRecord[],
  filter: FieldFilter,
): FieldRecord[] {
  return records.filter((record) => {
    if (filter.subject !== undefined && record.subject !== filter.subject) {
      return false;
    }
    if (filter.tier !== undefined && record.tier !== filter.tier) return false;
    if (filter.noRoute === true && record.routes.length !== 0) return false;
    if (
      filter.undecidableOnly === true &&
      record.provenance !== "undecidable"
    ) {
      return false;
    }
    if (filter.layer !== undefined && record.layer !== filter.layer)
      return false;
    if (filter.family !== undefined && record.family !== filter.family)
      return false;
    return true;
  });
}

// -------------------------------------------------------------- summaries

/** "described" follows this repo's existing `describedCount` convention
 * (`replayDescribe.ts`, `MeaningAuditReport.overallDescribedCount`) — ANY
 * provenance tag, `undecidable` included, so `undecidable` below is a SUBSET
 * of `described`, never a sibling bucket. */
export interface LayerSummaryRow {
  layer: string;
  names: number;
  described: number;
  undecidable: number;
  noRouteWithReason: number;
}

export function summarizeByLayer(
  records: readonly FieldRecord[],
): LayerSummaryRow[] {
  const layers = [...new Set(records.map((record) => record.layer))].sort();
  return layers.map((layer) => {
    const rows = records.filter((record) => record.layer === layer);
    return {
      layer,
      names: rows.length,
      described: rows.filter((record) => record.provenance !== undefined)
        .length,
      undecidable: rows.filter((record) => record.provenance === "undecidable")
        .length,
      noRouteWithReason: rows.filter(
        (record) =>
          record.routes.length === 0 &&
          record.subjectNote !== undefined &&
          record.subjectNote.trim() !== "",
      ).length,
    };
  });
}

export interface SubjectSummaryRow {
  subject: SubjectTag | "not yet graded";
  count: number;
  total: number;
}

export function summarizeBySubject(
  records: readonly FieldRecord[],
): SubjectSummaryRow[] {
  const total = records.length;
  const rows: SubjectSummaryRow[] = SUBJECT_TAGS.map((subject) => ({
    subject,
    count: records.filter((record) => record.subject === subject).length,
    total,
  }));
  rows.push({
    subject: "not yet graded",
    count: records.filter((record) => record.subject === undefined).length,
    total,
  });
  return rows;
}

export interface TierSummaryRow {
  tier: 1 | 2 | 3 | 4;
  names: number;
  total: number;
}

export function summarizeByTier(records: readonly FieldRecord[]): {
  byTier: TierSummaryRow[];
  tier4NamedRule: number;
  tier4Total: number;
} {
  const total = records.length;
  const byTier: TierSummaryRow[] = ([1, 2, 3, 4] as const).map((tier) => ({
    tier,
    names: records.filter((record) => record.tier === tier).length,
    total,
  }));
  const tier4Records = records.filter((record) => record.tier === 4);
  const tier4NamedRule = tier4Records.filter((record) =>
    record.routes.some((route) => route.tier === 4 && !hasNoRule(route.rule)),
  ).length;
  return { byTier, tier4NamedRule, tier4Total: tier4Records.length };
}

// ---------------------------------------------------------------- render

export interface RenderMeta {
  generatedOn: string;
  regenerateCommand: string;
  sourcePaths: string[];
}

export interface RenderInput {
  meta: RenderMeta;
  descriptionFields: Record<string, FieldAnalysisEntry>;
  existence: Record<string, ExistenceRow>;
  coveredGroups: CoveredGroup[];
  excludedLayers?: Record<string, string>;
}

function cellText(value: unknown): string {
  if (value === undefined || value === null || value === "") return "—";
  const text = String(value);
  return text.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

function backtickCell(name: string): string {
  return `\`${cellText(name)}\``;
}

function boolCell(value: boolean | null): string {
  if (value === null) return "—";
  return value ? "yes" : "no";
}

/** Behavior bullet 2 (`01.7-08` Task 1) — an empty `routes` array renders the
 * `subjectNote` in the route column rather than an empty cell, because D-15
 * makes an empty cell a finding and an unexplained blank indistinguishable
 * from an omission. A non-empty `routes` array renders each route's id, tier
 * and (when present) rule. */
function routesCell(record: FieldRecord): string {
  if (record.routes.length === 0) return cellText(record.subjectNote);
  return record.routes
    .map((route) => {
      const rulePart = hasNoRule(route.rule) ? "" : `, rule: ${route.rule}`;
      return `${route.id} (tier ${route.tier}${rulePart})`;
    })
    .join("; ");
}

function renderHeader(meta: RenderMeta): string[] {
  return [
    "# Replay field analysis",
    "",
    "> **GENERATED.** Do not hand-edit this file — regenerate with " +
      `\`${meta.regenerateCommand}\`. Diff it like any other generated ` +
      "artifact in `docs/generated/`; a stale copy is caught by " +
      `\`${meta.regenerateCommand} -- --check\`.`,
    `>`,
    `> Generated: ${meta.generatedOn}`,
    `> Sources: ${meta.sourcePaths.map((path) => `\`${path}\``).join(", ")}`,
    "",
  ];
}

function renderSummary(
  records: readonly FieldRecord[],
  excludedLayers: Record<string, string> | undefined,
): string[] {
  const lines: string[] = ["## Summary", ""];

  lines.push(
    "### By layer",
    "",
    "| layer | names | described | undecidable | no route (with reason) |",
    "| --- | ---: | ---: | ---: | ---: |",
  );
  for (const row of summarizeByLayer(records)) {
    lines.push(
      `| ${row.layer} | ${row.names} | ${row.described}/${row.names} | ` +
        `${row.undecidable}/${row.names} | ${row.noRouteWithReason}/${row.names} |`,
    );
  }
  if (excludedLayers !== undefined) {
    for (const layer of Object.keys(excludedLayers)) {
      lines.push(`| ${layer} (excluded) | 0 | — | — | — |`);
    }
  }
  lines.push("");
  if (excludedLayers !== undefined) {
    for (const [layer, reason] of Object.entries(excludedLayers)) {
      lines.push(`> \`${layer}\` is excluded from this table: ${reason}`, "");
    }
  }

  lines.push(
    "### By subject",
    "",
    "Answers `docs/PRODUCT.md` § 1's «не лише про себе» question — how many " +
      "names speak about someone OTHER than the player — readable without " +
      "running anything.",
    "",
    "| subject | names |",
    "| --- | ---: |",
  );
  for (const row of summarizeBySubject(records)) {
    lines.push(`| ${row.subject} | ${row.count}/${row.total} |`);
  }
  lines.push("");

  const tierSummary = summarizeByTier(records);
  lines.push("### By tier", "", "| tier | names |", "| --- | ---: |");
  for (const row of tierSummary.byTier) {
    lines.push(`| ${row.tier} | ${row.names}/${row.total} |`);
  }
  lines.push(
    `| tier-4 routes carrying a named rule | ${tierSummary.tier4NamedRule}/${tierSummary.tier4Total} |`,
    "",
  );

  return lines;
}

function findCoveredGroup(
  familyOrName: string,
  memberNames: readonly string[],
  coveredGroups: readonly CoveredGroup[],
): CoveredGroup | undefined {
  return coveredGroups.find(
    (group) =>
      group.group === familyOrName ||
      group.names.includes(familyOrName) ||
      memberNames.some((name) => group.names.includes(name)),
  );
}

function renderFieldsSection(
  records: readonly FieldRecord[],
  coveredGroups: readonly CoveredGroup[],
): string[] {
  const lines: string[] = ["## Fields", ""];
  const layers = [...new Set(records.map((record) => record.layer))].sort();

  for (const layer of layers) {
    lines.push(`### ${layer}`, "");
    const layerRecords = records.filter((record) => record.layer === layer);

    const families = new Map<string, FieldRecord[]>();
    for (const record of layerRecords) {
      const members = families.get(record.family) ?? [];
      members.push(record);
      families.set(record.family, members);
    }

    // "Sort families by member count descending so the big families are
    // found first" — ties broken alphabetically for determinism.
    const sortedFamilies = [...families.entries()].sort((a, b) => {
      const sizeDiff = b[1].length - a[1].length;
      if (sizeDiff !== 0) return sizeDiff;
      return a[0].localeCompare(b[0]);
    });

    for (const [family, members] of sortedFamilies) {
      const memberNames = members.map((member) => member.name);
      const group = findCoveredGroup(family, memberNames, coveredGroups);
      const sinceNote =
        group !== undefined ? ` — covered since \`${group.since}\`` : "";
      lines.push(
        `#### \`${family}\` — ${members.length} member${members.length === 1 ? "" : "s"}${sinceNote}`,
        "",
        "| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |",
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
      );
      const sortedMembers = [...members].sort((a, b) =>
        a.name.localeCompare(b.name),
      );
      for (const record of sortedMembers) {
        lines.push(
          `| ${backtickCell(record.name)} | ${backtickCell(record.family)} | ` +
            `${boolCell(record.declared)} | ${boolCell(record.observed)} | ` +
            `${boolCell(record.read)} | ${cellText(record.provenance)} | ` +
            `${cellText(record.description)} | ${routesCell(record)} | ` +
            `${cellText(record.tier)} | ${cellText(record.subject)} | ` +
            `${cellText(record.subjectNote)} |`,
        );
      }
      lines.push("");
    }
  }

  return lines;
}

interface UndecidableEvidenceShape {
  refereeAttempted?: string;
  rung?: number;
  number?: string;
  recordedIn?: string;
}

function renderUndecidableSection(records: readonly FieldRecord[]): string[] {
  const undecidableRecords = records
    .filter((record) => record.provenance === "undecidable")
    .sort((a, b) => a.name.localeCompare(b.name));

  const lines: string[] = [
    "## Undecidable",
    "",
    `${undecidableRecords.length}/${records.length} names carry an honest ` +
      "refusal rather than a meaning — the opacity auditable in one place " +
      "rather than scattered through the layer sections above.",
    "",
    "| name | family | rung | referee attempted | number | recorded in |",
    "| --- | --- | --- | --- | --- | --- |",
  ];
  for (const record of undecidableRecords) {
    const evidence = (record.evidence ?? {}) as UndecidableEvidenceShape;
    lines.push(
      `| ${backtickCell(record.name)} | ${backtickCell(record.family)} | ` +
        `${cellText(evidence.rung)} | ${cellText(evidence.refereeAttempted)} | ` +
        `${cellText(evidence.number)} | ${cellText(evidence.recordedIn)} |`,
    );
  }
  lines.push("");
  return lines;
}

/**
 * Renders the whole document. Deterministic: the same `input` always
 * produces byte-identical output (behavior bullet 1) — every collection
 * this function builds is EXPLICITLY sorted before being printed, never left
 * in object-insertion order.
 */
export function renderFieldAnalysisMarkdown(input: RenderInput): string {
  const existence = input.existence;
  const records = buildFieldRecords({
    descriptionFields: input.descriptionFields,
    existence,
  });

  const lines: string[] = [
    ...renderHeader(input.meta),
    ...renderSummary(records, input.excludedLayers),
    ...renderFieldsSection(records, input.coveredGroups),
    ...renderUndecidableSection(records),
  ];

  return `${lines.join("\n")}\n`;
}

# Phase 7: Повний запис матчу (Віха «База») - Pattern Map

**Mapped:** 2026-09-03
**Files analyzed:** ~35 (explicit/implied by `07-CONTEXT.md`'s decisions; Tasks 1-3 inherit their
file list from `01.5-CONTEXT.md`/`01.5-PATTERNS.md` verbatim, per D-03/`01.9-CONTEXT.md`)
**Analogs found:** every group below has a real, currently-shipping analog. Nothing in this
phase is a new architectural shape for the API/data layer — the parity half is a RENDER of
already-banked `matchMetadataPlayers` rows (`DerivedMatchMetadataPlayer` already exists in
`packages/core/src/domain/replayDerived.ts:1214`, zod door already exists in
`readDerivedPlayback.ts:809`). The one genuine gap is a line/area chart component for D-13's
economy curve — recharts is rule-mandated (`.claude/rules/frontend.md`) but not yet a dependency
anywhere in the workspace (verified: absent from `apps/web/package.json` and every other
`package.json` in the repo).

**Two corrections carried forward from `07-CONTEXT.md` § canonical_refs, both verified by
reading the files directly in this pass:**

- `packages/ui/src/DataTable.tsx` **exists** (101 lines, read in full) — a real `<table>` with
  `<caption>`, `scope="col"` headers, and an `empty` string. **It is not merely built — it is
  already in production use**: `apps/web/src/components/DamageSection.tsx` imports and renders it
  today (lines 1-8, 217-230), and `packages/ui/src/unusedComponents.test.ts`'s `IN_USE` list
  (line 62) already carries `"DataTable"` with the comment "01.5-06 (D-25) — the «Шкода» match
  view adopted this". **D-08's own note is stale**: there is nothing left to remove from `UNUSED`
  — `DataTable` was moved to `IN_USE` in the commit that shipped `DamageSection.tsx`'s table. A
  planner citing D-08's migration step would be planning already-done work.
- `apps/web/src/surfaces/MetricsTableSection.tsx:135` **does** carry the `overflow-x-auto`
  wrapper (`<div className="overflow-x-auto"><table className="w-full min-w-[640px] ...">`,
  read in full), and `DamageSection.tsx:219-220` carries a second, near-identical instance
  (`<div className="overflow-x-auto"><div className="min-w-[880px]">`). D-25's floor already has
  two independent, shipping precedents to copy — not zero.

---

## File Classification

### A. Tasks 1-3 — the three finders (`packages/core/src/analysis/`, D-19 of `1.5`)

Confirmed by direct grep of the live tree: **none of the three finders exist yet.**
`packages/core/src/analysis/` has no `mitigationSummary.ts`, `healingSummary.ts`, or
`effectsSummary.ts`/duration-summary file, and `disableIntervals.ts` still lives in
`apps/api/src/corpus/` (258 lines, read in full) — the move `1.5 D-19` calls for has not
happened. This whole group is greenfield inside `packages/core`, built on one proven template.

| New/Modified File                                                                                                                                                                                       | Role                             | Data Flow                                   | Closest Analog                                                | Match Quality |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------- | ------------------------------------------------------------- | ------------- |
| `packages/core/src/analysis/mitigationSummary.ts` (name TBD)                                                                                                                                            | service (pure finder)            | transform (event stream → per-hero summary) | `packages/core/src/analysis/damageSummary.ts`                 | exact         |
| `packages/core/src/analysis/mitigationSummary.test.ts`                                                                                                                                                  | test                             | —                                           | `damageSummary.test.ts`                                       | exact         |
| `packages/core/src/analysis/healingSummary.ts` (name TBD)                                                                                                                                               | service (pure finder)            | transform                                   | `damageSummary.ts`                                            | exact         |
| `packages/core/src/analysis/healingSummary.test.ts`                                                                                                                                                     | test                             | —                                           | `damageSummary.test.ts`                                       | exact         |
| `packages/core/src/analysis/disableIntervals.ts` (**moved** from `apps/api/src/corpus/`)                                                                                                                | service (pure finder)            | transform                                   | itself — no rewrite needed for the move, only the import path | exact         |
| `packages/core/src/analysis/disableIntervals.test.ts` (**moved**)                                                                                                                                       | test                             | —                                           | itself                                                        | exact         |
| `packages/core/src/index.ts`                                                                                                                                                                            | barrel export                    | —                                           | itself, `export * from "./analysis/damageSummary";` (line 45) | exact         |
| `apps/api/src/corpus/disableIntervals.ts` / `.test.ts`                                                                                                                                                  | **deleted** (superseded by move) | —                                           | —                                                             | —             |
| 7 importers of `disableIntervals`/`disableKind` (`deathStateProbe.ts`, `episodesProbe.ts`, `itemMatchupProbe.ts`, `disableCrowdProbe.ts`, `damageEnumProbe.ts`, `episodeFacts.ts`, `saveItemWindow.ts`) | callers                          | —                                           | grep-confirmed exhaustive list, verified in this pass         | exact         |

### B. `apps/api` services + routes — the three finder endpoints (mirrors `damageService.ts`/`damage.ts`)

| New/Modified File                                                                                                                                                                            | Role                            | Data Flow        | Closest Analog                                                        | Match Quality |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ---------------- | --------------------------------------------------------------------- | ------------- |
| `apps/api/src/services/mitigationService.ts`                                                                                                                                                 | service (zero-vendor-call read) | request-response | `apps/api/src/services/damageService.ts`                              | exact         |
| `apps/api/src/routes/mitigation.ts` + `mitigationRoutes.test.ts`                                                                                                                             | route + test                    | request-response | `apps/api/src/routes/damage.ts` + `damageRoutes.test.ts`              | exact         |
| `apps/api/src/services/healingService.ts` + route + test                                                                                                                                     | service+route+test trio         | request-response | same trio                                                             | exact         |
| `apps/api/src/services/effectsService.ts` (durations) + route + test, OR folded as extra fields on the Табло scoreboard payload (Claude's Discretion, D-20 only requires ONE summary column) | service+route+test trio         | request-response | same trio                                                             | exact         |
| `apps/api/src/app.ts`                                                                                                                                                                        | wiring (route registration)     | —                | itself, `registerDamageRoutes(app, deps, requireSession);` (line 228) | exact         |

### C. The parity half — «Табло» scoreboard, counters, itemisation timeline (D-07…D-13, D-18, D-19)

`DerivedMatchMetadataPlayer` (the domain type), the zod door, and the Go struct all already
exist end to end — this group is a render layer over banked data, closer in shape to
`teamLayerService.ts` (all-ten-players, cache-only) than to `damageService.ts` (stream summary
over an event array), because there is no per-event aggregation to do.

| New/Modified File                                                                                                                                                                                               | Role                                             | Data Flow        | Closest Analog                                                                                                              | Match Quality                         |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ---------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| `apps/api/src/services/matchScoreboardService.ts` (name TBD — reads `matchMetadataPlayers`)                                                                                                                     | service (zero-vendor-call read, all ten players) | request-response | `apps/api/src/services/teamLayerService.ts` (all-ten shape) + `damageService.ts` (coverage union, `getStreams` narrow read) | exact (composite of two real analogs) |
| `apps/api/src/routes/matchScoreboard.ts` (name TBD) + test                                                                                                                                                      | route + test                                     | request-response | `apps/api/src/routes/teamLayer.ts` (42 lines, read in full)                                                                 | exact                                 |
| An itemisation-timeline endpoint (reads `itemPurchases` + `inventorySnapshot` + `abilityUpgrades` + `levelUpTimes`) — Claude's Discretion on whether this is its own route or a field on the scoreboard payload | service+route                                    | request-response | `damageService.ts`'s `getStreams(matchId, [...])` narrow-read pattern (line 72)                                             | exact                                 |
| Per-minute economy (`graphNetWorth`/`graphHeroDamage`) — D-10 says this is a banked row with **zero computation**; likely a field on the same scoreboard payload rather than its own endpoint                   | service field                                    | request-response | same scoreboard service                                                                                                     | exact                                 |
| `apps/api/src/app.ts`                                                                                                                                                                                           | wiring                                           | —                | `registerTeamLayerRoutes(app, deps, requireSession);` (line 231)                                                            | exact                                 |

### D. `packages/core` — ten-player coverage pair (D-14)

| New/Modified File                                                                                                                                                | Role                       | Data Flow | Closest Analog                                          | Match Quality |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | --------- | ------------------------------------------------------- | ------------- |
| `packages/core/src/analysis/coveragePair.ts` (EXTENDED with a sibling function), OR a new file beside it (Claude's Discretion, `07-CONTEXT.md` leaves this open) | utility (pure computation) | transform | itself — `computeCoveragePair` (55 lines, read in full) | exact         |
| `packages/core/src/analysis/coveragePair.test.ts` (extended)                                                                                                     | test                       | —         | itself                                                  | exact         |

### E. `apps/web` — the seventh view, «Табло» (D-07, D-19's column order)

| New/Modified File                                                | Role                            | Data Flow        | Closest Analog                                                             | Match Quality             |
| ---------------------------------------------------------------- | ------------------------------- | ---------------- | -------------------------------------------------------------------------- | ------------------------- |
| `apps/web/src/routing.ts` (`MATCH_VIEW_IDS` extended to seven)   | router (pure hash parser)       | —                | itself — `MATCH_VIEW_IDS = ["report", "timeline", "damage"]` (line 42)     | exact (self-modification) |
| `apps/web/src/routing.test.ts`                                   | test                            | —                | itself                                                                     | exact                     |
| `apps/web/src/match/MatchPage.tsx`                               | component (view registry/shell) | —                | itself — `views: ShellNavItem[]` array + `MatchView` switch (lines 36-113) | exact (self-modification) |
| `apps/web/src/match/MatchScoreboardView.tsx` (name TBD, «Табло») | component (view, thin wrapper)  | request-response | `apps/web/src/match/MatchDamageView.tsx` (53 lines, read in full)          | exact                     |
| `apps/web/src/match/MatchScoreboardView.test.tsx`                | test                            | —                | `MatchDamageView.test.tsx`                                                 | exact                     |

### F. `apps/web` — «Табло»'s data sections

| New/Modified File                                                                                                        | Role                                       | Data Flow        | Closest Analog                                                                                                                                                                                                                                                    | Match Quality                |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------ | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `apps/web/src/components/ScoreboardSection.tsx` (two team blocks, one row per player, D-08/D-19 column order)            | component (data table, wide)               | request-response | `apps/web/src/components/DamageSection.tsx` (296 lines, read in full) — same `DataTable` import, same Radiant/Dire split, same `overflow-x-auto` wrapper                                                                                                          | exact                        |
| `apps/web/src/components/CountersSection.tsx` (D-18's Valve scores, own block)                                           | component (data table or card group)       | request-response | `DamageSection.tsx`'s coverage-branch + `DamageTypePlaceholder`'s "named hole, own labelled block" pattern (`MatchDamageView.tsx:34-53`)                                                                                                                          | exact                        |
| `apps/web/src/components/ItemisationTimelineSection.tsx` (D-09's one shared time axis, one row per player)               | component (wide data structure, new shape) | request-response | `DataTable` structurally (columns=metrics, rows=players) is the closest BUILT primitive, but the "one shared time axis" framing has no existing analog — see "No Analog Found"                                                                                    | role-match                   |
| `apps/web/src/components/EconomyCurveSection.tsx` (D-13's tab: net worth + XP curves, ten lines, death+purchase markers) | component (chart)                          | request-response | No chart-rendering analog exists (see "No Analog Found"); `ChronologyAxis` (`packages/ui/src/ChronologyAxis.tsx`, 252 lines, read in full) is the closest CONCEPTUAL analog for "markers over a time axis" but is a vertical list, not an SVG/recharts line chart | role-match (conceptual only) |
| `apps/web/src/i18n.tsx`                                                                                                  | dictionary (typed locale catalogs)         | —                | itself — `UiStrings` interface + `en`/`uk` object literals (lines 37-55, 410-414, 724-730)                                                                                                                                                                        | exact                        |
| `apps/web/src/api.ts`                                                                                                    | typed HTTP client                          | request-response | itself — `DamageHero`/`MatchDamageResponse`/`fetchMatchDamage` (lines 586-627), `TeamLayerResponse`/`fetchTeamLayer` (lines 631-646)                                                                                                                              | exact                        |
| `apps/web/src/App.routes.test.tsx`                                                                                       | test                                       | —                | itself                                                                                                                                                                                                                                                            | exact                        |

---

## Pattern Assignments

### 1. The finder template (Tasks 1-3, D-19)

**Analog:** `packages/core/src/analysis/damageSummary.ts` (368 lines, read in full).

**Imports** (`damageSummary.ts:1`):

```typescript
import type { DerivedDamageEvent } from "../domain/replayDerived";
```

Only a `type` import — no runtime dependency. The healing finder imports `DerivedHealEvent`
(does not exist yet — check whether Phase 1.3's HEAL stream banked a per-target type; if not,
this is a Task-1 sub-step), the mitigation finder likely needs `DerivedDamageEvent` +
`DerivedItemStateSample`/`DerivedModifierEvent`, the durations finder already has
`DerivedModifierEvent` (used by `disableIntervals.ts:1`).

**Core pattern — one pass over a banked stream, roster pre-seeded** (`damageSummary.ts:225-287`,
already excerpted in full in `01.5-PATTERNS.md` § Pattern 1 — re-read and confirmed unchanged in
this pass): every rostered hero gets a row even with zero events; absence is typed, never
zero-filled.

**Absence vs. zero, in the type itself** (`damageSummary.ts:142-153`, `UnattributedDamage`):
this is the concrete precedent for D-15 ("`—` means not read; `0` means a real zero") — the
convention is not new to this phase, it is the SAME discipline `damageSummary.ts` already
enforces for damage Valve itself credits to nobody.

**Test fixture convention** (`damageSummary.test.ts:1-47`, cited in `01.5-PATTERNS.md` and
re-confirmed live): a single fixture-builder function (`event(over)`) with named partial
overrides per scenario — copy for `heal(over)`, `modifier(over)`.

### 2. `disableIntervals.ts` — the move, verified unchanged since `01.5-PATTERNS.md`

**Source:** `apps/api/src/corpus/disableIntervals.ts` (258 lines, read in full in this pass —
byte-identical in shape to the excerpts `01.5-PATTERNS.md` recorded on 2026-09-01).

Its only import is a `type`-only reference to `@dotacoach/core`'s `DerivedModifierEvent`
(line 1) — no `node:*`, no drizzle, no DOM. Nothing blocks the move. `disableKind()`
(lines 20-26) is the wire's own typed-flag classifier, current form:

```typescript
export function disableKind(event: DerivedModifierEvent): string | undefined {
  if (event.stunDuration !== undefined && event.stunDuration > 0) return "stun";
  if (event.rootModifier === true) return "root";
  if (event.silenceModifier === true) return "silence";
  if (event.motionControllerModifier === true) return "motion";
  return undefined;
}
```

**Phase 7 does not rewrite this function** — `1.5 D-22`'s datafeed rewrite was a Phase 1.9
decision and `01.9-CONTEXT.md`'s 2026-09-03 stamp records the `stun_duration` referee as
"STILL UNBUILT" and explicitly NOT a blocker: durations render with their verdict number as a
visible label regardless (D-06/D-07 of `1.5`), fenced structurally from reaching a
`CoachInsight`. Copy `disableKind` and `buildDisableIntervals` verbatim on the move; do not
attempt the datafeed rewrite as part of this phase.

7 files import `disableIntervals`/`disableKind`/`buildDisableIntervals`/`PairingAudit` under
`apps/api/src` today (grep-verified in this pass): `apps/api/src/corpus/episodeFacts.ts`,
`apps/api/src/corpus/saveItemWindow.ts`, `apps/api/src/scripts/deathStateProbe.ts`,
`apps/api/src/scripts/disableCrowdProbe.ts`, `apps/api/src/scripts/damageEnumProbe.ts`,
`apps/api/src/scripts/episodesProbe.ts`, `apps/api/src/scripts/itemMatchupProbe.ts` — all need
their import path updated to `@dotacoach/core` (or a relative `packages/core` path) in the same
commit as the move.

### 3. The endpoint template (Group B, mirrors `damageService.ts` + `damage.ts`)

**Service — coverage union, zero vendor calls** (`damageService.ts:26-27`, `51-108`, read in
full):

```typescript
export type DamageCoverage =
  "ok" | "no-match" | "no-parse" | "no-damage-stream";

export async function buildMatchDamage(
  deps: { cache: VendorCache; replays?: DerivedReplayReader },
  matchId: number,
): Promise<MatchDamageResult> {
  const none = (coverage: DamageCoverage): MatchDamageResult => ({
    coverage,
    heroes: [],
    unattributed: [],
    events: 0,
  });
  const rawMatch = await deps.cache.getMatch(matchId);
  if (rawMatch === undefined || rawMatch === null) return none("no-match");
  const match = mapStratzMatch(rawMatch);
  if (deps.replays === undefined) return none("no-parse");
  // A narrow SELECT of only the columns this service reads — never the composed payload
  // (OOM precedent, STATE.md 2026-08-29).
  const raw = await deps.replays.getStreams(matchId, ["damage"]);
  if (raw === undefined) return none("no-parse");
  const parsed = readParsedReplay(raw, match);
  if (parsed?.damage === undefined) return none("no-damage-stream");
  const summary = summariseMatchDamage(
    parsed.damage,
    match.players.map((p) => p.heroId),
  );
  // ...map to response shape, attach heroName/isRadiant/steamAccountId...
}
```

Each new service (mitigation/healing/effects) copies this shape exactly, extends the coverage
union with its own `"no-X-stream"` member, and reads its own stream key via `getStreams`.

**Route — thin, session-scoped, params validated at the edge** (`damage.ts`, 46 lines, read in
full):

```typescript
const paramsSchema = z.object({
  steamAccountId: z.coerce.number().int().positive(),
  matchId: z.coerce.number().int().positive(),
});
export function registerDamageRoutes(app, deps, requireSession) {
  app.get(
    "/api/players/:steamAccountId/matches/:matchId/damage",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      if (!assertOwnAccount(request, reply, params.steamAccountId))
        return reply;
      return buildMatchDamage(
        { cache: deps.cache, replays: deps.replays },
        params.matchId,
      );
    },
  );
}
```

New routes: `/api/players/:steamAccountId/matches/:matchId/mitigation`, `.../healing`, and
whatever slug the durations/effects endpoint takes — registered in `apps/api/src/app.ts` beside
line 228's `registerDamageRoutes(app, deps, requireSession);`. The account in the path gates WHO
may ask; the response is all ten players, same as `damage.ts`'s own comment states (lines 20-23).

### 4. The «Табло» scoreboard service — the closer analog is `teamLayerService.ts`, not `damageService.ts`

**Analog:** `apps/api/src/services/teamLayerService.ts` (42 lines, read in full) +
`apps/api/src/routes/teamLayer.ts` (42 lines, read in full).

Unlike damage/mitigation/healing, the parity half needs **no per-event aggregation** — it reads
one already-banked per-player array (`matchMetadataPlayers`) and shapes it. `teamLayerService.ts`
is the closer template precisely because it is cache-only with no stream-summarising step:

```typescript
export async function buildTeamLayer(
  deps: { cache: Pick<VendorCache, "getMatch"> },
  matchId: number,
  viewerSteamAccountId?: number,
): Promise<TeamLayerResult> {
  const raw = await deps.cache.getMatch(matchId);
  if (raw === undefined || raw === null) return { coverage: "no-match" };
  const match = mapStratzMatch(raw);
  const viewer = match.players.find(
    (p) => p.steamAccountId === viewerSteamAccountId,
  );
  return {
    coverage: "ok",
    teamLayer: composeRoomTeamLayer(match),
    ...(viewer !== undefined ? { viewerIsRadiant: viewer.isRadiant } : {}),
  };
}
```

The scoreboard service's own read still needs `damageService.ts`'s `getStreams(matchId,
["matchMetadataPlayers"])` narrow-read discipline (not the composed/OOM-prone payload) — the
composite of both analogs is the correct template: `teamLayerService.ts`'s shape (all ten
players, cache/replay-only, no aggregation) plus `damageService.ts`'s narrow stream selection.

**Route** — copy `teamLayer.ts` verbatim, changing the path segment and the service call:

```typescript
export function registerTeamLayerRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  requireSession,
) {
  app.get(
    "/api/players/:steamAccountId/matches/:matchId/team-layer",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      if (!assertOwnAccount(request, reply, params.steamAccountId))
        return reply;
      return buildTeamLayer(
        { cache: deps.cache },
        params.matchId,
        params.steamAccountId,
      );
    },
  );
}
```

**The domain type is already banked** — `DerivedMatchMetadataPlayer`
(`packages/core/src/domain/replayDerived.ts:1214`) and its zod door
(`readDerivedPlayback.ts:809-960+`, read in full, field list confirmed): `farmScore`,
`fightScore`, `pushScore`, `supportScore`, `campsStacked`, `observerWardsPlaced`,
`sentryWardsPlaced`, `wardsDewarded`, `couriersKilled`, `supportGoldSpent`, `rampages`,
`tripleKills`, `aegisSnatched`, `rapiersPurchased`, `netWorthRank`, `stunDuration`,
`abilityUpgrades`, `graphHeroDamage`, `graphNetWorth`, `levelUpTimes`, `inventorySnapshot`,
`items`, `kills`, `avgGpmX16`/`avgXpmX16`/`bestGpmX16`/`avgStatsCalibrated` (the D-17-excluded
background fields — present in the schema, but the service must NOT surface them per D-17). No
Go parser change, no new migration, no new zod schema — this whole group is render-only.

**`itemPurchases`** (`readDerivedPlayback.ts:228-244`, read in full) already carries exactly
what D-04's Radiance claim needs: `timeSeconds`, `clockSeconds` (unbounded — a pre-horn buy is
negative by design), `item` (Valve's own string key), `buyerHeroId`.

### 5. The view + section template (D-07/D-08/D-19)

**View wrapper** (`MatchDamageView.tsx`, 53 lines, read in full):

```tsx
export function MatchDamageView({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const t = useUiStrings();
  return (
    <section aria-label={t.regionDamageView} className="flex flex-col gap-4">
      <p className="max-w-[66ch] text-copy-sm text-muted">{t.damageViewLead}</p>
      <DamageSection steamAccountId={steamAccountId} matchId={matchId} />
      <DamageTypePlaceholder />
    </section>
  );
}
```

`MatchScoreboardView.tsx` copies this exact shape: a lead paragraph, then the data section(s)
(`ScoreboardSection`, `CountersSection`, possibly `ItemisationTimelineSection` and
`EconomyCurveSection` as tabs per D-13 — "the tab is what answers the noise objection").

**The named-hole pattern, reusable for D-18's Valve-score block** (`MatchDamageView.tsx:34-53`,
`DamageTypePlaceholder`): a `Card` + `SectionHeading level="sub"` + a labelled note is the exact
shape D-18 asks for — "farmScore/fightScore/pushScore/supportScore render, in their OWN block,
explicitly labelled as Valve's opinion". Copy the wrapper, swap the placeholder text for the
four numbers.

**Data component — `DataTable`, side-grouped, coverage-branched, `overflow-x-auto`**
(`DamageSection.tsx`, 296 lines, read in full — this is the fullest working example of D-08's
exact ask, "two team blocks, one row per player, metrics as columns", already shipping):

```tsx
import { DataTable, type DataColumn } from "@dotacoach/ui";
// ...
const sideTable = (label: string, heroes: readonly DamageHero[]) =>
  heroes.length === 0 ? null : (
    <div className="overflow-x-auto">
      <div className="min-w-[880px]">
        <DataTable
          label={label}
          columns={columns}
          rows={heroes}
          rowKey={(hero) => String(hero.heroId)}
          empty={t.damageNoStream}
        />
      </div>
    </div>
  );
// ...
{
  sideTable("Radiant", radiant);
}
{
  sideTable("Dire", dire);
}
```

`ScoreboardSection.tsx` copies this verbatim: two `DataTable`s (Radiant/Dire — D-08's "two team
blocks"), columns built the same way `heroColumns()` (`DamageSection.tsx:71-170`) builds them —
a small `numeric(key, label, value, blankWhenZero)` helper per column, D-19's fixed column order
(level, K/D/A, net worth, GPM/XPM, LH/DN, damage, then the rest).

**`DataTable`'s own contract** (`packages/ui/src/DataTable.tsx`, 101 lines, read in full):

```tsx
export interface DataColumn<Row> {
  key: string;
  label: string;
  mono?: boolean;
  align?: "left" | "right";
  render: (row: Row) => ReactNode;
}
export interface DataTableProps<Row> {
  label: string; // the accessible name — the <caption>
  columns: readonly DataColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  empty: string; // said when there is nothing — never an empty grid
}
```

D-15's `—` (unread) vs. `0` (real zero) distinction is a `render` function's job per column —
`DamageSection.tsx`'s own `blankWhenZero` flag (lines 75-90) is the precedent for "render
differently when the value means something other than what it looks like", though it currently
renders BLANK for a true structural zero, not `—` for "not read". D-15's dash needs its OWN
render branch — checking whether the source FIELD is `undefined` (never read) versus `0`
(really recorded), not whether the value is falsy.

**Registering the seventh view** (`MatchPage.tsx:36-48`, `83-113`, read in full):

```tsx
const views: ShellNavItem[] = [
  { id: "report", label: t.viewReport, href: matchHref(matchId, "report") },
  { id: "timeline", label: t.viewTimeline, href: matchHref(matchId, "timeline") },
  { id: "damage", label: t.viewDamage, href: matchHref(matchId, "damage") },
];
function MatchView({ viewId, ... }) {
  if (viewId === "timeline") return <MatchTimelineView ... />;
  if (viewId === "damage") return <MatchDamageView ... />;
  return <MatchReportView ... />;
}
```

D-07 says «Табло» is FIRST in the row — this is the one place the copy-paste is not literal:
the new entry goes at the START of the `views` array, not appended, and the fallback branch
(`return <MatchReportView ... />`) is unaffected. `routing.ts`'s `MATCH_VIEW_IDS` const
(currently `["report", "timeline", "damage"]`, line 42) grows by the new id, and the fallback
logic at line 129 (`MATCH_VIEW_IDS.find((id) => id === requested) ?? "report"`) needs no change
— an unknown view id still resolves to `"report"`.

### 6. The team-block iteration precedent — `MatchTeamHeader.tsx`

**Analog:** `apps/web/src/match/MatchTeamHeader.tsx` (45 lines, read in full) — already renders
"the same all-ten layer the room shows, on the owner's own page" directly on `MatchPage.tsx`
(mounted once, above every view — see `MatchPage.tsx:70`). This is evidence that an all-ten,
two-team-grouped layer is not a new idea to this codebase; «Табло» is a wider, more detailed
version of the same shape, not a novel one. `MatchTeamHeader.tsx`'s `staleTime: Infinity`
(line 32, "the cached match is immutable — a refetch could only answer the same") is the correct
`useQuery` option for every new query hook in this phase.

### 7. Ten-player coverage pair (D-14)

**Analog:** `packages/core/src/analysis/coveragePair.ts` (55 lines, read in full).

```typescript
export interface CoveragePairInput {
  stream: string;
  banked: number;
  bankedAny: number;
  population: number;
}
export interface CoveragePair {
  stream: string;
  banked: number;
  bankedAny: number;
  population: number;
}
export function computeCoveragePair(input: CoveragePairInput): CoveragePair {
  return {
    stream: input.stream,
    banked: input.banked,
    bankedAny: input.bankedAny,
    population: input.population,
  };
}
```

This module's own header states "there is no division here, and there never will be" — D-14
inherits that clause exactly: a ten-player sibling counts a stream's presence across the ten
rows of ONE match (`population: 10`), never a percentage. The existing shape ALREADY generalises
to any population size (`population` is a plain parameter, not hardcoded to the corpus) — it is
plausible the ten-player case needs no new TYPE at all, only a new CALLER passing
`population: 10`. Confirm this before writing a parallel interface; a second interface is
justified only if the ten-player case needs a field the corpus-wide one does not (e.g. naming
which of the ten players is missing).

**The Ukrainian rendering split, already precedented** (`DamageSection.tsx:250-265`, read in
full):

```tsx
<p className="mb-3 font-mono text-copy-3xs text-dim">
  {t.damageCoveragePairLine(
    computeCoveragePair({
      stream: "damage",
      banked: data.events,
      bankedAny: data.events,
      population: data.events,
    }),
  )}
</p>
```

This is the SAME `computeCoveragePair` call the English CLI string
(`streamManifest.ts`'s `formatCoveragePair`) reads — one computation, two renderers, per
`1.5 D-21`. The ten-player pair follows the identical split: a `t.<name>CoveragePairLine`
function added to `UiStrings`, fed by the same core computation.

### 8. i18n additions (view labels, section headings, D-15's dash, D-18's labels)

**Analog:** `UiStrings` interface + `en`/`uk` object literals (`i18n.tsx`, header at line 37,
`en` block at 384+, `uk` block at 695+, all grep-confirmed live):

```typescript
viewReport: string;
viewTimeline: string;
viewDamage: string;
matchScreenName: (matchId: number) => string;
matchSignedOut: string;
```

```typescript
// en
viewReport: "Report", viewTimeline: "Timeline", viewDamage: "Damage",
```

```typescript
// uk
viewReport: "Звіт", viewTimeline: "Хронологія", viewDamage: "Шкода",
```

A new view label (e.g. `viewScoreboard: "Табло"`) is a `string` added to `UiStrings` and both
literal objects — TypeScript's object-literal completeness check is the mechanism that makes a
missing translation a compile error, not a convention to remember. D-16's deferral ("the
self-describing caption is DEFERRED... the dash stays; no wording is designed this phase") means
NO new `UiStrings` entry is needed for an explanatory caption — only the bare `"—"` character
itself, rendered inline wherever a value is `undefined`.

### 9. Client fetch pattern (api.ts)

**Analog:** `fetchMatchDamage` (`api.ts:619-627`) and `fetchTeamLayer` (`api.ts:638-646`), both
read in full:

```typescript
export async function fetchMatchDamage(
  steamAccountId: number,
  matchId: number,
): Promise<MatchDamageResponse> {
  return authedRequest<MatchDamageResponse>(
    steamAccountId,
    `/api/players/${steamAccountId}/matches/${matchId}/damage`,
  );
}
```

Every new endpoint (scoreboard, mitigation, healing, itemisation, possibly economy) gets a
matching `fetch*` function and a response interface, following this exact one-line-body shape.

---

## Shared Patterns

### Zero vendor calls on every read path

**Source:** `damageService.ts`'s own doc comment ("**ZERO vendor calls**", lines 13-24),
`teamLayerService.ts`'s doc comment ("0 vendor calls by contract"), restated identically.
**Apply to:** every new service in this phase — the whole parity half is a render of already-banked
rows; nothing here should ever call STRATZ/OpenDota.

### Coverage as a typed union, never a silent empty array

**Source:** `DamageCoverage = "ok" | "no-match" | "no-parse" | "no-damage-stream"`
(`damageService.ts:26-27`); `TeamLayerResult.coverage = "ok" | "no-match"`
(`teamLayerService.ts:15`).
**Apply to:** every new service's response shape — extend with a stream-specific
`"no-X-stream"` member, never reuse `"no-damage-stream"` for a different stream's absence.

### `—` vs. `0` (D-15) — a per-field render decision, not a global formatter

**Source:** no existing renderer does this exact thing yet (`DamageSection.tsx`'s
`blankWhenZero` renders EMPTY for a true zero, the opposite convention). This phase introduces
the distinction fresh: every table cell whose source field is `undefined` (never read) renders
`"—"`; a field that IS present and reads `0` renders `"0"`. Both states must be reachable from
the SAME `render` function by checking the raw field's presence, not its truthiness.
**Apply to:** every `DataColumn.render` in `ScoreboardSection.tsx`, `CountersSection.tsx`,
`ItemisationTimelineSection.tsx`.

### D-05's parity floor overrides D-01's measured cut, never the reverse

**Source:** `07-CONTEXT.md` D-05, D-01. **Apply to:** whatever fill-rate script Task 0
(D-01's measurement) produces — it may only decide whether to build a column ABOVE the Dota
client's own post-match screen; nothing the client already shows may be cut by a low fill rate.

### One place a new stream is registered (inherited convention, not new to this phase)

**Source:** `apps/api/src/corpus/streamManifest.ts`'s `DERIVED_STREAMS` array (own doc comment,
lines 41-45: "This array is the ONE place a new stream is registered"). **Not touched by this
phase** — `matchMetadataPlayers`, `itemPurchases`, `gameEvents` etc. are already registered
(lines 95-104 of `streamManifest.ts`, read in full). Cited here only so a planner does not
duplicate the registration by mistake; there is no new Go stream in this phase.

### Typed i18n dictionary, compile-time-enforced completeness

**Source:** `UiStrings` + `en`/`uk` object literals (`i18n.tsx`).
**Apply to:** every new view label, section heading, coverage-absence sentence, D-18's four
score labels, D-19's column headers.

### The named-hole pattern for an unverified/unpublished value

**Source:** `DamageTypePlaceholder` (`MatchDamageView.tsx:34-53`) — a `Card` +
`SectionHeading level="sub"` + a labelled note, never a silently-omitted section.
**Apply to:** D-18's Valve-score block ("explicitly labelled as Valve's opinion with an
undocumented formula") and D-20's duration summary column (its "visible verdict label").

---

## No Analog Found

| File                                                                                                                                                            | Role                                        | Data Flow        | Reason                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/components/EconomyCurveSection.tsx` (D-13's net-worth/XP curve, ten lines, death+purchase markers, own tab)                                       | component (line chart)                      | request-response | **Verified absent, not merely unfound**: `recharts` is not a dependency anywhere in the workspace (`grep -rn recharts` over every `package.json` in the repo returned nothing; `apps/web/package.json`'s full `dependencies` list read and contains only `@dotacoach/ui`, `@tanstack/react-query`, `react`, `react-dom`). `.claude/rules/frontend.md` mandates recharts as the one charting library to introduce, so this is a real gap the planner must budget as "add a new runtime dependency" (`CLAUDE.md` § Tooling: "New runtime dependency? Justify it first."), not a copy-paste task. `packages/ui/src/ChronologyAxis.tsx` (252 lines, read in full) is the closest CONCEPTUAL precedent for "coloured markers over a time axis", but it renders a vertical `<ul>` of discrete moments, not a continuous numeric curve with ten simultaneous series — porting its geometry to an SVG/recharts line chart is a new component, not an adaptation. |
| `apps/web/src/components/ItemisationTimelineSection.tsx` (D-09's ONE shared time axis, one row per player, readable "what did the enemies have at that second") | component (wide, time-keyed data structure) | request-response | `DataTable` (columns × rows) is the closest BUILT primitive and can render "one row per player", but D-09's requirement is specifically a SHARED time axis across all ten rows simultaneously (so a reader can read one moment down all ten players) — no existing component in `packages/ui` or `apps/web` renders a shared-axis, multi-row timeline; `ChronologyAxis` is single-track (one axis, sequential moments), not one-axis-many-rows. Budget genuine design time here.                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| The `—` (unread) vs. `0` (real zero) render convention (D-15)                                                                                                   | rendering convention                        | —                | `DamageSection.tsx`'s existing `blankWhenZero` flag (lines 75-90) renders BLANK for a true zero (the opposite need) — there is no existing `DataColumn.render` in this repo that distinguishes "field absent" from "field present and zero" by checking presence rather than truthiness. Straightforward to write (see Shared Patterns above), but it is new, not copied.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

---

## Metadata

**Analog search scope:** `packages/core/src/analysis/`, `packages/core/src/domain/replayDerived.ts`,
`packages/core/src/index.ts`, `apps/api/src/services/`, `apps/api/src/routes/`,
`apps/api/src/corpus/readDerivedPlayback.ts`, `apps/api/src/corpus/streamManifest.ts`,
`apps/api/src/corpus/disableIntervals.ts`, `apps/api/src/app.ts`,
`services/replay-parser/internal/parse/metadatafile.go`, `apps/web/src/match/`,
`apps/web/src/components/`, `apps/web/src/surfaces/`, `apps/web/src/i18n.tsx`,
`apps/web/src/routing.ts`, `apps/web/src/api.ts`, `packages/ui/src/DataTable.tsx`,
`packages/ui/src/ChronologyAxis.tsx`, `packages/ui/src/unusedComponents.test.ts`,
`apps/web/package.json` and every other `package.json` (recharts check).

**Files read in full in this pass:** `07-CONTEXT.md`, `damageSummary.ts` (368 lines),
`coveragePair.ts` (55 lines), `laneCreepDuel.ts` (347 lines), `DataTable.tsx` (101 lines),
`unusedComponents.test.ts` (111 lines), `MatchPage.tsx` (113 lines), `routing.ts` (235 lines),
`MetricsTableSection.tsx` (284 lines), `01.5-PATTERNS.md` (738 lines, prior pattern map),
`DamageSection.tsx` (296 lines), `MatchDamageView.tsx` (53 lines), `MatchTeamHeader.tsx`
(45 lines), `damageService.ts` (108 lines), `damage.ts` route (46 lines), `disableIntervals.ts`
(258 lines), `01.9-CONTEXT.md` (145 lines), `teamLayerService.ts` (42 lines), `teamLayer.ts`
route (42 lines), `coverageSentence.ts` (29 lines), `ChronologyAxis.tsx` (252 lines),
`teamChronology.tsx` (214 lines), `apps/web/package.json` (36 lines).
**Files read by targeted section:** `readDerivedPlayback.ts` (`matchMetadataPlayersSchema`
lines 809-960+, `itemPurchasesSchema`/`itemUsesSchema`/`damageSchema` lines 228-287),
`streamManifest.ts` (header + `DERIVED_STREAMS` array), `replayDerived.ts`
(`DerivedMatchMetadataPlayer` and related grep hits), `app.ts` (route-registration grep),
`api.ts` (damage/team-layer sections), `i18n.tsx` (view-label grep), `.planning/ROADMAP.md`
(Phase 7 entry).
**Pattern extraction date:** 2026-09-03.

import { computeCoveragePair, displayNameForKey } from "@dotacoach/core";
import {
  Card,
  Chip,
  DataTable,
  SectionHeading,
  type DataColumn,
} from "@dotacoach/ui";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import {
  fetchMatchDamage,
  type DamageHero,
  type MatchDamageResponse,
} from "../api";
import { useUiStrings, type UiStrings } from "../i18n";
import { useMatchWindow } from "../match/MatchWindowContext";
import { HeroPortrait } from "./HeroPortrait";

/**
 * The match damage view (SPEC-0046): all ten players, over the stream our own
 * parser banks.
 *
 * **It is a dashboard and it carries no lesson**, which is why it renders below
 * the insights rather than among them: `.claude/rules/analysis-quality.md`
 * calls stat recitation a product with no future, and Valve ships damage
 * accounting itself. What this adds is a person's ability to check our numbers
 * against their memory of the game.
 *
 * Two things it must say out loud rather than imply, both measured: absence of
 * the stream is «nobody looked» and not a zero, and the leading number is the
 * CLIENT's — own hands plus owned units, because that is Valve's own
 * attribution rule (SPEC-0048). What the page still cannot claim is that every
 * summon found its owner: the ones that did not are named, by unit, in the
 * block at the bottom.
 */

/**
 * Valve's own display name where we have one, the mechanically prettified key
 * where we do not (SPEC-0047).
 *
 * The table is generated from Valve's `name_loc` — not knowledge we wrote — so
 * it is not the unverified label table SPEC-0035 bans; that ban is what the
 * previous version of this comment mistook for «no source exists». There is
 * no third branch on purpose: a key the table does not answer for renders as
 * the key, never as an invented label.
 */
function prettifySource(inflictor: string, plainAttack: string): string {
  if (inflictor === "PLAIN_ATTACK") return plainAttack;
  return (
    displayNameForKey(inflictor) ??
    inflictor.replace(/^item_/, "").replace(/_/g, " ")
  );
}

/**
 * The columns `DataTable` (packages/ui) renders per hero (01.5-06, D-25's
 * wide-table adoption). `total` leads, because it is the number this player
 * saw on their own end-of-match screen; `dealtToHeroes` stays beside it
 * rather than behind a breakdown, because which half a player moved is the
 * fact worth keeping.
 *
 * `fromOwnedUnits`/`selfInflicted`/`dealtToIllusions` render as a BLANK cell
 * rather than "0" when a hero has none — the header still names the column
 * (unlike the old `<dl>` layout, a table's header exists once for the whole
 * side rather than once per hero), but a column of zeros on most heroes
 * would still be noise around the number worth seeing. Every value here is
 * displayed verbatim off `DamageHero` — never summed, averaged or rounded —
 * which is what lets criterion 2's tracing test hold for this section.
 */
function heroColumns(
  t: UiStrings,
  viewerAccountId: number | undefined,
): DataColumn<DamageHero>[] {
  const numeric = (
    key: string,
    label: string,
    value: (hero: DamageHero) => number,
    blankWhenZero: boolean,
  ): DataColumn<DamageHero> => ({
    key,
    label,
    mono: true,
    align: "right",
    render: (hero) => {
      const n = value(hero);
      if (blankWhenZero && n <= 0) return "";
      return n.toLocaleString();
    },
  });

  return [
    {
      key: "hero",
      label: t.damageHeroColumnLabel,
      render: (hero) => (
        <span className="flex items-center gap-2 font-medium text-hi">
          {/* Portrait per the canonical ракурс (SPEC-0075) — alt stays empty
              because the name rides beside it (HeroPortrait's contract). */}
          <HeroPortrait heroId={hero.heroId} />
          {hero.heroName}
          {viewerAccountId !== undefined &&
            hero.steamAccountId === viewerAccountId && (
              <Chip tone="neutral">{t.youChip}</Chip>
            )}
        </span>
      ),
    },
    numeric("total", t.damageTotalToHeroes, (hero) => hero.total, false),
    numeric(
      "dealtToHeroes",
      t.damageDealtToHeroes,
      (hero) => hero.dealtToHeroes,
      false,
    ),
    numeric(
      "takenFromHeroes",
      t.damageTakenFromHeroes,
      (hero) => hero.takenFromHeroes,
      false,
    ),
    numeric(
      "dealtToBuildings",
      t.damageToBuildings,
      (hero) => hero.dealtToBuildings,
      false,
    ),
    numeric(
      "dealtToOther",
      t.damageToOther,
      (hero) => hero.dealtToOther,
      false,
    ),
    // These three are excluded from `dealtToHeroes`, which is what makes that
    // column equal Valve's own counter — so each stays its own column rather
    // than folding into the total silently.
    numeric(
      "fromOwnedUnits",
      t.damageFromOwnedUnits,
      (hero) => hero.fromOwnedUnits,
      true,
    ),
    numeric(
      "selfInflicted",
      t.damageSelfInflicted,
      (hero) => hero.selfInflicted,
      true,
    ),
    numeric(
      "dealtToIllusions",
      t.damageToIllusions,
      (hero) => hero.dealtToIllusions,
      true,
    ),
    {
      key: "sources",
      label: t.damageSourcesLabel,
      render: (hero) =>
        hero.bySource.length === 0
          ? ""
          : hero.bySource
              .slice(0, 3)
              .map(
                (source) =>
                  `${prettifySource(source.inflictor, t.damagePlainAttack)} ${source.value.toLocaleString()}`,
              )
              .join(" · "),
    },
  ];
}

/**
 * ONE query for the whole «Шкода» view (07.1-07 Task 5).
 *
 * Both things on that screen — this table and `DamageMatrixSection` above it
 * — read the same response, so they share a hook rather than each writing a
 * key. Two keys that must be identical are two places for a window to go
 * missing from one of them, and the visible result would be a matrix and a
 * total describing different stretches of the same game with nothing on
 * screen saying so.
 *
 * The committed window — and only the committed window — is appended after
 * the shipped members, on `EffectMatrixSection`'s own precedent. Untouched,
 * the key is byte-identical to the shipped one. `keepPreviousData` shows the
 * previous window's numbers while the next ones load, never a blank table.
 */
export function useMatchDamageQuery(steamAccountId: number, matchId: number) {
  const { committedWindow } = useMatchWindow();
  return useQuery({
    queryKey:
      committedWindow === undefined
        ? (["damage", steamAccountId, matchId] as const)
        : ([
            "damage",
            steamAccountId,
            matchId,
            committedWindow.fromSeconds,
            committedWindow.toSeconds,
          ] as const),
    queryFn: () => fetchMatchDamage(steamAccountId, matchId, committedWindow),
    placeholderData: keepPreviousData,
  });
}

export function DamageSection({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const query = useMatchDamageQuery(steamAccountId, matchId);

  if (query.isPending || query.isError) return null;
  return (
    <DamageSectionBody data={query.data} viewerAccountId={steamAccountId} />
  );
}

/**
 * The presentational half, split off so the room (SPEC-0073) can feed it from
 * the token door — the data is viewer-neutral either way, only the fetch
 * differs. Since SPEC-0075 Phase 2 the rows GROUP BY SIDE (the server names
 * `isRadiant` off the cached roster); rows the roster could not side render
 * in one ungrouped list — an honest malformation, not a hidden one.
 */
export function DamageSectionBody({
  data,
  viewerAccountId,
}: {
  data: MatchDamageResponse;
  viewerAccountId?: number;
}) {
  const t = useUiStrings();
  const radiant = data.heroes.filter((hero) => hero.isRadiant === true);
  const dire = data.heroes.filter((hero) => hero.isRadiant === false);
  const unsided = data.heroes.filter((hero) => hero.isRadiant === undefined);
  const columns = heroColumns(t, viewerAccountId);

  // D-25's floor: every wide table scrolls inside its own `overflow-x-auto`
  // container — never the page body — and the inner `min-w-` keeps the
  // columns from crushing together before the scrollbar appears
  // (`MetricsTableSection.tsx`'s own pattern). `DataTable`'s own `empty`
  // string is never reached here: a side with no heroes renders no table at
  // all, on the same "absence is an answer, not an empty grid" rule the
  // coverage branch below already carries.
  const sideTable = (label: string, heroes: readonly DamageHero[]) =>
    heroes.length === 0 ? null : (
      <div className="relative overflow-x-auto">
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

  return (
    <section aria-label={t.damageHeading} className="mt-6">
      <SectionHeading>{t.damageHeading}</SectionHeading>
      {data.coverage !== "ok" ? (
        // One named line, never an empty table: the whole read edge keeps
        // «nobody looked» apart from «nothing happened», and this is where a
        // careless UI would throw that away.
        <Card>
          <p className="text-sm text-muted">{t.damageNoStream}</p>
        </Card>
      ) : (
        <Card>
          {/* The SPEC-0056 hole, said once for the section: the phys/magic/
              pure split failed its own decode bar, so the type stays UNNAMED
              — never guessed (the canonical ракурс draws the same hole). */}
          <p className="mb-1 font-mono text-copy-3xs text-dim">
            {t.damageTypeHeading}: {t.damageTypeUnnamed}
          </p>
          {/* The damage stream's coverage pair (D-21) — the SAME structured
              pair the CLI's English line reads, over `computeCoveragePair`.
              `events` is the payload's own field, shown verbatim on both
              halves: this section's `coverage` is all-or-nothing per match,
              so `banked`/`bankedAny`/`population` coincide here — never
              computed, never divided. */}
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
          <div className="flex flex-col gap-4">
            {/* Side is «Radiant»/«Dire» verbatim — the game's own words, on
                the same rule `roomNetworthFinal` already follows. */}
            {sideTable("Radiant", radiant)}
            {sideTable("Dire", dire)}
            {sideTable(t.damageHeading, unsided)}
          </div>
          {data.unattributed.length > 0 && (
            <div className="mt-4 border-t border-hairline pt-3">
              <p className="font-medium text-hi">
                {t.damageUnattributedHeading}
              </p>
              <p className="mt-1 text-sm text-muted">
                {t.damageUnattributedNote}
              </p>
              <ul className="mt-2 text-sm text-body">
                {data.unattributed.slice(0, 5).map((row) => (
                  <li key={row.unit}>
                    {row.unit.replace(/^npc_dota_/, "").replace(/_/g, " ")}{" "}
                    {row.value.toLocaleString()}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      )}
    </section>
  );
}

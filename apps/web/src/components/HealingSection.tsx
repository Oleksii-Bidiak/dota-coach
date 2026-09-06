import {
  Card,
  DataTable,
  SectionHeading,
  type DataColumn,
} from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";

import {
  fetchMatchHealing,
  type HealingHero,
  type MatchHealingResponse,
} from "../api";
import { useUiStrings, type UiStrings } from "../i18n";

/**
 * The match healing section (Phase 7, 07-08) — who healed whom, over
 * 07-06's `/healing` endpoint. On `DamageSection.tsx`'s exact template: two
 * `DataTable`s (Radiant/Dire), `healFromRegen`/`healFromLifesteal` kept in
 * their own columns rather than folded into the total (`1.5 D-16`).
 */

function healingColumns(t: UiStrings): DataColumn<HealingHero>[] {
  const numeric = (
    key: string,
    label: string,
    value: (hero: HealingHero) => number,
  ): DataColumn<HealingHero> => ({
    key,
    label,
    mono: true,
    align: "right",
    render: (hero) => value(hero).toLocaleString(),
  });

  return [
    {
      key: "hero",
      label: t.healingHeroColumnLabel,
      render: (hero) => hero.heroName,
    },
    numeric(
      "received",
      t.healingReceivedColumnLabel,
      (hero) => hero.healingReceived,
    ),
    numeric("given", t.healingGivenColumnLabel, (hero) => hero.healingGiven),
    numeric(
      "regen",
      t.healingRegenColumnLabel,
      (hero) => hero.receivedFromRegen,
    ),
    numeric(
      "lifesteal",
      t.healingLifestealColumnLabel,
      (hero) => hero.receivedFromLifesteal,
    ),
  ];
}

export function HealingSection({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const query = useQuery({
    queryKey: ["healing", steamAccountId, matchId],
    queryFn: () => fetchMatchHealing(steamAccountId, matchId),
    staleTime: Infinity,
  });

  if (query.isPending || query.isError) return null;
  return <HealingSectionBody data={query.data} />;
}

/** The presentational half, split off on `DamageSectionBody`'s own precedent. */
export function HealingSectionBody({ data }: { data: MatchHealingResponse }) {
  const t = useUiStrings();
  const radiant = data.heroes.filter((hero) => hero.isRadiant === true);
  const dire = data.heroes.filter((hero) => hero.isRadiant === false);
  const unsided = data.heroes.filter((hero) => hero.isRadiant === undefined);
  const columns = healingColumns(t);

  const sideTable = (label: string, heroes: readonly HealingHero[]) =>
    heroes.length === 0 ? null : (
      // D-25's floor: every wide table scrolls inside its own
      // overflow-x-auto container, never the page body.
      <div className="relative overflow-x-auto">
        <div className="min-w-[720px]">
          <DataTable
            label={label}
            columns={columns}
            rows={heroes}
            rowKey={(hero) => String(hero.heroId)}
            empty={t.healingNoStream}
          />
        </div>
      </div>
    );

  return (
    <section aria-label={t.healingHeading} className="mt-6">
      <SectionHeading>{t.healingHeading}</SectionHeading>
      {data.coverage !== "ok" ? (
        <Card>
          <p className="text-sm text-muted">{t.healingNoStream}</p>
        </Card>
      ) : (
        <Card>
          <div className="flex flex-col gap-4">
            {/* Side is «Radiant»/«Dire» verbatim, on `DamageSection.tsx`'s
                own rule. */}
            {sideTable("Radiant", radiant)}
            {sideTable("Dire", dire)}
            {sideTable(t.healingHeading, unsided)}
          </div>
          {data.unattributed.length > 0 && (
            <div className="mt-4 border-t border-hairline pt-3">
              <p className="font-medium text-hi">
                {t.healingUnattributedHeading}
              </p>
              <p className="mt-1 text-sm text-muted">
                {t.healingUnattributedNote}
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

import { formatMatchClock } from "@dotacoach/core";
import {
  Card,
  DataTable,
  SectionHeading,
  type DataColumn,
} from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";

import {
  fetchMatchMitigation,
  type MatchMitigationResponse,
  type MitigationWindow,
} from "../api";
import { useUiStrings, type UiStrings } from "../i18n";

/**
 * The match mitigation section (Phase 7, 07-08) — protection windows per
 * hero, over 07-06's `/mitigation` endpoint. On `DamageSection.tsx`'s
 * template: `useQuery` with `staleTime: Infinity`, hide on loading/error (a
 * documented gap `DamageSection.tsx` already carries, not repeated here as a
 * new one), a coverage branch, then the data.
 *
 * **No amount column, and a named hole where one would go** (`1.5 D-15`).
 * `MitigationWindow` structurally carries no amount field — see `api.ts`'s
 * own doc comment — so there is nothing to render as one; the hole below
 * says WHY, rather than the column silently not existing.
 */

function mitigationColumns(t: UiStrings): DataColumn<MitigationWindow>[] {
  return [
    {
      key: "hero",
      label: t.mitigationHeroColumnLabel,
      render: (window) => window.heroName,
    },
    {
      key: "ability",
      label: t.mitigationAbilityColumnLabel,
      render: (window) => window.ability,
    },
    {
      key: "from",
      label: t.mitigationFromColumnLabel,
      mono: true,
      align: "right",
      render: (window) => formatMatchClock(window.fromSeconds),
    },
    {
      key: "to",
      label: t.mitigationToColumnLabel,
      mono: true,
      align: "right",
      render: (window) => formatMatchClock(window.toSeconds),
    },
  ];
}

export function MitigationSection({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const query = useQuery({
    queryKey: ["mitigation", steamAccountId, matchId],
    queryFn: () => fetchMatchMitigation(steamAccountId, matchId),
    // The cached match is immutable — a refetch could only answer the same.
    staleTime: Infinity,
  });

  if (query.isPending || query.isError) return null;
  return <MitigationSectionBody data={query.data} />;
}

/**
 * The presentational half, split off on `DamageSectionBody`'s own precedent —
 * the data is viewer-neutral, so a test can drive it without the query.
 */
export function MitigationSectionBody({
  data,
}: {
  data: MatchMitigationResponse;
}) {
  const t = useUiStrings();
  const columns = mitigationColumns(t);

  return (
    <section aria-label={t.mitigationHeading} className="mt-6">
      <SectionHeading>{t.mitigationHeading}</SectionHeading>
      {data.coverage !== "ok" ? (
        // One named line, never an empty table: the read edge keeps «nobody
        // looked» apart from «nothing happened» (`DamageSection.tsx`'s own
        // rule).
        <Card>
          <p className="text-sm text-muted">{t.mitigationNoStream}</p>
        </Card>
      ) : (
        <Card>
          {/* D-25's floor: every wide table scrolls inside its own
              overflow-x-auto container, never the page body. */}
          <div className="overflow-x-auto">
            <div className="min-w-[640px]">
              <DataTable
                label={t.mitigationHeading}
                columns={columns}
                rows={data.windows}
                rowKey={(window) =>
                  `${window.heroId}-${window.ability}-${window.fromSeconds}`
                }
                empty={t.mitigationEmpty}
              />
            </div>
          </div>
        </Card>
      )}
      <MitigationAmountPlaceholder />
    </section>
  );
}

/**
 * The mitigation AMOUNT, drawn as a named hole rather than as data — on
 * `DamageTypePlaceholder`'s shape (`MatchDamageView.tsx`). `mitigationService.ts`
 * measured that `DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED` appears in no
 * replay at all; a guess at an amount here would be a plausible invented
 * fact, and those are the ones that destroy trust rather than the obviously
 * wrong ones (`.claude/rules/analysis-quality.md`).
 */
function MitigationAmountPlaceholder() {
  const t = useUiStrings();
  return (
    <Card className="mt-3">
      <SectionHeading level="sub">{t.mitigationAmountHeading}</SectionHeading>
      <p className="mt-1 font-mono text-copy-2xs text-dim">
        {t.mitigationAmountUnnamed}
      </p>
    </Card>
  );
}

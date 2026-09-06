import { heroName } from "@dotacoach/core";
import {
  Card,
  DataTable,
  SectionHeading,
  type DataColumn,
} from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";

import {
  fetchMatchEffects,
  type EffectsEntry,
  type MatchEffectsResponse,
} from "../api";
import { optionalNumeric } from "./dataTableHelpers";
import { useUiStrings, type UiStrings } from "../i18n";

/**
 * The match effects section (Phase 7, 07-08) — declared-vs-actual control
 * durations, hero→hero, for BOTH teams (`1.5 D-10`/`D-12`/`D-14`), over
 * 07-06's `/effects` endpoint.
 *
 * **This is where criterion 5's visible verdict label ships.** `EffectsSection`
 * only ever RENDERS the table below and, when the payload says so, the label
 * — it computes nothing and converts nothing into a `CoachInsight`. That
 * boundary is what `unverifiedFence.test.ts` (`@dotacoach/core`) protects on
 * the core side; a duration reaching an insight or a Phase 1.6 answer payload
 * is still forbidden, unchanged by this table making no claim.
 *
 * `entries[].sourceHeroId`/`bearerHeroId` carry no display name attached
 * server-side (`effectsService.ts`'s own doc comment) — resolved here through
 * the same pure `heroName()` export the server itself uses, so a change to
 * the name table never needs two edits.
 */

/**
 * `stun`/`root`/`silence`/`motion` — `disableKind`'s own closed vocabulary
 * (`@dotacoach/core`). A kind outside it renders verbatim rather than a
 * fabricated label: the four above are the only values the datafeed's own
 * classification currently produces, but a raw fallback keeps this table
 * honest if that ever changes.
 */
function kindLabel(t: UiStrings, kind: string): string {
  switch (kind) {
    case "stun":
      return t.effectsKindStun;
    case "root":
      return t.effectsKindRoot;
    case "silence":
      return t.effectsKindSilence;
    case "motion":
      return t.effectsKindMotion;
    default:
      return kind;
  }
}

function effectsColumns(t: UiStrings): DataColumn<EffectsEntry>[] {
  return [
    {
      key: "source",
      label: t.effectsSourceHeroColumnLabel,
      render: (entry) => heroName(entry.sourceHeroId),
    },
    {
      key: "bearer",
      label: t.effectsBearerHeroColumnLabel,
      render: (entry) => heroName(entry.bearerHeroId),
    },
    {
      key: "kind",
      label: t.effectsKindColumnLabel,
      render: (entry) => kindLabel(t, entry.kind),
    },
    // Durations, not clock positions — `optionalNumeric` (third real use,
    // extracted 07-08) renders `—` for the open-ended case rather than `0`
    // (D-15: absence is never a zero).
    optionalNumeric(
      "declared",
      t.effectsDeclaredColumnLabel,
      (entry) => entry.declaredSeconds,
      (value) => t.effectsSecondsValue(value),
    ),
    optionalNumeric(
      "actual",
      t.effectsActualColumnLabel,
      (entry) => entry.actualSeconds,
      (value) => t.effectsSecondsValue(value),
    ),
    optionalNumeric(
      "purged",
      t.effectsPurgedColumnLabel,
      (entry) => entry.purgedSeconds,
      (value) => t.effectsSecondsValue(value),
    ),
  ];
}

export function EffectsSection({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const query = useQuery({
    queryKey: ["effects", steamAccountId, matchId],
    queryFn: () => fetchMatchEffects(steamAccountId, matchId),
    staleTime: Infinity,
  });

  if (query.isPending || query.isError) return null;
  return <EffectsSectionBody data={query.data} />;
}

/** The presentational half, split off on `DamageSectionBody`'s own precedent. */
export function EffectsSectionBody({ data }: { data: MatchEffectsResponse }) {
  const t = useUiStrings();
  const columns = effectsColumns(t);
  // Criterion 5: the label's presence is driven by the payload's OWN flag,
  // never hardcoded — the day a referee lands, core flips one constant and
  // every entry stops carrying `unverified: true`, and this label disappears
  // with no web edit.
  const anyUnverified = data.entries.some((entry) => entry.unverified);

  return (
    <section aria-label={t.effectsHeading} className="mt-6">
      <SectionHeading>{t.effectsHeading}</SectionHeading>
      {data.coverage !== "ok" ? (
        <Card>
          <p className="text-sm text-muted">{t.effectsNoStream}</p>
        </Card>
      ) : (
        <Card>
          <div className="relative overflow-x-auto">
            <div className="min-w-[760px]">
              <DataTable
                label={t.effectsHeading}
                columns={columns}
                rows={data.entries}
                rowKey={(entry) =>
                  [
                    entry.sourceHeroId,
                    entry.bearerHeroId,
                    entry.kind,
                    entry.declaredSeconds ?? "x",
                    entry.actualSeconds ?? "x",
                    entry.purgedSeconds ?? "x",
                  ].join("-")
                }
                empty={t.effectsEmpty}
              />
            </div>
          </div>
        </Card>
      )}
      {anyUnverified && <EffectsUnverifiedLabel />}
    </section>
  );
}

/**
 * Criterion 5's visible verdict label — on `DamageTypePlaceholder`'s named-hole
 * shape (`MatchDamageView.tsx`): a `Card`, a `SectionHeading level="sub"`, a
 * labelled note carrying the measured figure against its bar.
 *
 * The figures are quoted from the record, not imagined here: `01.5-07`
 * measured `stun_duration` at 4/140 (2.9%) agreement against the
 * pre-registered ≥90% bar, on the 15-replay corpus, 2026-09-02
 * (`.planning/STATE.md` — 01.5-07's line; `01.5-07-SUMMARY.md`). 07-04
 * recorded `match_metadata_players.stunDuration` as an UNMEASURED candidate
 * referee (WINDOWS #23 at authoring time) — present on some matches but never
 * checked for agreement, so «may exist» is not «exists» and the verdict below
 * is not updated on its strength.
 *
 * **Exported (07-09) so `ScoreboardSection.tsx`'s durations column reuses this
 * exact component** rather than a second copy of its strings — criterion 5's
 * own promise is that removing the label is ONE edit, here, and a duplicate
 * would break that the moment only one copy got updated.
 */
export function EffectsUnverifiedLabel() {
  const t = useUiStrings();
  return (
    <Card className="mt-3">
      <SectionHeading level="sub">{t.effectsUnverifiedHeading}</SectionHeading>
      <p className="mt-1 font-mono text-copy-2xs text-dim">
        {t.effectsUnverifiedNote}
      </p>
    </Card>
  );
}

import {
  formatMatchClock,
  heroName,
  neutralNetworthSwing,
  type Locale,
  type RoomTeamLayer,
} from "@dotacoach/core";
import { Button, SectionHeading, Tabs } from "@dotacoach/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useAccount } from "../account";
import {
  ApiError,
  attachRoomReport,
  detachRoomReport,
  fetchRoom,
  fetchRoomDamage,
  fetchRoomReport,
  type RoomView,
} from "../api";
import { DamageSectionBody } from "../components/DamageSection";
import { HeroPortrait } from "../components/HeroPortrait";
import { ErrorNote, Loading } from "../components/Notices";
import { ReportView } from "../components/ReportView";
import { useLocale, useUiStrings } from "../i18n";
import { Shell } from "../Shell";

/**
 * The match room (SPEC-0073): an ADDRESSED page, not a surface — the rail
 * renders its constant signed-out shape and nothing is marked current, the
 * `CurriculumScreen` precedent. A guest with no session sees everything the
 * room holds: the team layer, the reports players chose to attach, the damage
 * view. The one session-driven thing here is an AFFORDANCE (attach/detach my
 * report) — layout never changes with sign-in state (SPEC-0060's lesson).
 */
export function RoomPage({ token }: { token: string }) {
  const t = useUiStrings();
  return (
    <Shell screenName={t.roomScreenName}>
      <RoomContent token={token} />
    </Shell>
  );
}

function RoomContent({ token }: { token: string }) {
  const t = useUiStrings();
  const room = useQuery({
    queryKey: ["room", token],
    queryFn: () => fetchRoom(token),
    retry: false,
  });

  if (room.isPending) return <Loading>{t.progressLoading}</Loading>;
  if (room.isError) {
    // Unknown and revoked tokens are the SAME sentence on purpose: a revoked
    // link must be indistinguishable from one that never existed.
    if (room.error instanceof ApiError && room.error.status === 404) {
      return (
        <p role="status" className="text-muted">
          {t.roomNotFound}
        </p>
      );
    }
    return <ErrorNote error={room.error} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <TeamLayerSection layer={room.data.teamLayer} />
      <AttachedReports token={token} view={room.data} />
      <RoomDamage token={token} />
    </div>
  );
}

/** Radiant-positive lead → the game's own side names, never ours. */
function leadSide(lead: number): string {
  return lead >= 0 ? "Radiant" : "Dire";
}

function TeamLayerSection({ layer }: { layer?: RoomTeamLayer }) {
  const t = useUiStrings();
  // The cached match row is gone — the team layer is honestly absent, and the
  // attached reports below still stand on their own rows.
  if (layer === undefined) return null;

  const swing =
    layer.radiantNetworthLeads === undefined
      ? undefined
      : neutralNetworthSwing(layer.radiantNetworthLeads);

  return (
    <section aria-label={t.regionRoomTeam} className="flex flex-col gap-3">
      <SectionHeading>{t.roomResult(layer.didRadiantWin)}</SectionHeading>
      <p className="text-sm text-body">
        {t.roomScoreLine(layer.radiantKills, layer.direKills)}
        {" · "}
        {t.roomDurationLine(formatMatchClock(layer.durationSeconds))}
      </p>
      <div className="flex flex-col gap-2">
        {[true, false].map((isRadiant) => (
          <ul
            key={isRadiant ? "radiant" : "dire"}
            aria-label={isRadiant ? "Radiant" : "Dire"}
            className="flex flex-wrap items-center gap-2"
          >
            {layer.lineup
              .filter((entry) => entry.isRadiant === isRadiant)
              .map((entry) => (
                <li key={entry.heroId} className="flex items-center gap-1.5">
                  {/* The portrait's alt is empty BECAUSE the name rides
                      beside it (HeroPortrait's own contract). */}
                  <HeroPortrait heroId={entry.heroId} />
                  <span className="text-sm text-body">
                    {heroName(entry.heroId)}
                  </span>
                </li>
              ))}
          </ul>
        ))}
      </div>
      {swing !== undefined && (
        <div role="group" aria-label={t.roomNetworthHeading}>
          <SectionHeading level="sub">{t.roomNetworthHeading}</SectionHeading>
          <p className="mt-1 text-sm text-body">
            {t.roomNetworthFinal(
              leadSide(swing.finalLead),
              Math.abs(swing.finalLead).toLocaleString(),
            )}
            {" · "}
            {t.roomNetworthPeak(
              leadSide(swing.peakLead),
              Math.abs(swing.peakLead).toLocaleString(),
              swing.peakLeadMinute,
            )}
          </p>
        </div>
      )}
      <div role="group" aria-label={t.roomChronologyHeading}>
        <SectionHeading level="sub">{t.roomChronologyHeading}</SectionHeading>
        {/* The gap says its name: a chronology missing players must never
            render as a calm, complete-looking list (deathsCoverage, core). */}
        {layer.deathsCoverage !== "full" && (
          <p role="status" className="mt-1 text-sm text-muted">
            {layer.deathsCoverage === "none"
              ? t.roomDeathsNone
              : t.roomDeathsPartial}
          </p>
        )}
        {layer.deaths.length > 0 && (
          <ul className="mt-2 flex flex-col gap-1 text-sm text-body">
            {layer.deaths.map((death, index) => (
              <li key={`${death.timeSeconds}-${death.victimHeroId}-${index}`}>
                <span className="font-mono text-hi">
                  {formatMatchClock(death.timeSeconds)}
                </span>{" "}
                {heroName(death.victimHeroId)}
                {death.killerHeroId !== undefined && (
                  <span className="text-muted">
                    {" "}
                    {t.roomKilledBy(heroName(death.killerHeroId))}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function AttachedReports({ token, view }: { token: string; view: RoomView }) {
  const t = useUiStrings();
  const { locale } = useLocale();
  const { steamAccountId } = useAccount();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<number | undefined>(undefined);

  const attached = view.attached;
  const current = attached.some((entry) => entry.steamAccountId === selected)
    ? selected
    : attached[0]?.steamAccountId;

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["room", token] });
  const attachMine = useMutation({
    mutationFn: () => attachRoomReport(steamAccountId!, token),
    onSuccess: refresh,
  });
  const detachMine = useMutation({
    mutationFn: () => detachRoomReport(steamAccountId!, token),
    onSuccess: refresh,
  });
  const mineAttached =
    steamAccountId !== null &&
    attached.some((entry) => entry.steamAccountId === steamAccountId);

  return (
    <section aria-label={t.regionRoomReports} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeading>{t.roomReportsHeading}</SectionHeading>
        {/* The T2 affordance, session-driven; the layout around it is not.
            The server is the judge (participation, an existing report) — a
            refusal renders as its own sentence below, never as a hidden
            button lying about why. */}
        {steamAccountId !== null &&
          (mineAttached ? (
            <Button
              variant="secondary"
              disabled={detachMine.isPending}
              onClick={() => detachMine.mutate()}
            >
              {t.roomDetachMine}
            </Button>
          ) : (
            <Button
              variant="secondary"
              disabled={attachMine.isPending}
              onClick={() => attachMine.mutate()}
            >
              {t.roomAttachMine}
            </Button>
          ))}
      </div>
      {attachMine.isError && <ErrorNote error={attachMine.error} />}
      {detachMine.isError && <ErrorNote error={detachMine.error} />}
      {attached.length === 0 || current === undefined ? (
        <p className="text-sm text-muted">{t.roomNoAttached}</p>
      ) : (
        <>
          <Tabs
            label={t.roomReportsTabsLabel}
            items={attached.map((entry) => ({
              value: String(entry.steamAccountId),
              label:
                entry.heroId === undefined
                  ? String(entry.steamAccountId)
                  : heroName(entry.heroId),
            }))}
            value={String(current)}
            onChange={(value) => setSelected(Number(value))}
          />
          <RoomReportTab
            token={token}
            steamAccountId={current}
            locale={locale}
          />
        </>
      )}
    </section>
  );
}

function RoomReportTab({
  token,
  steamAccountId,
  locale,
}: {
  token: string;
  steamAccountId: number;
  locale: Locale;
}) {
  const t = useUiStrings();
  const report = useQuery({
    queryKey: ["room-report", token, steamAccountId, locale],
    queryFn: () => fetchRoomReport(token, steamAccountId, locale),
    retry: false,
  });

  if (report.isPending) return <Loading>{t.progressLoading}</Loading>;
  if (report.isError) return <ErrorNote error={report.error} />;
  return (
    <ReportView
      report={report.data}
      steamAccountId={steamAccountId}
      roomToken={token}
    />
  );
}

function RoomDamage({ token }: { token: string }) {
  const damage = useQuery({
    queryKey: ["room-damage", token],
    queryFn: () => fetchRoomDamage(token),
    retry: false,
  });
  if (!damage.isSuccess) return null;
  return <DamageSectionBody data={damage.data} />;
}

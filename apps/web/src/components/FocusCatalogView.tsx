import type {
  FocusCatalogGroup,
  FocusGroupEntry,
  FocusOffer,
  Role,
} from "@dotacoach/core";
import { Button, Card, Chip, SectionHeading } from "@dotacoach/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { chooseFocus, fetchFocusCatalog } from "../api";
import { useLocale, useUiStrings } from "../i18n";

/**
 * The curated focus catalog (SPEC-0017 §G, groups since SPEC-0071 §A): all six
 * groups are browsable, and only entries carrying an `offer` can be taken —
 * browse-only is structural, so this screen COULD not render a choose button
 * for another position's goal even by mistake.
 *
 * Every sentence carrying a NUMBER is rendered by `core` and arrives from the
 * api — `goal.text` and `unavailable.text`. The screen never assembles one, so
 * a redesign here cannot drop the sample size from a target that means nothing
 * without it. What lives in this app's catalog is chrome: titles and buttons.
 */
export function FocusCatalog({ steamAccountId }: { steamAccountId: number }) {
  const t = useUiStrings();
  const { locale } = useLocale();
  const queryClient = useQueryClient();

  const catalog = useQuery({
    queryKey: ["focuses", steamAccountId, locale],
    queryFn: () => fetchFocusCatalog(steamAccountId, locale),
    retry: false,
  });

  const choose = useMutation({
    mutationFn: (metricId: string) =>
      chooseFocus(steamAccountId, metricId, locale),
    onSuccess: () =>
      // The catalog carries the active goal, so it is what went stale — and
      // progress is now judged against a different goal than a moment ago.
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["focuses"] }),
        queryClient.invalidateQueries({ queryKey: ["progress"] }),
      ]),
  });

  return (
    <section aria-label={t.regionFocusCatalog} className="flex flex-col gap-4">
      <div>
        <SectionHeading>{t.focusTitle}</SectionHeading>
        <p className="mt-1 text-sm text-muted">{t.focusLead}</p>
      </div>

      {catalog.isLoading && (
        <p role="status" aria-live="polite" className="text-muted">
          {t.progressLoading}
        </p>
      )}
      {catalog.isError && <Problem>{t.errorFallback}</Problem>}

      {catalog.isSuccess && (
        <>
          {/* SPEC-0071 §A: no longer an empty screen — the reason renders
              ABOVE the browse-only groups instead of replacing them. */}
          {catalog.data.role === undefined && (
            <p className="text-sm text-muted">{t.focusNoRole}</p>
          )}
          {catalog.data.groups.map((group) => (
            <GroupSection
              key={group.groupId}
              group={group}
              ownRole={catalog.data.role}
              activeMetricIds={catalog.data.active.map((goal) => goal.metricId)}
              busy={choose.isPending}
              onChoose={(metricId) => choose.mutate(metricId)}
            />
          ))}
        </>
      )}

      {choose.isError && <Problem>{t.errorFallback}</Problem>}
    </section>
  );
}

function Problem({ children }: { children: string }) {
  return (
    <p
      role="alert"
      className="border border-negative-line bg-negative-fill p-3 text-sm text-negative"
    >
      {children}
    </p>
  );
}

function GroupSection({
  group,
  ownRole,
  activeMetricIds,
  busy,
  onChoose,
}: {
  group: FocusCatalogGroup;
  ownRole: Role | undefined;
  activeMetricIds: string[];
  busy: boolean;
  onChoose: (metricId: string) => void;
}) {
  const t = useUiStrings();
  const label = t.focusGroupLabel(group.groupId);

  return (
    <section aria-label={label} className="flex flex-col gap-2">
      <div className="flex items-baseline gap-2">
        <h3 className="font-mono text-label font-bold uppercase tracking-chip text-dim">
          {label}
        </h3>
        {group.groupId === ownRole && (
          <Chip tone="neutral">{t.focusYourPosition}</Chip>
        )}
      </div>
      <ul className="flex flex-col gap-3">
        {group.entries.map((entry) => (
          <li key={entry.metricId}>
            <EntryCard
              entry={entry}
              isActive={activeMetricIds.includes(entry.metricId)}
              busy={busy}
              onChoose={() => onChoose(entry.metricId)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function EntryCard({
  entry,
  isActive,
  busy,
  onChoose,
}: {
  entry: FocusGroupEntry;
  isActive: boolean;
  busy: boolean;
  onChoose: () => void;
}) {
  return (
    <Card padding="md">
      <p className="text-sm text-muted">{entry.description}</p>
      {entry.offer !== undefined && (
        <OfferBody
          offer={entry.offer}
          isActive={isActive}
          busy={busy}
          onChoose={onChoose}
        />
      )}
    </Card>
  );
}

function OfferBody({
  offer,
  isActive,
  busy,
  onChoose,
}: {
  offer: FocusOffer;
  isActive: boolean;
  busy: boolean;
  onChoose: () => void;
}) {
  const t = useUiStrings();

  if (offer.goal === undefined) {
    return (
      /* Listed, not hidden: the player learns the goal exists and what it
         costs to unlock (SPEC-0017 §B). */
      <p className="mt-2 text-sm text-dim">{offer.unavailable?.text}</p>
    );
  }

  return (
    <>
      <p className="mt-2 text-hi">{offer.goal.text}</p>
      <div className="mt-3">
        {isActive ? (
          <Chip tone="positive">{t.focusChosenLabel}</Chip>
        ) : (
          <Button onClick={onChoose} disabled={busy}>
            {busy ? t.focusChoosing : t.focusChooseAction}
          </Button>
        )}
      </div>
    </>
  );
}

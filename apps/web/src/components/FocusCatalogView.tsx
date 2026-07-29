import type { FocusOffer } from "@dotacoach/core";
import { Button, Card, Chip, SectionHeading } from "@dotacoach/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { chooseFocus, fetchFocusCatalog } from "../api";
import { useLocale, useUiStrings } from "../i18n";

/**
 * The focus catalog (SPEC-0017 §G): goals the player may take on instead of
 * only the one their last report derived.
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
        <p className="mt-1 text-sm text-slate-400">{t.focusLead}</p>
      </div>

      {catalog.isLoading && (
        <p role="status" aria-live="polite" className="text-slate-400">
          {t.progressLoading}
        </p>
      )}
      {catalog.isError && <Problem>{t.errorFallback}</Problem>}

      {catalog.isSuccess &&
        (catalog.data.role === undefined ? (
          <p className="text-sm text-slate-400">{t.focusNoRole}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {catalog.data.offers.map((entry) => (
              <li key={entry.metricId}>
                <OfferCard
                  offer={entry}
                  isActive={catalog.data.active.some(
                    (goal) => goal.metricId === entry.metricId,
                  )}
                  busy={choose.isPending}
                  onChoose={() => choose.mutate(entry.metricId)}
                />
              </li>
            ))}
          </ul>
        ))}

      {choose.isError && <Problem>{t.errorFallback}</Problem>}
    </section>
  );
}

function Problem({ children }: { children: string }) {
  return (
    <p
      role="alert"
      className="rounded-lg border border-rose-900 bg-rose-950/40 p-3 text-sm text-rose-200"
    >
      {children}
    </p>
  );
}

function OfferCard({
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
      <Card padding="md">
        {/* Listed, not hidden: the player learns the goal exists and what it
            costs to unlock (SPEC-0017 §B). */}
        <p className="text-sm text-slate-500">{offer.unavailable?.text}</p>
      </Card>
    );
  }

  return (
    <Card padding="md">
      <p className="text-slate-200">{offer.goal.text}</p>
      <div className="mt-3">
        {isActive ? (
          <Chip tone="positive">{t.focusChosenLabel}</Chip>
        ) : (
          <Button onClick={onChoose} disabled={busy}>
            {busy ? t.focusChoosing : t.focusChooseAction}
          </Button>
        )}
      </div>
    </Card>
  );
}

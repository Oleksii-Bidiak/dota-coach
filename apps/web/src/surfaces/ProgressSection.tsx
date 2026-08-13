import { SectionHeading } from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";

import { fetchProgress } from "../api";
import { ErrorNote, Loading } from "../components/Notices";
import { ProgressView } from "../components/ProgressView";
import { useLocale, useUiStrings } from "../i18n";

/** Follow-through on the chosen focus across matches (SPEC-0006). */
export function ProgressSection({
  steamAccountId,
}: {
  steamAccountId: number | null;
}) {
  const t = useUiStrings();
  const { locale } = useLocale();

  const progress = useQuery({
    queryKey: ["progress", steamAccountId, locale],
    queryFn: () => fetchProgress(steamAccountId!, locale),
    enabled: steamAccountId !== null,
    retry: false,
  });

  if (steamAccountId === null) return null;

  return (
    <section
      aria-label={t.regionProgress}
      className="flex flex-col gap-3 border-t border-hairline pt-6"
    >
      <SectionHeading>{t.progressHeading}</SectionHeading>
      {progress.isError && <ErrorNote error={progress.error} />}
      {progress.isLoading && <Loading>{t.progressLoading}</Loading>}
      {progress.isSuccess && <ProgressView progress={progress.data} />}
    </section>
  );
}

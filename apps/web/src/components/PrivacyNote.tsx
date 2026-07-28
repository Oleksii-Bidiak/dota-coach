import { SectionHeading } from "@dotacoach/ui";

import { useUiStrings } from "../i18n";

/**
 * The privacy note, in the app rather than behind a link (SPEC-0010). There is
 * no router here and no deployed docs site, so a link would point at nothing;
 * a footer that says the three things a tester actually needs to know beats a
 * promise of a page. The full note is `docs/PRIVACY.md`.
 */
export function PrivacyNote() {
  const t = useUiStrings();
  return (
    <footer className="flex flex-col gap-2 border-t border-slate-800 pt-6 text-xs text-slate-500">
      <SectionHeading>{t.privacyHeading}</SectionHeading>
      <p>{t.privacyStored}</p>
      <p>
        {t.privacyDeletion}{" "}
        <a
          href={`mailto:${t.privacyContact}`}
          className="text-slate-400 underline underline-offset-2 hover:text-slate-200"
        >
          {t.privacyContact}
        </a>
      </p>
    </footer>
  );
}

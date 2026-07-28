import { Button, Card, SectionHeading } from "@dotacoach/ui";
import { useState } from "react";

import {
  currentSession,
  deleteMyAccount,
  forgetSession,
  STEAM_LOGIN_URL,
  type Session,
} from "../api";
import { useUiStrings } from "../i18n";

/**
 * Sign-in state and the erasure control (SPEC-0012). Erasure appears ONLY for
 * a Steam-verified session: a typed-in account id is a claim, and destroying
 * data on a claim would let anyone erase anyone from a public Steam ID
 * (ADR-0009).
 */
export function AccountPanel({
  steamAccountId,
  onSignedOut,
}: {
  steamAccountId: number | null;
  onSignedOut: () => void;
}) {
  const t = useUiStrings();
  const [session, setSession] = useState<Session | null>(currentSession);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [erased, setErased] = useState(false);

  const verified = session?.verified === true;

  const erase = async () => {
    setError(null);
    try {
      await deleteMyAccount(session!.steamAccountId);
      setSession(null);
      setErased(true);
      onSignedOut();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  };

  if (erased) {
    return (
      <Card padding="md" tone="positive">
        <p role="status">{t.accountErased}</p>
      </Card>
    );
  }

  return (
    <section
      aria-label={t.accountHeading}
      className="flex flex-col gap-3 border-t border-slate-800 pt-6"
    >
      <SectionHeading>{t.accountHeading}</SectionHeading>
      {verified ? (
        <>
          <p className="text-sm text-slate-400">
            {t.signedInAs(session!.steamAccountId)}
          </p>
          {confirming ? (
            <Card padding="md" tone="negative">
              <p className="text-sm text-rose-100">{t.deleteConfirm}</p>
              <div className="mt-3 flex flex-wrap gap-3">
                <Button onClick={() => void erase()}>{t.deleteYes}</Button>
                <Button variant="quiet" onClick={() => setConfirming(false)}>
                  {t.deleteNo}
                </Button>
              </div>
            </Card>
          ) : (
            <div className="flex flex-wrap gap-3">
              <Button variant="quiet" onClick={() => setConfirming(true)}>
                {t.deleteMyData}
              </Button>
              <Button
                variant="quiet"
                onClick={() => {
                  forgetSession();
                  setSession(null);
                  onSignedOut();
                }}
              >
                {t.signOut}
              </Button>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="text-sm text-slate-400">
            {steamAccountId === null ? t.signInWhy : t.signInToDelete}
          </p>
          <div>
            {/* A full page navigation, not fetch: OpenID is a browser redirect. */}
            <a
              href={STEAM_LOGIN_URL}
              className="inline-block rounded-lg bg-slate-700 px-4 py-2 font-medium text-white transition hover:bg-slate-600"
            >
              {t.signInWithSteam}
            </a>
          </div>
        </>
      )}
      {error !== null && (
        <p role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      )}
    </section>
  );
}

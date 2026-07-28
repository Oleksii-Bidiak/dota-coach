import { Button, Card, SectionHeading } from "@dotacoach/ui";
import { useState } from "react";

import {
  canDelete,
  deleteMyAccount,
  downloadMyData,
  isVerified,
  signOut,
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
  session,
  steamAccountId,
  onSignedOut,
}: {
  /**
   * Owned by App, not read from storage here. The sign-in completes
   * asynchronously AFTER this component mounts, and a value read once at
   * mount would leave a signed-in user looking at the sign-in button with no
   * way to reach the delete control.
   */
  session: Session | null;
  steamAccountId: number | null;
  onSignedOut: () => void;
}) {
  const t = useUiStrings();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [erased, setErased] = useState(false);

  const verified = isVerified(session);
  // Signed in is not the same as allowed to delete: the server accepts a
  // verification for 15 minutes, so offering the button past that would
  // promise something it answers 403 to.
  const deletable = canDelete(session, Date.now());

  const download = async () => {
    setError(null);
    try {
      const blob = await downloadMyData(session!.steamAccountId);
      // A blob URL rather than a link to the endpoint: the request needs the
      // bearer header, and a plain <a href> cannot carry one.
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `dotacoach-${session!.steamAccountId}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  };

  const erase = async () => {
    setError(null);
    try {
      await deleteMyAccount(session!.steamAccountId);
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
            <div className="flex flex-wrap items-center gap-3">
              {deletable && (
                <Button variant="quiet" onClick={() => void download()}>
                  {t.downloadMyData}
                </Button>
              )}
              {deletable ? (
                <Button variant="quiet" onClick={() => setConfirming(true)}>
                  {t.deleteMyData}
                </Button>
              ) : (
                <a
                  href={STEAM_LOGIN_URL}
                  className="text-sm text-slate-400 underline-offset-2 hover:underline"
                >
                  {t.reverifyToDelete}
                </a>
              )}
              <Button
                variant="quiet"
                onClick={() => {
                  void signOut().then(onSignedOut);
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

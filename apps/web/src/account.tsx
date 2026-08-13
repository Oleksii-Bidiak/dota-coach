import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { currentSession, exchangeSteamCode, type Session } from "./api";

interface AccountValue {
  session: Session | null;
  steamAccountId: number | null;
  /**
   * The SPEC-0018 self-assessment, frozen at match-pick time. The draft lives
   * in the picker; this is the SNAPSHOT, so later typing never mutates an
   * in-flight or cached report request.
   */
  storyForReport: string | undefined;
  setStoryForReport: (story: string | undefined) => void;
  signOut: () => void;
}

const AccountContext = createContext<AccountValue | null>(null);

/**
 * An account id only comes from a VERIFIED session. A stored-but-unverified one
 * is a claim, and every account-scoped query would be asking on that claim.
 */
function verifiedAccountId(session: Session | null): number | null {
  return session?.verifiedAt === undefined ? null : session.steamAccountId;
}

/**
 * Who is signed in, above the router.
 *
 * The sign-in exchange used to live inside the signed-in screen's own
 * component, which was correct while there was only one screen. Once screens
 * are per-route it stops being correct: a Steam return lands on whatever
 * fragment the user left from, and an exchange that only mounts on one route
 * silently drops the session for every other landing. Mounted here, a hash
 * change cannot remount it and it still runs exactly once.
 */
export function AccountProvider({ children }: { children: ReactNode }) {
  // Owned here so the panel re-renders when the sign-in completes: the
  // exchange resolves AFTER first paint, and a component reading storage at
  // mount would show the sign-in button to someone already signed in.
  const [session, setSession] = useState<Session | null>(currentSession);
  // Seeded from the same stored session, on the same condition the effect
  // below applies. It used to start `null` and be filled a tick later, which
  // was invisible while the screens that read it lived on separate routes; on
  // one surface it becomes a visible stagger, because the focus catalogue
  // reads the session directly and would render a beat ahead of its
  // neighbours (code review, 2026-08-13).
  const [steamAccountId, setSteamAccountId] = useState<number | null>(() =>
    verifiedAccountId(currentSession()),
  );
  const [storyForReport, setStoryForReport] = useState<string | undefined>(
    undefined,
  );

  // A Steam sign-in comes back as a one-time code in the fragment. Exchange
  // it for the token, then replace the history entry so the code does not
  // linger in the URL bar or in a bookmark.
  useEffect(() => {
    const code = /^#code=(.+)$/.exec(window.location.hash)?.[1];
    if (code === undefined) return;
    window.history.replaceState(null, "", window.location.pathname);
    let decoded: string;
    try {
      decoded = decodeURIComponent(code);
    } catch {
      // A malformed fragment must not throw out of the effect — that unmounts
      // the whole tree and the user gets a blank page from a bad link.
      return;
    }
    void exchangeSteamCode(decoded).then(
      (signedIn) => {
        setSession(signedIn);
        setSteamAccountId(signedIn.steamAccountId);
      },
      () => {
        // A spent or expired code is not an error worth a banner: the user
        // simply is not signed in, and the sign-in button is right there.
      },
    );
  }, []);

  // A verified session survives a reload; pick the account back up from it.
  // Both states are already seeded from storage above, so on an ordinary reload
  // this effect is a no-op that re-sets the same values. It stays because the
  // seed reads storage once at mount and this runs after the browser has
  // finished the navigation — a session written between the two would
  // otherwise be missed until the next render.
  useEffect(() => {
    const stored = currentSession();
    if (stored?.verifiedAt !== undefined) {
      setSession(stored);
      setSteamAccountId(stored.steamAccountId);
    }
  }, []);

  const value = useMemo<AccountValue>(
    () => ({
      session,
      steamAccountId,
      storyForReport,
      setStoryForReport,
      signOut: () => {
        setSession(null);
        setSteamAccountId(null);
      },
    }),
    [session, steamAccountId, storyForReport],
  );

  return (
    <AccountContext.Provider value={value}>{children}</AccountContext.Provider>
  );
}

export function useAccount(): AccountValue {
  const value = useContext(AccountContext);
  if (value === null) {
    throw new Error("useAccount must be used inside an AccountProvider");
  }
  return value;
}

import type {
  ChosenFocus,
  CoveragePair,
  EpisodeReconstruction,
  FocusCatalogView,
  Locale,
  MatchSummary,
  MetricsTableView,
  PeriodReport,
  ProgressReport,
  Report,
  Role,
  RoomTeamLayer,
} from "@dotacoach/core";

/** The api's uniform error envelope, surfaced as a typed error. */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    let code = "INTERNAL";
    let message = `API responded with ${response.status}`;
    try {
      const body = (await response.json()) as {
        error?: { code?: string; message?: string };
      };
      code = body.error?.code ?? code;
      message = body.error?.message ?? message;
    } catch {
      // non-JSON error body — keep the generic message
    }
    throw new ApiError(code, message, response.status);
  }
  return response.json() as Promise<T>;
}

// --- Bearer session (SPEC-0001 v1b, SPEC-0014) -----------------------------
// Data routes require a token bound to the Steam account. There is no longer
// any way for this client to MINT one: the public endpoint that did it is
// gone, because typing an account id proved nothing. A session arrives from a
// Steam sign-in, or from an operator opening one deliberately.

export interface Session {
  token: string;
  steamAccountId: number;
  /**
   * ISO timestamp of when Steam vouched, or absent when nobody did. A time
   * rather than a flag because the server's destructive gate is a FRESHNESS
   * window: a session verified an hour ago is signed in but may not delete,
   * and a boolean cannot tell the UI that.
   */
  verifiedAt?: string;
}

/** How long the server accepts a verification for a destructive action. */
export const VERIFICATION_MAX_AGE_MS = 15 * 60 * 1000;

/** Verified, and recently enough that the server would still accept it. */
export function canDelete(session: Session | null, nowMs: number): boolean {
  if (session?.verifiedAt === undefined) return false;
  const at = Date.parse(session.verifiedAt);
  return !Number.isNaN(at) && nowMs - at <= VERIFICATION_MAX_AGE_MS;
}

/** Signed in through Steam, however long ago. */
export const isVerified = (session: Session | null): boolean =>
  session?.verifiedAt !== undefined;

const SESSION_KEY = "dotacoach.session";

function readStoredSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw === null ? null : (JSON.parse(raw) as Session);
  } catch {
    return null;
  }
}

/** The stored session, for the UI to decide what it may offer. */
export function currentSession(): Session | null {
  return readStoredSession();
}

export function forgetSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

/**
 * Signs out properly: revokes the token on the server, THEN forgets it here.
 * Clearing localStorage alone leaves a working credential behind — nothing
 * else deletes a session row except erasing the whole account.
 */
export async function signOut(): Promise<void> {
  const stored = readStoredSession();
  if (stored !== null) {
    try {
      await request<void>("/api/sessions/current", {
        method: "DELETE",
        headers: { authorization: `Bearer ${stored.token}` },
      });
    } catch {
      // A server that will not revoke must not trap the user in a signed-in
      // UI — forget it locally either way.
    }
  }
  forgetSession();
}

class NotSignedInError extends ApiError {
  constructor() {
    super("NOT_SIGNED_IN", "Sign in through Steam to load your matches", 401);
  }
}

function tokenFor(steamAccountId: number): string {
  const stored = readStoredSession();
  if (stored === null || stored.steamAccountId !== steamAccountId) {
    // No minting. Asking for another account's data is not something this
    // client can arrange for itself any more, and that is the point.
    throw new NotSignedInError();
  }
  return stored.token;
}

async function authedRequest<T>(
  steamAccountId: number,
  url: string,
  init: RequestInit = {},
): Promise<T> {
  const token = tokenFor(steamAccountId);
  try {
    return await request<T>(url, {
      ...init,
      headers: { ...init.headers, authorization: `Bearer ${token}` },
    });
  } catch (error) {
    // A dead token is not silently replaced — there is nothing to replace it
    // with except another sign-in, and pretending otherwise would hide that.
    if (error instanceof ApiError && error.status === 401) forgetSession();
    throw error;
  }
}

/**
 * SPEC-0076: `source` says who answered — the vendor (`"live"`) or our own
 * stored window (`"cache"`, served when the vendor is down). The surface owes
 * the user that distinction, so the envelope carries it instead of the client
 * flattening it away.
 */
export interface MatchListResponse {
  matches: MatchSummary[];
  source: "live" | "cache";
}

export async function fetchRecentMatches(
  steamAccountId: number,
): Promise<MatchListResponse> {
  return authedRequest<MatchListResponse>(
    steamAccountId,
    `/api/players/${steamAccountId}/matches`,
  );
}

/**
 * The POST /api/reports envelope: `storyAttached` is present only when a
 * story was sent, and false means the late-story drop — the stored report
 * won and the typed note is not in it (SPEC-0018).
 */
export interface ServedReport {
  report: Report;
  stored: boolean;
  storyAttached?: boolean;
}

export async function requestReport(
  steamAccountId: number,
  matchId: number,
  locale: Locale,
  playerStory?: string,
  regenerate?: boolean,
): Promise<ServedReport> {
  return await authedRequest<ServedReport>(steamAccountId, "/api/reports", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      steamAccountId,
      matchId,
      locale,
      // SPEC-0018: only sent when the player wrote something — an absent
      // story keeps the request byte-identical to before.
      ...(playerStory === undefined || playerStory.trim() === ""
        ? {}
        : { playerStory: playerStory.trim() }),
      ...(regenerate === true ? { regenerate: true } : {}),
    }),
  });
}

/** Focus follow-through + stat deltas (SPEC-0006). */
export async function fetchProgress(
  steamAccountId: number,
  locale: Locale,
): Promise<ProgressReport> {
  const data = await authedRequest<{ progress: ProgressReport }>(
    steamAccountId,
    `/api/players/${steamAccountId}/progress?locale=${locale}`,
  );
  return data.progress;
}

/** Closed-beta feedback (SPEC-0008): stored server-side next to the events. */
export async function sendFeedback(
  steamAccountId: number,
  text: string,
  locale: Locale,
): Promise<void> {
  await authedRequest<{ ok: boolean }>(steamAccountId, "/api/feedback", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text, locale }),
  });
}

export async function requestPeriodReport(
  steamAccountId: number,
  options: { refresh?: boolean; locale?: Locale } = {},
): Promise<PeriodReport> {
  const data = await authedRequest<{ report: PeriodReport }>(
    steamAccountId,
    "/api/period-reports",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        steamAccountId,
        refresh: options.refresh ?? false,
        locale: options.locale,
        // getTimezoneOffset is UTC−local; the api wants minutes to ADD to UTC.
        timezoneOffsetMinutes: -new Date().getTimezoneOffset(),
      }),
    },
  );
  return data.report;
}

// --- Operator console (SPEC-0011) -----------------------------------------
// A separate credential from the user session: the operator secret is held by
// the server and compared there (ADR-0009). It is passed per call and kept in
// React state only — never localStorage, so closing the tab forgets it.

export interface IngestRun {
  id: string;
  cohort: string;
  requested: number | null;
  status: "running" | "done" | "failed" | "stopped";
  discovered: number;
  alreadyCached: number;
  fetched: number;
  skipped: number;
  callsSpent: number;
  stoppedEarly: string | null;
  error: string | null;
  startedAt: string;
  heartbeatAt: string;
  finishedAt: string | null;
}

export interface AdminStats {
  corpus: { cohort: string; matches: number; lastAddedAt: number }[];
  usage: { vendor: string; day: string; calls: number }[];
  /** Per-vendor daily caps (SPEC-0036) — the burn-down's denominator. */
  caps: Record<string, number>;
  beta: { totals: Record<string, number> };
}

/**
 * Calls the server keeps in reserve for interactive traffic. Mirrors
 * `BUDGET_SAFETY_FLOOR` in the api, which is the authority: this copy only
 * decides whether the console offers a button the server would refuse anyway
 * with a 429, so a drift shows up as a redundant click, never as a spent call.
 */
export const INTERACTIVE_CALL_FLOOR = 500;

export type IngestStart =
  | { cohort: "account"; steamAccountId: number }
  | { cohort: "public"; count: number }
  | { cohort: "high-mmr"; count: number };

const operator = <T>(
  token: string,
  url: string,
  init: RequestInit = {},
): Promise<T> =>
  request<T>(url, {
    ...init,
    headers: { ...init.headers, authorization: `Bearer ${token}` },
  });

export async function fetchAdminStats(token: string): Promise<AdminStats> {
  return operator<AdminStats>(token, "/api/admin/stats");
}

export async function fetchIngestRuns(token: string): Promise<IngestRun[]> {
  const data = await operator<{ runs: IngestRun[] }>(
    token,
    "/api/admin/ingest",
  );
  return data.runs;
}

export async function startIngest(
  token: string,
  body: IngestStart,
): Promise<IngestRun> {
  const data = await operator<{ run: IngestRun }>(token, "/api/admin/ingest", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return data.run;
}

// --- Playback capture + entitlements (SPEC-0036) ---------------------------
// Rights editing and the drain are separate calls on purpose: the first cannot
// spend a vendor call, the second is the only thing that can.

export type CapturePlan = "pro" | "team" | "comp";

/** `no-data` rather than 100% when nothing is in the 60-day window. */
export type CaptureCoverage =
  | { inWindow: number; captured: number; pct: number; status?: undefined }
  | { status: "no-data" };

export interface CaptureEntitlementRow {
  steamAccountId: number;
  plan: CapturePlan;
  activeUntil: string;
  entitled: boolean;
  coverage: CaptureCoverage;
  /** When the drain last reached this account; null = never. */
  lastCaptureAt: string | null;
}

export interface CaptureCapacity {
  granted: number;
  max: number;
  formulaInputs: Record<string, number>;
}

export interface EntitlementsPayload {
  entitlements: CaptureEntitlementRow[];
  capacity: CaptureCapacity;
}

/** What the drain is asked to do — one account, the etalon, or everyone. */
export type CaptureStart =
  { steamAccountId: number } | { cohort: "high-mmr" } | { all: true };

export async function fetchEntitlements(
  token: string,
): Promise<EntitlementsPayload> {
  return operator<EntitlementsPayload>(token, "/api/admin/entitlements");
}

export async function grantEntitlement(
  token: string,
  steamAccountId: number,
  grant: { plan: CapturePlan; activeUntil: string },
): Promise<CaptureEntitlementRow> {
  const data = await operator<{ entitlement: CaptureEntitlementRow }>(
    token,
    `/api/admin/entitlements/${steamAccountId}`,
    {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(grant),
    },
  );
  return data.entitlement;
}

export async function revokeEntitlement(
  token: string,
  steamAccountId: number,
): Promise<void> {
  await operator<{ revoked: number }>(
    token,
    `/api/admin/entitlements/${steamAccountId}`,
    { method: "DELETE" },
  );
}

export async function startCapture(
  token: string,
  body: CaptureStart,
): Promise<IngestRun> {
  const data = await operator<{ run: IngestRun }>(token, "/api/admin/capture", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return data.run;
}

/** The signed-in player's own coverage line. */
export interface MyCoverage {
  windowDays: number;
  entitled: boolean;
  plan?: CapturePlan;
  activeUntil?: string;
  inWindow?: number;
  captured?: number;
  pct?: number;
  status?: "no-data";
}

export async function fetchMyCoverage(
  steamAccountId: number,
): Promise<MyCoverage> {
  return authedRequest<MyCoverage>(steamAccountId, "/api/account/coverage");
}

// --- Steam sign-in (SPEC-0012) --------------------------------------------

/** Where the browser goes to sign in. A full page navigation, not a fetch. */
export const STEAM_LOGIN_URL = "/api/auth/steam/login";

/**
 * Swaps the one-time code the redirect left in the fragment for the session
 * token, over POST. The token never travels in a URL — a query string reaches
 * the server log and the Referer header, and a fragment survives in history,
 * so what history keeps here is a code that is already spent.
 */
export async function exchangeSteamCode(code: string): Promise<Session> {
  const data = await request<{ session: Session }>("/api/auth/steam/exchange", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code }),
  });
  // Refuse to replace a verified session for a DIFFERENT account: a code
  // that arrived from somewhere else must not quietly re-home the browser.
  const stored = readStoredSession();
  if (
    isVerified(stored) &&
    stored!.steamAccountId !== data.session.steamAccountId
  ) {
    throw new ApiError(
      "VERIFIED_SESSION_ACTIVE",
      "Already signed in through Steam as a different account",
      409,
    );
  }
  localStorage.setItem(SESSION_KEY, JSON.stringify(data.session));
  return data.session;
}

/**
 * A copy of everything we hold. Same gate as erasure, for a sharper reason:
 * a mistaken disclosure is invisible to its victim and permanent.
 */
export async function downloadMyData(steamAccountId: number): Promise<Blob> {
  const stored = currentSession();
  const response = await fetch("/api/account/export", {
    headers: { authorization: `Bearer ${stored?.token ?? ""}` },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      error?: { code?: string; message?: string };
    };
    throw new ApiError(
      body.error?.code ?? "INTERNAL",
      body.error?.message ?? `API responded with ${response.status}`,
      response.status,
    );
  }
  void steamAccountId;
  return response.blob();
}

/** Erasure. Only a Steam-verified session may call it (ADR-0009 rule 2). */
export async function deleteMyAccount(
  steamAccountId: number,
): Promise<Record<string, number>> {
  const data = await authedRequest<{ deleted: Record<string, number> }>(
    steamAccountId,
    "/api/account",
    { method: "DELETE" },
  );
  forgetSession();
  return data.deleted;
}

/**
 * Opens a session for an arbitrary account, as the operator (SPEC-0014).
 * Deliberately UNVERIFIED: this is looking at someone else's data, and no
 * amount of operator privilege makes that a claim Steam vouched for — so the
 * resulting session can read but can never erase.
 */
export async function openAccountAsOperator(
  operatorToken: string,
  steamAccountId: number,
): Promise<Session> {
  const data = await request<{ session: Session }>("/api/admin/sessions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${operatorToken}`,
    },
    body: JSON.stringify({ steamAccountId }),
  });
  localStorage.setItem(SESSION_KEY, JSON.stringify(data.session));
  return data.session;
}

/** The focus catalog for the signed-in player (SPEC-0017). */
export async function fetchFocusCatalog(
  steamAccountId: number,
  locale: Locale,
): Promise<FocusCatalogView> {
  const data = await authedRequest<{ catalog: FocusCatalogView }>(
    steamAccountId,
    `/api/players/${steamAccountId}/focuses?locale=${locale}`,
  );
  return data.catalog;
}

/**
 * Episode reconstructions (SPEC-0072). A report companion: served only where
 * banked positions exist, and absence is a `coverage` answer, never an error.
 */
export interface ReconstructionResponse {
  coverage: "ok" | "no-positions" | "no-match";
  episodes: EpisodeReconstruction[];
}

export async function fetchReconstruction(
  steamAccountId: number,
  matchId: number,
): Promise<ReconstructionResponse> {
  return authedRequest<ReconstructionResponse>(
    steamAccountId,
    `/api/players/${steamAccountId}/matches/${matchId}/reconstruction`,
  );
}

/**
 * The metrics table (SPEC-0071). No locale in the URL: the response is
 * numbers and ids — the sentences around them render client-side in core.
 */
export async function fetchMetricsTable(
  steamAccountId: number,
): Promise<MetricsTableView> {
  const data = await authedRequest<{ metrics: MetricsTableView }>(
    steamAccountId,
    `/api/players/${steamAccountId}/metrics`,
  );
  return data.metrics;
}

// --- Match damage (SPEC-0046) ----------------------------------------------
// A report companion like the frames above, and served only where OUR parser
// banked a damage stream — which is forward-only, so `no-damage-stream` is the
// common answer today and says «nobody looked», never «nobody dealt damage».

export interface DamageSource {
  /**
   * A Valve key, not a display name — but `displayNameForKey` (SPEC-0047)
   * resolves one from Valve's own `name_loc`, which is what the section
   * renders. A key the table cannot answer for falls back to the prettified
   * key, never to an invented label.
   */
  inflictor: string;
  value: number;
  events: number;
}

export interface DamageHero {
  heroId: number;
  heroName: string;
  /** SPEC-0075: the side, for team grouping; absent on a malformed roster. */
  isRadiant?: boolean;
  /** The row's owner — lets a signed-in viewer see their own row named. */
  steamAccountId?: number;
  /** `dealtToHeroes + fromOwnedUnits` — the number the Dota client shows. */
  total: number;
  dealtToHeroes: number;
  /** To heroes, by units this hero owns: serpent wards, skeletons, a bear. */
  fromOwnedUnits: number;
  selfInflicted: number;
  takenFromHeroes: number;
  dealtToBuildings: number;
  dealtToOther: number;
  dealtToIllusions: number;
  bySource: DamageSource[];
}

export interface UnattributedDamage {
  unit: string;
  value: number;
  events: number;
}

export interface MatchDamageResponse {
  coverage: "ok" | "no-match" | "no-parse" | "no-damage-stream";
  heroes: DamageHero[];
  unattributed: UnattributedDamage[];
  events: number;
  /**
   * «Хто кому і чим» over the damage stream (07.1-07). Mirrors
   * `DamageMatrix` (`@dotacoach/core`) field for field — rows and cells are
   * the SAME `MatrixRow`/`MatrixCell` the effects matrix carries, which is
   * what lets one table render both. The three holes are this stream's own:
   * see `damageMatrix.ts` for what each counts and why the plain attack is a
   * row rather than a fourth.
   */
  matrix: DamageMatrix;
}

export interface DamageMatrix {
  rows: AbilityMatrixRow[];
  heroIds: number[];
  population: number;
  /** Entries Valve credits to no hero — the same population `unattributed` names. */
  noSource: CoveragePair;
  /** Entries aimed at something that is not a hero of this match — creeps, towers, wards. */
  noTargetHero: CoveragePair;
  /** Entries aimed at an illusion, never folded into the hero it copies. */
  illusion: CoveragePair;
}

export async function fetchMatchDamage(
  steamAccountId: number,
  matchId: number,
  window?: { fromSeconds: number; toSeconds: number },
): Promise<MatchDamageResponse> {
  // The untouched-slider rule, the same one `fetchMatchEffects` keeps: no
  // window means the byte-identical unwindowed request, never the match's
  // own full bounds — which would be a different query key for the same
  // answer and a second fetch to get it.
  const query =
    window === undefined
      ? ""
      : `?from=${window.fromSeconds}&to=${window.toSeconds}`;
  return authedRequest<MatchDamageResponse>(
    steamAccountId,
    `/api/players/${steamAccountId}/matches/${matchId}/damage${query}`,
  );
}

// --- Match healing, effects (Phase 7, 07-06/07-08) -------------------------
// Two of the three finders relocated verbatim from the dissolved Phase 1.9
// (`1.5 D-06`…`D-18`), reached over 07-06's session-scoped routes. Each
// mirrors `MatchDamageResponse`'s own shape: a `coverage` union answering
// "was there anything to read", never an error thrown for an honest absence.
// The third, mitigation, shipped alongside them and was RETIRED 07.1-05
// (D-08/D-10, founder ruling 2026-09-04): the view it fed called a stun
// landing ON a hero a protection window. `summariseMitigation` survives in
// `packages/core` as the effects matrix's raw material — the endpoint, its
// response types and this client no longer exist.

/** One hero's healing given and received, split by source (`1.5 D-16`). */
export interface HealingHero {
  heroId: number;
  heroName: string;
  /** The side, off the same cached match the service already maps. */
  isRadiant?: boolean;
  /** The row's owner — lets a signed-in viewer see their own row named. */
  steamAccountId?: number;
  healingReceived: number;
  healingGiven: number;
  receivedFromRegen: number;
  receivedFromLifesteal: number;
  /**
   * The `healingGiven` share with an illusion on either end (07.1-08) — a
   * SHARE, not a sibling. Subtract it to get what the matrix beside this
   * table holds, with no residue.
   */
  givenToIllusions: number;
}

/** A heal whose target names no hero — a summon, a building — credited to nobody's row. */
export interface UnattributedHealing {
  unit: string;
  value: number;
  events: number;
}

export interface MatchHealingResponse {
  coverage: "ok" | "no-match" | "no-parse" | "no-healing-stream";
  heroes: HealingHero[];
  unattributed: UnattributedHealing[];
  events: number;
  /**
   * «Хто кого і чим лікував» (07.1-08). Mirrors `HealMatrix`
   * (`@dotacoach/core`) field for field — rows and cells are the SAME
   * `MatrixRow`/`MatrixCell` all three matrices carry. The holes are this
   * stream's own: a healer the wire does not name is NORMAL here, which is
   * not true of damage.
   */
  matrix: HealMatrix;
}

export interface HealMatrix {
  rows: AbilityMatrixRow[];
  heroIds: number[];
  population: number;
  /** The fountain, a shrine, backdoor protection — the wire names no healer. */
  noSource: CoveragePair;
  /** The healed unit is not a hero of this match — a summon, a building. */
  noTargetHero: CoveragePair;
  /** An illusion on either end, never folded into the hero it copies. */
  illusion: CoveragePair;
}

export async function fetchMatchHealing(
  steamAccountId: number,
  matchId: number,
  window?: { fromSeconds: number; toSeconds: number },
): Promise<MatchHealingResponse> {
  // The untouched-slider rule, the same one the other two fetchers keep: no
  // window means the byte-identical unwindowed request.
  const query =
    window === undefined
      ? ""
      : `?from=${window.fromSeconds}&to=${window.toSeconds}`;
  return authedRequest<MatchHealingResponse>(
    steamAccountId,
    `/api/players/${steamAccountId}/matches/${matchId}/healing${query}`,
  );
}

/**
 * One hero's disable of another — declared vs actual, for BOTH teams
 * (`1.5 D-10`/`D-14`). Mirrors `ControlDurationEntry` (`@dotacoach/core`)
 * field for field.
 *
 * **`unverified` reaches this client unchanged** — criterion 5's whole
 * promise is that a future referee flips one constant in core and the flag
 * clears everywhere, including here, with no second assignment site. Never
 * defaulted or recomputed client-side.
 */
export interface EffectsEntry {
  /** The hero who APPLIED the control. */
  sourceHeroId: number;
  /** The hero the control landed ON. */
  bearerHeroId: number;
  /** `stun` / `root` / `silence` / `motion` — from `disableKind`. */
  kind: string;
  declaredSeconds?: number;
  actualSeconds?: number;
  purgedSeconds?: number;
  unverified: boolean;
}

/**
 * The ability × hero matrix (Phase 7.1, `07.1-CONTEXT.md` D-01/D-04/D-05/D-06).
 * Mirrors `AbilityMatrix`/`AbilityMatrixRow`/`MatrixCell` (`@dotacoach/core`)
 * field for field — see `matrixRow.ts` for the cell and the row identity both
 * streams share (and why the inner cell key is a STRING), and
 * `abilityMatrix.ts` for what this stream adds on top.
 */
export type CasterRelation = "self" | "ally" | "enemy";

export interface MatrixCell {
  count: number;
  magnitude?: number;
}

export interface AbilityMatrixRow {
  abilityKey: string;
  /** The hero who APPLIED this row's effect (07.1-06.2 Task 1, criterion C-2) — the row's identity is the (ability, caster) pair, never the ability alone. */
  sourceHeroId: number;
  disableKind?: string;
  cells: Record<CasterRelation, Record<string, MatrixCell>>;
  totals: Record<CasterRelation, MatrixCell>;
}

export interface AbilityMatrix {
  rows: AbilityMatrixRow[];
  heroIds: number[];
  population: number;
  /** The three D-06 holes (07.1-03), each a `CoveragePair` over the SAME `population` denominator — never a raw count, never a computed ratio. */
  unnamed: CoveragePair;
  illusion: CoveragePair;
  noSource: CoveragePair;
  /** D-05's polarity-refusal measurement (07.1-03, criterion 3) — data availability, never a per-entry verdict. */
  typedFlag: CoveragePair;
}

/**
 * One roster entry the hero selector reads for its default selection
 * (07.1-06.2 Task 2) — mirrors `EffectsRosterEntry` (`@dotacoach/api`) field
 * for field, the same convention this block already follows. A DEFAULT for
 * a client-side selector, never a filter — the response still carries all
 * ten players' worth of matrix data.
 */
export interface EffectsRosterEntry {
  heroId: number;
  isRadiant: boolean;
  isViewer: boolean;
}

export interface MatchEffectsResponse {
  coverage: "ok" | "no-match" | "no-parse" | "no-modifier-stream";
  entries: EffectsEntry[];
  matrix: AbilityMatrix;
  roster: EffectsRosterEntry[];
  /**
   * The modifier stream OWN bounds, mirroring MatchEffectsResult.bounds
   * field for field. The window slider spans exactly these seconds, so the
   * range a reader can pick is the range an untouched request already
   * covers. Absent when there is no stream to read bounds from.
   */
  bounds?: { fromSeconds: number; toSeconds: number };
}

/**
 * `window` is D-07's page-wide time window (07.1-04, criterion 8) — optional,
 * appended as a query string ONLY when present, so an unwindowed call is
 * byte-identical to the shipped one. Both bounds mirror `MatchWindow`
 * (`@dotacoach/core`) but are kept as an inline shape rather than importing
 * it: this file already mirrors core's response types field-for-field
 * without importing them (see `AbilityMatrix` above), and a request
 * parameter follows the same convention.
 */
export async function fetchMatchEffects(
  steamAccountId: number,
  matchId: number,
  window?: { fromSeconds: number; toSeconds: number },
): Promise<MatchEffectsResponse> {
  const query =
    window === undefined
      ? ""
      : `?from=${window.fromSeconds}&to=${window.toSeconds}`;
  return authedRequest<MatchEffectsResponse>(
    steamAccountId,
    `/api/players/${steamAccountId}/matches/${matchId}/effects${query}`,
  );
}

// --- Match record / «Табло» (Phase 7, D-07) --------------------------------
// The Dota-client parity FLOOR (D-05): `rows` are populated whether or not
// the replay was ever parsed — `coverage` is telemetry about the SOURCE, not
// a gate on whether the table renders.

export interface MatchRecordRow {
  heroId: number;
  heroName: string;
  isRadiant: boolean;
  steamAccountId?: number;
  /** D-19: the only field sourced from `matchMetadataPlayers` — see `MatchRecordRow` in `@dotacoach/core` for the rest. */
  level?: number;
  kills: number;
  deaths: number;
  assists: number;
  networth?: number;
  goldPerMinute: number;
  experiencePerMinute: number;
  lastHits: number;
  denies: number;
  heroDamage?: number;
  towerDamage?: number;
  /** Carried on the row for a later plan (D-04); Task 2 does not render it. */
  lane?: "safe" | "mid" | "off";
  role?: Role;
  /**
   * 07-03: the above-parity fields the ledger licenses
   * (`docs/generated/match-record-ledger.json`). See `MatchRecordRow` in
   * `@dotacoach/core` — copied verbatim off `DerivedMatchMetadataPlayer`,
   * `undefined` whenever unread, never `0`.
   */
  netWorthRank?: number;
  campsStacked?: number;
  observerWardsPlaced?: number;
  sentryWardsPlaced?: number;
  wardsDewarded?: number;
  couriersKilled?: number;
  supportGoldSpent?: number;
  rampages?: number;
  tripleKills?: number;
  aegisSnatched?: number;
  rapiersPurchased?: number;
  /**
   * Valve's own per-player scores (D-18) — an undocumented formula, rendered
   * in `CountersSection.tsx`'s own labelled block, never as a scoreboard
   * column.
   */
  farmScore?: number;
  fightScore?: number;
  pushScore?: number;
  supportScore?: number;
}

/**
 * D-13's economy tab (Phase 7, 07-05): one hero's curve, whichever curve it
 * is. `points` absent means the series was never banked for this player —
 * never an empty array, never a series of zeros (D-12: nobody is hidden).
 */
export interface HeroSeries {
  heroId: number;
  isRadiant: boolean;
  points?: number[];
}

/** D-10 (net worth, copied verbatim) and D-11 (LEVEL, amended — see
 * `EconomyCurveSection.tsx`'s own doc comment). */
export interface EconomyCurves {
  netWorth: HeroSeries[];
  level: HeroSeries[];
}

/**
 * D-13's economy tab (07-05 Task 3): one death, on the SAME minute axis the
 * curves use — `minuteIndex` arrives already bucketed by the server
 * (`toMinuteIndex`), so this component never divides `clockSeconds` itself
 * (criterion 3). `goldLost` is a bare number, never a comparison (D-17) —
 * present only when a step paired to this death, absent otherwise, never `0`.
 */
export interface EconomyDeathMarker {
  heroId: number;
  clockSeconds: number;
  minuteIndex: number;
  goldLost?: number;
}

/** One purchase, on the same minute axis and the same
 * "no arithmetic in the component" contract as `EconomyDeathMarker`. */
export interface EconomyPurchaseMarker {
  heroId: number;
  clockSeconds: number;
  minuteIndex: number;
  /** Valve's own item key, e.g. `item_blink` — prettified at the render edge. */
  item: string;
}

/**
 * D-09's itemisation timeline (Phase 7, 07-07): one purchase, with a display
 * name attached at the SERVICE edge (`matchRecordService.ts`'s
 * `ItemisationPurchaseResponse`) — `item` is Valve's own key, `itemName` is
 * the mechanically prettified or verified display name, so this component
 * never resolves a name itself.
 */
export interface ItemisationPurchaseResponse {
  item: string;
  itemName: string;
  clockSeconds: number;
}

/** One player's row. `purchases` is always an array — even empty, for a
 * player who bought nothing in a stream that WAS read (D-15: absence is
 * `undefined`, never a stand-in `0`/`[]` for "nobody looked"). `levelUps`
 * and `abilityUpgrades` are `undefined` when the metadata row never carried
 * them — never an empty array standing in for absence. */
export interface ItemisationTimelineRow {
  heroId: number;
  isRadiant: boolean;
  steamAccountId?: number;
  purchases: ItemisationPurchaseResponse[];
  levelUps?: number[];
  abilityUpgrades?: number[];
}

/**
 * The whole timeline. `axis` is a SINGLE top-level object, never one per
 * row — D-09's whole point is one shared domain across all ten rows, so a
 * component that read a per-row axis instead would answer a different
 * question than the one this shape exists to make readable.
 */
export interface ItemisationTimelineResponse {
  axis: { fromSeconds: number; toSeconds: number };
  rows: ItemisationTimelineRow[];
}

export interface MatchRecordResponse {
  coverage: "ok" | "no-match" | "no-parse" | "no-metadata-stream";
  rows: MatchRecordRow[];
  /**
   * Optional on this client-side mirror only — the server always sends it
   * (`matchRecordService.ts`'s `MatchRecordResult` carries it unconditionally)
   * — so an older cached response or a fixture that predates this field
   * degrades to "no curves" rather than a type error.
   */
  curves?: EconomyCurves;
  deaths?: EconomyDeathMarker[];
  purchases?: EconomyPurchaseMarker[];
  /** Same optional-on-the-client-mirror-only reasoning as `curves` above —
   * the server always sends it, but pre-existing fixtures across this
   * codebase construct `MatchRecordResponse` without it. */
  itemisation?: ItemisationTimelineResponse;
}

export async function fetchMatchRecord(
  steamAccountId: number,
  matchId: number,
): Promise<MatchRecordResponse> {
  return authedRequest<MatchRecordResponse>(
    steamAccountId,
    `/api/players/${steamAccountId}/matches/${matchId}/record`,
  );
}

// --- Team layer on the match page (SPEC-0075) ------------------------------

export interface TeamLayerResponse {
  coverage: "ok" | "no-match";
  teamLayer?: RoomTeamLayer;
  /** The viewer's side when they played this match (SPEC-0077) — signs fight outcomes. */
  viewerIsRadiant?: boolean;
}

export async function fetchTeamLayer(
  steamAccountId: number,
  matchId: number,
): Promise<TeamLayerResponse> {
  return authedRequest<TeamLayerResponse>(
    steamAccountId,
    `/api/players/${steamAccountId}/matches/${matchId}/team-layer`,
  );
}

// --- Match room (SPEC-0073) ------------------------------------------------
// Guest doors use the bare `request`: the token IS the credential, and a room
// link must work for someone with no session at all. Owner acts (create,
// attach, detach, revoke) stay behind the bearer session.

/** One attached player: the tab's identity. Absent hero = uncached match. */
export interface RoomAttachedEntry {
  steamAccountId: number;
  heroId?: number;
}

export interface RoomView {
  matchId: number;
  /** Absent when the match cache row is gone — honest absence. */
  teamLayer?: RoomTeamLayer;
  /** Attach order, creator first. Detached reports are ABSENT, not greyed. */
  attached: RoomAttachedEntry[];
}

export async function fetchRoom(token: string): Promise<RoomView> {
  return request<RoomView>(`/api/rooms/${token}`);
}

export async function fetchRoomReport(
  token: string,
  steamAccountId: number,
  locale: Locale,
): Promise<Report> {
  const data = await request<{ report: Report }>(
    `/api/rooms/${token}/reports/${steamAccountId}?locale=${locale}`,
  );
  return data.report;
}

export async function fetchRoomReconstruction(
  token: string,
  steamAccountId: number,
): Promise<ReconstructionResponse> {
  return request<ReconstructionResponse>(
    `/api/rooms/${token}/reports/${steamAccountId}/reconstruction`,
  );
}

export async function fetchRoomDamage(
  token: string,
): Promise<MatchDamageResponse> {
  return request<MatchDamageResponse>(`/api/rooms/${token}/damage`);
}

/** Creates (or returns) the caller's live room for the match — `{ token }`. */
export async function createRoom(
  steamAccountId: number,
  matchId: number,
): Promise<string> {
  const data = await authedRequest<{ token: string }>(
    steamAccountId,
    "/api/rooms",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ matchId }),
    },
  );
  return data.token;
}

export async function attachRoomReport(
  steamAccountId: number,
  token: string,
): Promise<void> {
  await authedRequest<{ attached: boolean }>(
    steamAccountId,
    `/api/rooms/${token}/my-report`,
    { method: "POST" },
  );
}

export async function detachRoomReport(
  steamAccountId: number,
  token: string,
): Promise<void> {
  await authedRequest<{ attached: boolean }>(
    steamAccountId,
    `/api/rooms/${token}/my-report`,
    { method: "DELETE" },
  );
}

export async function revokeRoom(
  steamAccountId: number,
  token: string,
): Promise<void> {
  await authedRequest<{ revoked: boolean }>(
    steamAccountId,
    `/api/rooms/${token}`,
    { method: "DELETE" },
  );
}

/**
 * Takes a goal from the catalog. Only the metric is sent: the target is the
 * server's to compute, and a client that could name one could name any number.
 */
export async function chooseFocus(
  steamAccountId: number,
  metricId: string,
  locale: Locale,
): Promise<{ active: ChosenFocus[]; replaced: ChosenFocus[] }> {
  return authedRequest<{ active: ChosenFocus[]; replaced: ChosenFocus[] }>(
    steamAccountId,
    `/api/players/${steamAccountId}/focuses?locale=${locale}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ metricId }),
    },
  );
}

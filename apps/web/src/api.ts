import type {
  Locale,
  MatchSummary,
  PeriodReport,
  ProgressReport,
  Report,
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

// --- Bearer session (SPEC-0001 v1b) ---------------------------------------
// Data routes require a token bound to the Steam account. The token is
// cached in localStorage and re-created transparently on an account switch
// and after a 401 (the api's dev session store is in-memory and forgets
// tokens on restart).

interface Session {
  token: string;
  steamAccountId: number;
}

const SESSION_KEY = "dotacoach.session";

function readStoredSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw === null ? null : (JSON.parse(raw) as Session);
  } catch {
    return null;
  }
}

async function ensureSession(steamAccountId: number): Promise<string> {
  const stored = readStoredSession();
  if (stored !== null && stored.steamAccountId === steamAccountId) {
    return stored.token;
  }
  const data = await request<{ session: Session }>("/api/sessions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ steamAccountId }),
  });
  localStorage.setItem(SESSION_KEY, JSON.stringify(data.session));
  return data.session.token;
}

async function authedRequest<T>(
  steamAccountId: number,
  url: string,
  init: RequestInit = {},
): Promise<T> {
  const send = (token: string): Promise<T> =>
    request<T>(url, {
      ...init,
      headers: { ...init.headers, authorization: `Bearer ${token}` },
    });
  try {
    return await send(await ensureSession(steamAccountId));
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      localStorage.removeItem(SESSION_KEY);
      return send(await ensureSession(steamAccountId));
    }
    throw error;
  }
}

export async function fetchRecentMatches(
  steamAccountId: number,
): Promise<MatchSummary[]> {
  const data = await authedRequest<{ matches: MatchSummary[] }>(
    steamAccountId,
    `/api/players/${steamAccountId}/matches`,
  );
  return data.matches;
}

export async function requestReport(
  steamAccountId: number,
  matchId: number,
  locale: Locale,
): Promise<Report> {
  const data = await authedRequest<{ report: Report }>(
    steamAccountId,
    "/api/reports",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ steamAccountId, matchId, locale }),
    },
  );
  return data.report;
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
  beta: { totals: Record<string, number> };
}

export type IngestStart =
  | { cohort: "account"; steamAccountId: number }
  | { cohort: "public"; count: number }
  | { cohort: "high-mmr"; count: number };

const operator = <T,>(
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
  const data = await operator<{ runs: IngestRun[] }>(token, "/api/admin/ingest");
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

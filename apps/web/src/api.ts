import type { MatchSummary, PeriodReport, Report } from "@dotacoach/core";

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

export async function fetchRecentMatches(
  steamAccountId: number,
): Promise<MatchSummary[]> {
  const data = await request<{ matches: MatchSummary[] }>(
    `/api/players/${steamAccountId}/matches`,
  );
  return data.matches;
}

export async function requestReport(
  steamAccountId: number,
  matchId: number,
): Promise<Report> {
  const data = await request<{ report: Report }>("/api/reports", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ steamAccountId, matchId }),
  });
  return data.report;
}

export async function requestPeriodReport(
  steamAccountId: number,
  options: { refresh?: boolean } = {},
): Promise<PeriodReport> {
  const data = await request<{ report: PeriodReport }>("/api/period-reports", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      steamAccountId,
      refresh: options.refresh ?? false,
      // getTimezoneOffset is UTC−local; the api wants minutes to ADD to UTC.
      timezoneOffsetMinutes: -new Date().getTimezoneOffset(),
    }),
  });
  return data.report;
}

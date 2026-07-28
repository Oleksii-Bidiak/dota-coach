import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockedFunction,
} from "vitest";

import { ApiError, fetchRecentMatches, requestReport } from "./api";

const SESSION_KEY = "dotacoach.session";

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const session = (steamAccountId: number, token = "tok-1"): Response =>
  json({ session: { token, steamAccountId } });

type FetchMock = MockedFunction<typeof fetch>;

/** The calls fetch actually received, as `METHOD url` strings. */
function calls(mock: FetchMock): string[] {
  return mock.mock.calls.map(
    ([url, init]) => `${init?.method ?? "GET"} ${String(url)}`,
  );
}

function authHeaders(mock: FetchMock, index: number): Record<string, string> {
  return (mock.mock.calls[index]?.[1]?.headers ?? {}) as Record<string, string>;
}

let fetchMock: FetchMock;

beforeEach(() => {
  localStorage.clear();
  fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the error envelope", () => {
  it("surfaces the api's code, message and status as an ApiError", async () => {
    fetchMock.mockResolvedValueOnce(session(1));
    fetchMock.mockResolvedValueOnce(
      json(
        { error: { code: "QUOTA_BUDGET", message: "Daily budget spent" } },
        429,
      ),
    );
    await expect(fetchRecentMatches(1)).rejects.toMatchObject({
      name: "ApiError",
      code: "QUOTA_BUDGET",
      message: "Daily budget spent",
      status: 429,
    });
  });

  it("stays generic rather than guessing when the body is not JSON", async () => {
    fetchMock.mockResolvedValueOnce(session(1));
    fetchMock.mockResolvedValueOnce(
      new Response("<html>502 Bad Gateway</html>", { status: 502 }),
    );
    const error = await fetchRecentMatches(1).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe("INTERNAL");
    expect((error as ApiError).message).toBe("API responded with 502");
    // The vendor/proxy body must not reach the user (api rule: never leak
    // responses verbatim — the client holds the same line).
    expect((error as ApiError).message).not.toContain("html");
  });
});

describe("the bearer session", () => {
  it("mints a token once and reuses it for the next call", async () => {
    fetchMock.mockResolvedValueOnce(session(42, "tok-42"));
    fetchMock.mockResolvedValueOnce(json({ matches: [] }));
    fetchMock.mockResolvedValueOnce(json({ report: { matchId: 7 } }));

    await fetchRecentMatches(42);
    await requestReport(42, 7, "uk");

    expect(calls(fetchMock)).toEqual([
      "POST /api/sessions",
      "GET /api/players/42/matches",
      "POST /api/reports",
    ]);
    expect(authHeaders(fetchMock, 2).authorization).toBe("Bearer tok-42");
  });

  it("mints a new token when the account changes", async () => {
    fetchMock.mockResolvedValueOnce(session(42, "tok-42"));
    fetchMock.mockResolvedValueOnce(json({ matches: [] }));
    fetchMock.mockResolvedValueOnce(session(99, "tok-99"));
    fetchMock.mockResolvedValueOnce(json({ matches: [] }));

    await fetchRecentMatches(42);
    await fetchRecentMatches(99);

    expect(authHeaders(fetchMock, 3).authorization).toBe("Bearer tok-99");
    expect(
      (JSON.parse(localStorage.getItem(SESSION_KEY)!) as { token: string })
        .token,
    ).toBe("tok-99");
  });

  it("re-mints and retries exactly once after a 401", async () => {
    // The api's dev session store is in-memory and forgets tokens on restart,
    // so a stored token can be valid-looking and dead.
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ token: "stale", steamAccountId: 42 }),
    );
    fetchMock.mockResolvedValueOnce(
      json({ error: { code: "UNAUTHORIZED", message: "no" } }, 401),
    );
    fetchMock.mockResolvedValueOnce(session(42, "fresh"));
    fetchMock.mockResolvedValueOnce(json({ matches: [{ matchId: 1 }] }));

    await expect(fetchRecentMatches(42)).resolves.toEqual([{ matchId: 1 }]);
    expect(calls(fetchMock)).toEqual([
      "GET /api/players/42/matches",
      "POST /api/sessions",
      "GET /api/players/42/matches",
    ]);
    expect(authHeaders(fetchMock, 2).authorization).toBe("Bearer fresh");
  });

  it("gives up on a second 401 instead of looping", async () => {
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ token: "stale", steamAccountId: 42 }),
    );
    const unauthorized = (): Response =>
      json({ error: { code: "UNAUTHORIZED", message: "no" } }, 401);
    fetchMock.mockResolvedValueOnce(unauthorized());
    fetchMock.mockResolvedValueOnce(session(42, "fresh"));
    fetchMock.mockResolvedValueOnce(unauthorized());

    await expect(fetchRecentMatches(42)).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("survives a corrupted stored session instead of throwing", async () => {
    localStorage.setItem(SESSION_KEY, "not json");
    fetchMock.mockResolvedValueOnce(session(42));
    fetchMock.mockResolvedValueOnce(json({ matches: [] }));

    await expect(fetchRecentMatches(42)).resolves.toEqual([]);
  });
});

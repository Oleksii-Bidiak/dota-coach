import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockedFunction,
} from "vitest";

import { ApiError, fetchRecentMatches } from "./api";

const SESSION_KEY = "dotacoach.session";

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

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

/** A session in storage, the only way this client has one (SPEC-0014). */
function storeSession(steamAccountId: number, token = "tok-1"): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ token, steamAccountId }));
}

describe("the error envelope", () => {
  it("surfaces the api's code, message and status as an ApiError", async () => {
    storeSession(1);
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
    storeSession(1);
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
  it("cannot mint one — that endpoint is gone", async () => {
    // The heart of SPEC-0014: typing an account id is not a way in, and the
    // client must not paper over that with a request that would 404.
    await expect(fetchRecentMatches(42)).rejects.toMatchObject({
      code: "NOT_SIGNED_IN",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses to use a session belonging to a different account", async () => {
    storeSession(42);
    await expect(fetchRecentMatches(99)).rejects.toMatchObject({
      code: "NOT_SIGNED_IN",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the stored token when it matches", async () => {
    storeSession(42, "tok-42");
    fetchMock.mockResolvedValueOnce(json({ matches: [], source: "live" }));

    await fetchRecentMatches(42);

    expect(calls(fetchMock)).toEqual(["GET /api/players/42/matches"]);
    expect(authHeaders(fetchMock, 0).authorization).toBe("Bearer tok-42");
  });

  it("forgets a dead token instead of quietly replacing it", async () => {
    // There is nothing to replace it WITH except another sign-in, and
    // pretending otherwise would hide from the user that they are signed out.
    storeSession(42, "stale");
    fetchMock.mockResolvedValueOnce(
      json({ error: { code: "UNAUTHORIZED", message: "no" } }, 401),
    );

    await expect(fetchRecentMatches(42)).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it("treats a corrupted stored session as not signed in", async () => {
    localStorage.setItem(SESSION_KEY, "not json");
    await expect(fetchRecentMatches(42)).rejects.toMatchObject({
      code: "NOT_SIGNED_IN",
    });
  });
});

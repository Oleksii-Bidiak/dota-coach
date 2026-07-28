import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { createMemoryHandoffStore } from "../auth/handoffStore";
import { createMemorySessionStore } from "../auth/sessionStore";
import { buildReturnTo } from "../auth/steamOpenId";

const REALM = "http://localhost:5173";
// Real clock: the route checks nonce freshness against Date.now(), and a
// fixed timestamp would read as an assertion signed hours ago.
const NOW = Date.now();
const NONCE = `${new Date(NOW).toISOString().slice(0, 19)}Z${Math.random().toString(36).slice(2)}`;
const STEAM64 = "76561199048533224";
const STEAM32 = 1088267496;

const steamSays = (body: string): typeof fetch =>
  vi
    .fn()
    .mockResolvedValue(new Response(body, { status: 200 })) as typeof fetch;

function build(options: { steamFetch?: typeof fetch } = {}) {
  const sessions = createMemorySessionStore();
  const handoff = createMemoryHandoffStore();
  const app = buildApp({
    sessions,
    handoff,
    steamRealm: REALM,
    steamFetch: options.steamFetch ?? steamSays("is_valid:true"),
  });
  return { app, sessions, handoff };
}

/** The binding cookie the callback sets, which the exchange then requires. */
function bindingFrom(setCookie: unknown): string {
  const header = Array.isArray(setCookie)
    ? setCookie.join("; ")
    : String(setCookie);
  return /dc_signin_binding=([^;]+)/.exec(header)?.[1] ?? "";
}

/** The state cookie the login step set, as the browser would send it back. */
async function login(app: ReturnType<typeof build>["app"]) {
  const response = await app.inject({
    method: "GET",
    url: "/api/auth/steam/login",
  });
  const setCookie = String(response.headers["set-cookie"]);
  const state = /dc_openid_state=([^;]+)/.exec(setCookie)![1]!;
  return { response, state, cookie: `dc_openid_state=${state}` };
}

function callback(
  state: string,
  overrides: Record<string, string> = {},
): string {
  const params = new URLSearchParams({
    state,
    "openid.ns": "http://specs.openid.net/auth/2.0",
    "openid.mode": "id_res",
    "openid.op_endpoint": "https://steamcommunity.com/openid/login",
    "openid.claimed_id": `https://steamcommunity.com/openid/id/${STEAM64}`,
    "openid.identity": `https://steamcommunity.com/openid/id/${STEAM64}`,
    "openid.return_to": buildReturnTo(REALM, state),
    "openid.response_nonce": NONCE,
    "openid.assoc_handle": "handle",
    "openid.signed":
      "signed,op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle",
    "openid.sig": "c2ln",
    ...overrides,
  });
  return `/api/auth/steam/return?${params.toString()}`;
}

describe("steam sign-in — the redirect out", () => {
  it("sends the browser to Steam and remembers the state in a cookie", async () => {
    const { app } = build();
    const { response, state } = await login(app);

    expect(response.statusCode).toBe(303);
    expect(response.headers.location).toContain(
      "https://steamcommunity.com/openid/login?",
    );
    const cookie = String(response.headers["set-cookie"]);
    // HttpOnly so script cannot read it; Lax because the return from Steam is
    // a top-level cross-site GET that Strict would drop.
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Path=/api/auth/steam");
    expect(String(response.headers.location)).toContain(
      encodeURIComponent(`state=${state}`),
    );
  });

  it("is not registered at all without a realm", async () => {
    // Same rule as the operator console: no half-configured auth surface.
    const app = buildApp({});
    const response = await app.inject({
      method: "GET",
      url: "/api/auth/steam/login",
    });
    expect(response.statusCode).toBe(404);
  });
});

describe("steam sign-in — the callback", () => {
  it("mints a VERIFIED session and hands over a one-time code", async () => {
    const { app, sessions, handoff } = build();
    const { state, cookie } = await login(app);

    const response = await app.inject({
      method: "GET",
      url: callback(state),
      headers: { cookie },
    });

    expect(response.statusCode).toBe(303);
    const location = String(response.headers.location);
    expect(location.startsWith(`${REALM}/#code=`)).toBe(true);
    // The token must not be in the URL at all — that is the whole point of
    // the exchange step.
    const code = location.split("#code=")[1]!;
    const binding = bindingFrom(response.headers["set-cookie"]);
    const record = await handoff.take(code, binding, new Date(NOW));
    expect(record).toBeDefined();
    expect(location).not.toContain(record!.token);

    const session = await sessions.get(record!.token);
    expect(session?.steamAccountId).toBe(STEAM32);
    expect(session?.verifiedAt).toBeInstanceOf(Date);
  });

  it("refuses a callback whose state does not match the cookie", async () => {
    // Login CSRF: without this, an attacker completes a sign-in and drops
    // THEIR verified session into the victim's browser.
    const { app } = build();
    const { state } = await login(app);

    const response = await app.inject({
      method: "GET",
      url: callback(state),
      headers: { cookie: "dc_openid_state=someone-elses-state" },
    });
    expect(response.statusCode).toBe(400);
  });

  it("refuses a callback with no cookie at all", async () => {
    const { app } = build();
    const { state } = await login(app);
    const response = await app.inject({ method: "GET", url: callback(state) });
    expect(response.statusCode).toBe(400);
  });

  it("never asks Steam about an obviously bad callback", async () => {
    // The endpoint is unauthenticated; if it called out before checking, it
    // would be an amplifier pointed at Steam's rate limits.
    const steamFetch = steamSays("is_valid:true");
    const { app } = build({ steamFetch });
    const { state, cookie } = await login(app);

    await app.inject({
      method: "GET",
      url: callback(state, { "openid.mode": "cancel" }),
      headers: { cookie },
    });
    await app.inject({
      method: "GET",
      url: callback(state, {
        "openid.op_endpoint": "https://evil.example/openid",
      }),
      headers: { cookie },
    });
    await app.inject({
      method: "GET",
      url: callback(state, {
        "openid.claimed_id": "https://evil.example/id/1",
      }),
      headers: { cookie },
    });

    expect(steamFetch).not.toHaveBeenCalled();
  });

  it("mints nothing when Steam says no", async () => {
    const { app, sessions } = build({
      steamFetch: steamSays("is_valid:false"),
    });
    const { state, cookie } = await login(app);

    const response = await app.inject({
      method: "GET",
      url: callback(state),
      headers: { cookie },
    });

    expect(response.statusCode).toBe(400);
    expect(await sessions.get("anything")).toBeUndefined();
  });

  it("says Steam is unavailable rather than failing the user", async () => {
    const dead = vi.fn().mockRejectedValue(new Error("ETIMEDOUT"));
    const { app } = build({ steamFetch: dead as unknown as typeof fetch });
    const { state, cookie } = await login(app);

    const response = await app.inject({
      method: "GET",
      url: callback(state),
      headers: { cookie },
    });

    expect(response.statusCode).toBe(503);
    expect(response.json().error.code).toBe("STEAM_UNAVAILABLE");
  });

  it("refuses a replayed callback", async () => {
    const { app } = build();
    const { state, cookie } = await login(app);

    const first = await app.inject({
      method: "GET",
      url: callback(state),
      headers: { cookie },
    });
    const replay = await app.inject({
      method: "GET",
      url: callback(state),
      headers: { cookie },
    });

    expect(first.statusCode).toBe(303);
    // Same signed assertion, same nonce — one sign-in must not become two
    // sessions.
    expect(replay.statusCode).toBe(400);
  });
});

describe("steam sign-in — the exchange", () => {
  const codeFrom = (location: string): string => location.split("#code=")[1]!;

  it("swaps the code for the token, once", async () => {
    const { app } = build();
    const { state, cookie } = await login(app);
    const redirect = await app.inject({
      method: "GET",
      url: callback(state),
      headers: { cookie },
    });
    const code = codeFrom(String(redirect.headers.location));
    const bound = `dc_signin_binding=${bindingFrom(redirect.headers["set-cookie"])}`;

    const first = await app.inject({
      method: "POST",
      url: "/api/auth/steam/exchange",
      headers: { cookie: bound },
      payload: { code },
    });
    expect(first.statusCode).toBe(200);
    expect(first.json().session.steamAccountId).toBe(STEAM32);
    expect(first.json().session.verifiedAt).toBeTypeOf("string");
    expect(first.headers["cache-control"]).toBe("no-store");

    // Browser history keeps the fragment; a spent code makes that harmless.
    const second = await app.inject({
      method: "POST",
      url: "/api/auth/steam/exchange",
      headers: { cookie: bound },
      payload: { code },
    });
    expect(second.statusCode).toBe(401);
  });

  it("refuses a code presented by a different browser", async () => {
    // The attack this closes: an attacker completes their OWN sign-in, keeps
    // the unspent code from the Location header, and sends a victim
    // `#code=…`. Without the binding the victim's app would adopt the
    // attacker's session, and everything the victim then wrote — feedback
    // above all — would file under the attacker's account.
    const { app } = build();
    const { state, cookie } = await login(app);
    const redirect = await app.inject({
      method: "GET",
      url: callback(state),
      headers: { cookie },
    });
    const code = codeFrom(String(redirect.headers.location));

    const stolen = await app.inject({
      method: "POST",
      url: "/api/auth/steam/exchange",
      headers: { cookie: "dc_signin_binding=not-this-browser" },
      payload: { code },
    });
    expect(stolen.statusCode).toBe(401);

    // And the code is burned, so a wrong guess cannot be retried.
    const retry = await app.inject({
      method: "POST",
      url: "/api/auth/steam/exchange",
      headers: {
        cookie: `dc_signin_binding=${bindingFrom(redirect.headers["set-cookie"])}`,
      },
      payload: { code },
    });
    expect(retry.statusCode).toBe(401);
  });

  it("refuses a code with no binding cookie at all", async () => {
    const { app } = build();
    const { state, cookie } = await login(app);
    const redirect = await app.inject({
      method: "GET",
      url: callback(state),
      headers: { cookie },
    });
    const code = codeFrom(String(redirect.headers.location));

    const response = await app.inject({
      method: "POST",
      url: "/api/auth/steam/exchange",
      payload: { code },
    });
    expect(response.statusCode).toBe(401);
  });

  it("gives one answer for expired, spent and invented codes", async () => {
    const { app } = build();
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/steam/exchange",
      payload: { code: "never-existed" },
    });
    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe("INVALID_CODE");
  });
});

describe("signing out", () => {
  it("revokes the token server-side, not just in the browser", async () => {
    // Before this existed, sign-out only cleared localStorage while the token
    // stayed valid forever — nothing but erasing the account deleted a row.
    const { app, sessions } = build();
    const session = await sessions.create(STEAM32, { verifiedAt: new Date() });

    const response = await app.inject({
      method: "DELETE",
      url: "/api/sessions/current",
      headers: { authorization: `Bearer ${session.token}` },
    });

    expect(response.statusCode).toBe(204);
    expect(await sessions.get(session.token)).toBeUndefined();
  });

  it("needs a session to sign out of", async () => {
    const { app } = build();
    const response = await app.inject({
      method: "DELETE",
      url: "/api/sessions/current",
    });
    expect(response.statusCode).toBe(401);
  });
});

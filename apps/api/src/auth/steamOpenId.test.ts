import { describe, expect, it, vi } from "vitest";

import {
  buildAuthUrl,
  buildReturnTo,
  checkAssertionLocally,
  NONCE_WINDOW_MS,
  SteamAssertionError,
  SteamUnavailableError,
  verifyWithSteam,
} from "./steamOpenId";

const REALM = "http://localhost:5173";
const STATE = "state-abc";
const RETURN_TO = buildReturnTo(REALM, STATE);
const NOW = Date.UTC(2026, 6, 28, 12, 0, 0);
const NONCE = `${new Date(NOW).toISOString().slice(0, 19)}Zabcdef`;

/** A callback Steam would actually send, minus whatever a test overrides. */
function assertion(
  overrides: Record<string, string | null> = {},
): URLSearchParams {
  const base: Record<string, string> = {
    "openid.ns": "http://specs.openid.net/auth/2.0",
    "openid.mode": "id_res",
    "openid.op_endpoint": "https://steamcommunity.com/openid/login",
    "openid.claimed_id":
      "https://steamcommunity.com/openid/id/76561199048533224",
    "openid.identity": "https://steamcommunity.com/openid/id/76561199048533224",
    "openid.return_to": RETURN_TO,
    "openid.response_nonce": NONCE,
    "openid.assoc_handle": "handle",
    "openid.signed":
      "signed,op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle",
    "openid.sig": "c2ln",
  };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...base, ...overrides })) {
    if (value !== null) params.set(key, value);
  }
  return params;
}

const failure = (params: URLSearchParams, now = NOW): string => {
  try {
    checkAssertionLocally(params, RETURN_TO, now);
  } catch (error) {
    return (error as SteamAssertionError).reason;
  }
  return "accepted";
};

describe("buildAuthUrl", () => {
  it("asks Steam for identifier_select with our realm", () => {
    const url = new URL(buildAuthUrl(REALM, STATE));
    expect(url.origin + url.pathname).toBe(
      "https://steamcommunity.com/openid/login",
    );
    expect(url.searchParams.get("openid.mode")).toBe("checkid_setup");
    // Literally http:// — a spec identifier, not an address we fetch.
    expect(url.searchParams.get("openid.ns")).toBe(
      "http://specs.openid.net/auth/2.0",
    );
    expect(url.searchParams.get("openid.identity")).toBe(
      "http://specs.openid.net/auth/2.0/identifier_select",
    );
    expect(url.searchParams.get("openid.claimed_id")).toBe(
      url.searchParams.get("openid.identity"),
    );
    expect(url.searchParams.get("openid.realm")).toBe(REALM);
    expect(url.searchParams.get("openid.return_to")).toBe(RETURN_TO);
  });

  it("carries the state inside the value Steam will sign", () => {
    // The state has to be inside return_to, not merely in a cookie: that is
    // what binds the signed assertion to the browser that started the login.
    expect(buildAuthUrl(REALM, "s1")).toContain("state%3Ds1");
  });
});

describe("checkAssertionLocally", () => {
  it("accepts a genuine assertion and converts the id", () => {
    const { steamAccountId, nonce } = checkAssertionLocally(
      assertion(),
      RETURN_TO,
      NOW,
    );
    expect(steamAccountId).toBe(1088267496);
    expect(nonce).toBe(NONCE);
  });

  it("refuses anything that is not an id_res assertion", () => {
    expect(failure(assertion({ "openid.mode": "cancel" }))).toBe(
      "not-an-assertion",
    );
    expect(failure(assertion({ "openid.mode": "check_authentication" }))).toBe(
      "not-an-assertion",
    );
  });

  it("refuses a repeated parameter", () => {
    // One value for us, another for Steam, depending on whose parser keeps
    // which — the assertion must be unambiguous.
    const params = assertion();
    params.append(
      "openid.claimed_id",
      "https://steamcommunity.com/openid/id/76561197960265729",
    );
    expect(failure(params)).toBe("duplicate-parameter");
  });

  it("refuses when a field that matters was not signed", () => {
    for (const field of [
      "claimed_id",
      "identity",
      "return_to",
      "response_nonce",
      "op_endpoint",
    ]) {
      const signed = assertion()
        .get("openid.signed")!
        .split(",")
        .filter((name) => name !== field)
        .join(",");
      expect(failure(assertion({ "openid.signed": signed }))).toBe(
        "unsigned-field",
      );
    }
  });

  it("never believes the assertion's own claim about who issued it", () => {
    // Believing op_endpoint would send our verification POST to the attacker,
    // who would happily answer is_valid:true.
    expect(
      failure(
        assertion({ "openid.op_endpoint": "https://evil.example/openid" }),
      ),
    ).toBe("wrong-endpoint");
  });

  it("refuses a return_to that is not the one we sent", () => {
    // OpenID 2.0 §11.1. Without it, an assertion signed for one login attempt
    // can be replayed into another browser's callback.
    expect(
      failure(
        assertion({ "openid.return_to": buildReturnTo(REALM, "other-state") }),
      ),
    ).toBe("return_to-mismatch");
    expect(
      failure(assertion({ "openid.return_to": "https://evil.example/return" })),
    ).toBe("return_to-mismatch");
  });

  it("only accepts a claimed_id that IS the Steam identity URL", () => {
    for (const claimed of [
      "https://evil.example/?x=steamcommunity.com/openid/id/76561199048533224",
      "https://steamcommunity.com/openid/id/76561199048533224/../99",
      "https://steamcommunity.com.evil.example/openid/id/76561199048533224",
      "https://steamcommunity.com/openid/id/1234",
      "not a url at all 76561199048533224",
    ]) {
      expect(failure(assertion({ "openid.claimed_id": claimed }))).toBe(
        "bad-claimed-id",
      );
    }
  });

  it("refuses an assertion signed too long ago", () => {
    expect(failure(assertion(), NOW + NONCE_WINDOW_MS + 1000)).toBe(
      "stale-nonce",
    );
    expect(failure(assertion({ "openid.response_nonce": "junk" }))).toBe(
      "stale-nonce",
    );
    // Just inside the window is fine.
    expect(failure(assertion(), NOW + NONCE_WINDOW_MS - 1000)).toBe("accepted");
  });
});

describe("verifyWithSteam", () => {
  const ok = (body: string, status = 200): typeof fetch =>
    vi.fn().mockResolvedValue(new Response(body, { status })) as typeof fetch;

  it("posts every signed field back, with mode swapped", async () => {
    const fetchImpl = ok(
      "ns:http://specs.openid.net/auth/2.0\nis_valid:true\n",
    );
    await verifyWithSteam(assertion(), fetchImpl);

    const [url, init] = (
      fetchImpl as unknown as { mock: { calls: [string, RequestInit][] } }
    ).mock.calls[0]!;
    expect(url).toBe("https://steamcommunity.com/openid/login");
    expect(init.method).toBe("POST");
    const sent = new URLSearchParams(init.body as string);
    expect(sent.get("openid.mode")).toBe("check_authentication");
    // The signature covers these; changing any of them invalidates it.
    expect(sent.get("openid.sig")).toBe("c2ln");
    expect(sent.get("openid.claimed_id")).toBe(
      assertion().get("openid.claimed_id"),
    );
  });

  it("accepts only a line that IS is_valid:true", async () => {
    await expect(
      verifyWithSteam(assertion(), ok("is_valid:true")),
    ).resolves.toBeUndefined();
    await expect(
      verifyWithSteam(assertion(), ok("is_valid:true\r\n")),
    ).resolves.toBeUndefined();

    for (const body of [
      "is_valid:false",
      "is_valid:true ",
      "true",
      "x is_valid:true",
      "",
    ]) {
      await expect(
        verifyWithSteam(assertion(), ok(body)),
      ).rejects.toBeInstanceOf(SteamAssertionError);
    }
  });

  it("treats a non-200 as Steam being down, not as a yes", async () => {
    await expect(
      verifyWithSteam(assertion(), ok("is_valid:true", 500)),
    ).rejects.toBeInstanceOf(SteamUnavailableError);
  });

  it("distinguishes 'Steam said no' from 'Steam did not answer'", async () => {
    // They are different incidents: one is an attack or a stale login, the
    // other is an outage. Collapsing them hides both.
    const dead = vi.fn().mockRejectedValue(new Error("ETIMEDOUT"));
    await expect(
      verifyWithSteam(assertion(), dead as unknown as typeof fetch),
    ).rejects.toBeInstanceOf(SteamUnavailableError);
    await expect(
      verifyWithSteam(assertion(), ok("is_valid:false")),
    ).rejects.toBeInstanceOf(SteamAssertionError);
  });
});

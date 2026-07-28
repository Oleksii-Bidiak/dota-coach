/**
 * Steam sign-in over OpenID 2.0 (SPEC-0012). Steam supports nothing newer, so
 * the protocol is what it is; the job here is to implement the verification
 * side without any of the holes the well-known broken libraries have.
 *
 * Pure functions plus one outbound POST. Everything that decides whether a
 * caller owns an account lives in this file so it can be attacked in one
 * place.
 */

/** The only endpoint we ever talk to. Never taken from the assertion. */
const STEAM_OPENID_ENDPOINT = "https://steamcommunity.com/openid/login";

/** Literally `http://` — it is a spec identifier, not a URL to fetch. */
const OPENID_NS = "http://specs.openid.net/auth/2.0";
const IDENTIFIER_SELECT = "http://specs.openid.net/auth/2.0/identifier_select";

/** Steam64 = Steam32 + this offset; Steam64 ids exceed 2^53, hence BigInt. */
const STEAM64_OFFSET = 76561197960265728n;
const STEAM32_MAX = 4294967295n;

/**
 * Anchored, and deliberately NOT `parseSteamAccountId` from core: that helper
 * takes the LAST run of 6+ digits out of arbitrary text, which would turn any
 * weakness in the signature check into "attacker picks the account". Here the
 * whole string must be the identity URL and nothing else.
 */
const CLAIMED_ID = /^https?:\/\/steamcommunity\.com\/openid\/id\/(7656\d{13})$/;

/** Fields Steam must have signed for the assertion to mean anything. */
const REQUIRED_SIGNED = [
  "claimed_id",
  "identity",
  "return_to",
  "response_nonce",
  "op_endpoint",
] as const;

/** A nonce older than this is stale even if it was never seen before. */
export const NONCE_WINDOW_MS = 5 * 60 * 1000;

export type AssertionFailure =
  | "not-an-assertion"
  | "duplicate-parameter"
  | "unsigned-field"
  | "wrong-endpoint"
  | "return_to-mismatch"
  | "bad-claimed-id"
  | "stale-nonce"
  | "rejected-by-steam";

export class SteamAssertionError extends Error {
  constructor(readonly reason: AssertionFailure) {
    super(`Steam assertion rejected: ${reason}`);
    this.name = "SteamAssertionError";
  }
}

/** Steam itself was unreachable — distinct from Steam saying "no". */
export class SteamUnavailableError extends Error {
  constructor(cause: string) {
    super(`Steam sign-in is unavailable: ${cause}`);
    this.name = "SteamUnavailableError";
  }
}

/** Where Steam sends the user, and what it must sign as `return_to`. */
export function buildReturnTo(realm: string, state: string): string {
  return `${realm}/api/auth/steam/return?state=${encodeURIComponent(state)}`;
}

/** The URL the browser is redirected to in order to sign in. */
export function buildAuthUrl(realm: string, state: string): string {
  const params = new URLSearchParams({
    "openid.ns": OPENID_NS,
    "openid.mode": "checkid_setup",
    "openid.return_to": buildReturnTo(realm, state),
    "openid.realm": realm,
    "openid.identity": IDENTIFIER_SELECT,
    "openid.claimed_id": IDENTIFIER_SELECT,
  });
  return `${STEAM_OPENID_ENDPOINT}?${params.toString()}`;
}

/**
 * Everything that can be decided WITHOUT talking to Steam. Run first: it
 * turns a hostile callback into a 400 for free, instead of into an outbound
 * request that an attacker can amplify against Steam's rate limits.
 */
export function checkAssertionLocally(
  params: URLSearchParams,
  expectedReturnTo: string,
  nowMs: number,
): { steamAccountId: number; nonce: string } {
  if (params.get("openid.mode") !== "id_res") {
    throw new SteamAssertionError("not-an-assertion");
  }
  // A repeated key lets an attacker show us one value and Steam another,
  // depending on which one each side's parser keeps.
  for (const key of new Set(params.keys())) {
    if (params.getAll(key).length > 1) {
      throw new SteamAssertionError("duplicate-parameter");
    }
  }

  const signed = (params.get("openid.signed") ?? "").split(",");
  for (const field of REQUIRED_SIGNED) {
    if (!signed.includes(field))
      throw new SteamAssertionError("unsigned-field");
  }

  // The assertion names its own issuer; if we believed that field we would
  // POST our verification to whoever the attacker chose.
  if (params.get("openid.op_endpoint") !== STEAM_OPENID_ENDPOINT) {
    throw new SteamAssertionError("wrong-endpoint");
  }

  // OpenID 2.0 §11.1: every parameter in the SIGNED return_to must be present
  // in the URL actually requested, with the same value. This is what stops a
  // signed assertion from being replayed against a different `state`.
  const signedReturnTo = params.get("openid.return_to") ?? "";
  if (signedReturnTo !== expectedReturnTo) {
    throw new SteamAssertionError("return_to-mismatch");
  }

  const claimed = CLAIMED_ID.exec(params.get("openid.claimed_id") ?? "");
  if (claimed === null) throw new SteamAssertionError("bad-claimed-id");
  const steam64 = BigInt(claimed[1]!);
  const steam32 = steam64 - STEAM64_OFFSET;
  if (steam32 <= 0n || steam32 > STEAM32_MAX) {
    throw new SteamAssertionError("bad-claimed-id");
  }

  const nonce = params.get("openid.response_nonce") ?? "";
  // Bounded before it reaches a text primary key: Postgres refuses an index
  // row over ~2704 bytes, and that refusal escaped as a 500 rather than the
  // 400 every other rejection produces. Steam nonces are ~40 characters.
  if (nonce.length > 128) throw new SteamAssertionError("stale-nonce");
  // Steam's nonce starts with an RFC3339 timestamp. An assertion signed days
  // ago is stale whether or not we happen to still hold its nonce row.
  const stamped = Date.parse(nonce.slice(0, 20));
  if (Number.isNaN(stamped) || Math.abs(nowMs - stamped) > NONCE_WINDOW_MS) {
    throw new SteamAssertionError("stale-nonce");
  }

  return { steamAccountId: Number(steam32), nonce };
}

/**
 * Asks Steam whether it really signed this. Every received `openid.*` field
 * goes back verbatim — the signature covers them — and only then is `mode`
 * replaced. Success is one line reading exactly `is_valid:true`; anything
 * else, including a 200 whose body merely CONTAINS that text, is a rejection.
 */
export async function verifyWithSteam(
  params: URLSearchParams,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const body = new URLSearchParams();
  for (const [key, value] of params) {
    if (key.startsWith("openid.")) body.set(key, value);
  }
  body.set("openid.mode", "check_authentication");
  body.set("openid.ns", OPENID_NS);

  let response: Response;
  try {
    response = await fetchImpl(STEAM_OPENID_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    throw new SteamUnavailableError((error as Error).message);
  }
  if (!response.ok) {
    throw new SteamUnavailableError(`HTTP ${response.status}`);
  }
  const text = await response.text();
  const valid = text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .some((line) => line === "is_valid:true");
  if (!valid) throw new SteamAssertionError("rejected-by-steam");
}

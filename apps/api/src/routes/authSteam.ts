import { randomBytes, timingSafeEqual } from "node:crypto";

import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";

import type { SessionStore } from "../auth/sessionStore";
import {
  buildAuthUrl,
  buildReturnTo,
  checkAssertionLocally,
  SteamAssertionError,
  SteamUnavailableError,
  verifyWithSteam,
} from "../auth/steamOpenId";
import type { HandoffStore } from "../auth/handoffStore";
import { recordEvent, type EventStore } from "../events/eventStore";
import { parseOr400 } from "./validation";

/**
 * Steam sign-in (SPEC-0012). Three routes:
 *
 *   login    → send the browser to Steam
 *   return   → verify what comes back, mint a VERIFIED session, hand over a code
 *   exchange → swap that one-time code for the token, over POST
 *
 * The exchange exists so the session token never travels in a URL. A query
 * string reaches the server log and the Referer header; a fragment survives in
 * browser history. What history keeps here is a code that is already spent.
 */

/** The state cookie: one path, short-lived, and not readable by script. */
const STATE_COOKIE = "dc_openid_state";
const STATE_TTL_SECONDS = 600;

/**
 * Binds the handoff code to the browser that signed in. The state cookie
 * protects the CALLBACK; this protects the EXCHANGE — without it an attacker
 * can complete their own sign-in, keep the unspent code from their Location
 * header, and hand a victim `#code=…`, whose app would then adopt the
 * attacker's session.
 */
const BINDING_COOKIE = "dc_signin_binding";
const BINDING_TTL_SECONDS = 120;

/** A sign-in code is exchanged immediately or not at all. */
const HANDOFF_TTL_MS = 60_000;

const exchangeSchema = z.object({ code: z.string().min(1).max(200) });

const envelope = (code: string, message: string) => ({
  error: { code, message },
});

/** One cookie line, built the same way for both cookies this route sets. */
function cookieLine(
  name: string,
  value: string,
  maxAgeSeconds: number,
  secure: boolean,
): string {
  // Both cookies are only ever needed by routes under this prefix, and the
  // exchange lives there too — no reason to send either with every request.
  return `${name}=${value}; HttpOnly; SameSite=Lax; Path=/api/auth/steam; Max-Age=${maxAgeSeconds}${
    secure ? "; Secure" : ""
  }`;
}

function readCookie(header: string | undefined, name: string): string {
  for (const part of (header ?? "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key !== name) continue;
    try {
      return decodeURIComponent(rest.join("="));
    } catch {
      // A malformed cookie is a rejected sign-in, not a 500 — this is the
      // one input on this route that could escape the uniform envelope.
      return "";
    }
  }
  return "";
}

/** Equal without telling an attacker how much of their guess was right. */
function sameSecret(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export interface SteamAuthDeps {
  sessions: SessionStore;
  handoff: HandoffStore;
  /**
   * The beta funnel counts a tester from their first session (SPEC-0008).
   * That step used to be the public mint; since SPEC-0014 removed it, this is
   * where a real user first appears.
   */
  events: EventStore;
  /** Where Steam sends the browser back. Never derived from request headers. */
  realm: string;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

export function registerSteamAuthRoutes(
  app: FastifyInstance,
  deps: SteamAuthDeps,
): void {
  const now = deps.now ?? (() => Date.now());

  app.get("/api/auth/steam/login", async (_request, reply) => {
    const state = randomBytes(32).toString("base64url");
    // SameSite=Lax, not Strict: the return from Steam is a top-level
    // cross-site GET, which Strict would drop — taking the cookie with it.
    reply.header(
      "set-cookie",
      cookieLine(STATE_COOKIE, state, STATE_TTL_SECONDS, secure(deps.realm)),
    );
    return reply.redirect(buildAuthUrl(deps.realm, state), 303);
  });

  app.get("/api/auth/steam/return", async (request, reply) => {
    const url = new URL(request.url, deps.realm);
    const params = url.searchParams;
    const state = params.get("state") ?? "";
    const cookie = readCookie(request.headers.cookie, STATE_COOKIE);

    // Everything cheap first. Each of these turns a hostile callback into a
    // 400 without an outbound request — otherwise the endpoint is an
    // unauthenticated amplifier pointed at Steam.
    if (state === "" || !sameSecret(state, cookie)) {
      return reject(reply, "state");
    }
    let local: { steamAccountId: number; nonce: string };
    try {
      local = checkAssertionLocally(
        params,
        buildReturnTo(deps.realm, state),
        now(),
      );
    } catch (error) {
      return reject(
        reply,
        error instanceof SteamAssertionError ? error.reason : "invalid",
      );
    }

    // Claim the nonce BEFORE asking Steam: a replayed callback then loses the
    // race on the primary key instead of minting a second session.
    if (!(await deps.handoff.claimNonce(local.nonce))) {
      return reject(reply, "replayed");
    }

    try {
      await verifyWithSteam(params, deps.fetchImpl);
    } catch (error) {
      if (error instanceof SteamUnavailableError) {
        request.log.warn(error.message);
        return reply
          .status(503)
          .send(
            envelope(
              "STEAM_UNAVAILABLE",
              "Steam did not answer — try signing in again in a moment",
            ),
          );
      }
      return reject(reply, "rejected-by-steam");
    }

    // A fresh row every time. Nothing anywhere upgrades an existing token.
    const verifiedAt = new Date(now());
    const session = await deps.sessions.create(local.steamAccountId, {
      verifiedAt,
    });
    await recordEvent(
      deps.events,
      {
        steamAccountId: session.steamAccountId,
        type: "session_created",
        payload: { verified: true },
      },
      (message) => {
        request.log.warn(message);
      },
    );
    const code = randomBytes(32).toString("base64url");
    const binding = randomBytes(32).toString("base64url");
    await deps.handoff.put({
      code,
      token: session.token,
      steamAccountId: session.steamAccountId,
      verifiedAt,
      binding,
      expiresAt: new Date(now() + HANDOFF_TTL_MS),
    });

    reply.header("set-cookie", [
      cookieLine(STATE_COOKIE, "", 0, secure(deps.realm)),
      // The exchange must come from THIS browser. The code alone is not a
      // credential; the pair is.
      cookieLine(
        BINDING_COOKIE,
        binding,
        BINDING_TTL_SECONDS,
        secure(deps.realm),
      ),
    ]);
    // No referrer: the fragment is not sent anywhere, but the URL of this
    // response should not travel either.
    reply.header("referrer-policy", "no-referrer");
    return reply.redirect(`${deps.realm}/#code=${code}`, 303);
  });

  app.post("/api/auth/steam/exchange", async (request, reply) => {
    const body = parseOr400(exchangeSchema, request.body, reply);
    if (body === undefined) return reply;
    const binding = readCookie(request.headers.cookie, BINDING_COOKIE);
    const claimed = await deps.handoff.take(
      body.code,
      binding,
      new Date(now()),
    );
    // Expired, already spent, never existed, or handed to a different browser
    // — one answer for all four.
    if (claimed === undefined) {
      return reply
        .status(401)
        .send(envelope("INVALID_CODE", "That sign-in link is no longer valid"));
    }
    reply.header("cache-control", "no-store");
    reply.header(
      "set-cookie",
      cookieLine(BINDING_COOKIE, "", 0, secure(deps.realm)),
    );
    return reply.send({
      session: {
        token: claimed.token,
        steamAccountId: claimed.steamAccountId,
        verifiedAt: claimed.verifiedAt.toISOString(),
      },
    });
  });
}

/** Cookies are Secure whenever the app is actually served over https. */
const secure = (realm: string): boolean => realm.startsWith("https://");

/** One shape for every rejection — the reason goes to the log, not the caller. */
function reject(reply: FastifyReply, reason: string): FastifyReply {
  reply.log.warn(`steam sign-in rejected: ${reason}`);
  return reply
    .status(400)
    .send(
      envelope(
        "STEAM_SIGNIN_FAILED",
        "Steam sign-in could not be completed — start again",
      ),
    );
}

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

/** A sign-in code is exchanged immediately or not at all. */
const HANDOFF_TTL_MS = 60_000;

const exchangeSchema = z.object({ code: z.string().min(1).max(200) });

const envelope = (code: string, message: string) => ({
  error: { code, message },
});

function readCookie(header: string | undefined, name: string): string {
  for (const part of (header ?? "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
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
      `${STATE_COOKIE}=${state}; HttpOnly; SameSite=Lax; Path=/api/auth/steam; Max-Age=${STATE_TTL_SECONDS}${
        deps.realm.startsWith("https://") ? "; Secure" : ""
      }`,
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
    const session = await deps.sessions.create(local.steamAccountId, {
      verifiedAt: new Date(now()),
    });
    const code = randomBytes(32).toString("base64url");
    await deps.handoff.put({
      code,
      token: session.token,
      steamAccountId: session.steamAccountId,
      expiresAt: new Date(now() + HANDOFF_TTL_MS),
    });

    reply.header(
      "set-cookie",
      `${STATE_COOKIE}=; HttpOnly; SameSite=Lax; Path=/api/auth/steam; Max-Age=0`,
    );
    // No referrer: the fragment is not sent anywhere, but the URL of this
    // response should not travel either.
    reply.header("referrer-policy", "no-referrer");
    return reply.redirect(`${deps.realm}/#code=${code}`, 303);
  });

  app.post("/api/auth/steam/exchange", async (request, reply) => {
    const body = parseOr400(exchangeSchema, request.body, reply);
    if (body === undefined) return reply;
    const claimed = await deps.handoff.take(body.code, new Date(now()));
    if (claimed === undefined) {
      // Expired, already spent, or never existed — one answer for all three.
      return reply
        .status(401)
        .send(envelope("INVALID_CODE", "That sign-in link is no longer valid"));
    }
    reply.header("cache-control", "no-store");
    return reply.send({
      session: {
        token: claimed.token,
        steamAccountId: claimed.steamAccountId,
      },
    });
  });
}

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

> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0012 — Steam sign-in

- **Status:** implemented (2026-07-28)
- **Owner:** founder
- **Related:** ADR-0009 (this delivers its named follow-up), ADR-0010
  (verification belongs to the token), SPEC-0001 v1b (bearer sessions),
  SPEC-0010 (account deletion — the first thing this unblocks)

## Problem / why

Nothing in the product knows who anyone is. `POST /api/sessions` mints a
bearer token for any steam32 anyone types, which was a deliberate trade for a
closed beta and is written down as such in ADR-0009.

It became a blocker the moment a feature needed to destroy data. Erasure is
built and tested (SPEC-0010) but it can only be run from a CLI, because a
delete button behind today's auth would let a stranger erase a stranger from a
public Steam ID.

Steam supports exactly one sign-in protocol — **OpenID 2.0**, which the OpenID
Foundation deprecated in 2014. There is no alternative, so the work is to
implement the verifying side of an old protocol without any of the holes the
well-known broken libraries have.

## Scope

- **In:** `GET /api/auth/steam/login`, `GET /api/auth/steam/return`,
  `POST /api/auth/steam/exchange`; `sessions.verified_at`; a
  `requireVerifiedSession` gate; `DELETE /api/account`; sign-in and erasure in
  the web app.
- **Out:** a second identity provider; account linking or profile data — we
  want the id and nothing else.
  _[retiring `POST /api/sessions` and the read-path exposure that came with
  it were out of scope here and are now done, in SPEC-0014, the same day.]_

## Behaviour (the contract)

### The redirect out

`GET /api/auth/steam/login` sets a `state` cookie and 303s to
`https://steamcommunity.com/openid/login` with `openid.mode=checkid_setup`,
`identifier_select` for both identity fields, and `realm`/`return_to` taken
from **`STEAM_OPENID_REALM`** — never from `Host` or `X-Forwarded-*`, which
the client controls.

The cookie is `HttpOnly; SameSite=Lax; Path=/api/auth/steam`, ten minutes.
**Lax, not Strict:** the return from Steam is a top-level cross-site GET, and
Strict would drop the cookie exactly when it is needed.

The same state is embedded in the `return_to` Steam signs. The cookie alone
would not bind the assertion to the browser; the signature is what does.

### The callback

`GET /api/auth/steam/return` accepts only if **all** of these hold, checked in
this order:

| #   | Check                                                                                                | Why                                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 1   | `state` query equals `state` cookie (timing-safe)                                                    | Login CSRF: otherwise an attacker completes a sign-in and drops THEIR verified session into the victim's browser. |
| 2   | `openid.mode` is `id_res`                                                                            | Anything else is not an assertion.                                                                                |
| 3   | No `openid.*` key appears twice                                                                      | One value for us, another for Steam, depending on whose parser wins.                                              |
| 4   | `claimed_id`, `identity`, `return_to`, `response_nonce`, `op_endpoint` all listed in `openid.signed` | An unsigned field is attacker-controlled.                                                                         |
| 5   | `openid.op_endpoint` equals the hardcoded Steam URL                                                  | The assertion names its own issuer; believing it sends our verification to the attacker.                          |
| 6   | `openid.return_to` equals the value we built for this state                                          | OpenID 2.0 §11.1 — stops a signed assertion being replayed into another login attempt.                            |
| 7   | `claimed_id` matches `^https?://steamcommunity\.com/openid/id/(7656\d{13})$`                         | Anchored. See below.                                                                                              |
| 8   | `response_nonce` timestamp within ±5 minutes                                                         | An assertion signed days ago is stale regardless.                                                                 |
| 9   | Nonce inserted into `openid_nonces` (primary key)                                                    | A replay loses the race instead of minting a second session.                                                      |
| 10  | Steam answers a line byte-equal to `is_valid:true`                                                   | See below.                                                                                                        |

Checks 1–9 are all local, and the ordering is deliberate: doing the outbound
call first would make an unauthenticated route into an amplifier pointed at
Steam's rate limits.

Be precise about what that buys, though — an earlier draft of this spec
overstated it. Every one of those gates is attacker-writable: the state is
compared against a cookie they send themselves, the realm is public, and the
rest are strings they type. So a determined caller still reaches the outbound
POST. Cheap-reject makes a hostile request cheap for **Steam**, not for us.
The nonce is length-bounded and its table indexed so the local path cannot be
made expensive either; the rate limit that would close the rest is an open
item below.

**`claimed_id` is NOT parsed with `parseSteamAccountId`.** That helper takes
the last run of 6+ digits out of arbitrary text — it exists to be forgiving
about what a user pastes. Using it here would mean any weakness in the
signature check becomes "the attacker picks the account". Only the steam64
offset is shared.

**Verification** POSTs every received `openid.*` field back verbatim (the
signature covers them), then replaces `mode` with `check_authentication`.
Success is a **line** equal to `is_valid:true`; a body that merely contains
that text, a trailing space, or a 500 that says it, are all rejections. A
transport failure is `503 STEAM_UNAVAILABLE` — a different incident from
Steam saying no, and collapsing them would hide both.

Every rejection returns the same `400 STEAM_SIGNIN_FAILED`; the reason goes to
the log.

### The handoff — why the token is not in the redirect, and why a code alone is not enough

The callback creates a **new** session (never an upgrade — ADR-0010) and 303s
to `${REALM}/#code=<one-time code>`.

A query string reaches the server log and the `Referer` header. A fragment is
never sent to a server but survives in browser history. So the fragment
carries a code with a 60-second life that is destroyed on first read, and the
app exchanges it for the token over POST. What history keeps is spent.

**The code is bound to the browser that signed in.** A second short-lived
cookie is set alongside the redirect and required by the exchange, compared in
constant time. Without it the attack is: complete your OWN sign-in, keep the
unspent code from your Location header, send a victim `#code=…`, and their
app adopts YOUR session — everything they then write, feedback above all,
files under your account. The state cookie guards the callback; this guards
the exchange. A wrong binding still burns the code, so a guess cannot be
retried.

`server.ts` additionally installs a pino serializer that logs the path without
the query string, because the callback's own URL carries a signed assertion.

### Verified sessions and what they unlock

`sessions.verified_at` is null for everything `POST /api/sessions` mints —
including every row that predates the column, which is the truth about them.

`DELETE /api/account` requires a session whose `verified_at` is **within 15
minutes**, takes the account from the session rather than the body, and calls
the erasure service unchanged from SPEC-0010.

The client is told `verifiedAt` for the same reason: "signed in" and "may
delete" are different states, and a UI that offers a button the server answers
403 to is worse than one that offers re-authentication.

`DELETE /api/sessions/current` revokes a token. Sign-out that only clears
localStorage leaves a working credential behind, and nothing else deleted a
session row except erasing the whole account.

### Errors

- Any local check fails → `400 STEAM_SIGNIN_FAILED`.
- Steam unreachable → `503 STEAM_UNAVAILABLE`.
- Exchange code expired, spent or invented → `401 INVALID_CODE`, one answer
  for all three.
- Destructive route without a fresh verification → `403 VERIFICATION_REQUIRED`.
- `STEAM_OPENID_REALM` unset → the routes are **not registered**, so a
  half-configured deployment has no auth surface rather than a broken one.

## Acceptance criteria (testable)

- [x] The login redirect targets Steam with `identifier_select` and carries
      the state inside the value Steam will sign.
- [x] A callback whose state does not match the cookie is refused; so is one
      with no cookie at all.
- [x] `op_endpoint` pointing anywhere but Steam is refused, and Steam is never
      contacted for it.
- [x] Three hostile callbacks (wrong mode, wrong endpoint, wrong claimed_id)
      produce **zero** outbound requests.
- [x] `is_valid:false`, `is_valid:true ` (trailing space), `true`, a body
      merely containing the string, and a 500 that says it, all fail to mint.
- [x] A transport failure is 503, distinct from Steam's "no".
- [x] A replayed callback with the same nonce is refused.
- [x] A successful sign-in mints a session with `verifiedAt` set, and the
      token appears nowhere in the redirect URL.
- [x] The one-time code works once; a second exchange is 401.
- [x] `claimed_id` variants that embed the Steam URL in another host, or use
      path traversal, or are not URLs, are all refused.
- [x] `DELETE /api/account` is 401 with no session, 403 with an unverified
      one, 403 with a stale verification, and 200 with a fresh one — with the
      rows actually gone (real database).
- [x] A verified session cannot be silently replaced by typing another
      account id in the web app.
- [x] A handoff code presented by a different browser is refused, and burned
      so the guess cannot be retried.
- [x] Signing out revokes the token server-side.
- [x] A stale verification offers re-authentication rather than a button the
      server would refuse.
- [~] Per-IP rate limiting on the callback. **Not built.** A review pointed out
  that the original rationale here — "the cheap-reject ordering removes the
  amplification value" — is wrong: every local gate is attacker-writable,
  so a hostile request still reaches the outbound POST. What cheap-reject
  buys is that it is not free to Steam, not that it is free to us. The
  nonce is now length-bounded and its table indexed, and the in-memory
  store prunes; the rate limit itself belongs with the deploy, where a
  proxy can do it properly (ADR-0007 defers the general case).

## Fair-play check

Sign-in only. No game process, no memory, no input automation, no game files,
nothing during a live match. It reads a Steam id the player already publishes
and nothing else about them.

## Data & dependencies

- **DB:** `sessions.verified_at` (nullable, no backfill); new `openid_nonces`
  (indexed on `seen_at`, because the prune runs on every callback) and
  `auth_handoff` (carrying the browser binding and `verified_at`). `auth_handoff` joins the deletion manifest — it holds a
  usable way back into an account; `openid_nonces` is retained, having no
  subject by design.
- **Network:** one POST to `steamcommunity.com` per successful-looking
  callback. Not on the vendor budget — that budget exists for STRATZ and
  OpenDota data quotas, and Steam's OpenID endpoint is neither.
- **Env:** `STEAM_OPENID_REALM` (must be added to `.env.example` by hand —
  outside the assistant's write permissions).
- **Core:** untouched.

## Non-goals / future

- ~~Retiring `POST /api/sessions`~~ — **done in SPEC-0014**, same day. With
  it went the read-path exposure: a forged session is no longer obtainable, so
  another player's reports and progress are no longer readable.
- Profile data, avatars, display names: we want the id and nothing else.

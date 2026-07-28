# 0009. Identity and privilege model

- **Status:** accepted
- **Date:** 2026-07-28
- **Deciders:** founder
- **Related:** SPEC-0001 v1b (bearer sessions), SPEC-0010 (account deletion),
  SPEC-0004 (operator CLI), BACKLOG P1 (operator console), ADR-0007 (call
  budget)

## Context

Two questions arrived together and turn out to be one question: **who is the
user**, and **who is the operator**.

`POST /api/sessions` is public and mints a bearer token for any steam32 anyone
cares to type (`apps/api/src/routes/sessions.ts`). Nothing verifies that the
caller owns that account. The endpoint's own comment says so — Steam identity
verification was always a later slice — and for the closed beta that was a
deliberate, acceptable trade.

It stops being acceptable the moment an action is **irreversible**. Reading
someone else's reports with a forged token is a real exposure, but it is
recoverable: the data still exists and the fix is authentication. Deleting
someone else's account is not recoverable by anything. A privacy feature whose
authorisation model lets a stranger erase a stranger would be a privacy hole
wearing the costume of a privacy feature.

The operator side has a different threat entirely. The harm an unauthorised
"operator" does is not data theft — it is starting `--public --count 5000` and
burning the day's STRATZ quota, which denies service to every real user and
costs nothing to attempt. That is a resource-exhaustion problem, and the
natural gate for it is a secret the server holds, not a claim the client makes.

## Decision

**1. A session proves a claim, not an identity.** Until Steam OpenID lands, a
bearer token means "someone asserted this steam32", nothing more. Code must not
read it as proof of ownership.

**2. Irreversible actions require a verified identity.** Anything that destroys
data is gated on identity we have actually checked. Until that exists, such
actions are **operator-only** and run from the CLI, never from an endpoint.

**3. Operator privilege comes from a server-held secret, never from a
session.** A gate of the form `sessionAccountId === FOUNDER_STEAM32` is
defeated by one curl, because the session it inspects is self-asserted. The
operator secret lives in env and is compared server-side.

**4. Read paths keep today's model.** The exposure already exists, it is
recoverable, and the fix is Steam OpenID rather than a second half-measure
bolted alongside it. Inventing an interim read gate would add a mechanism we
would then have to remove.

## Alternatives considered

- **Gate deletion on the existing session.** Cheapest, and self-service ships
  immediately. Rejected: it authorises irreversible destruction of one person's
  data on nothing but that person's account id, which is public. The feature
  would be strictly worse than not shipping it.
- **Ship Steam OpenID first, then deletion.** Correct end state, wrong order.
  OpenID needs a stable return URL, which needs the deploy that is still P0.
  Sequencing deletion behind it would leave the genuinely risky part — a
  multi-table SQL erasure with no foreign keys to help — unwritten and
  untested for weeks, and would leave the closed beta with no erasure channel
  at all.
- **A manual channel only, forever ("email the founder").** For ten testers a
  human channel IS a valid GDPR route, and it stays the route for now. But it
  does not survive public beta, and on its own it leaves the erasure logic
  unbuilt — the request would arrive and be answered with ad-hoc SQL typed
  under time pressure, which is how the wrong rows get deleted.
- **Per-user API keys instead of Steam OpenID.** Verifies nothing about Steam
  ownership; moves the same unverified claim behind a longer string.

## Consequences

- Positive: the risky machinery (multi-table transaction, deletion manifest,
  row-count reporting) is built and tested NOW, behind a CLI, while the
  authorisation question it depends on stays honestly unanswered. When Steam
  OpenID lands, the endpoint is a thin wrapper over a service that already
  works.
- Positive: it names the rule that keeps the future operator console safe —
  the admin endpoints in the BACKLOG P1 item are gated by the env secret, and
  the "founder's session" shortcut is closed before anyone writes it.
- Negative: no self-service deletion during the closed beta. The privacy note
  must state the manual route plainly rather than implying a button exists.
- Negative: two privilege mechanisms coexist for a while (unverified user
  sessions, operator secret). That is the honest description of reality, not
  an accident to tidy away.
- Follow-up: **Steam OpenID** becomes its own backlog item, naturally paired
  with the P0 deploy because it needs a stable return URL. When it lands,
  revisit rule 2 and open self-service deletion.
- Revisit when: Steam OpenID ships, or a tester asks for erasure often enough
  that the manual route becomes the bottleneck.

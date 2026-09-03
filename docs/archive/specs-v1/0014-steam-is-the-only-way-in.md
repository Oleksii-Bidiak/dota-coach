> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0014 — Steam is the only way in

- **Status:** implemented (2026-07-28)
- **Owner:** founder
- **Related:** ADR-0009 (which named this as its own exit), ADR-0010,
  SPEC-0012 (the sign-in this depends on), SPEC-0001 v1b (the endpoint being
  removed), SPEC-0011 (where the operator capability moves)

## Problem / why

`POST /api/sessions` minted a bearer token for any steam32 anyone typed. That
was a deliberate closed-beta trade, recorded in ADR-0009 along with its exit
condition: _"the fix is Steam OpenID rather than a second half-measure bolted
alongside it."_

Left in place next to a working sign-in, it is not a trade any more — it is
just the hole. Concretely, with a public Steam ID and nothing else:

- `GET /api/players/:id/progress` returns another player's stored-report
  follow-through;
- `POST /api/reports` writes `reports` and `events` rows under their account
  **and spends the shared vendor budget**;
- `assertOwnAccount` compares the session's claim against the URL — and the
  claim is the forgery, so it agrees.

The same `reports` table is what the export labels personal data and what
erasure demands a Steam-verified session to remove. Requiring proof to delete
it while anyone could read and write it was the inconsistency this closes.

## Scope

- **In:** removing `POST /api/sessions`; `POST /api/admin/sessions` behind the
  operator secret; the client losing its ability to mint; moving the
  `session_created` event; the account form moving into the operator console.
- **Out:** session expiry (a token still lives until revoked or the account is
  erased); rate limiting; anything about WHAT a signed-in user may read of
  their own data.

## Behaviour (the contract)

### There is no public mint

`POST /api/sessions` returns **404**, not 401. The route does not exist; a
guarded route would still tell a caller that typing account ids is a thing one
does here.

Sessions now come from exactly two places:

| Source                                       | Verified              | May erase / export     |
| -------------------------------------------- | --------------------- | ---------------------- |
| `GET /api/auth/steam/return` (SPEC-0012)     | yes, with a timestamp | yes, within 15 minutes |
| `POST /api/admin/sessions` (operator secret) | **no**                | no                     |

`DELETE /api/sessions/current` revokes; nothing else creates.

### The operator keeps the capability, not the public

Looking at another account is a real operator need — reading a tester's report
to debug it, or checking a friend's game. It moves behind `OPERATOR_TOKEN` and
the console gained a field for it (reusing `SteamIdForm`, which already parses
a Steam32, a Steam64 or a pasted profile URL).

The session it opens is **deliberately unverified**. No amount of operator
privilege turns "I am looking at someone else's data" into "Steam vouched that
this is my account", so that session reads and can never erase or export.
Erasing someone else's data stays a CLI action with its two-id confirmation,
where it is deliberate and logged.

### The client cannot mint

`ensureSession` is gone. `tokenFor` returns the stored token when it matches
the account being asked about, and throws `NOT_SIGNED_IN` otherwise — without
issuing a request, because the request would 404 and the failure would read as
a server problem rather than as "you are not signed in".

A 401 **forgets** the token instead of re-minting. There is nothing to re-mint
with except another sign-in, and papering over that would hide from the user
that they are signed out.

### The funnel keeps its first step

`session_created` (SPEC-0008) was recorded on the mint. It now fires when a
Steam sign-in completes, which is where a real user first appears. Without the
move the closed-beta funnel would have silently lost its entry step —
"testers who created a session" would have read zero forever.

## Acceptance criteria (testable)

- [x] `POST /api/sessions` answers 404.
- [x] Data routes still answer 401 without a token and 403 for another
      account — the existing guarantees are unchanged.
- [x] `POST /api/admin/sessions` requires the operator secret, and the session
      it returns has no `verifiedAt`.
- [x] The client throws `NOT_SIGNED_IN` **without making a request** when it
      has no session, or one for a different account.
- [x] A 401 clears the stored session and does not retry.
- [x] A completed Steam sign-in records `session_created`.
- [x] The web app shows no account field and offers the Steam sign-in link.

## Fair-play check

Authentication only. No game process, no memory, no input automation, nothing
during a live match.

## Data & dependencies

- **DB:** none. No schema change, no migration.
- **Vendors:** none.
- **Breaking:** any client that minted its own session stops working. There is
  one client and it ships in the same commit.

## Non-goals / future

- **Session expiry.** A token is valid until revoked or the account is erased.
  Worth an age limit before public beta; not what this spec is about.
- **Tightening what a signed-in user may read of their OWN data.** Unchanged
  and correct.
- **Removing the operator lookup.** It is the founder's debugging path and it
  is now gated by a secret the server holds rather than by nothing at all.

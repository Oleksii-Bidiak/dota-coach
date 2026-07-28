# 0010. Verification belongs to the token, not the account

- **Status:** accepted
- **Date:** 2026-07-28
- **Deciders:** founder
- **Related:** ADR-0009 (identity and privilege model — this delivers its
  follow-up), SPEC-0012 (Steam sign-in), SPEC-0010 (account deletion),
  SPEC-0013 (data export)

## Context

ADR-0009 drew the line: a session proves a **claim**, not an identity, and
irreversible actions need an identity we have actually checked. It named Steam
OpenID as the thing that would supply one, and left self-service deletion
closed until then.

Implementing it forces a question ADR-0009 did not have to answer: once Steam
vouches for someone, **what exactly is verified** — the person, the account, or
this particular bearer token?

The three answers are not interchangeable. `POST /api/sessions` is still
public and still mints a token for any steam32 anyone types; that endpoint is
what the app uses today and removing it is a separate, larger change. So the
system will hold verified and unverified tokens for the same account at the
same time, and the model has to say what that means.

## Decision

**Verification is a property of the token.** `sessions.verified_at` records
when Steam asserted ownership _for that token_. Null means nobody did.

Three rules follow, and they are the whole decision:

**1. A token is never upgraded in place.** There is no "mark this session
verified". The Steam return handler always INSERTS a new row. An upgrade path
would be account takeover: an attacker mints a token, gets the victim to
complete a Steam login carrying it, and the flip binds the attacker's token to
the victim's account.

**2. Verification is not a property of the account.** An `accounts.verified`
flag would retroactively bless every token an attacker minted by typing that
id — including ones minted after the real owner signed in.

**3. It carries a time, not a boolean.** A timestamp answers "recently
enough to authorise destruction", which a boolean cannot. Destructive routes
require a verification no older than 15 minutes.

## Alternatives considered

- **A boolean `verified` column.** Simpler, and wrong on the axis that
  matters: a session verified in March is not evidence that the person at the
  keyboard today owns the account. The freshness window is the point.
- **Verification on an accounts table.** Rejected by rule 2. It also invents a
  table the product does not otherwise need — there is no account entity here,
  only a Steam id.
- **Retire `POST /api/sessions` in the same change.** Attractive, and out of
  scope: it is the only way in today, the web app depends on it, and coupling
  a sign-in feature to removing the existing one turns a shippable slice into
  a migration. Left open deliberately (see consequences).
- **Session cookies instead of bearer tokens.** Rejected in SPEC-0001 for
  native clients, and it would ADD a CSRF surface to `DELETE /api/account`
  that bearer-in-header does not have.

## Consequences

- Positive: the failure mode is fail-closed. `verifiedAt` is REQUIRED on the
  `Session` type, so the Postgres adapter's explicit column projection cannot
  silently omit it — the omission is a type error rather than every session
  quietly reading "not verified" (or worse, "undefined ≠ false" reading as
  verified in a careless gate).
- Positive: rows that predate the column read null, which is the truth about
  them. No migration of existing sessions, no forced sign-out.
- Negative: two kinds of session coexist and every new destructive route has
  to remember which one it needs. Mitigated by there being exactly one gate
  (`createRequireVerifiedSession`) and by that gate defaulting to refusal.
- Negative: a user who signs in through Steam and then types a different
  account id gets an error instead of a silent switch. That is the correct
  trade — a silent downgrade from proof to claim is exactly what rule 1
  exists to prevent — but it is a rougher edge than the old behaviour.
- Follow-up: **read paths still accept unverified sessions.** Reading
  someone's reports with a forged token remains possible and remains
  recoverable; tightening it means retiring `POST /api/sessions`, which is its
  own backlog item now that a real sign-in exists.
- Revisit when: `POST /api/sessions` is retired, or a second verification
  source appears (a second OpenID provider would make "verified by whom" a
  question this ADR does not answer).

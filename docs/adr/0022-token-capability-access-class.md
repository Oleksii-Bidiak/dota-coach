# 0022. Unguessable-token capability access as a third privilege class

- **Status:** accepted
- **Date:** 2026-08-18 (recording a decision the founder made 2026-08-16 by
  approving SPEC-0073 live at the sitting — this ADR names the cross-cutting
  consequence that approval carried, per the documentation rule's «auth
  model» clause; found missing by `docs-sync-reviewer` on the shipping wave)
- **Deciders:** founder (the scope call: token guests with no sign-in);
  session 2026-08-18 (the record)

## Context

Until SPEC-0073 every data-bearing route in the API required one of exactly
two credentials: a bearer session asserting a steam32 (SPEC-0012/0014), or
the operator's server-held secret (ADR-0009). The match room's whole point —
«Ми вп'ятьох відкриваємо КІМНАТУ нашого матчу» with guests who never signed
in — cannot be built inside either class: a guest has no account to session,
and handing out the operator secret is absurd. The founder chose token
guests explicitly, against the session's narrower share-link recommendation.

## Decision

We admit a **third privilege class: possession of an unguessable capability
token** — 256 bits of `randomBytes` as base64url, the same mint as session
tokens, granted only by a room's creator handing the link over. It is
deliberately weaker than authentication (anyone holding the link is in) and
deliberately stronger than public (the token cannot be found or enumerated,
only given). What it opens is read-only and post-match by construction: the
room's team layer, the personal reports their owners attached (the T2
opt-in), and the match-wide damage view (SPEC-0046's recorded supersession).

A token is a live credential and is treated like one everywhere a session
token already is: never logged, never exported (GDPR export lists the rooms
without their tokens), revocable (the stamp 404s the link), and validated by
shape at every boundary.

## Alternatives considered

- **Sessions for guests (sign in through Steam to view)** — rejected by the
  founder's scope call: the checkpoint audience is friends who will not
  install anything or sign in to look at one page, and forcing accounts
  would measure friction, not the product (ADR-0013's «one evening»).
- **Public rooms by match id** — never on the table: a match id is
  guessable, and the room holds personal layers; «public» and «opt-in»
  cannot share a door.
- **Expiring links** — explicitly out of SPEC-0073's scope for v0; revoke
  covers the need until real usage says otherwise.

## Consequences

- Positive: the friends-checkpoint (Phase C clause 3) is reachable without a
  deploy decision, screen sharing, or guest accounts; «share this specific
  thing with someone I invite» now has a sanctioned pattern instead of the
  next feature reinventing it worse.
- Negative / trade-offs: the privacy boundary of a room rests entirely on
  token secrecy — a leaked link is a leaked room until revoked; and the
  damage door is wider than the opt-in (any link-holder sees all-ten damage
  with no attachment), which is spec'd, founder-approved and fair-play-Green
  (replay-public data), but is the one place guest capability exceeds what
  owners opened — queued for the founder's eye in the SPEC-0073 quiz block.
- Follow-ups: at deploy time the guest room route joins the per-IP
  rate-limit precondition already recorded (SPEC-0073 §Non-goals). Revisit
  trigger: the first feature that wants a capability token for something
  NOT post-match-read-only — that is a new ADR, not a reuse of this one.

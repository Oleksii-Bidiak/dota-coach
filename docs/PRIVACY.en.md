# Privacy

Short and honest: what DotaCoach stores, why, and how to get rid of it.

Ukrainian version: [`PRIVACY.md`](./PRIVACY.md). The two say the same things;
if they ever disagree, the Ukrainian one was written first and is the one to
trust until this is fixed.

**Updated:** 2026-08-02 · Deletion contract:
[`docs/specs/0010-account-deletion.md`](./specs/0010-account-deletion.md) ·
Export contract: [`docs/specs/0013-account-export.md`](./specs/0013-account-export.md)

---

## What we store

Everything hangs off one number — your **Steam32 ID**. No email, no password,
no name, no IP address, no user agent.

| What                          | Why                                                                                                 |
| ----------------------------- | --------------------------------------------------------------------------------------------------- |
| Your Steam32 ID               | Without it there is nothing to attach matches and reports to.                                       |
| Your ranked history           | So progress can be measured across games, not just inside one.                                      |
| Generated reports             | So a report is not paid for twice, and so you can see what you read before.                         |
| Your chosen goals             | So the app knows what you are working on and judges progress against it.                            |
| Your "version of the game"    | If you typed a story for a report (up to 500 chars), it lives inside the stored report (SPEC-0018). |
| Session tokens                | So the app knows whose account is open.                                                             |
| Beta events and your feedback | So we know whether the product works, and can read what you wrote.                                  |

Your **free text** — feedback and the "version of the game" — is stored
exactly as you typed it. That is personal data, and it is deleted with
everything else.

On "see what you read before", exactly rather than comfortably: since
2026-08-02 a report is stored as structure, and every view renders its text
through the current product in your language. What is kept unchanged is the
**numbers, ids and the language-model prose**; template wording may read
differently after a product update (ADR-0011).

## What we do not do

- We do not read game memory, inject into the Dota process, automate input, or
  modify game files. Analysis is **post-match only** — that is a product
  invariant, not a promise (`.claude/rules/fair-play.md`).
- No browser analytics: no scroll tracking, no click tracking, no third-party
  pixels.
- We do not sell or share your data with anyone.

## Who your data goes to

- **STRATZ** and **OpenDota** — to fetch your matches we send them your
  Steam32 ID. This is public data they already publish; your profile has to
  have `Expose Public Match Data` enabled.
- **The language model runs locally**, on the developer's machine. The text of
  your report does not reach any external AI service. Your "version of the
  game" never reaches a language model **at all** — local or otherwise: its
  text is placed into the report deterministically, word for word (SPEC-0018).

## Deleting your data

**Sign in through Steam, then use "Delete my data" in the app.**

The sign-in is the point, not a formality. Without it the app cannot tell
whether you own the account you named — a Steam ID is public, and anyone can
type one. Deleting is irreversible, so it asks for proof rather than a claim
(see [ADR-0009](./adr/0009-identity-and-privilege-model.md)).

If you would rather not sign in, write to **oleksii.bidiak@gmail.com** with
your Steam32 ID and it will be done by hand.

### What disappears

Your reports (together with your "version of the game", if you wrote one),
match history, chosen goals, events, feedback, corpus labels and sessions —
all of it, in one transaction. There is no partial deletion. Match rooms
(SPEC-0073) too, in both directions: rooms you created disappear whole with
every attachment inside them, and your own attachments disappear from other
people's rooms — their rooms and their reports stay theirs.

### What stays, and why

**Cached matches stay.** One cached row is one public game which, besides you,
nine other people played — and they did not ask to be deleted. Steam and
STRATZ publish that data themselves, and removing the row would erase other
people's data to satisfy your request.

To be exact rather than comfortable: after deletion **nothing in our database
points at you by name or id in any table we control for you** — but your Steam
ID still appears inside those shared cached match payloads, because it appears
in the match itself. The game you played remains a public fact of Dota 2, as it
was before DotaCoach existed.

Bracket averages (across thousands of players) and per-day vendor call counters
also stay. Neither contains anything personal.

## Getting a copy of your data

**Sign in through Steam and use "Download my data".** You get a single JSON
file containing everything we hold about you.

The sign-in is required for the same reason as deletion, only more sharply: a
mistaken disclosure is worse than a mistaken deletion — a deletion is visible
to you and restorable from a backup, a disclosure is neither.

You can also write to **oleksii.bidiak@gmail.com**, and you will receive a
directory of files plus a README explaining each one.

The export includes your history, your reports — rendered as you saw them,
your "version of the game" included — your chosen goals (retired ones too),
events and feedback, the match rooms you created (revoked ones included) and
your report attachments to rooms, and the
matches you played — with **your** player record in full and, for the other
nine players in each game, only which hero they played and which side they
were on. Their statistics and their Steam IDs are not yours to receive.
Session tokens and room link tokens are never exported: a token is a live
key, not a record.

## How long we keep it

Until you ask us to delete it. There is no automatic retention period yet; one
will exist before public beta.

# Spec: 0020 — Patch-aware content (knowing when our own writing went stale)

- **Status:** draft — needs founder approval before implementation
- **Owner:** founder
- **Related:** ADR-0014 (why the benchmark half of this spec is dead),
  SPEC-0016 (curriculum), SPEC-0005 §2 (matchup cards), SPEC-0022 (the refetch
  that put `gameVersionId` on every cached match), `docs/SKILL-CATALOG.md`
  proposal 6

> **Rewritten 2026-07-29.** This spec was allocated as "patch-aware benchmarks
> & content". The benchmark half is impossible — `HeroStatsQuery.stats` has no
> patch argument, so a patch-scoped aggregate cannot be requested at all — and
> is recorded in ADR-0014. What remains is the content half, which is the half
> that actually rots, and which needs no new vendor capability.

## Problem / why

Two kinds of thing in this product age differently, and only one of them is
handled.

**Measurements age gracefully.** Every number we show a player is a comparison
against _their own bracket, now_: cs@10 vs the bracket's cs@10, farm vs the
bracket's farm. When a patch moves the game, both sides of the comparison move
together, and the verdict stays true without anyone editing anything. That is a
property of the design, not luck, and ADR-0014 records it.

**Written knowledge does not.** Curriculum cards, quiz explanations and matchup
cards are prose we wrote about how Dota works. When Valve reworks a hero, moves
a timing or changes an item, that prose becomes wrong — and nothing in the
system notices. Today the patch a card was checked against lives inside a
free-text `sourceNote` (`CurriculumCard.sourceNote`, `MatchupCard.sourceNote`,
`QuizQuestion.sourceNote`), e.g. `"…checked on 7.41d"`. No code can read it, so
a stale card is indistinguishable from a fresh one.

This is not hypothetical and it is not small. `docs/BACKLOG.md` queues two
CONTENT tracks — nine more curriculum topics and matchup cards for the rest of
the hero pool — and every card written before this mechanism exists is a
maintenance liability with no expiry date. The seed topic says so in its own
header: _"content invalidation does not exist yet (SPEC-0020), so a topic has to
age well by construction."_ That constraint is why the seed topic is about
towers and not about runes.

## Scope

- **In:** a machine-readable patch stamp on every piece of authored content; a
  way to learn the live patch from data we already hold; a pure comparison that
  says which content is behind it; an **operator-facing** staleness report.
- **Out:** telling a _user_ that content may be outdated (see "Behaviour" — we
  fix or drop, we do not hedge); auto-suppressing stale content; patch-scoped
  benchmarks (ADR-0014); a per-pool patch digest (that was part of the dead
  half, and its input does not exist); automatic re-authoring of anything.

## Behaviour (the contract)

### A. Content carries a patch, in a typed field

`CurriculumCard`, `QuizQuestion` and `MatchupCard` gain a required
`checkedOnPatch: string` (e.g. `"7.41d"`). Required, so a new card cannot be
written without one — the discipline is a compile error, not a review habit.
The patch stops being prose inside `sourceNote`; `sourceNote` keeps saying who
authored and reviewed it.

The value is supplied by the **founder**, never by an agent. The seed topic's
header already records why: an agent has no trustworthy way to read the live
patch, and inventing one is the fabrication this repo bans.

### B. The live patch comes from matches we already cached

Every row in `matches` carries `gameVersionId` since the SPEC-0022 refetch. The
highest `gameVersionId` across a player's own recent matches is the patch they
are actually playing on — read from cache, **zero vendor calls**.

`gameVersionId` is an integer; content is stamped with a human name. The
mapping comes from `GameVersionType` (`id`, `name`, `asOfDateTime`), which is
**one** vendor call, ever: the version list is append-only, so it is fetched
once, cached, and topped up only when an unknown id appears. Calling this
"zero calls" would be a lie; it is one call amortised to nothing.

### C. Staleness is computed, not guessed

A pure core function takes the content set plus the live patch id and returns
the items whose `checkedOnPatch` maps to an older id. Unknown patch name ⇒ the
item is reported as **unverifiable**, never silently treated as fresh — the same
missing-data discipline every detector follows.

### D. Stale content is an operator signal, not a user disclaimer

The report goes to the operator (a script alongside `pnpm report:candidates`,
and the `#admin` console). It does **not** reach a user, and stale content is
**not** auto-suppressed. Both of those are deliberate:

- A "this may be outdated" badge teaches nothing and transfers our maintenance
  problem to the player. Either the card is right and needs no badge, or it is
  wrong and must be fixed or removed.
- Auto-suppression would silently empty the curriculum the week after every
  patch, which is worse than a slightly stale card and much harder to notice.

**Open decision for the founder:** whether a patch bump should also fail a
test. A failing `pnpm test` after every Dota patch is the loudest possible
signal and the most annoying one; an operator report is quiet and easy to
ignore. Recommendation: report only for now, and revisit the moment a stale
card actually reaches a tester.

## Acceptance criteria (testable)

- [ ] Every `CurriculumCard`, `QuizQuestion` and `MatchupCard` in the codebase
      carries a `checkedOnPatch` whose value exists in the cached version
      registry — a content test enumerates them and fails on a missing or
      unknown patch.
- [ ] Given a cached match set, the live patch is derived with **zero** vendor
      calls, and the derivation is unit-tested against a fixture.
- [ ] Given content stamped on an older patch and a newer live patch, the
      staleness function names exactly that content; given content stamped on
      the live patch, it names none.
- [ ] Content stamped with a patch name absent from the registry is reported as
      unverifiable, distinctly from "stale" — a test pins the two apart.
- [ ] The operator report runs offline and prints its vendor-call count, the
      same guarantee `report:candidates` and `period:sweep` print.
- [ ] No user-facing string anywhere mentions content staleness (asserted the
      way the fair-play wording tests assert).

## Fair-play check

Green, and not marginally. This is entirely about our own written material and
about a patch number attached to finished matches. No live data, no in-match
consumption, nothing touching the game client.

## Data & dependencies

- **STRATZ:** `GameVersionType` (`id`, `name`, `asOfDateTime`) — one call,
  cached; `gameVersionId` on the match payload, already cached on all 2398
  corpus rows.
- **Core types:** `CurriculumCard`, `QuizQuestion`, `MatchupCard` gain
  `checkedOnPatch`; a new patch-registry type and staleness result type.
- **DB:** a small `game_versions` table (id, name, `as_of`), or a jsonb blob in
  the existing cache — **open decision**, and the cheaper one is likely the
  blob, since the list is tiny and read-mostly.

## Non-goals / future

Patch-scoped benchmarks (dead — ADR-0014). Automatic content rewriting.
Per-hero patch digests. Any user-visible staleness indicator. Reconstructing
per-patch aggregates from our own corpus — ADR-0014 sets the trigger for
revisiting that, and it is a sample-size threshold, not a date.

## What this changes about the CONTENT backlog, if approved

`docs/BACKLOG.md` currently tells whoever picks up the remaining nine curriculum
topics to **order them by patch stability, not by perceived value**, because
there is no invalidation mechanism. That instruction exists only because of this
gap. Once this ships, topics can be ordered by teaching value instead, which is
the ordering the product actually wants — rune and spawn timings become writable
rather than deliberately avoided.

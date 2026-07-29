# Spec: Focus catalog / user-selectable focuses

- **Status:** draft
- **Owner:** wave 4 track B, on `develop` (`wt/cards` holds the other slot).
  Bears the wave's ONE migration; wave 4 track A bears none.
- **Related:** SPEC-0003 (the lesson-or-silence gate and the honest-focus
  ladder), SPEC-0006 (focus follow-through — this feeds it), SPEC-0016 (its
  hash router), SPEC-0002 (window hygiene),
  `.claude/rules/analysis-quality.md`

## Problem / why

Today the player gets exactly one focus and no say in it: the analyzer picks the
worst gap it found. That is right for a report — it is a finding — but it means
a player who already knows what they are working on cannot tell us. The founder
asked for this on 2026-07-20: offer a set of focuses per position that the user
picks from.

## The constraint that shapes everything else

**Progress can judge exactly five metrics.** `FOCUS_METRIC_VALUES` in
`packages/core/src/analysis/progress.ts` reads `deaths`, `laningDeaths`,
`csAtTen`, `killParticipation` and `gpm` off a stored match. `wardsPer10` and
`xpm` are marked there as not derivable from stored history.

So the catalog is not a wish list. **A focus we cannot judge is a goal we cannot
follow through on, which is the invented goal «мовчання краще за вигадану ціль»
exists to prevent.** v0 offers only these five, and the day `wardsPer10` becomes
derivable is the day it may be offered.

This is also why the feature is small: the honest version of "a catalog" is a
short list.

## The line this must not cross

Carried from the reserved stub, unchanged:

> An offered focus is a **user-chosen goal**, not a detector claim — the
> distinction has to be visible in the type, not just in the copy, or the next
> reader will wire a chosen focus into a place that promises evidence.

`GameFocus.insightId` is documented as "must exist in `Report.insights`". A
chosen focus has no insight and never will. §C makes that a compile error rather
than a convention.

## Founder decisions (2026-07-29)

| Question                    | Decision                                 |
| --------------------------- | ---------------------------------------- |
| Where the target comes from | The player's own recent games            |
| Signed-out access           | No — sign-in required                    |
| Catalog structure           | Flat list, filtered to the player's role |
| How many active at once     | **Product-tiered — deferred, see below** |

**On tiering.** The founder's answer was "depends on the subscription tier".
There is no billing, no plan and no entitlement concept anywhere in this
product, so v0 cannot implement tiers and will not invent them. What v0 does
instead is make the limit a **single named threshold in one place**
(`MAX_ACTIVE_FOCUSES = 1`) over a table that already holds many rows per
account, so turning tiers on later changes a number, not a schema and not a
screen.

Recorded so the decision is made with both costs visible: **the value of a focus
is that there is one.** Progress judges one goal; several means several verdicts
and the word stops meaning anything. Selling "more focuses" risks selling a
worse experience. That is a product call, not an engineering one — this spec
only guarantees it stays cheap to make.

## Scope

- **In:** the role-filtered catalog; the target computed from the player's own
  history; the `ChosenFocus` type and its separation from `GameFocus`; one
  table + migration; `GET`/`POST /api/focuses`; a `#/focus` screen; progress
  judging the chosen focus when one exists; `packages/core/src/i18n/focuses.ts`.
- **Out:** billing, plans, entitlements; clearing a focus by hand (choosing a
  new one replaces it); focus history UI; per-hero or per-lane focuses; any new
  metric; any change to how a REPORT picks its own focus.

## Behaviour (the contract)

### A. The catalog (`packages/core/src/focuses/`)

Pure, no I/O. `focusCatalogFor(role)` returns the offered goals for a role:

| Role              | Offered metrics          |
| ----------------- | ------------------------ |
| Every role        | `deaths`, `laningDeaths` |
| Cores (pos1–pos3) | + `csAtTen`, `gpm`       |
| Supports (pos4–5) | + `killParticipation`    |

The split is not a new judgement — it is `isCore` from `detectors.ts`, the same
predicate `laningLastHits` uses when it refuses to judge a support on last hits.
Offering a goal the product elsewhere refuses to measure for that role would be
the catalog contradicting the report, so the two read from one rule.

### B. The target, and why it is not invented

Each offered goal gets its target from the player's own stored ranked history:

- **Window:** the last `FOCUS_TARGET_WINDOW = 15` ranked games — the floor
  `.claude/rules/analysis-quality.md` sets for any window claim.
- **Usable sample:** at least half the window must carry the metric, the same
  bar `computeStatDeltas` already applies. Below it the goal is **listed but not
  selectable**, with the reason and the count shown ("потрібно ще N ігор").
  Listing it unselectable rather than hiding it is deliberate: the player learns
  the goal exists and what it costs to unlock.
- **The target is a value the player has already achieved.** Take the metric's
  values over the window and pick the one they currently reach in
  `1 − FOCUS_HOLD_RATE` (= 40%) of games. Since `FOCUS_HOLD_RATE` is what
  "holding a focus" already means in SPEC-0006, the goal is exactly: _do what
  you already do in 4 games out of 10, in 6 games out of 10._

That rule invents nothing. The target is one of the player's own game values,
and the size of the ask is a constant that already existed for judging it. A
fixed threshold ("≤5 deaths for a core") was rejected for precisely the reason
the repo bans fabricated numbers — nobody could say where the 5 came from.

**The sample size travels with the target**, always, in the same string.

### C. The type distinction

`GameFocus` keeps its `insightId`. The measurable part is extracted so both
kinds share it and neither can be passed where the other belongs:

```ts
/** A goal that can be checked against a real match. */
export interface MeasurableGoal {
  text: string;
  metricId: string;
  comparator: "<=" | ">=";
  target: number;
}

/** Detector-derived: cites the insight that evidences it (SPEC-0003 rule 6). */
export interface GameFocus extends MeasurableGoal {
  insightId: string;
}

/** User-chosen: cites the player's own history, never an insight. */
export interface ChosenFocus extends MeasurableGoal {
  chosenAt: string;
  /** The window the target was read off — printed, never hidden. */
  basis: { games: number; achievedShare: number };
}
```

`trackFocus` in `progress.ts` widens from `GameFocus` to `MeasurableGoal`, which
is all it ever read. A `ChosenFocus` is structurally not a `GameFocus`, so it
cannot reach `Report.focus` or anything that promises an insight.

### D. Persistence

One append-only table, `focus_selections`: `id`, `steam_account_id`, `focus`
(jsonb), `chosen_at`, `cleared_at` (nullable). Active = `cleared_at IS NULL`.

Choosing a focus while `MAX_ACTIVE_FOCUSES` are already active clears the oldest
active row in the same transaction and says so in the response. At the v0 limit
of 1 that reads as "replace"; at a future limit of 3 the same code reads as "the
oldest drops off", with no migration.

Append-only because a cleared focus is history the progress block may still be
judging games against — the same reason `reports` rows are immutable.

### E. API

- `GET /api/focuses` → the catalog for the session's account and role, each
  entry with its target, sample size, and `selectable: boolean` with a reason
  when false. Plus the currently active focus, if any.
- `POST /api/focuses` `{ metricId }` → validates the metric is offered for the
  role and selectable, recomputes the target **server-side** (never trusts a
  target from the client — a client-supplied goal is an invented one), inserts,
  clears the oldest if over the limit, returns the active focus.
- Both session-scoped: an account reads and writes only its own focuses.
- Zero vendor calls. Targets come from stored history; a metric that needs a
  deep payload uses the cached match rows, exactly as progress already does.

### F. Progress (SPEC-0006) and the report

- When an active `ChosenFocus` exists, the progress block judges **it** instead
  of the focus of the newest stored report. Games are judged from `chosen_at`
  onward — a goal cannot be graded on games played before it was set.
- The report is untouched: it still proposes its own focus for that match, and
  that proposal is still the honest-focus ladder's output. The chosen goal is
  what the player is tracked against; the report's focus is what we would have
  suggested.
- With no active chosen focus, everything behaves exactly as today.

### G. Web

A `#/focus` screen behind sign-in, reached from the header. Lists the role's
goals with targets and sample sizes, marks the active one, and lets one be
chosen. Unselectable entries render with their reason, not hidden.

### Errors / failure modes

- No session → `401`, the same envelope every account-scoped route uses.
- Not enough history for any goal → the screen renders the full list, all
  unselectable, each with its count. Never an empty screen and never a target.
- `metricId` not offered for the role, or not selectable → `400`
  `FOCUS_NOT_AVAILABLE`. The server re-checks; the UI state is not trusted.
- Role unresolved for the account → no catalog, and the screen says why. A
  role-blind catalog would offer supports a farm goal.

## Acceptance criteria (testable)

- [ ] `focusCatalogFor` offers no `csAtTen` or `gpm` goal to pos4/pos5.
- [ ] A target equals a value the player actually recorded in the window, and
      the entry carries the sample size it was computed from.
- [ ] With fewer than half the window carrying a metric, that entry is returned
      `selectable: false` with a reason and a count, and no target.
- [ ] The target is the value achieved in ~40% of window games, for both
      lower-is-better and higher-is-better metrics.
- [ ] A `ChosenFocus` cannot be assigned to `Report.focus` (type-level).
- [ ] `POST /api/focuses` recomputes the target server-side and ignores any
      target in the request body.
- [ ] Choosing a second focus at `MAX_ACTIVE_FOCUSES = 1` clears the first and
      returns exactly one active focus.
- [ ] A cleared focus row is retained, not deleted.
- [ ] Progress judges the chosen focus when one is active, and only games after
      `chosen_at`.
- [ ] Progress falls back to the newest report's focus when none is chosen —
      identical behaviour to today, pinned by the existing tests staying green.
- [ ] Every route rejects a session reading another account's focuses.
- [ ] Both locales render; strings live in `packages/core/src/i18n/focuses.ts`,
      not in `i18n/detectors.ts`.
- [ ] Zero vendor calls on every path.

## Fair-play check

Green. Post-match only; reads stored history the player already owns; sets a
goal for future games without touching a live one. No GSI, no game process, no
automation, no vendor call.

## Data & dependencies

- Reads `MatchFacts` from stored history — the same source SPEC-0006 uses, no
  new query and no refetch.
- New: `packages/core/src/focuses/` (catalog + target computation),
  `packages/core/src/i18n/focuses.ts`, `ChosenFocus`/`MeasurableGoal` in
  `domain/report.ts`, `focus_selections` table + **one migration** (`idx: 9`),
  two routes, one web screen.
- Touches `progress.ts` only to widen a parameter type.
- **Deliberately does NOT touch `i18n/detectors.ts`** — that is what made this
  safe to run in the same wave as SPEC-0019.

## Non-goals / future

- **Subscription tiers.** No billing exists. `MAX_ACTIVE_FOCUSES` is the single
  place a tier would act on; nothing else should learn about plans.
- **Clearing a focus by hand** — choosing another replaces it. An explicit
  "drop my goal" button waits for someone to want it.
- **New metrics.** `wardsPer10` and `xpm` become offerable when progress can
  derive them, not before.
- **Per-hero or per-lane goals** — the target rule would need a per-hero window,
  and the windows would get too thin to mean anything.

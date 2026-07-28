# Spec: New-player curriculum «знання гри» + hash router

- **Status:** draft — awaiting founder approval
- **Owner:** wave 3 track B, on `develop` (`wt/cards` holds the second slot;
  the wave rule forbids a third tree)
- **Related:** `docs/SKILL-CATALOG.md` §6 and proposal 5, SPEC-0014 (Steam is
  the only way in — the constraint that makes this the first signed-out
  surface), SPEC-0017 and SPEC-0021 (both inherit the router; SPEC-0021 also
  inherits the card/quiz shell), SPEC-0005 §2 (the content-track precedent and
  the no-patch-volatile-numbers rule), SPEC-0007 (bilingual), SPEC-0020
  (the content invalidation this spec does **not** have)

## Problem / why

Two problems land in one spec because the second is what makes the first
reachable.

**1. The entry barrier (founder aim 2026-07-05).** `docs/SKILL-CATALOG.md` §6
lists ten topics, all 🟢, that need **no match data at all** — cards and quizzes
built from static game rules. That makes the track structurally immune to the
problem that makes detectors expensive: the answer key is a game rule, not an
inference, so there is no confidently-wrong failure mode to defend against.

**2. A signed-out visitor currently sees nothing.** Since SPEC-0014, Steam
sign-in is the only way in, and every query in `App.tsx` is gated on
`steamAccountId !== null`. A stranger who opens the app today gets a header, a
locale toggle, a sign-in button and a privacy note. There is no product until
they hand over an account — which is the wrong order for a tool whose pitch is
"lower the entry barrier". The curriculum is the first thing that can be true
for someone who has not signed in, and that is a better reason to build it now
than its position in the roadmap.

**3. The router, carried from the stub.** `apps/web` has no router: `#admin` is
a ternary on `window.location.hash` in `App.tsx`, with a comment explaining that
one screen did not justify a dependency. That reasoning holds for one screen and
fails for four — this spec, SPEC-0017 and SPEC-0021 all want their own. A second
ternary is fine; a third means a router was written by accident, inside the
295-line file three worktrees are trying to share.

## Scope

- **In:** a hash router (~20 lines, no dependency), reactive to `hashchange`; a
  topic-agnostic card/quiz shell (pure logic in `packages/core`, presentation in
  `packages/ui`); progress in `localStorage` with no auth and no server; **one**
  seeded topic — tower mechanics — bilingual; the curriculum route reachable
  while signed out.
- **Out:** the other nine topics (a CONTENT track shipped in batches, exactly as
  SPEC-0005 §2 handles hero cards); server-side progress and cross-device sync;
  demo-mode drills (they need an interactive game surface, not a card);
  usage telemetry (see §C, where the cost is stated rather than hidden); any
  link between curriculum progress and the report, its focus, or any detector;
  content invalidation on patch (SPEC-0020); draft theory (the catalog marks it
  `planned` and it belongs to the `draft-trainer` skill).

**Scope decision, founder 2026-07-29: shell + one topic, not ten.** The content
track is already the bottleneck — `wt/cards` carries a committed ranking tool
and zero written cards. Opening a second content front without founder capacity
buys two unfinished things instead of one finished one.

## Behaviour (the contract)

### A. Hash router

**Route table.**

| fragment            | route                        |
| ------------------- | ---------------------------- |
| _(empty)_ or `#/`   | `{ name: "app" }`            |
| `#/learn`           | `{ name: "learn" }`          |
| `#/learn/<topicId>` | `{ name: "topic", topicId }` |
| `#admin`, `#/admin` | `{ name: "admin" }`          |
| anything else       | `{ name: "app" }`            |

**Inputs:** `window.location.hash`. **Outputs:** a `Route` union.
`parseHashRoute(hash: string): Route` is a pure function; `useHashRoute(): Route`
subscribes to `hashchange`. Both live in `apps/web/src/routing.ts` — a route is
an app concern, not a domain type, so it does not belong in `core`.

Three decisions that are not obvious and must not be re-litigated by accident:

**An unknown fragment resolves to the default route. There is no 404 screen.**
This is not laziness about error handling — the fragment is a **credential
transport**. A Steam sign-in returns a one-time code as `#code=<…>`, which
`AppContent` exchanges and then erases with `history.replaceState`. A router
that rendered "unknown route" would show an error page in the middle of a
_successful_ sign-in. The router must resolve `#code=…` to `app` and leave that
effect untouched.

**The router is reactive; today's `#admin` is not.** `App()` reads
`window.location.hash` during render, so changing the hash in the URL bar does
nothing until a reload. Subscribing to `hashchange` fixes that. This is a
deliberate **behaviour change to the shipped operator screen** — navigation now
works without a reload — and it is stated here so it is a documented change
rather than an incidental one.

**`#admin` keeps its legacy spelling.** New routes take the `#/` prefix, but
`#admin` is documented in SPEC-0011 and `docs/RUNBOOK.md` and is in the
operator's bookmarks. Both spellings resolve to the console; the route table
above makes that grandfathering explicit instead of accidental. The hash remains
**not a security boundary** — `OPERATOR_TOKEN` is (SPEC-0011).

### B. Card / quiz shell

Topic-agnostic by requirement: SPEC-0021 inherits this shell for freeze-frames,
whose stems come from match data rather than static content. Nothing here may
assume a curriculum topic.

Domain types in `packages/core/src/curriculum/`:

```ts
interface CurriculumCard {
  id: string;
  title: Record<Locale, string>;
  /** The mechanism, in prose. Stable rules only — see §D. */
  body: Record<Locale, string>;
  /** Reviewer-facing provenance + the patch checked. English, never shown. */
  sourceNote: string;
}

interface QuizOption {
  id: string;
  text: Record<Locale, string>;
}

interface QuizQuestion {
  id: string;
  stem: Record<Locale, string>;
  options: readonly QuizOption[]; // 2–4
  correctOptionId: string;
  /** Why the right answer is right. Shown AFTER answering — never before. */
  explanation: Record<Locale, string>;
  sourceNote: string;
}

interface CurriculumTopic {
  id: string;
  title: Record<Locale, string>;
  cards: readonly CurriculumCard[];
  questions: readonly QuizQuestion[];
}
```

**Curriculum cards are not `Lesson`s and never pass `validateReportLessonGate`.**
The gate exists to stop a detector from prescribing without a mechanism. A
curriculum card _is_ the mechanism and prescribes nothing about any particular
match, so routing it through the gate would be a category error. Stated here
because the next reader will otherwise wire it in on reflex.

Behaviour rules:

- **The explanation is shown after every answer — right or wrong.** A quiz that
  only explains failures teaches nothing to the person who guessed correctly,
  and guessing is the common case in a 4-option question.
- **No score-chasing.** A wrong answer is not punished and the question can be
  retried. Progress records _"answered correctly at least once"_, never a
  percentage: this is knowledge acquisition, not assessment, and a percentage
  invites re-taking to farm a number.
- **Order is fixed, never shuffled.** Deterministic content is testable, and it
  lets the founder review a topic as a document.
- **A topic is complete when every question has been answered correctly at
  least once.**

Pure, DOM-free functions in `core` (deterministic, unit-testable, no mocks):

```ts
function isTopicComplete(
  topic: CurriculumTopic,
  correctIds: ReadonlySet<string>,
): boolean;
function topicProgress(
  topic: CurriculumTopic,
  correctIds: ReadonlySet<string>,
): {
  answered: number;
  total: number;
};
```

### C. Progress — `localStorage`, no auth, no server

Founder decision 2026-07-29. Key `dotacoach.curriculum`, namespaced like the
existing `dotacoach.locale`. Stored shape is the smallest thing that supports
the completion rule: `{ correct: string[] }` — question ids answered correctly
at least once.

**Malformed or unavailable storage is empty progress, never an error.** The same
posture `currentSession()` already takes for a corrupt session blob
(`api.test.ts` pins the `"not json"` case). In private mode, or with storage
disabled, the curriculum works fully for the session and simply does not
persist. It never crashes and never shows a banner about it.

**No event is logged, and we will therefore not know whether anyone uses this.**
That is the honest cost of the no-auth choice and it belongs here rather than
being discovered in three months. SPEC-0008's event vocabulary is closed and
**server-written** — every event hangs off a successful API call, and a
client-side curriculum action has none. Adding a beacon endpoint would make this
the first client-side analytics in the app, which SPEC-0008 records as a
deliberate non-goal. When the curriculum earns a server surface, usage counting
arrives with it.

**GDPR is untouched.** Nothing leaves the device, so `pnpm gdpr:delete`, the
export manifest and the manifest-versus-schema test are unaffected.

### D. Seed content — tower mechanics

Chosen (founder 2026-07-29) because it is the **most patch-stable** of the ten
topics, and we have **no invalidation mechanism**: that lives in SPEC-0020, wave
4, not yet written. Until it exists, content ages by construction or not at all
— the same reasoning that bans cooldowns from matchup cards.

- **Allowed:** aggro rules (a tower retargets to a hero who attacks an allied
  hero in its range), glyph behaviour, the existence and effect of backdoor
  protection, what breaks tower aggro.
- **Banned:** glyph cooldown in seconds, backdoor regeneration rate, tower
  damage/armour values, and any other number a patch can move.

Every card and question carries `sourceNote` naming the patch it was checked
against, so SPEC-0020 has something to key on later.

Seed size: **~4 cards and ~6 questions** — a real topic, reviewable in one
sitting.

### Errors / failure modes

- Unknown `#/learn/<topicId>` ⇒ the curriculum index, not a 404. Same posture as
  the router's unknown-fragment rule.
- `localStorage` unavailable or throwing ⇒ the quiz renders and answers work;
  only persistence is lost.
- A missing locale string is a **compile error**, not a runtime fallback — the
  `Record<Locale, string>` convention.

### Edge cases

- `#code=<…>` present during sign-in ⇒ default route, exchange effect unchanged,
  the existing `App.test.tsx` sign-in test stays green untouched.
- A user on `#/learn` who signs in stays on `#/learn`. Signing in does not
  navigate.
- A topic with no questions is complete by definition; a content test requires
  ≥1 question per topic, so it cannot reach a user.

## Acceptance criteria (testable)

**Router**

- [ ] Given hash `#/learn`, the curriculum index renders and the match picker
      does not.
- [ ] Given `#admin` **and** given `#/admin`, the operator console renders.
- [ ] Given `#code=abc`, the default app renders and the sign-in exchange still
      runs (the existing sign-in test passes unmodified).
- [ ] Given an unrecognised fragment `#nonsense`, the default app renders — no
      404 screen.
- [ ] Given the hash changes from `#/` to `#/learn` **without a reload**, the
      rendered view changes.

**Shell logic (`core`, pure)**

- [ ] `isTopicComplete` is false while one question is unanswered and true when
      every question id is present.
- [ ] `topicProgress` counts distinct questions — answering the same question
      correctly twice reports 1, not 2.

**Quiz behaviour (web / ui)**

- [ ] Answering **correctly** shows the explanation; answering **incorrectly**
      also shows it.
- [ ] A wrong answer can be retried, and a later correct answer completes the
      question.
- [ ] Progress survives a remount (written to `localStorage`, read back).
- [ ] With `localStorage.setItem` throwing, the quiz still renders and answers
      still register for the session.
- [ ] Signed out — no session in storage — `#/learn` renders the topic and the
      quiz is answerable end to end.
- [ ] Every assertion uses accessible queries only (role / label / visible
      text), per the frontend rule; each section carries an `aria-label`.

**Content (mirrors `matchup-cards/cards.test.ts`)**

- [ ] The shipped topic has ≥1 card and ≥1 question.
- [ ] Every card and question is non-empty in **both** `uk` and `en`.
- [ ] Every card and question carries a non-empty `sourceNote`.
- [ ] Every question's `correctOptionId` matches one of its own options, and
      option ids are unique within a question.
- [ ] No card body or question text contains a patch-volatile number — a guard
      rejecting a digit followed by a unit (`с`/`s`/`sec`/`секунд`/`%`), so the
      §D discipline is machine-enforced rather than review-only.

## Fair-play check

Trivially green, and worth stating plainly: this feature reads **no match data,
makes no vendor call, and never contacts the game**. It is static text plus
multiple-choice answers rendered in a browser, usable while not signed in and
while not playing. No live component, no GSI, no game files, no process access,
no in-match advantage of any kind.

## Data & dependencies

- **New** `packages/core/src/curriculum/` — types, the two pure progress
  functions, and the tower-mechanics content. Pure per `core-portability`: no
  DOM, no Node, no network.
- `packages/ui` — card and quiz presentational components. `Card` already
  exists and is reused; colour stays in `ui` behind a meaning-named tone, per
  the frontend rule.
- **New** `apps/web/src/routing.ts` — `parseHashRoute` + `useHashRoute`.
- `apps/web/src/App.tsx` — switches on the route instead of the `#admin`
  ternary; the `localStorage` adapter for progress lives web-side.
- `apps/web/src/i18n.tsx` — chrome strings only (nav label, "check answer",
  "next"). Content sentences live in `core` beside the content, as with matchup
  cards.
- **No DB change, no migration, no vendor call, no API endpoint, no new runtime
  dependency.**
- **Wave safety:** this track touches the web trio (`App.tsx`, `api.ts`,
  `i18n.tsx`) and **never** `packages/core/src/i18n/detectors.ts` — curriculum
  strings get their own directory. Both wave invariants hold: no second
  migration-bearing item, no shared detector catalog.

## Non-goals / future

- **The other nine topics.** A content track, shipped in batches, each batch
  reviewed by the founder — the SPEC-0005 §2 pattern. The mechanism ships done;
  a new topic is one object plus a green content test.
- **Demo-mode drills.** The catalog pairs several topics with drills; a drill
  needs an interactive surface, which is a different spec.
- **Server-side progress, cross-device sync, and usage telemetry.** They arrive
  together, since the first is what makes the third possible.
- **Scoring, streaks, shuffling.** Deliberately absent — see §B.
- **Patch invalidation.** SPEC-0020.
- **Joining curriculum progress to the report or the focus.** Not until there is
  evidence the curriculum changes how someone plays. Wiring a quiz score into a
  coaching surface before that would be exactly the unearned causal claim the
  analysis-quality rule exists to prevent.

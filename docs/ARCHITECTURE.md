# Architecture

Web-first, but structured so desktop (Tauri) and mobile (React Native) can be
added later **without rewriting business logic**. The single most important
design decision is the portability seam: all domain logic lives in a
framework-agnostic core, and every client talks to one backend.

## Stack (shipped — every row is in production use on `develop`)

| Layer          | Choice                                                                                        | Why                                                                                                        |
| -------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Monorepo       | pnpm workspaces + Turborepo                                                                   | Shared types, one toolchain, cached builds.                                                                |
| Language (MVP) | TypeScript everywhere                                                                         | One language across web + api + shared types = fast iteration, fewer bugs.                                 |
| Web            | React + Vite                                                                                  | Mature, portable patterns; easy to share components with RN later.                                         |
| API            | Fastify + TypeScript                                                                          | Fast, typed, owns vendor keys/caching/auth.                                                                |
| Domain core    | Pure TS (`packages/core`)                                                                     | No Node/DOM/React → reusable by every future client.                                                       |
| Data clients   | `packages/dota-client` (STRATZ GraphQL + OpenDota REST)                                       | Server-side only; maps vendor data to core types.                                                          |
| Replay parser  | Go + `dotabuff/manta` (`services/replay-parser`, SPEC-0037)                                   | Operator-CLI only, outside the workspace; ADR-0019: the intended single source, behind measured gates.     |
| DB             | PostgreSQL + Drizzle                                                                          | TS-native, SQL stays visible.                                                                              |
| Cache          | PostgreSQL (`jsonb` + benchmark tables); Redis deferred (ADR-0006)                            | Cache immutable finished-match data; protect free API quotas; one less service pre-beta.                   |
| Charts/UI      | recharts + Tailwind v4 (CSS-first config)                                                     | One chart lib; shared primitives in `packages/ui` own the palette so tone means the same thing everywhere. |
| Auth           | Token-based (bearer); the ONLY issuer is Steam OpenID sign-in (SPEC-0012/0014, ADR-0009/0010) | Works for web now AND native clients later; a public mint was the forgery hole SPEC-0014 closed.           |

### Polyglot (the Go parser is LIVE; the rest stays deferred)

- `services/replay-parser` — **Go** with `dotabuff/manta`, **SHIPPED
  2026-08-05 (SPEC-0037)** and a real weekly pipeline since: `pnpm
replay:acquire` downloads, parses and deletes `.dem` files, banking the
  derived streams (positions, creep/hero deaths, damage, modifiers, item
  purchases/uses, player ranks, owned units) into `match_replay_derived`.
  Still **outside** the pnpm workspace (turbo does not build Go) and still
  operator-CLI-only — no HTTP route may reach it, which is a fair-play
  boundary, grep-pinned. **Since ADR-0019 (2026-08-11) this parser is the
  INTENDED single source of truth**, with each vendor dependency retired only
  behind a measured gate (reach by cluster, rank agreement per bracket,
  playback parity) — never on a field merely existing.
- `services/ml-coach` — **Python + FastAPI** for custom models / LLM
  orchestration when heuristics aren't enough. Still deferred (Phase 2+).
- These sit **behind stable interfaces defined in `packages/core`**, so adding
  them doesn't ripple through the app.

> Karpathy "Simplicity First" applied — and its expiry recorded: the MVP
> consumed STRATZ/OpenDota only, and the parser was built when the concrete
> need appeared (ADR-0016: the vendor's five playback streams are frozen,
> replays are not). That is the rule working as intended, not an exception
> to it.

## Portability seams (build these from day 1)

1. **Core is pure.** No platform APIs in `packages/core`. Define ports
   (interfaces); implement adapters in apps. → mobile/desktop reuse the logic.
2. **API-first.** Web never calls vendors directly; it calls `apps/api`. Desktop
   and mobile will call the same API. One backend, many shells.
3. **Token auth, not cookie-only.** Native clients can't rely on browser cookies.
4. **UI split.** Platform-neutral components in `packages/ui`; web-only glue in
   `apps/web`. React Native can later reuse `ui` + `core`. Live since
   2026-07-28 with four components; **thirty-one since SPEC-0062 ported the
   founder's design system wholesale** — the current contents, the token layer
   and the traps in it are `packages/ui/CLAUDE.md`, which is the one place that
   list is maintained. Two
   consequences worth knowing before adding to it: the package's API must not
   name HTML elements (an `as="li"` prop means nothing in React Native), and
   **every consuming app needs its own Tailwind `@source` line** pointing at
   `packages/ui/src` or its classes are silently purged from that app's
   bundle — see `packages/ui/CLAUDE.md`.
5. **Language seam (SPEC-0007).** All user-facing text renders through typed
   `Record<Locale, …>` formatter catalogs in `packages/core/src/i18n/` — no
   i18n framework. Locale is a per-request value threaded through
   `composeReport`/period/progress and stored on `Report.locale` (a stored
   report keeps its language; `regenerate` switches — legacy rows only
   since ADR-0011: structured rows render their template strings in the
   REQUESTED locale at serve time, the frozen LLM prose excepted). Core defaults to `en`;
   the PRODUCT default (`uk`) is an api-layer constant
   (`apps/api/src/locale.ts`). Text-scanning quality gates are bilingual
   always — never locale-switched.

Adding desktop later = a **Tauri** shell that loads the same web UI and adds a
local read-only GSI listener (Rust side) for post-match capture. Adding mobile
later = an **Expo** app reusing `core` + most of `ui`. Neither requires touching
business logic.

## Data flow (MVP)

```
Player → web (React) → apps/api → packages/dota-client → STRATZ / OpenDota
                          │              │      (exit in staged progress — ADR-0023.
                          │              │       SPEC-0076 = stage A: the matches list
                          │              │       survives vendor-down; progress and a
                          │              │       cold-cache period report still call
                          │              │       the vendor live — stage A2 pending)
                          │              └─ map vendor JSON → core domain types
                          ├─ cache (Postgres, ADR-0006): finished matches = hard cache
                          ├─ match_playback (Postgres, SPEC-0026): tier-3 positions,
                          │    captured WEEKLY by operator CLI (~2-month vendor window)
                          ├─ match_replay_derived (Postgres, SPEC-0037): the parser's
                          │    streams, banked WEEKLY by replay:acquire (.dem dies <57 days)
                          ├─ reports (Postgres, SPEC-0006 + SPEC-0031): served reports =
                          │    user data, append-only — structured (v2) rows re-render in
                          │    the REQUESTED locale at serve; legacy rows replay verbatim
                          ├─ rooms + room_reports (Postgres, SPEC-0073): one match room per
                          │    (creator, match); attachments = the T2 opt-in, only ever by
                          │    the report's own owner
                          └─ packages/core: phase split, benchmark, build CoachInsight[]
web ← Report (JSON) ← apps/api
```

**Access comes in three classes since SPEC-0073 (ADR-0022):** a bearer
session asserting a steam32 (every personal data route), the operator's
server-held secret (`/api/admin/*`, ADR-0009), and — new — possession of an
unguessable 256-bit **room token**: read-only, post-match-only guest access
to one match's room (team layer, opted-in reports with their
reconstructions, the damage view — SPEC-0046's recorded supersession).
A room token is a live credential like a session token: never logged, never
exported, revocable, and the privacy boundary it draws rests entirely on
its secrecy.

The `reports` table is the only store that holds **generated** output rather
than cached vendor payloads. Since SPEC-0031 (ADR-0011, option A) a row stores
the STRUCTURE — numbers, ids, render refs, the player's story (SPEC-0018), and
the one genuinely non-deterministic artifact, the frozen LLM prose — and
display renders it through the CURRENT catalogs in the viewer's locale (0 LLM
calls; off-locale views get the template narrative, honestly labeled). «What
the user saw» is guaranteed for the numbers, ids and LLM prose; template
wording is catalog-current on every deploy — the recorded price of ADR-0011.
Progress tracking (SPEC-0006) measures follow-through against the stored
focus, read in its generation locale. Legacy (pre-v2) rows replay verbatim;
`regenerate` remains their path to a new locale.

The same cache pays a second dividend: the **progress** view re-reads already
stored match payloads (never fetching on a miss) to compute cross-match death
patterns (SPEC-0005 §4) alongside focus follow-through — a read-only bonus view
over data the report flow already paid for, at zero vendor cost.

Also off to the side: **instrumentation** (`events`, Postgres, SPEC-0008) — an
append-only event log the API writes on every successful request (session,
report, period, progress, feedback). It stores only steam32 + timestamp + a
small typed payload (no IP, no user agent), never blocks a user request on an
insert failure, and feeds the `pnpm beta:stats` funnel. Feedback from the
in-app form lands in the same table as `feedback_submitted`.

Off to the side of that flow sits the **dev corpus** (SPEC-0004): an operator
CLI (`pnpm corpus:ingest`) that fills the same `matches` cache in bulk and
records provenance in `corpus_labels`. It exists so detector thresholds,
benchmarks and eval cases are tuned on real matches — it serves no request,
and a match it collected is indistinguishable from one a report fetched, which
is the point: one cache, one mapping path. Since SPEC-0011 the ingest and its
stats are also exposed over `/api/admin/*` behind `OPERATOR_TOKEN` (the
console at `#admin`); the CLIs remain the fallback when the deploy is down.

The **tier-3 lane** (ADR-0013) runs beside it: `pnpm playback:capture` — an
operator CLI run WEEKLY — banks STRATZ `playbackData` into `match_playback`
(matchId-keyed `jsonb`, ~800 KB/match) while the perishable ~2-month vendor
window is open; backfill is impossible. `packages/dota-client` maps it once
(`mapStratzPlayback`, SPEC-0027) into core's `MatchPlayback` streams, on which
four surfaces ship today: dead-map deaths (SPEC-0028), rotation deaths + map
regions (SPEC-0029), space-creation runs (SPEC-0030) and the
animated episode reconstruction (SPEC-0072, which superseded the SPEC-0021
decision freeze-frames). Coverage is a property of a match, not of the
product: an uncovered match simply keeps its tier-1/2 report.

The **parser lane** (SPEC-0037 → ADR-0019) is its sibling and, by decision,
its successor: weekly `replay:acquire` banks nine derived streams, from which
the report path today reads the lane-creep duel (SPEC-0039/0040), the
non-hero-killer detector (SPEC-0041) and the damage view (SPEC-0046, crediting
by SPEC-0058 — the ownership join of SPEC-0048 is retired to the probe).
After SPEC-0051 dropped IMP, STRATZ's per-match role is history plus
Immortal-ladder discovery (ADR-0019 gate 4, retained deliberately); each
further retirement waits on its measured gate, and reach is measured by
CLUSTER (SPEC-0052: 29 hosts serve 176/176, four refuse 190/190).

## The fair-play boundary (in architecture terms)

- All coaching is computed **after** a match from the user's own data.
- The only real-time component we'd ever add is a **read-only** GSI listener on
  desktop, used to **capture** a finished game for later review — never to feed a
  live edge.
- Forbidden everywhere: game-memory reads, process injection, input automation,
  game-file modification. These are also the VAC-risk vectors, so staying clean
  protects users' accounts.
- Custom games (separate `dota-custom/` workshop project, Lua + Panorama) are the
  one place "in-game" logic is allowed, because the lobby is local and sanctioned.

## What already exists (don't reinvent)

- **Last-hit / mechanics trainers** already exist as custom games (Training
  Polygon is the de-facto standard; "Last Hit Exercises" even covers under-tower).
  Our trainers should either deep-link to these or only build a custom if we add
  something they lack. _[Purpose rewritten 2026-07-30 (ROADMAP Phase 5,
  ADR-0015 addendum): our custom game's PRIMARY purpose is now the M3
  mechanics lab — scripted verification of engine/unit-AI claims; the
  adaptive-trainer idea is secondary, and only if it beats what exists.]_
- **Coaching/analytics tools** (LaneMind, Dota Coach AI) exist — differentiate on
  the _coaching report quality_ and the integrated post-match → drills → progress
  loop, not on raw stats.

## SEO strategy (refinement)

SEO and the app are two different rendering problems; don't solve them with one
tool. The authenticated app (dashboards, reports, trainers) sits behind login and
needs no SEO — a CSR SPA on Vite is fine there. SEO matters for **public,
content surfaces**, and for a stats product the biggest lever is **programmatic
SEO**: thousands of indexable hero / player / match / guide pages (this is how
Dotabuff/OpenDota/STRATZ grow). Don't rely on Googlebot rendering SPA JS — it can,
but it's a slower, less reliable second wave for ranking-critical pages. Serve
real server-rendered HTML for public routes.

Two clean options (decision deferred without cost, because logic lives in `core`):

1. **One app, selective SSR.** Migrate the web shell to **TanStack Start** — also
   Vite-based, so the move from our Vite SPA is smooth; SSR on by default, opt out
   per route (`ssr: false` for `/dashboard`), end-to-end type-safe. (RC heading to
   1.0 — pin versions in prod.) More battle-tested alternative: **React Router v7
   framework mode**. Most mature for heavy SEO/content: **Next.js** (RSC-first,
   Vercel-optimised, stronger lock-in).
2. **Split surfaces.** Keep the app as a Vite SPA; build the public/marketing/
   programmatic-SEO site as a separate app in the monorepo using **Astro** (great
   for content/SSG/islands) or Next. Isolates SEO complexity from the app.

Regardless of framework: SSR/SSG for public routes, per-route head/meta/OG +
JSON-LD structured data, descriptive URLs (`/heroes/anti-mage`), sitemap +
internal linking, ISR/SSG for the many stat pages (finished-match data is
immutable → cache hard).

> Update to the earlier "React + Vite" line in the stack table: correct for the
> app shell; add SSR via TanStack Start (or a split Astro content app) when SEO
> becomes a priority.

## Monorepo orchestrator — Turborepo now, Nx later (refinement)

Separate two layers people conflate:

- **pnpm workspaces** = the real foundation: package install + linking + code
  sharing. This is what we depend on.
- **Turborepo / Nx / moon** = a task-orchestration + caching layer on top. They
  don't install packages; they run tasks fast, in dependency order, with caching.

**Turborepo is JS/TS-only** — it infers projects from `package.json` workspaces
and does not build Rust (Tauri) or native (Expo); those have their own toolchains
(cargo/Tauri CLI, Metro/EAS). Turbo can still orchestrate the JS parts of every
app and run `desktop#build`/`mobile#build` tasks that shell out to native tools in
the right order — but native build outputs are "islands" to it (no cross-language
graph, no caching of those outputs).

Why Turborepo is still the right default **now**: the entire MVP is TypeScript
(web, api, core, ui, dota-client, config). Turbo gives minimal config, great
caching, dependency-aware ordering, and an easy onramp — and the choice is
reversible because it sits on pnpm and Turbo→Nx migration is well-documented.

**Trigger to reconsider:** when we actually add the Go parser / Python ML / Tauri
/ Expo and the polyglot graph + native builds become central.
_[2026-08-05: **the first half of the trigger has fired** — SPEC-0037 shipped
the Go parser as a production pipeline. The CONDITION is now true; the
migration is not taken, because the polyglot graph is still one Go module that
turbo never touches and that `go run` builds on demand. Recorded so the next
reader knows this was noticed rather than missed, and so the decision, when it
comes, is its own ADR.]_ Then move to **Nx**
(first-party/community plugins for Cargo, Python, Go, .NET; sees the full
cross-language dependency chain — e.g. Go API → frontend; affected analysis,
distributed CI, module-boundary guardrails for AI agents, `nx release`). Choose
**moon** instead if exact-toolchain pinning across machines is the priority.
**Bazel** only at large, correctness-driven, polyglot scale.

### Monorepo caveats for the future mobile/desktop apps

- **Expo + pnpm has sharp edges.** pnpm's default isolated (non-hoisted) install
  is stricter and some React Native libs break under it; duplicate React/
  React Native versions cause runtime errors. Likely need `nodeLinker: hoisted`
  in `pnpm-workspace.yaml`.
- **"Share UI across web + native" is partly aspirational.** `packages/core`
  (logic) and types share cleanly. But web components (`div`) ≠ RN components
  (`View`) — real UI sharing needs React Native Web / a universal layer (Tamagui
  etc.), a real cost. In the monorepo, share **logic and types** confidently;
  treat shared UI as optional. Some teams keep mobile in a separate repo for this.

## LLM provider abstraction (see ADR-0002)

Coach-report generation goes through an `LlmCoach` **port** in `packages/core`
(no provider imports). Adapters: **Local** (Ollama/LM Studio) for free dev &
testing, **Anthropic** (API key) for production, **BYOK** for user-supplied keys.
Provider is config-selected. Dev costs ~$0; production cost is controlled by
tiered models + caching + caps and partly shifted to users via BYOK.

Important: the founder's Claude **Max subscription powers Claude Code for
_building_ the app** (interactive coding) — it is **not** the app's runtime LLM
backend. Programmatic experimentation can use the Max plan's Agent SDK monthly
credit; production at scale uses an API key. Subscription OAuth is never wired
into the backend (ToS + reliability). Full rationale: `docs/adr/0002-llm-provider-abstraction.md`.

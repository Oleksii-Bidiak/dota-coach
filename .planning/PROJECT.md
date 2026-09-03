# DotaCoach (working name — see ADR-0018)

> **Boundary, set 2026-09-03.** This file is GSD's project reference: the
> shortest description an executor needs before planning a phase. The product
> itself — personas, stories, success criteria, anti-stories, horizons — is
> owned by `docs/PRODUCT.md` and is not restated here. When the two disagree,
> `docs/PRODUCT.md` wins and this file is corrected.

## What This Is

DotaCoach — **an explicitly WORKING name; ADR-0018 has already decided the
product will not ship to beta under it** — is a post-match Dota 2 coaching
platform. It turns a player's own match history and replay data into a
structured, mechanism-backed coaching report: not another stats dashboard
(Dotabuff/STRATZ/OpenDota already do that for free), but judgment — why
something happened and what to change, or honest silence when the evidence
doesn't support a claim. It ships web-first (`apps/web` React + Vite SPA
talking only to `apps/api` Fastify) with a deliberate portability seam
(`packages/core`, pure TypeScript) so a Tauri desktop shell and an Expo/React
Native mobile app can reuse the same domain logic later without a rewrite.

## Core Value

A player who reads a report learns the mechanism behind a mistake and a
concrete way to fix it — never just a number they could already see
elsewhere. **«Урок або мовчання»** (lesson or silence, SPEC-0003): a coaching
insight that cannot carry a _why_ and a measurable _what to change_ is not
shown as advice — it downgrades to an observation or stays silent. This
governs every phase in this roadmap; no phase may raise the product's
headline metrics by weakening this gate.

## Business Context

- **Customer**: Solo ranked improvers, Archon–Divine (ADR-0003's
  grinder-first launch wedge, persona P1 in `docs/PRODUCT.md`); Room v0
  (SPEC-0073) is already extending this to P2, small parties with changing
  composition. P3 (beginners) is explicitly deferred.
- **Revenue model**: Freemium SaaS, PPP pricing, BYOK tier for the LLM
  narrative layer (`docs/business/GO-TO-MARKET.md`).
- **Success metric**: two measured, machine-computed rates, both printed by
  `pnpm report:candidates` and re-measured on demand — never eyeballed.
  **coaching-rate** (share of reports carrying ≥1 `kind: "coaching"` insight)
  — 25.9% (421/1625) as of 2026-08-18. **mechanism-rate** (coaching insights
  whose `lesson.source` is anything other than `bracket-comparison`) — 15.4%
  corpus / **64.7% of tier-3-covered reports**, which crossed the Phase C
  clause-1 gate (60%) for the first time on 2026-08-18. **The only admissible
  way either rises is a new teaching source or a higher data tier — never a
  loosened threshold or a reclassified observation** (`.claude/rules/analysis-quality.md`).
- **Strategy notes**: `docs/business/STRATEGY-2026H2.md` (H2 direction,
  Phases A–D, external-contact gating), `docs/business/GO-TO-MARKET.md`
  (pricing/ICP/channels), `docs/AUDIT-2026-08.md` (2026-08-16 blocker audit —
  figures fixed at that date, do not self-update).

## Requirements

### Validated

<!-- Shipped and confirmed in the codebase; see .planning/REQUIREMENTS.md
     "Protected — Existing Behavior" for the full list with SPEC citations. -->

- ✓ «Урок або мовчання» quality gate on every report — SPEC-0003
- ✓ Death episodes as the report's atom, facts-only — SPEC-0068
- ✓ Hero/phase knowledge-base rules turning episode facts into verdicts — SPEC-0069
- ✓ Room v0 — token-capability match room, guest reads — SPEC-0073, ADR-0022
- ✓ Chronology design language (Phases 1–2) — SPEC-0075
- ✓ Fights on the chronology (death clusters + networth swing) — SPEC-0077 (shipped as a working version; founder holds an open eyeball reservation tracked in `docs/BACKLOG.md`)
- ✓ Report engages the player's story (cheap half) — SPEC-0018

### Active

<!-- Full requirement text + source citations: .planning/REQUIREMENTS.md -->

- [ ] Deploy readiness: a real deployment artifact + hosting, hardened for external exposure (DEPLOY-01, DEPLOY-02)
- [ ] Mechanics verification ledger + scripted lab (MECH-01…03)
- [ ] Vendor independence, ADR-0023 Stages B–E (VEND-01…05)
- [ ] Rebrand decision before any external-facing surface (BRAND-01)
- [ ] Phase C external-contact gate re-confirmed open (GATE-01, GATE-02)
- [ ] Closed-beta launch gate (ADR-0008) satisfied and testers recruited (BETA-01, BETA-02)

### Out of Scope

<!-- Full reasoning: .planning/REQUIREMENTS.md -->

- OpenDota as a tier-2 data source — ADR-0012, permanently rejected; kept only for match-id discovery
- Redis caching — ADR-0006, deferred until a stated latency/multi-instance trigger fires
- New-player/beginner onboarding (persona P3) — ADR-0003, deferred to a future SEO-driven module
- SPEC-0018's "expensive half" (claim-confirming detectors) — explicitly future work in its own spec
- SPEC-0075 Phase 3 (named future UI specs) — deliberately unshipped, no spec written yet
- Productionizing the Go/manta parser as a live request-path service — stays operator-CLI-only (ADR-0016/ADR-0019); a separate, ungated future decision

## Context

**Existing codebase, not a greenfield build.** `.planning/codebase/` (already
generated) documents the shipped system in detail — read `ARCHITECTURE.md`,
`STACK.md`, `CONVENTIONS.md`, `TESTING.md`, `INTEGRATIONS.md`, `CONCERNS.md`
before planning any phase. Two build defects that concerned the last audit
(`apps/api` bundling, the `data/` path resolution) were **fixed 2026-08-20**
(commit `6ac9629`) — do not re-plan them.

**Roadmap horizon — the founder's explicit choice.** Of three offered
horizons ("path to closed beta", "forward SPEC queue", "full H2 strategy"),
the founder chose the **widest**: this roadmap spans
`docs/business/STRATEGY-2026H2.md`, the Phase C gate (ADR-0019/ADR-0020), and
ADR-0023's five-stage vendor exit — through to closed-beta launch, not
stopping at the first shippable slice.

**The name is provisional.** ADR-0018 already decided the product will not
carry the name «DotaCoach» to external users. The repo, package names, and
internal docs keep the working name until the rebrand ships (mechanical,
low-cost, deferred on purpose) — this document uses «DotaCoach» throughout
for the same reason, not as an endorsement of the final name.

**Two Phase vocabularies exist on purpose and are not renamed into each
other**: the numbered Phases 0–5 in `docs/ROADMAP.md` are the historical BUILD
plan (what already exists in code, largely complete through the tier-3
pivot); `docs/business/STRATEGY-2026H2.md` Phases A–D are the H2 DIRECTION
(mechanisms → patch resilience → external contact → retention). This
`.planning/ROADMAP.md` is a third, GSD-native phase sequence — the forward
work needed to actually reach and clear external contact, sourced from both.

**Governing docs have outgrown their own budget.** `docs/BACKLOG.md` is
2,837 lines with a 1,400-character single-cell "Fillers" row hiding nine
distinct defects; `CLAUDE.md` itself is over its self-imposed ~150-line
budget. Per ADR-0024, `.planning/` is now the entry point BY AUTHORITY — a
session starts here; `docs/` remains the append-only record. Cite
`docs/BACKLOG.md`'s head row when a phase touches an area it already tracks,
rather than re-deriving.

## Constraints

- **Fair play (non-negotiable product invariant)**: No in-match advantage,
  ever. Coaching is post-match only; the sole exception is the team's own
  Dota custom-game lobby. Never read game memory, inject into the game
  process, automate input, or modify game files. Read-only official GSI is
  used for post-match capture only, never live edge. Vision/fog/detection
  state in any LIVE or real-time-inferred form is Red regardless of source —
  the same fields are Green once the match is over (the founder's own test:
  "could any player get this from the replay or Valve's own API?"). Full
  detail: `.claude/rules/fair-play.md`, enforced partly by
  `.claude/hooks/fair-play-guard.sh` and the `fair-play-reviewer` subagent.
  Every phase in this roadmap is screened against this before planning.
- **Docs lead, code follows**: Non-trivial features start with a spec in
  `docs/specs/`; cross-cutting/hard-to-reverse decisions get an ADR in
  `docs/adr/`; a behaviour change updates its doc in the same commit.
  `.claude/rules/documentation.md`.
- **All 24 ADRs below are `Status: Accepted`, `locked: true`** — append-only
  decisions. A later ADR changes an earlier one only by an explicit
  superseding ADR, never a silent edit; the supersession/extension structure
  found in this ingest is preserved in the table below (none are unresolved
  contradictions — see `.planning/INGEST-CONFLICTS.md` for the full
  transparency trail).
- **Workflow is solo, `develop`-only for MVP**: no feature branches, no PRs;
  `main` is reserved for the first tagged beta release; Conventional Commits,
  one commit per logical step. `docs/WORKFLOW.md` (a DOC, precedence 3)
  covers the historical mechanics of this but is itself named superseded by
  ADR-0024 ("`.planning/` is the entry point... GSD is now the workflow") —
  treat this GSD setup, not that file, as the current planning authority.
- **Analysis-quality floor**: the coaching-rate and mechanism-rate above may
  only rise via a new teaching source or a higher data tier
  (`.claude/rules/analysis-quality.md`). No phase in this roadmap may ship a
  change that raises either metric by loosening a threshold or reclassifying
  an observation as coaching.
- **Requirement sourcing discipline for this document set**: `intel/requirements.md`
  is intentionally empty (zero PRD-classified docs in this ingest — see
  `.planning/intel/SYNTHESIS.md`). `.planning/REQUIREMENTS.md` is instead
  derived from the 15 SPEC contracts (`intel/constraints.md`) and
  `docs/PRODUCT.md` / `docs/BACKLOG.md` (`intel/context.md`) — every
  requirement traces to a named source doc; none are invented.

## Key Decisions

<!-- All 24 ADRs are locked/Accepted. "Outcome" for a locked architectural
     decision is not "good/revisit/pending" (that scale is for THIS project's
     own choices going forward) — it is the ADR's own status plus, where
     applicable, its relationship to neighboring ADRs as recorded in
     .planning/INGEST-CONFLICTS.md. -->

| Decision                                                                                                                                         | Rationale                                                                                                                                         | Outcome                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| ADR-0001: Record architecture decisions in `docs/adr/`, append-only                                                                              | Documentation is the single source of truth; decisions need a permanent, ordered log                                                              | 🔒 Locked                                                                                                                               |
| ADR-0002: `LlmCoach` port with Local/Anthropic/BYOK adapters                                                                                     | Dev stays free/offline; prod and user-funded usage both fit the same interface                                                                    | 🔒 Locked                                                                                                                               |
| ADR-0003: Launch wedge is grinder-first (Archon–Divine)                                                                                          | Onboarding/beginner UX deferred; content model stays curriculum-aware so P3 reuses the same engine later                                          | 🔒 Locked                                                                                                                               |
| ADR-0004: Grounding layers L0–L4; LLM writes narrative, never authors findings                                                                   | Findings must be computed, not opined — the structural guarantee behind «урок або мовчання»                                                       | 🔒 Locked                                                                                                                               |
| ADR-0005: Three data-need strategies — own match data, vendor/own benchmarks, golden-set eval                                                    | Each has a different cold-start and sampling shape; conflating them was the risk                                                                  | 🔒 Locked                                                                                                                               |
| ADR-0006: Postgres jsonb cache for MVP; Redis deferred to a stated trigger                                                                       | Finished-match data is immutable; no need for Redis until a measured pressure exists                                                              | 🔒 Locked                                                                                                                               |
| ADR-0007: Hard daily per-vendor call budget; sequential bulk fetch                                                                               | Free-tier quotas are shared and easy to exhaust silently                                                                                          | 🔒 Locked                                                                                                                               |
| ADR-0008: Closed-beta gate narrowed to per-insight quality                                                                                       | «Урок або мовчання» stays machine-enforced; beta unblocks on 4 named conditions, not a date                                                       | 🔒 Locked — this roadmap's Phase 5 (BETA-01/02) targets this gate directly                                                              |
| ADR-0009: Identity is a claim, not proof, until Steam OpenID; irreversible actions stay operator-CLI-only                                        | A session token alone must never authorize destruction                                                                                            | 🔒 Locked                                                                                                                               |
| ADR-0010: Verification is a timestamped property of the token, never the account                                                                 | Prevents retroactive blessing of attacker-minted tokens                                                                                           | 🔒 Locked                                                                                                                               |
| ADR-0011: Store structured findings; render every string at display time                                                                         | Enables locale switching without re-generating a report; LLM narrative is the deliberate frozen-prose exception                                   | 🔒 Locked                                                                                                                               |
| ADR-0012: OpenDota rejected as tier-2 source; kept only for match-id discovery; budget goes per-vendor                                           | The shared call-budget scalar was a live defect, not a simplification                                                                             | 🔒 Locked                                                                                                                               |
| ADR-0013: Dual track to tier-3 data — STRATZ playback (captured weekly) now, Go/manta parser as the durable path, activated by a written trigger | A missed capture quarter is permanently lost corpus; the parser's trigger needed to be pre-written                                                | 🔒 Locked — its §8 trigger is what ADR-0016 later answers                                                                               |
| ADR-0014: No patch dimension on benchmarks; date every benchmark instead                                                                         | STRATZ benchmarks are rolling, not patch-scoped; `fetched_at` vs `asOfDateTime` gives patch-resilience without building what STRATZ can't provide | 🔒 Locked                                                                                                                               |
| ADR-0015: Mechanic knowledge has 3 tiers (M1/M2/M3); content records a predicate, not a date                                                     | A date can't detect a deletion; a predicate can be re-checked                                                                                     | 🔒 Locked — extended (not superseded) by ADR-0021                                                                                       |
| ADR-0016: Go/manta parser is viable; adopted as the durable tier-3 path                                                                          | 4 measured facts (acquisition route, retention window, fidelity, region agreement) all cleared their bars                                         | 🔒 Locked — "supersedes nothing; answers the trigger opened in ADR-0013 §8"                                                             |
| ADR-0017: Own parsed corpus becomes a second benchmark source alongside STRATZ                                                                   | Only where no vendor aggregate exists; generated, sample-sized, never hand-written                                                                | 🔒 Locked — VEND-03 in this roadmap builds on this pattern                                                                              |
| ADR-0018: Beta does not ship as «DotaCoach»                                                                                                      | Category filled (LaneMind, GankAI, WebAtlas); «DotaCoach» is taken by an unrelated live-assist app                                                | 🔒 Locked — **this roadmap's Phase 4 (BRAND-01) exists to satisfy this before any external contact**                                    |
| ADR-0019: Own parser becomes the intended single source of truth, behind measured gates only                                                     | Nothing switches off by this ADR alone; each vendor retirement needs its own measured, citable gate                                               | 🔒 Locked — sets the gate framework this roadmap's Phase 4 (GATE-01) re-checks                                                          |
| ADR-0020: Episodes are the report's atom; match verdict synthesized from episodes; KB is a teaching source; Phase C gate clause 2 rewritten      | Bracket comparison demoted from primary evidence to one metric among several                                                                      | 🔒 Locked — explicitly supersedes one gate-framing clause carried in `STRATEGY-2026H2.md`                                               |
| ADR-0021: M3 verifier industrialised — scripted custom-game lab, replay-measurement as a source class, verification ledger                       | Manual per-claim protocol runs don't scale; `unverifiable-by-lab` needed to be a first-class terminal state                                       | 🔒 Locked — extends ADR-0015, supersedes nothing; **this roadmap's Phase 2 (MECH-01…03) builds the ledger this ADR specifies**          |
| ADR-0022: Unguessable capability token as a third privilege class                                                                                | Deliberately weaker than auth, deliberately stronger than public; powers Room v0 guest reads                                                      | 🔒 Locked                                                                                                                               |
| ADR-0023: Staged, Valve-first, rollback-per-stage exit from STRATZ/OpenDota                                                                      | Both community vendors went down simultaneously 2026-08-18; each stage names its accepted loss before it ships                                    | 🔒 Locked — Stage A shipped with this ADR; **Stages B–E are this roadmap's Phase 3 (VEND-01…04), each conditional and NOT yet enacted** |
| ADR-0024: `.planning/` is the entry point by authority; `docs/` keeps the record                                                                 | A session starts at `.planning/PROJECT.md`/`ROADMAP.md`/`STATE.md`; `docs/WORKFLOW.md` is the first document named retired under this rule        | 🔒 Locked — this document set is itself an instance of this ADR taking effect                                                           |

---

_Last updated: 2026-08-20 after initial project setup (ingest-driven, mode: `new-project-from-ingest`)_

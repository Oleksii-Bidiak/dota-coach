# Go-to-market & monetization

> A living business doc. Treat numbers as working assumptions to validate, not
> facts. Update as real data arrives (single source of truth).

> **Reality check, 2026-08-02 — read this first.** The body below predates the
> 2026-07-30 tier-3 pivot. What changed since it was written: the closed-beta
> trigger in §7 is superseded — the founder put tier-3 report quality BEFORE
> external testers and parked the deploy (BACKLOG P0); the recorded first
> external contact is the ADR-0013 friends-checkpoint (2–3 rendered reports
> handed to Dota-playing friends, no deploy). The differentiator that actually
> shipped is **tier-3 positional insight from captured playback** — dead-map
> deaths (SPEC-0028), measured rotation deaths (SPEC-0029), space-creation
> runs (SPEC-0030), the animated episode reconstruction (SPEC-0072) — things a stats site
> structurally cannot compute; §3 below still leads with the drill loop, which
> is unbuilt Phase-2 work. The quality metric the product steers by today is
> the **coaching-rate** (24.2% — 394/1625 on 2026-08-15, `pnpm report:candidates`),
> which §8 predates. Factual errors in the body are fixed inline; §§2–8
> (ICP, pricing, channels) still deserve a founder pass before this doc is
> shown to anyone external.
>
> **Second reality check, 2026-08-11.** The competitive field moved: the
> category filled up in 2025–26 (LaneMind, GankAI, WebAtlas …), Valve's Dota
> Plus now ships post-game damage/healing breakdowns in-client, and the name
> «DotaCoach» is taken by a live-assist Overwolf app. The maintained
> competitive picture and the H2 direction live in `STRATEGY-2026H2.md`; the
> rebrand decision is ADR-0018.

## 1. Market context

- Dota 2 has roughly **7–8M monthly active players** and ~**91.6M registered
  accounts** (Statista, Oct 2025); average concurrent players sit around
  **~615K** over a typical 30-day window, peaking ~800–960K around The
  International. The base is stable-to-slightly-growing after 12+ years.
- **Desktop-only.** No console/mobile client — the whole audience is on
  Windows/Mac/Linux via Steam. Relevant for where we meet users (and why a future
  _companion_ mobile app is review-on-the-go, not gameplay).
- **Geography matters for pricing.** The core regions are Russia, the
  Philippines, China, Peru, and Ukraine — i.e. largely **lower-ARPU, PPP-sensitive
  markets**, not the US/WEU. Flat Western SaaS pricing would price out the core
  audience. Regional/PPP pricing is a first-class requirement, not an afterthought.
- **Players already pay to improve.** A human coaching + boosting market exists
  (e.g. VikingDOTA-style replay analysis and per-MMR coaches). That's proof of
  willingness to pay — our job is to be the affordable, scalable, _honest_
  alternative to a $20–60 human session.

## 2. Ideal customer profile (ICP)

Primary, in priority order:

1. **The frustrated grinder (Archon–Divine, ~core 60–70% of ranked).** Motivated,
   plays a lot, emotionally invested in MMR, has some disposable income, and is
   actively searching "how to climb". Biggest, most reachable, most willing-to-pay
   segment. **This is the wedge.**
2. **Aspiring semi-pro / amateur team members.** Want structured, evidence-based
   improvement; will pay more and churn less; gateway to the team product.
3. **Amateur / semi-pro teams & their coaches.** Higher ARPU (multi-seat), longer
   contracts, but smaller in number and longer sales cycle. Phase 3.

Secondary / influence: **content creators and coaches** — not the revenue base,
but powerful distribution (see channels).

Explicit non-targets at launch: hard-stuck Heralds wanting magic, and Immortals
(tiny, demanding, expect human pros).

## 3. Value proposition & differentiation

**"Your honest post-game coach: a specific, verifiable lesson when your match
carries one — and honest silence instead of filler."**

_(Rewritten 2026-08-02: the earlier "every match becomes a lesson" contradicted
the product's own «урок або мовчання» gate — silence on a report with nothing
to teach is the design, not a gap.)_

The moat isn't raw stats (STRATZ/OpenDota give those free) — it's the **closed
improvement loop**: report → targeted drill → progress tracking, tied to _your_
replays and bracket — and, since the tier-3 pivot, **positional insight a
stats site cannot compute** (dead-map deaths, measured rotations, space
creation). Drills are still Phase 2: do not sell them yet. Differentiation vs
the field:

| Competitor type                        | What they do                                   | Our edge                                                                                                 |
| -------------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Stats sites (Dotabuff/OpenDota/STRATZ) | Data, dashboards                               | We turn data into _actionable coaching_ + a loop, not tables                                             |
| LaneMind                               | Desktop live overlay + post-game, BYOK/credits | We're web-first, fair-play _by design_, focused on the coaching loop over live overlay                   |
| Dota Coach AI                          | Free draft assistant, replay analysis coming   | We compete on report depth + drills + progress, plus a draft _trainer_ (teaching), not just an assistant |
| Human coaches / boosting               | Expensive, not scalable, boosting = bannable   | Affordable, instant, scalable, and **honest** (no boosting, ever)                                        |

_The table above is a 2026-08-02 sketch. The maintained landscape — the full
2025–26 AI-coach wave, Valve's Summer Scrub post-game analytics, and the
reason damage/healing attribution is de-scoped — is `STRATEGY-2026H2.md`
§§2–3._

**Fair play is also positioning**, not just ethics: in a market adjacent to
boosting and cheats, "the tool that can never get you banned and only makes _you_
better" is a trust differentiator — especially for account-protective players.

## 4. Monetization model

**Freemium SaaS subscription**, with PPP regional pricing and a BYOK escape hatch
to manage AI cost.

| Tier              | Price (anchor, USD; PPP-adjusted per region) | Who                          | What                                                                                                                       |
| ----------------- | -------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **Free**          | $0                                           | Top of funnel                | Stats dashboard, limited benchmarks, **1 coach report / week**, draft-trainer taster, set 1 focus goal                     |
| **Pro**           | ~$6–9 / mo (or ~$60/yr)                      | The grinder                  | Unlimited reports, deep phase analysis, replay auto-tagging, full draft trainer + drills, progress tracking, vision review |
| **Team**          | ~$25–40 / mo per team (multi-seat)           | Teams/coaches                | Everything in Pro for the roster + team analytics, role discipline, synergy/draft review, scrim notes                      |
| **BYOK**          | Free/cheap base                              | Cost-sensitive / power users | Bring your own LLM + STRATZ keys; we provide the product, you pay inference. Mirrors LaneMind's model; protects our margin |
| **Credits** (alt) | pay-per-report                               | Casuals who won't subscribe  | One-off deep replay analysis without a subscription                                                                        |

Pricing anchors: a single human replay review costs $20–60; a monthly Pro sub is
cheaper than *one* session. Compare also to game subs/Discord Nitro (~$5–10) the
audience already pays. **Start cheap, prove retention, then test price.**

## 5. Unit economics (the thing that makes or breaks this)

The dominant variable cost is **LLM inference** for coach reports/narratives, plus
**STRATZ/OpenDota quota**. Margin discipline is a product feature:

- **Tiered model use.** Cheap/fast model for parsing, tagging, and metric deltas;
  premium model only for the final narrative. Most tokens run cheap.
- **Cache hard.** Finished-match data is immutable → cache vendor responses and
  computed benchmarks in Postgres (ADR-0006; Redis only when its named
  triggers fire). Re-reports reuse cached analysis.
- **Free-tier caps** (1 report/week) bound the cost of non-payers.
- **BYOK** moves inference cost to power users entirely.
- Target **70%+ gross margin** on Pro after infra + AI at steady state; model it
  per-report before launch (cost/report × free-tier volume = the number to watch).

CAC should be low because the strongest channel is organic (below). LTV is
helped by a **natural retention cadence**: users come back after _every match_ to
review — the product has a built-in reason to re-engage daily.

## 6. Go-to-market channels

Ranked by expected CAC efficiency for this audience:

1. **Programmatic SEO** (highest leverage, lowest CAC). Thousands of indexable
   hero/matchup/player/guide pages → organic discovery → free tier → Pro. This is
   why the SEO architecture (see ARCHITECTURE.md) is a growth decision, not a
   nicety. It's exactly how the incumbents grew.
2. **Community.** r/learndota2 and r/DotA2, Dota coaching Discords, regional
   communities (CIS, SEA, LATAM). Lead with genuinely useful free analysis.
3. **Creators & coaches.** Free Pro/affiliate deals for guide-makers and
   streamers; "analyzed by [tool]" replay breakdowns are native content. Cheapest
   trust at scale.
4. **In-product virality.** Shareable report cards / progress milestones (good for
   social + acquisition). If we ship a custom game later, it's a funnel from
   inside the client.
5. **Paid** only after organic CAC/LTV is understood — and PPP-aware (cheap
   impressions in core regions).

## 7. Path to commercial (phases → revenue)

Maps onto `.planning/ROADMAP.md`:

- **Closed beta (free).** Goal: validate that reports change behaviour and that
  retention cadence is real. Harvest testimonials + before/after stories
  (winrate/medal — no per-match MMR exists in public APIs). No
  payment yet. Instrument everything. ~~Starts when the coaching loop ships
  (SPEC-0003 + 0005 §1/§3 + 0006) and `pnpm eval` is green on the current
  frozen set — per ADR-0008.~~ _[Superseded 2026-07-30: every named condition
  was met by 2026-07-13 and the founder still chose tier-3 quality first —
  the beta now starts on his word, with the deploy parked (BACKLOG P0) and
  the ADR-0013 friends-checkpoint as the recorded pre-beta reality test.]_
- **Public beta (free + Pro waitlist).** Open the funnel, launch programmatic SEO,
  seed communities. Measure activation and week-2 retention.
- **Monetize: launch Pro** (freemium live, PPP pricing, BYOK option). Optimize
  free→Pro conversion. This is the first revenue.
- **Add Team tier** once individual retention is proven — higher ARPU, lower churn.
- **Expand surfaces** (desktop capture, companion mobile, optional custom game)
  _if_ they pull their weight, each behind a fair-play review. _(The custom
  game's primary purpose since 2026-07-30 is the M3 mechanics lab + a
  shareable "test what you think you know" marketing toy — ROADMAP Phase 5.)_

## 8. Metrics that matter

- **Report quality (live TODAY, pre-deploy):** the **coaching-rate** — share
  of reports carrying ≥1 real coaching insight, headline of
  `pnpm report:candidates` (24.2% on 2026-08-15 vs the 21.2% pivot
  baseline). The only metric measurable before a deploy exists, and the one
  the founder steers by (`.claude/rules/analysis-quality.md` §"The floor").
- **Activation:** linked Steam account → first useful report (the aha moment).
- **Retention:** % returning to review within 48h of a match (the cadence bet);
  W1/W4 retention.
- **Conversion:** free → Pro; report → upgrade prompt CTR.
- **Economics:** cost/report, gross margin, LTV/CAC, churn.
- **Outcome proof:** users improving on their chosen focus / MMR delta — the
  marketing flywheel (testimonials) and the product's whole reason to exist.

## 9. Risks & mitigations

| Risk                                                                        | Mitigation                                                                                                                                                                                                                                                         |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Vendor dependency** (STRATZ/OpenDota change terms, rate-limit, or charge) | Abstract behind `dota-client`; cache aggressively; Go/manta parser as trigger-gated, probe-first recorded work (ADR-0013). The vendor risk that DID land: playback is perishable (~2-month window) — mitigated by the weekly `pnpm playback:capture` operator duty |
| **LLM cost blows up margin**                                                | Tiered models, caching, free-tier caps, BYOK                                                                                                                                                                                                                       |
| **Low ARPU in core regions**                                                | PPP/regional pricing from day one; BYOK; ad-free free tier that's genuinely useful                                                                                                                                                                                 |
| **Valve ToS / API ambiguity** (GSI unofficial for Dota)                     | Fair-play invariant; post-match/read-only; no memory/automation; "not affiliated with Valve" notice; legal review before any desktop GSI feature                                                                                                                   |
| **Patch dependency** (a balance patch invalidates benchmarks/meta)          | Bracket-relative benchmarks; fast data refresh; treat patches as recurring planned work                                                                                                                                                                            |
| **Competition / commoditization**                                           | Compete on the _loop_ and report quality, not raw stats; trust via fair play                                                                                                                                                                                       |
| **Solo-founder bandwidth**                                                  | Lean scope, AI-assisted dev, docs-as-SSOT so nothing lives only in your head, ruthless MVP cuts (customs out)                                                                                                                                                      |

## 10. Legal / ops checklist (pre-monetization)

- Stripe (with regional pricing); handle EU VAT / sales tax.
- Privacy: largely DONE pre-beta (2026-08-02) — `docs/PRIVACY.md` + `.en.md`
  live, self-service erasure (SPEC-0010/0012) and export (SPEC-0013) shipped,
  Steam OpenID the only sign-in (SPEC-0014). Genuinely still missing: **ToS**.
- "Not affiliated with or endorsed by Valve Corporation" disclaimer.
- Respect STRATZ/OpenDota API terms (attribution, rate limits).

## 11. Audience expansion — new players (the lifecycle funnel)

A second, large, and genuinely **underserved** segment: brand-new players. Dota
2 has one of the harshest onboarding curves in gaming (124 heroes, dense jargon,
unforgiving mechanics), and most existing tools target _improvement for ranked
players_, not _onboarding for newcomers_. That's a real gap.

**Reframe the ICP as a lifecycle funnel, not a single segment:**

`New player → Improver → Grinder (pays) → Team`

This is a stronger vision than "coaching for stuck players": one product that
grows with the user across their whole Dota life, instead of catching them only
when they plateau.

### Honest assessment (BA pushback)

- New players are a **huge TAM** but a **weak direct-monetization** segment: low
  willingness to pay, high churn, and a large fraction quit Dota entirely in the
  first weeks. Don't expect beginners to pay much.
- Their strategic value is elsewhere: **(a) top-of-funnel growth + SEO** — "how
  to play / how to last hit / best beginner heroes" is enormous, low-CAC search
  volume; **(b) retention into a paying customer** — if you help someone survive
  the first ~100 hours, you manufacture a future grinder; **(c) trust/brand** as
  "the tool that's actually nice to new players."

### Product implications

- Beginner mode is a **different UX** (structured curriculum, jargon decoder,
  gentle tone, beginner-friendly hero suggestions, mechanics trainers front and
  centre, deep-links to Training Polygon / existing customs) but the **same
  engine**: it's a "beginner" persona/profile on the existing `coach-report` +
  `dota-domain` skills, not a second product. The reusable, port-based
  architecture is exactly what makes this cheap to add later.
- Mechanics trainers and the "deep-link to existing customs" idea become _more_
  central here (beginners need reps, not macro nuance).

### Focus recommendation (the decision to make)

**Decided: Option A — grinder-first** (see `docs/adr/0003-launch-wedge-grinder-first.md`).
For a solo founder pre-beta, don't build two full UXes at once. Pick one wedge to
launch and design the other in:

- **Option A — Grinder-first (recommended).** Launch the paying wedge
  (Archon–Divine improvement), add a free beginner "fundamentals" module later as
  a top-of-funnel + SEO engine. Revenue sooner, focus tighter.
- **Option B — Beginner-first.** Launch a free, SEO-heavy onboarding product to
  capture the large newcomer TAM, monetize as users climb. Bigger top of funnel,
  slower revenue, more content to author.

Either way: make the content/data model **curriculum-aware now** (tag concepts by
skill level) so whichever half you add second is additive, not a rewrite.
~~This choice changes positioning and the first spec — decide before
Phase 1.~~ _[Decided and long since acted on: Option A (ADR-0003), Phase 1
shipped. The beginner half got its first real slice early — the SPEC-0016
curriculum shell + towers topic is live as the signed-out landing surface,
exactly the "add later as top-of-funnel" this section predicted.]_

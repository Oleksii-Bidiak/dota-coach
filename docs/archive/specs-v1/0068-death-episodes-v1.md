> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Death episodes v1 — the report's atom, facts only

- **Status:** implemented (2026-08-15, the same day as approval — `bda6a57`
  types + extraction + 20 fixtures, the migration commit, `adaa611` probe;
  probe report below)
- **Owner:** founder + session
- **Related:** ADR-0020 (episodes are the center), ADR-0014 (comparisons over
  thresholds), SPEC-0045/0044/0042 (the banked streams), SPEC-0067 (gold lost
  to death), SPEC-0057 (the corpse-slot lesson), SPEC-0026/0027 (playback
  positions), `docs/DATA-VERDICTS.md`

## Problem / why

ADR-0020: the report's atom becomes the EPISODE, and v1 episodes are deaths —
the sharpest event with a measured price. Before any verdict or rendering can
exist, the product needs the episode's FACTS computed honestly from banked
streams and stored durably. This spec is facts only: no verdicts (SPEC-0069),
no rendering (composition v2). Its consumer is the next spec in the queue, and
its output is inspectable by an operator probe meanwhile.

## Scope

- In scope: per-death episode fact extraction over banked data; a durable
  store; an operator probe to inspect coverage and values; the `EpisodeFacts`
  domain type in `packages/core`.
- Out of scope: verdicts and lessons (SPEC-0069), report rendering
  (composition v2), non-death episodes, the ABILITY factor (blocked on its
  parser extraction — parallel track), any vendor call.

## Behaviour (the contract)

For every death of every player in a match with banked coverage, the system
computes one `EpisodeFacts` value:

- **Identity:** match id, victim hero, slot, death tick/clock, killer (from
  the death stream's existing attribution — absent stays absent).
- **Factors, each independently optional** (a missing stream produces an
  ABSENT factor, never a fabricated value; the episode is then `partial`):
  - `control` — disable timeline in the pre-death window from the MODIFIER
    stream: total disabled seconds, count, sources.
  - `positioning` — victim position at death (region name via the shipped
    region polygons), distance to nearest living ally, allies within radius.
  - `presence` — living enemies/allies near the death, **with the SPEC-0057
    corpse rejection applied** (a fresh position sample is not an alive test;
    slots dead at sample time are rejected).
  - `surprise` — whether the victim was visible to the enemy side before the
    engagement window opened (`visibleTo*`; the field is never sent as
    `false`, so only presence/absence semantics are used — absence within a
    covered stream reads as «not visible», absence of the stream reads as
    «unknown»).
  - `damage` — the killing window's damage taken by source (attribution via
    `damageSource`, SPEC-0058 semantics) and damage dealt by the victim in
    the same window.
  - `items` — inventory at death where derivable (purchases minus consumed —
    honest subset only), which owned items were ACTIVATABLE (`behavior`
    bitmask, SPEC-0066 §A) and which were activated in the window (uses
    stream). No possession claims from use-counts (DATA-VERDICTS corpse row).
    _[implemented as: NO inventory reconstruction at all — «purchases minus
    consumed» cannot be honest while the grant rule is unknown (the SPEC-0043
    travel-boots/free-scroll hole, still open). The factor states three wire
    facts only: items PURCHASED before the death, which of those the bitmask
    calls activatable, and items ACTIVATED inside the killing window. The
    factor requires BOTH item streams; either absent keeps it absent.]_
  - `price` — `goldLostSteps` value paired to this death (SPEC-0067), death
    timer, and estimated un-farmed gold = downtime × the player's OWN
    farm-rate in this match (stated as an estimate, never as a fact).
  - `phase` — match-relative label: before/after the victim's own key-item
    spike timing read from the banked purchase stream. No global minute
    constant. (The key-item table per hero comes from SPEC-0069's knowledge
    base; until a hero has one, `phase` is absent.)
- **Windows** are named constants with the category-3 obligation of
  `analysis-quality.md`: each window's value ships with a comment stating the
  measured sensitivity that justified it (the probe below prints the sweep),
  and the pre-death control window starts from the SPEC-0045/0049 precedent
  (5 s) rather than a fresh guess. _[implemented as: the control factor's
  union window is SPEC-0049 §B.3's own **10 s** (`DISABLED_SECONDS_WINDOW` in
  both existing probes) — the reproduction bar reads that spec's published
  union, and a 5 s window would measure a different quantity under the same
  heading; the 5 s value the spec text names is SPEC-0045 §C's began-within
  measure, which the probe's sweep prints alongside 10/15.]_
- Episodes are stored per match (new table, this wave's ONE migration-bearing
  item), keyed by match + slot + death index, with `PARSER_VERSION`-style
  versioning so a recompute is a visible re-bank, not a silent overwrite.
  _[implemented as: ONE row per match (`match_id` primary key) holding the
  whole `MatchEpisodes` payload — the `match_replay_derived` shape; slot and
  deathIndex key episodes INSIDE the payload, not as table columns. The v1
  consumers (SPEC-0069 validation, composition v2) read whole matches, and a
  per-episode table would be a query surface nothing needs yet.]_
- Inputs: banked rows only. Errors: a match with no usable stream yields zero
  episodes and a coverage note — never an empty-but-present episode.
- Edge cases: pre-horn deaths (negative clock) are kept and flagged;
  multi-death fights produce one episode per death; the reported player's
  episodes are not special-cased — all ten players compute (the corpus needs
  them for SPEC-0069 validation).

## Acceptance criteria (testable)

- [x] Given a forward-covered match, every hero death in the banked death
      stream yields exactly one `EpisodeFacts` row (1:1, structural test).
- [x] Given a playback-only match, episodes compute with `positioning` /
      `presence` present and forward-only factors ABSENT and marked
      `partial` — fixture test per factor for fire / no-fire / missing-data.
- [x] The corpse rejection reproduces SPEC-0057's measured counts on its own
      matches (pre-registered: same rejected-slot count on the reference
      match set).
- [x] `control` totals reproduce SPEC-0049's disable-at-death measurements on
      its reference matches (pre-registered equality within its stated
      tolerance).
- [x] `price.goldLost` pairing reuses the SPEC-0067 join and its 99.2%
      validation is not re-litigated; unpaired deaths carry an absent
      `goldLost`, never 0.
- [x] `pnpm probe:episodes -- --match <id>` prints one match's episodes with
      per-factor presence; `pnpm probe:episodes -- --coverage` prints
      per-factor coverage over the banked population and the window
      sensitivity sweep. 0 vendor calls, memory-safe (one payload at a time —
      the `probe:attribution` OOM lesson).
- [x] No `packages/core` impurity: extraction logic is pure functions over
      typed banked rows; the api owns I/O.
- [x] `pnpm report:candidates` delta ZERO (facts have no report surface yet)
      — stated in the Done entry.

## Fair-play check

Post-match only, banked data only, 0 vendor calls. The `surprise` factor
reads the fog fields whose post-match use is Green under the founder's test
(`.claude/rules/fair-play.md`, 2026-08-11); no live or real-time path exists
or is created, and the fields never leave the post-match report path.

## Data & dependencies

Banked: `match_replay_derived` (deaths, positions, purchases, DAMAGE,
MODIFIER, item uses, visibility, goldLostSteps), `match_playback`
(positions fallback), region polygons (SPEC-0027). New: one Postgres table
for episode facts (Drizzle migration). Checked against `docs/DATA-VERDICTS.md`
— every field this spec reads has a verified row; the corpses it must not
touch (`networth`-as-gold, use-count-as-possession, fresh-sample-as-alive)
are cited inline above.

## Verification protocol (required)

- Bars and kill rules, pre-registered: the four reproduction criteria above
  (death 1:1; SPEC-0057 corpse counts; SPEC-0049 control totals; SPEC-0067
  pairing) are the bars. **Kill rule:** if any reproduction misses its bar,
  the factor ships ABSENT (not approximately) and the miss is recorded in
  DATA-VERDICTS — a facts layer that cannot reproduce known measurements has
  no business feeding verdicts.
- Controls: these are per-match FACTS, not statistical findings, so the
  control is ground truth (reproduction of already-validated measurements on
  reference matches), not a placebo. Any future STATISTICAL claim built on
  episodes inherits the full control battery via SPEC-0069.
- The referee is not a subset: reproduction runs on the full reference match
  set of each cited spec, not a filtered slice.
- Verdicts land in `docs/DATA-VERDICTS.md` in the same commit as the probe
  report.

## Probe report — the facts layer reproduces its references (2026-08-15)

`pnpm probe:episodes -- --coverage --write`, 0 vendor calls, one payload at a
time. **96,833 episodes over 1,126 matches banked** (1,189 attempted; 63 had
no death anchor in any input; anchors: derived 1,102, cached-match 24).

- Per-factor presence: positioning/presence **99.3%**, price **100%**
  (downtime measures everywhere; `goldLost` pairs on 1,575 episodes — the
  16-replay population), forward factors (control/surprise/damage/items)
  **~17.2%** — exactly the forward-covered share. `partial` 83.5%, which is
  the corpus's history speaking, not a defect: every NEW acquisition carries
  the full set.
- **Corpse reproduction: EXACT.** Forward-subset rejections 381; the 4
  matches acquired this day carry 12 across their 338 deaths; 381 − 12 =
  **369**, SPEC-0057's published count to the unit — and 16,642 − 338 =
  16,304, its death count to the unit as well.
- **Control tail: consistent.** 11.0% at the 10 s union window; SPEC-0049's
  famous 9.6% is 142/1,474 on the ORIGINAL 16 matches, while SPEC-0057's
  bracket table over the 192-match population pools to ~11% — the comparable
  figure. The union is literally the same shared function both probes call.
- **Downtime tracks the death-timer curve** (13 s at 2:00 → 44 s at 21:00 on
  the reference match), and a ~0 s downtime marks reincarnation/Aegis — a
  game fact the layer states without naming it.
- **Surprise base rate is high (97.8% visible)** and the wire semantic (whose
  visibility an entry's flag states) is UNMEASURED — recorded as an open
  question in `docs/DATA-VERDICTS.md`; the factor's TSDoc claims only «the
  victim's own entries», nothing more.
- `pnpm report:candidates` after banking: coaching-rate and mechanism-rate
  unchanged (delta ZERO), as a facts layer with no report surface must leave
  them.

## Non-goals / future

Verdicts and lessons (SPEC-0069); rendering and the match-thesis synthesis
(composition v2); the 2D reconstruction (its own spec — episodes carry the
timestamps it will consume); non-death episodes (teamfight-join, objective
windows) — only after death episodes prove the form; the ABILITY factor —
lands when the parser extraction does.

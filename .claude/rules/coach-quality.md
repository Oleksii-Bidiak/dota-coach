# Coach quality — the model judges, metrics are evidence

Since ADR-0031 (2026-10-15). Rationale and paths: `docs/COACH.md`.

## The split

- **Computation** (parser → state → metrics → referees) returns numbers with
  ids and ticks. It never decides whether anything is worth saying. No
  threshold, rule or gate chooses what the coach may say.
- **The model** triages, interprets, proposes counterfactuals, covers allies,
  enemies, pairs and the team, and answers questions.
- **The base layer** shows metrics as metrics — no verdicts in tables.

## Requirements on every coach output

- **Every claim cites evidence** — a dossier item id or a tool-call result.
  The citation verifier checks ids exist and every number and time in the text
  matches its source; a failing claim is cut, never rewritten into something
  the evidence does not say.
- **The model computes nothing.** Numbers come from computation; if a number
  the coach needs does not exist, the fix is a metric or a tool
  (skill `analysis-design`), not arithmetic in a prompt.
- **Mechanics come from the datafeed** (`packages/core/src/mechanics/`),
  never from model memory — patches move, the model's memory does not.
- **Uncertainty is stated as a hypothesis** with the moment to check. A
  confidently wrong counterfactual is the most expensive mistake this product
  can make.
- **Missing data is said, not filled.** If a stream is absent on this match,
  the coach says what it cannot see.

## Measuring quality

Factual-error rate (target ≈ 0), the founder's blind usefulness rating, cost
and latency per match. Coaching-rate, mechanism-rate and "covered %" are
retired and are not to be reintroduced under another name.

## Data hygiene (kept from before the reset — still true)

- **Read a field's meaning before trusting its name.** `value` on a death
  entry is not gold (1.1% agreement); `is_target_hero` is false on a purchase
  whose target IS the buying hero. Check against a known case.
- **Measure content, not frequency of appearance.** A field that is often
  empty may be a resolver hole, not the game's silence.
- **Game constants are not measured by corpus.** A constant cites its patch
  and authority (datafeed, Valve's text); a corpus rate describes the corpus.
- **A pooled rate describes the pool.** Split heterogeneous cases before
  concluding anything about a field. Verdicts about fields live in
  `docs/generated/`, computed by a command.

## Cross-match statements

- Windows ≥ 15 games, sample sizes shown, differences phrased as correlates.
- No per-match MMR exists in public APIs.
- The background for a lesson is the same hero in the same bracket, not the
  founder's own game history (his ruling, 2026-09-03).

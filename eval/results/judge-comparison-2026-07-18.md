# Judge comparison — qwen3.5-9b vs Sonnet vs Opus (2026-07-18)

Founder-approved one-off experiment (session subagents, no Anthropic API).
Method: the 12 golden cases were composed ONCE (locale uk, qwen narrative,
production pipeline) and their **exact judge prompts frozen to a file**; every
judge then scored the identical prompts, twice each, independently. So the
deltas below are pure grader noise — no input variation.

## Retest stability on identical inputs

| Judge              | avg run1 / run2 | Δ avg    | mean per-case Δ | max per-case Δ |
| ------------------ | --------------- | -------- | --------------- | -------------- |
| qwen3.5-9b (local) | 3.33 / 3.53     | 0.19     | **0.37**        | **1.40**       |
| Sonnet (Claude)    | 4.42 / 4.52     | 0.11     | 0.22            | 0.70           |
| Opus (Claude)      | 4.78 / 4.73     | **0.05** | **0.08**        | 0.40           |

Per-case scores live next to this file's source data (session scratchpad);
the spread that matters: qwen scored the same case 3.40 → 4.80 and 3.70 →
5.00 across two reads of the same text.

## Language diagnostic (qwen only)

`EVAL_LOCALE=en pnpm eval` over the same frozen cases (reports regenerated
in English): valid-case avg ≈ 3.35 vs uk runs 3.33–3.78 — **inside qwen's
own noise. Language is not the judge's problem; the judge is.** The
groundedness gate also rejected en narratives for the same marker rule
("you should"/"next time" without a lesson number) — rejections aren't a
uk artifact either.

## Qualitative — what the stronger judges caught that qwen never did

1. **IMP misused causally in LLM narratives** («led to IMP -30», «IMP fed
   the tempo») in ~4 cases — violates the "IMP is a headline, never
   evidence" rule. The number-tracing gate can't see causality. → FIXED
   2026-07-27: `causal-imp` scan in the groundedness gate (IMP sentence +
   causal connective ⇒ template fallback) + a prompt hard rule. «IMP fed
   the tempo»-style causal verbs without a listed connective still pass —
   known lexical limit, revisit if the judge resurfaces it.
2. **coverageNote contradiction**: "all tracked metrics within normal
   range" printed next to a major deaths finding. → FIXED same day (the
   note now states data availability only).
3. **Semantic slips that pass number-tracing**: a kills/deaths word swap, a
   dropped benchmark number, a self-contradictory phrase — the cost of a
   9B narrator; a stronger narrator or semantic checks would catch these.

## Conclusions

- The 9B judge stays a **signal** (founder decision 2026-07-18): its
  absolute scale moves ±1.4 per case on identical text.
- Opus holds a stable scale (±0.08 mean) but compresses scores (mostly
  4.6–4.8 — limited per-case discrimination); Sonnet is nearly as stable
  and writes the most actionable defect notes. **If the judge ever returns
  to gating, Sonnet-as-judge via API is the candidate** — needs an API
  budget decision first (session subagents ≠ CI).
- The experiment's real value was the _notes_, not the numbers: two product
  defects found and one fixed the same day.

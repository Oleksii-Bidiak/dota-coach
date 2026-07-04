# Coach report schema (reference)

Load this only when generating a report. Types mirror `packages/core`.

## CoachInsight

| field        | type                                                  | meaning                                             |
| ------------ | ----------------------------------------------------- | --------------------------------------------------- |
| `id`         | string                                                | stable id (e.g. `laning.last-hits`)                 |
| `phase`      | `"laning" \| "mid" \| "late" \| "draft" \| "macro"`   | which part of the game                              |
| `severity`   | `"strength" \| "minor" \| "major"`                    | strength = did well; major = biggest fix            |
| `title`      | string                                                | one line, plain language                            |
| `evidence`   | string                                                | concrete moment/number from THIS match              |
| `metric`     | `{ value: number; benchmark: number; unit: string }?` | optional, bracket+role benchmark                    |
| `suggestion` | string                                                | what to do differently; actionable                  |
| `timestamps` | number[]                                              | match seconds the insight refers to (for replay UI) |

## Report

```ts
interface Report {
  matchId: number; // Dota match ids are < 2^53 — safe as a JS number
  role: Role;
  bracket: Bracket;
  narrative: string; // 3–5 sentences, leads with a strength
  narrativeSource: "llm" | "template"; // who phrased it — findings identical either way
  insights: CoachInsight[]; // ordered: strengths first, then major → minor
  nextGameFocus: string; // exactly ONE measurable goal
}
```

## Rules

- 4–7 insights total. More than that and nothing gets actioned.
- At least one `strength`. Exactly one item drives `nextGameFocus`.
- `evidence` must reference real data; never fabricate timestamps or metrics.

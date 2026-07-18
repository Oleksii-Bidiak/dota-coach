# Report eval — golden-set-12-uk-v3

**Verdict:** FAIL
**Average judge score:** 3.78 / 5 (threshold 3.8)
**Hard fails:** 0 / 12

## Regressions vs previous run
_None._

## Cases
| Match | Narrative | Hard | Score | Note |
|---|---|:---:|---:|---|
| 8215687652 | llm | ok | 3.20 | The report correctly identifies specific death timestamps and hero names but fails to surface the critical known issue regarding IMP data absence, leading to a misleading focus on an unverified metric. |
| 8576582862 | llm | ok | 4.20 | The report excels in grounding every claim to specific match timestamps and data points, but the primary actionable insight is somewhat trivial for a player who already won with strong stats. |
| 8714787112 | llm | ok | 4.80 | The report excels by anchoring every insight in precise match data (timestamps, exact death counts) and delivering a non-flattering, actionable coaching lesson even for a win. |
| 8842816425 | llm | ok | 3.20 | The report fails to surface the critical 'first blood' context and misclassifies a minor stat (last hits) as important while ignoring the major IMP discrepancy, leading to a confusing narrative that contradicts known match issues. |
| 8865035960 | llm | ok | 4.20 | The report excels in specificity and groundedness by citing exact timestamps, death counts, and bracket-specific benchmarks, though the usefulness is slightly dampened by including minor observations like kill participation that offer limited actionable value for a plateaued player. |
| 8879735392 | template | ok | 3.00 | The report fails correctness and groundedness by omitting the critical known issue of excessive deaths (9 vs ~5) in the narrative, replacing it with a generic 'no gaps' observation that contradicts the match data. |
| 8890274107 | llm | ok | 4.50 | The report excels in specificity and groundedness by citing exact timestamps, death counts, and specific enemy rotations, though it receives a minor deduction for correctness due to the inclusion of IMP -36 as an 'observation' when the rubric explicitly flags raw stat headers as insufficient evidence without a deeper mechanical explanation. |
| 8898385147 | llm | ok | 4.20 | The report effectively grounds its critique in specific match data and known issues, though it slightly underutilizes the 'must survive' framing for the laning strength. |
| 8900814909 | llm | ok | 3.30 | The report fails to surface the critical 'clean loss' issue and uses a generic, non-specific death lesson that ignores the actual match context. |
| 8900951296 | llm | ok | 3.10 | The report fails to address the core coaching issue identified in the case note (facts without mechanism) by providing a generic 'death count' goal instead of diagnosing or prescribing the missing rotation pattern. |
| 8901170402 | llm | ok | 3.00 | The report fails to surface the critical 'no honest focus' issue identified in the case notes, defaulting instead to generic compliments about 'normal metrics' that lack actionable insight for a plateaued player. |
| 8901261840 | llm | ok | 4.70 | The report excels by grounding every critique in specific timestamps and opponent actions rather than generic advice, while correctly ignoring the winning result to focus on the fatal death count. |
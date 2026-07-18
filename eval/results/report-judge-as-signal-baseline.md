# Report eval — judge-as-signal-baseline

**Verdict (deterministic gate):** PASS
**Judge signal (not a gate):** avg 3.58 / 5 (reference 3.8; measured retest noise ±1.5/case, ~0.2 on the average)
**Hard fails:** 0 / 12

## Judge-score drops vs previous run (signal)
- 8714787112: 4.80 -> 3.00
- 8890274107: 4.50 -> 3.10
- 8898385147: 4.20 -> 3.00

## Cases
| Match | Narrative | Hard | Score | Note |
|---|---|:---:|---:|---|
| 8215687652 | llm | ok | 3.60 | The report fails groundedness by hallucinating a specific timestamp (-0:23) for the Legion Commander kill that contradicts the provided match data, while also omitting the critical insight about Undying's unique mechanic (§1 and §3 burning together) mentioned in the case notes. |
| 8576582862 | llm | ok | 4.20 | The report excels in grounding every claim to specific match data and known issues, though the 'strength' insight is slightly generic as it lacks a concrete counter-example of what went wrong despite the win. |
| 8714787112 | llm | ok | 3.00 | The report fails correctness and groundedness by omitting the critical known issue of 18 last-hits to 10:00 in the narrative and insights, while including a generic 'blind IMP' observation that contradicts the provided data showing high kill participation. |
| 8842816425 | llm | ok | 3.10 | The report fails to surface critical coaching lessons (Spirit Breaker roaming, lane death attribution) and incorrectly treats trivial metrics (IMP score) as actionable insights while omitting the most important fact: the player was dead for 10 minutes. |
| 8865035960 | llm | ok | 4.20 | The report excels in grounding every claim with specific match data and known issues, though the 'strength' insight is slightly generic. |
| 8879735392 | llm | ok | 3.00 | The report fails correctness and groundedness by omitting the critical '9 deaths vs ~5' issue from the narrative summary (claiming metrics were within norms) while simultaneously failing to surface the known case design constraint that this specific match should be observation-only due to its unique rotation pattern. |
| 8890274107 | llm | ok | 3.10 | The report fails to surface the critical coaching insight regarding the specific rotation pattern of Ember Spirit and relies on a generic, unactionable focus metric (deaths) instead of addressing the root cause. |
| 8898385147 | llm | ok | 3.00 | The report fails to surface the critical known issue regarding laning survival (48 last hits) despite it being a major strength, and incorrectly attributes the loss primarily to IMP rather than the dominant death count. |
| 8900814909 | llm | ok | 4.50 | The report excels in grounding every claim in specific match data and known statistical baselines, though the 'strength' label for a 6-death performance is slightly counter-intuitive given the high death count. |
| 8900951296 | llm | ok | 3.10 | The report fails to translate raw death counts into actionable rotation patterns, violating the core rubric requirement that 'facts without mechanism' constitute a regression. |
| 8901170402 | llm | ok | 3.40 | The report is factually accurate and well-grounded in data but fails to provide actionable improvement insights, merely restating obvious strengths without addressing the critical lack of focus. |
| 8901261840 | llm | ok | 4.70 | The report excels by grounding every claim in specific match timestamps and data points, while correctly distinguishing between actionable coaching lessons (Lion rotations) and mere observations (IMP score), though it wisely omits the invented 'play like higher bracket' lesson. |
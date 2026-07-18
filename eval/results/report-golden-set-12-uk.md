# Report eval — golden-set-12-uk

**Verdict:** FAIL (with regressions)
**Average judge score:** 3.56 / 5 (threshold 3.8)
**Hard fails:** 2 / 12

## Regressions vs previous run
- 8879735392: 4.80 -> 3.30

## Cases
| Match | Narrative | Hard | Score | Note |
|---|---|:---:|---:|---|
| 8215687652 | llm | FAIL: insight[1] (macro.deaths): timestamp -23s outside [0, 2371]; insight[2] (laning.deaths): timestamp -23s outside [0, 2371] | 3.30 | The report fails groundedness by omitting the critical known issue that §1 and §3 were lit simultaneously, while also relying on a generic 'data-coverage' insight instead of addressing this specific match anomaly. |
| 8576582862 | llm | ok | 4.20 | The report excels in grounding every claim to specific match data and known issues, though the 'data-coverage' insight risks being slightly generic despite its factual accuracy. |
| 8714787112 | llm | ok | 3.30 | The report is factually grounded and specific but fails to surface the critical 'major' laning failure (18 last-hits) in its primary narrative focus, instead burying it as a secondary observation while highlighting minor IMP issues. |
| 8842816425 | llm | FAIL: insight[1] (macro.deaths): timestamp -6s outside [0, 2296]; insight[2] (laning.deaths): timestamp -6s outside [0, 2296] | 3.20 | The report fails to surface the critical coaching lesson that the player was eliminated by a roaming Spirit Breaker, instead framing it as a generic 'team moved without you' observation. |
| 8865035960 | llm | ok | 3.10 | The report fails to surface the critical 'no pattern' insight regarding early deaths from different heroes, instead presenting them as a generic laning weakness despite the data explicitly stating no pattern exists. |
| 8879735392 | template | ok | 3.30 | The report fails to surface critical known issues regarding death count discrepancies and lacks necessary context about the absence of a rotation pattern, making it overly generic in its analysis despite accurate data points. |
| 8890274107 | llm | ok | 3.20 | The report fails to surface the critical coaching lesson about the specific rotation pattern from Ember Spirit, instead offering generic warding advice that contradicts the known real issues. |
| 8898385147 | llm | ok | 4.20 | The report excels in data accuracy and grounding but lacks actionable specificity for the 'kill participation' insight, which is flagged as minor and therefore correctly omitted from coaching advice. |
| 8900814909 | llm | ok | 4.70 | The report excels by grounding every claim in precise match data and bracket-specific benchmarks, avoiding generic advice while honestly addressing the loss. |
| 8900951296 | llm | ok | 3.10 | The report fails to address the core issue of 'facts without mechanism' by omitting any actionable advice on how to stop feeding or improve macro, instead relying solely on generic observations and a weak focus metric. |
| 8901170402 | llm | ok | 3.90 | The report is factually perfect and highly specific but fails to provide actionable coaching value because it lists only positive observations without addressing the critical 'honest-focus' issue or offering any improvement path. |
| 8901261840 | template | ok | 3.20 | The report fails to address the critical known issue that a win does not negate the problem of 16 deaths, and it incorrectly treats IMP -29 as actionable evidence rather than just an observation. |
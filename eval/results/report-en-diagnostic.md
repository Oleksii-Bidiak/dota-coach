# Report eval — en-diagnostic

**Verdict (deterministic gate):** FAIL
**Judge signal (not a gate):** avg 3.07 / 5 (reference 3.8; measured retest noise ±1.5/case, ~0.2 on the average)
**Hard fails:** 1 / 12

## Judge-score drops vs previous run (signal)
- 8576582862: 4.20 -> 3.80
- 8900814909: 4.50 -> 0.00
- 8901170402: 3.40 -> 2.90
- 8901261840: 4.70 -> 3.50

## Cases
| Match | Narrative | Hard | Score | Note |
|---|---|:---:|---:|---|
| 8215687652 | llm | ok | 3.30 | The report fails groundedness by inventing a specific 'IMP' data gap in the narrative and insights without actually surfacing it as a known issue, while also missing the opportunity to explicitly mention the unique case context regarding simultaneous §1 and §3 activation. |
| 8576582862 | llm | ok | 3.80 | The report successfully surfaces a critical coaching insight from a won game by correctly attributing deaths to enemy rotation rather than player error, though the 'no standout gaps' observation is trivial and adds little value. |
| 8714787112 | llm | ok | 3.30 | The report contains a critical factual error in the 'deaths' insight by claiming deaths fed enemy tempo, which contradicts the match data showing 73% kill participation and a win. |
| 8842816425 | llm | ok | 3.30 | The report fails groundedness by including a generic, non-actionable insight about IMP score and mislabeling the 10-minute last-hit stat as needing improvement despite it being a known minor issue rather than a catastrophe. |
| 8865035960 | template | ok | 4.20 | The report excels in data accuracy and grounding but suffers from a repetitive, low-value coaching loop by restating the same death-reduction target twice without adding new actionable steps. |
| 8879735392 | llm | ok | 3.00 | The report fails to surface critical known issues (the lack of rotation patterns and the misleading data coverage claim) while inventing a generic 'no gaps' narrative that contradicts the provided context. |
| 8890274107 | template | ok | 3.20 | The report fails to surface the critical coaching insight regarding Ember Spirit rotations despite it being a known real issue, and includes an unsupported IMP metric claim. |
| 8898385147 | llm | ok | 3.30 | The report correctly identifies major data points but fails to surface the critical known issue regarding lane survival (48 last hits) as a strength that must be leveraged, instead burying it in generic phrasing. |
| 8900814909 | ERROR | FAIL: run error: Expected ',' or '}' after property value in JSON at position 84 (line 1 column 85) | 0.00 | RUN ERROR |
| 8900951296 | llm | ok | 3.10 | The report fails to surface the critical 'facts without mechanism' issue (no rotation pattern, no §3 direction) and offers a generic death-count target instead of actionable tactical guidance. |
| 8901170402 | llm | ok | 2.90 | The report fails to surface the critical known issue of zero actionable focus/insights, defaulting instead to generic praise and a misleading 'no gaps' claim that contradicts the requirement for honest-focus ladder feedback. |
| 8901261840 | llm | ok | 3.50 | The report fails groundedness by including an 'IMP' insight that is explicitly flagged in the case notes as a mere header observation lacking causal proof, while also omitting the critical instruction to compare against higher brackets which was identified as a missing lesson. |
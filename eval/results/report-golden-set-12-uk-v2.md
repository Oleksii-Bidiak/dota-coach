# Report eval — golden-set-12-uk-v2

**Verdict:** FAIL (with regressions)
**Average judge score:** 0.94 / 5 (threshold 3.8)
**Hard fails:** 9 / 12

## Regressions vs previous run
- 8842816425: 3.20 -> 0.00
- 8865035960: 3.10 -> 0.00
- 8879735392: 3.30 -> 0.00
- 8890274107: 3.20 -> 0.00
- 8898385147: 4.20 -> 0.00
- 8900814909: 4.70 -> 0.00
- 8900951296: 3.10 -> 0.00
- 8901170402: 3.90 -> 0.00
- 8901261840: 3.20 -> 0.00

## Cases
| Match | Narrative | Hard | Score | Note |
|---|---|:---:|---:|---|
| 8215687652 | llm | ok | 3.20 | The report fails to surface the critical data-coverage gap regarding IMP, which is a known issue in this match and explicitly listed as a real problem that must be surfaced. |
| 8576582862 | llm | ok | 4.20 | The report excels in grounding every claim to specific match data and known issues, though the 'strength' insights are slightly generic observations rather than deep actionable coaching. |
| 8714787112 | llm | ok | 3.90 | The report excels in honesty and specificity by highlighting early deaths from a roaming Tiny despite the win, but it slightly underutilizes the provided 'known issues' list which explicitly mentioned the laning failure as a major issue. |
| 8842816425 | ERROR | FAIL: run error: Local LLM answered 400 — is model "qwen3.5-9b" loaded? | 0.00 | RUN ERROR |
| 8865035960 | ERROR | FAIL: run error: Local LLM answered 400 — is model "qwen3.5-9b" loaded? | 0.00 | RUN ERROR |
| 8879735392 | ERROR | FAIL: run error: Local LLM answered 400 — is model "qwen3.5-9b" loaded? | 0.00 | RUN ERROR |
| 8890274107 | ERROR | FAIL: run error: Local LLM answered 400 — is model "qwen3.5-9b" loaded? | 0.00 | RUN ERROR |
| 8898385147 | ERROR | FAIL: run error: Local LLM answered 400 — is model "qwen3.5-9b" loaded? | 0.00 | RUN ERROR |
| 8900814909 | ERROR | FAIL: run error: Local LLM answered 400 — is model "qwen3.5-9b" loaded? | 0.00 | RUN ERROR |
| 8900951296 | ERROR | FAIL: run error: Local LLM answered 400 — is model "qwen3.5-9b" loaded? | 0.00 | RUN ERROR |
| 8901170402 | ERROR | FAIL: run error: Local LLM answered 400 — is model "qwen3.5-9b" loaded? | 0.00 | RUN ERROR |
| 8901261840 | ERROR | FAIL: run error: Local LLM answered 400 — is model "qwen3.5-9b" loaded? | 0.00 | RUN ERROR |
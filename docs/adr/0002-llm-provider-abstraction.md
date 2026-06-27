# 0002. LLM provider abstraction (dev: local/free, prod: API + BYOK)

- **Status:** accepted
- **Date:** 2026-06-27
- **Deciders:** founder

## Context
Coach reports need an LLM. Two cost realities shape this:

1. **Anthropic API is per-token.** For *development* the cost is actually small
   (test volume is tiny; Haiku-class models are cheap). The real cost is at
   *production scale*, which the unit-economics plan addresses (tiered models,
   caching, free-tier caps, BYOK).
2. **The founder has a Claude Max 5x subscription.** Per Anthropic's docs
   (support.claude.com), a Max/Pro subscription covers **interactive** Claude Code
   (terminal/IDE) and claude.ai — it grants **zero API tokens** for programmatic
   app use. Subscription OAuth credentials are for Claude Code / claude.ai only;
   wiring them into our app backend would violate the Consumer ToS and is
   unreliable. There is a sanctioned middle path: a monthly **Agent SDK credit**
   (Max 5x ≈ $100/mo, billed at API rates, non-rollover, "sized for individual
   experimentation and automation") that covers Agent SDK / `claude -p` /
   third-party Agent SDK apps. Production at scale → an API key under Commercial
   Terms.

So: we want ~free local development, a sanctioned cheap path for testing against
real Claude models, and a sustainable production model that doesn't put inference
cost on us by default.

## Decision
Define an **`LlmCoach` port** in `packages/core` (interface only — no provider
imports). Implement adapters in the app layer:

- **`LocalAdapter`** (Ollama / LM Studio) — default for **dev & testing**. Free,
  offline, unlimited. No external cost while building/iterating.
- **`AnthropicAdapter`** — **production**, via an **API key** (Commercial Terms).
  For sanctioned programmatic *experimentation*, the Max plan's **Agent SDK
  credit** may back this during dev/test against real models.
- **`ByokAdapter`** — users bring their own LLM key; their usage, their cost
  (mirrors the GO-TO-MARKET BYOK tier).

Provider is chosen by config/env. We **never** wire subscription OAuth tokens
into the app backend. Interactive *development of the code itself* continues to
use the Max subscription through Claude Code (that's exactly what it's for).

**Interactive prompt R&D is fine on Max.** Pasting a prompt + sample findings
into claude.ai or Claude Code to see Claude's output and refine the prompt is
ordinary interactive use, fully covered by the subscription — no API needed. The
ToS line is only about wiring subscription OAuth into the app's automated backend;
manual prompt iteration is not that.

**Local dev model (verified mid-2026, RTX 5050 Laptop 8 GB VRAM):** use
**Qwen3.5-9B (text-only GGUF) at Q4_K_M** in LM Studio — best quality that fully
fits 8 GB at usable speed, strong instruction-following and structured output.
Lighter/faster alternatives: Qwen3 8B or Llama 3.1 8B; Phi-4-mini (3.8B) for max
speed. Local models are for prompt/pipeline iteration only — **validate final
coaching quality on real Claude** (interactive, per above) before release, since
an 8–9B local model is clearly below Claude on narrative quality.

## Alternatives considered
- **Hardcode the Anthropic API everywhere.** Simplest, but couples us to one
  vendor and incurs dev cost we can avoid with a local model. Rejected (violates
  ports/adapters + Simplicity-of-swapping).
- **Use the Max subscription OAuth as the app's LLM backend.** Cheapest-looking,
  but a ToS violation and operationally fragile (token expiry, rate contention
  with interactive use). Rejected.

## Consequences
- Positive: development costs ~$0 (local model); provider-swappable; production
  cost controlled and partly shifted to users via BYOK; clean alignment with the
  existing ports/adapters architecture.
- Negative: small overhead of maintaining the port + adapters; local model output
  differs from production Claude, so final prompt/quality tuning must be validated
  on the real model before release (use the Agent SDK credit or a small API spend
  for that).
- Revisit when: choosing the exact production model mix (cheap-vs-premium split),
  or if Anthropic's subscription/credit terms change.
EOF
echo "ADR-0002 created"
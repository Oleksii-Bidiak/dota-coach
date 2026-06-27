# DotaCoach — repo scaffold (Claude Code config)

Honest, post-match AI coaching for Dota 2. This bundle is the **Claude Code
configuration + planning docs** to drop into the repo root. It does not contain
app code yet — it's the rails Phase 0 builds on.

## What's inside

```
CLAUDE.md                 Always-loaded project memory (lean). Fair-play invariant + Karpathy baseline + commands + repo map + docs-as-SSOT + workflow.
AGENTS.md                 Cross-tool pointer; symlink to CLAUDE.md.
README.md                 This file.
.mcp.json                 Project MCP servers (OpenDota).
.gitignore                Secrets, replays, personal Claude overrides.
docs/
  ARCHITECTURE.md         Stack, portability seams (web→desktop/mobile), SEO, monorepo orchestrator, LLM port, fair-play boundary.
  ROADMAP.md              Phase-gated build plan (vertical slices).
  WORKFLOW.md             Solo / develop-only workflow, commits, quality gates, releases.
  adr/                    Decision log (append-only) + TEMPLATE.md
    0001 record-architecture-decisions
    0002 llm-provider-abstraction (dev local/free, prod API+BYOK, Max for interactive prompt R&D, local model = Qwen3.5-9B)
    0003 launch-wedge-grinder-first
    0004 valid-advice-grounding-and-eval (what counts as valid advice + quality metrics)
    0005 benchmark-sourcing-and-analysis-stack (vendor aggregates first; stats+rules→boosting→LLM; GA optional)
  specs/                  Feature specs (acceptance criteria) + TEMPLATE.md
    0001 first-coach-report (link → import → report)
  business/
    GO-TO-MARKET.md       Market, ICP/lifecycle funnel, monetization, unit economics, channels, metrics, risks.
packages/core/CLAUDE.md   Subdirectory rule (loads reliably even on file creation).
.claude/
  settings.json           Permissions (allow/ask/deny) + hooks wiring.
  rules/                   fair-play (always on), documentation (SSOT, always on),
                           code-quality, core-portability, frontend, api, dota-data (path-scoped).
  skills/                  coach-report, stratz-graphql, dota-domain, draft-trainer, write-spec.
  agents/                  fair-play-reviewer, code-reviewer, docs-sync-reviewer,
                           stratz-schema-explorer, replay-analyst.
  hooks/                   fair-play-guard, protect-secrets, format, test-gate, docs-reminder.
```

Read order for a new session: `CLAUDE.md` → `docs/ARCHITECTURE.md` →
`docs/ROADMAP.md` → `docs/adr/` (0001–0005) → `docs/specs/0001` →
`docs/business/GO-TO-MARKET.md`.

## Install

1. Copy this tree into your repo root.
2. `ln -sf CLAUDE.md AGENTS.md`
3. Install the upstream Karpathy behavioural plugin (recommended):
   `/plugin install andrej-karpathy-skills` (source: `forrestchang/andrej-karpathy-skills`, MIT).
4. Ensure `jq` is installed (hooks use it): `brew install jq` / `apt install jq`.
5. Set env: `STRATZ_API_TOKEN`, `OPENDOTA_API_KEY` in `.env` (gitignored).

## Verify

Inside a Claude Code session at the repo root:
- `/context` — confirm CLAUDE.md + always-on rules are loaded and small.
- `/memory` — confirm which rules are active (path-scoped ones load when you open
  a matching file).
- `/hooks` — confirm the five hooks are registered (fair-play-guard,
  protect-secrets, format, test-gate, docs-reminder).

## Design principles baked in
- **Fair play is an architectural invariant**, enforced three ways: always-on
  rule, a PreToolUse guard hook, and a review subagent.
- **Context economy:** lean CLAUDE.md, progressive-disclosure skills, secrets and
  `.dem` replays denied from reads, noisy schema/replay work pushed to subagents.
- **Portability seams from day 1** so desktop/mobile are additive, not rewrites.
- **Don't reinvent:** last-hit trainers already exist (Training Polygon etc.);
  differentiate on the coaching loop, not basic drills.

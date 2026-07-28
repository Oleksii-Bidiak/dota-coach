# 0013. Replay acquisition — reconnaissance before any parser

- **Status:** allocated — reconnaissance not yet done
- **Date:** reserved 2026-07-28
- **Deciders:** Oleksii

> **Number reserved 2026-07-28.** Founder asked for reconnaissance, explicitly
> not for building. Write this from `docs/adr/TEMPLATE.md` in wave 2.

## Why reconnaissance, and why now

`docs/ARCHITECTURE.md` and `docs/ROADMAP.md` both gate the Go/manta parser on
"only if we need data beyond STRATZ", and ADR-0012 just established that we are
not yet reading what STRATZ already gives us. So the parser is not the answer to
the OpenDota finding — it addresses a different rung: OpenDota blocked 18 tier-2
rows, the parser addresses the 12 tier-3 rows, and per
`.claude/rules/analysis-quality.md` tier-3 is what finally licenses a
prescription rather than an observation. That is the product's stated
differentiation (SKILL-CATALOG proposal 4, the founder's WK case).

The reason to scout now rather than at Phase 2 is that **acquisition, not
parsing, is the unknown**, and it carries a hard external clock.

## What the reconnaissance must establish

The repo records **nothing** about where a `.dem` comes from. Searched and
absent: replay salts, the Steam WebAPI call that yields them, replay URL
construction, retention window, decompression, storage cost, who downloads.
What exists is only the destination: `.gitignore` ignores `data/replays/` and
`*.dem`, `.claude/settings.json` denies reading them, and SPEC-0004 lists
`.dem` collection as a non-goal.

Questions, in the order that can kill the idea fastest:

1. **How long does a replay live?** The OpenDota probe is suggestive:
   `has_gcdata` was true on a fresh pro match and false on our July one. If
   Valve retires replays after roughly two weeks, a parser is not an on-demand
   feature — it is a **standing capture job**, and the 2398-match corpus can
   never be parsed retroactively. That also means no tier-3 detector could be
   validated against the twelve frozen eval cases, which conflicts with ADR-0004
   measuring quality through exactly that golden set.
2. **How is a salt obtained, and at what quota cost**, per match.
3. **Storage.** A `.dem` is tens of megabytes; the corpus is thousands of
   matches.
4. **Whose machine parses** — server-side (we store replays, and replays contain
   ten players' data, so `docs/PRIVACY.md` and the export/erasure manifests are
   implicated) or the user's own client.

## What is already settled and must not be re-litigated

- **Fair play: reading a `.dem` post-match is Green**, first bullet of the Green
  list in `.claude/rules/fair-play.md`. Red covers _modifying_ game files, not
  reading a replay. The one gate a parser trips is Amber — "new native modules"
  → route to the `fair-play-reviewer` subagent before merging. Procedural, not
  substantive.
- **Building it implies a build-system migration**: `docs/ARCHITECTURE.md`
  names the parser as the trigger to move Turborepo → Nx.
- **Freeze-frames are the honest interim** for 🔴 rows and do not wait for the
  parser (SPEC-0021).

The output of this ADR is a decision about whether and when to build, with the
acquisition constraints priced. It is not a licence to start.

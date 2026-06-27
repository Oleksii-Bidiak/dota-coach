---
description: Clean, reusable code conventions for all source. Loads when working in app/package/service source files.
globs: "{apps,packages,services}/**/*.{ts,tsx}"
---

# Clean & reusable code

Extends the "Simplicity First" / "Surgical Changes" baseline in CLAUDE.md with
concrete standards. The goal is code a solo founder can still understand in six
months and reuse across web/desktop/mobile.

## Clean
- **Small, single-purpose functions.** If a function needs a comment to explain
  "what", split it. Comments explain **why**, never **what**.
- **Names carry meaning.** `secureRangedCreepUnderTower` over `handle`. No
  abbreviations that aren't domain-standard (GPM, MMR are fine).
- **No `any`.** Type the boundaries; let inference do the rest inside. Validate
  external data (vendor APIs, requests) with zod at the edge.
- **Errors are typed and handled at the edge.** Never swallow; never throw raw
  vendor errors upward. Use the API error envelope.
- **No dead code.** Remove imports/vars/functions YOUR change orphaned. Don't
  touch unrelated dead code (that's a separate, asked-for task).
- **Pure where possible.** Especially in `packages/core` — deterministic,
  side-effect-free, trivially testable.

## Reusable
- **Rule of three for abstraction.** Don't abstract on the first use. Extract a
  shared helper only when the third real duplication appears — premature
  abstraction is worse than duplication (Simplicity First).
- **Logic lives in `packages/core`; UI in `packages/ui`.** Apps compose; they
  don't re-implement. If two apps need the same logic, it belongs in a package.
- **Ports & adapters.** Depend on interfaces defined in `core`, not on concrete
  vendors. Swapping STRATZ → a local parser later must not ripple.
- **One responsibility per module.** A file that does fetching + mapping +
  formatting should be three.

## Definition of done (per change)
1. Matches its spec in `docs/specs/` (see the documentation rule).
2. `pnpm lint && pnpm typecheck && pnpm test` green.
3. Reviewed by the `code-reviewer` subagent for an non-trivial change.
4. Public functions/types have TSDoc; behaviour change reflected in docs.

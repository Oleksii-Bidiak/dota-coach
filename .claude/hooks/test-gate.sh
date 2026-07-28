#!/usr/bin/env bash
# test-gate.sh — Stop hook
# When Claude tries to finish a turn, run the test suite. If it fails, exit 2 so
# Claude keeps working until tests pass. The stop_hook_active guard prevents an
# infinite loop (don't re-trigger if we're already inside a stop-hook pass).
# Requires: jq.

set -euo pipefail
INPUT="$(cat)"

ACTIVE="$(printf '%s' "$INPUT" | jq -r '.stop_hook_active // false')"
[ "$ACTIVE" = "true" ] && exit 0

# Only gate if there are staged/unstaged changes to source — skip on read-only turns.
if git diff --quiet && git diff --cached --quiet; then
  exit 0
fi

# Scoped to the project dir, not a fixed /tmp path: parallel worktrees each run
# this hook, and a shared log means the failure tail you are shown can be the
# OTHER tree's run.
LOG="${CLAUDE_PROJECT_DIR:-.}/.turbo/test-gate.log"
mkdir -p "$(dirname "$LOG")"

# --silent must precede the script name: after it, pnpm forwards the flag to
# turbo, which rejects it and dumps usage instead of running tests.
if ! pnpm --silent test >"$LOG" 2>&1; then
  echo "Tests are failing. Fix them before finishing. See the tail below:" >&2
  tail -n 30 "$LOG" >&2
  exit 2
fi

exit 0

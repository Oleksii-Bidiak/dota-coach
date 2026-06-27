#!/usr/bin/env bash
# format.sh — PostToolUse (Edit|Write)
# Auto-formats only the file that was just touched. Keeps diffs clean and
# prevents CI lint failures. Non-blocking: never fails the turn.
# Note: formatting hooks can burn context if noisy — this one stays quiet
# (suppressOutput) and touches a single file.

set -euo pipefail
INPUT="$(cat)"
FILE_PATH="$(printf '%s' "$INPUT" | jq -r '.tool_input.file_path // empty')"

[ -z "$FILE_PATH" ] && exit 0
[ -f "$FILE_PATH" ] || exit 0

case "$FILE_PATH" in
  *.ts|*.tsx|*.js|*.jsx|*.json|*.css|*.md)
    npx prettier --write "$FILE_PATH" >/dev/null 2>&1 || true
    ;;
esac

# Keep this off the main context window.
echo '{"suppressOutput": true}'
exit 0

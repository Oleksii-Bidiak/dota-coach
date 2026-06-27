#!/usr/bin/env bash
# protect-secrets.sh — PreToolUse (Edit|Write)
# Blocks writing obvious hardcoded secrets into source files. Exit 2 = block,
# stderr is fed back to Claude so it can fix the approach (e.g. use env vars).
# Requires: jq.

set -euo pipefail
INPUT="$(cat)"
CONTENT="$(printf '%s' "$INPUT" | jq -r '.tool_input.content // .tool_input.new_string // empty')"
FILE_PATH="$(printf '%s' "$INPUT" | jq -r '.tool_input.file_path // empty')"

# Allow .env.example and test fixtures to contain placeholder-looking values.
case "$FILE_PATH" in
  *.example|*.sample|*/fixtures/*|*/__mocks__/*) exit 0 ;;
esac

patterns=(
  'STRATZ_API_TOKEN[[:space:]]*=[[:space:]]*["'"'"'][A-Za-z0-9._-]{16,}'
  '(api[_-]?key|secret|token|password)[[:space:]]*[:=][[:space:]]*["'"'"'][^"'"'"']{16,}'
  'eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}'        # JWT-shaped
  'AKIA[0-9A-Z]{16}'                                  # AWS access key id
)

for p in "${patterns[@]}"; do
  if printf '%s' "$CONTENT" | grep -qiE "$p"; then
    echo "BLOCKED by protect-secrets: '$FILE_PATH' appears to contain a hardcoded secret. Use environment variables (loaded via apps/api config) and add the key to .env (gitignored) instead." >&2
    exit 2
  fi
done

exit 0

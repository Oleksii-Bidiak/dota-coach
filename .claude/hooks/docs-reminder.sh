#!/usr/bin/env bash
# docs-reminder.sh — Stop hook (soft, non-blocking)
# If source changed but no CONTRACT did, remind that contracts and code move
# together. Contracts are CLAUDE.md, .claude/rules/, docs/ARCHITECTURE.md,
# docs/PRODUCT.md, docs/specs/, docs/adr/ — NOT docs/ at large, and never
# docs/archive/ (historical) or docs/generated/ (computed).
# Never blocks (exit 0) — a nudge, not a gate.

set -euo pipefail

changed="$(git diff --name-only 2>/dev/null; git diff --cached --name-only 2>/dev/null)"
[ -z "$changed" ] && exit 0

if printf '%s\n' "$changed" | grep -qE '^(apps|packages|services)/'; then
  if ! printf '%s\n' "$changed" | grep -qE '^(CLAUDE\.md|\.claude/rules/|docs/(ARCHITECTURE|PRODUCT)\.md|docs/specs/|docs/adr/)'; then
    printf '%s' '{"systemMessage":"Contract reminder: source changed but no contract did. If a data shape, endpoint or user-visible output changed, update its spec/ADR/rule in this commit. If nothing outside your change reads the output, no document is owed — say so in the commit message.","suppressOutput":true}'
    exit 0
  fi
fi

exit 0

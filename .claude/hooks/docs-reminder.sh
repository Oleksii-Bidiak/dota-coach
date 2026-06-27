#!/usr/bin/env bash
# docs-reminder.sh — Stop hook (soft, non-blocking)
# If source under apps/ packages/ services/ changed but nothing under docs/ did,
# remind the founder to keep docs as the single source of truth. Never blocks
# (exit 0) — a solo dev shouldn't be trapped; this is a nudge, not a gate.

set -euo pipefail

changed="$(git diff --name-only 2>/dev/null; git diff --cached --name-only 2>/dev/null)"
[ -z "$changed" ] && exit 0

if printf '%s\n' "$changed" | grep -qE '^(apps|packages|services)/'; then
  if ! printf '%s\n' "$changed" | grep -qE '^docs/'; then
    printf '%s' '{"systemMessage":"Docs reminder: source changed but nothing under docs/. If behaviour or a contract changed, update the spec/ADR in this commit — docs are the single source of truth.","suppressOutput":true}'
    exit 0
  fi
fi

exit 0

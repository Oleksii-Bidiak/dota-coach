#!/usr/bin/env bash
# fair-play-guard.sh — PreToolUse (Edit|Write)
# Deterministic backstop for the fair-play invariant. It cannot judge intent,
# but it flags the concrete patterns that almost always mean "crossing the line"
# and asks the user to confirm before the write proceeds.
#
# Reads the hook JSON from stdin. Emits a PreToolUse decision on stdout.
# Requires: jq.

set -euo pipefail
INPUT="$(cat)"

FILE_PATH="$(printf '%s' "$INPUT" | jq -r '.tool_input.file_path // empty')"
CONTENT="$(printf '%s' "$INPUT" | jq -r '.tool_input.content // .tool_input.new_string // empty')"

reasons=()

# 1) Writing into a Dota game / GSI config directory from app code.
if printf '%s' "$FILE_PATH" | grep -qiE 'dota 2 beta|gamestate_integration|steamapps/common/dota'; then
  reasons+=("target path looks like a Dota 2 game/config directory")
fi

# 2) Risky capabilities: memory reading, process injection, input automation.
if printf '%s' "$CONTENT" | grep -qiE 'ReadProcessMemory|WriteProcessMemory|OpenProcess|VirtualAllocEx|CreateRemoteThread|ptrace|/proc/[0-9]+/mem'; then
  reasons+=("memory read/inject API referenced")
fi
if printf '%s' "$CONTENT" | grep -qiE '\b(robotjs|nut-js|@nut-tree|pyautogui|pynput|SendInput|keybd_event|mouse_event|xdotool)\b'; then
  reasons+=("input-automation library referenced")
fi

if [ ${#reasons[@]} -gt 0 ]; then
  why="FAIR PLAY GUARD: $(IFS='; '; echo "${reasons[*]}"). This may violate the no-in-match-advantage / no-automation invariant. Confirm this is post-match or custom-game only and not live assistance."
  jq -n --arg why "$why" '{
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "ask",
      permissionDecisionReason: $why
    }
  }'
  exit 0
fi

exit 0

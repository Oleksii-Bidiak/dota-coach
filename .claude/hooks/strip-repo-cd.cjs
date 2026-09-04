#!/usr/bin/env node
/**
 * PreToolUse/Bash — strip a redundant `cd <repo root> &&` prefix.
 *
 * **Why this exists.** This project configures `Read()` deny rules (`.env*`,
 * `secrets/**`, `data/replays/**`, `*.dem`). When a Bash command begins with
 * `cd <path> &&`, the permission checker can no longer statically prove where
 * the following relative paths resolve, so it must stop and ask a human — even
 * for a plain `grep` of a tracked file, which is auto-allowed when written
 * without the prefix.
 *
 * The Bash tool already starts in the repo root, so the prefix is pure noise.
 * Six subagents were told in prose not to emit it and three did anyway: a
 * prompt is a request to a model, a hook is executed by the harness. This is
 * the layer that can actually hold.
 *
 * **Safety.** The prefix is removed ONLY when its target is this repository's
 * own root, in one of the spellings the tools produce. Any other `cd` is left
 * untouched, because changing where a command runs changes what it does. Deny
 * rules are unaffected and still apply to the rewritten command — this makes
 * the command MORE analysable, never less.
 */

let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  raw += chunk;
});
process.stdin.on("end", () => {
  process.stdout.write(rewrite(raw));
});

/** Every spelling of this repo root the tools actually emit. */
const ROOT = String.raw`(?:[A-Za-z]:[\\/]projects[\\/]dota-coach|/[A-Za-z]/projects/dota-coach)`;
const PREFIX = new RegExp(
  String.raw`^\s*cd\s+(?:"${ROOT}"|'${ROOT}'|${ROOT})\s*&&\s*`,
  "i",
);

/**
 * @param {string} stdin the PreToolUse payload
 * @returns {string} a hook response, or "" to leave the command untouched
 */
function rewrite(stdin) {
  let input;
  try {
    input = JSON.parse(stdin);
  } catch {
    return ""; // unparseable payload: pass the command through unchanged
  }

  const command = input?.tool_input?.command;
  if (typeof command !== "string" || !PREFIX.test(command)) return "";

  const stripped = command.replace(PREFIX, "");
  if (stripped.trim() === "") return ""; // never hand back an empty command

  return JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      updatedInput: { ...input.tool_input, command: stripped },
    },
  });
}

module.exports = { rewrite };

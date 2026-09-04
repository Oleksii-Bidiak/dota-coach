#!/usr/bin/env node
/**
 * Self-test for `strip-repo-cd.cjs`. Run: `node .claude/hooks/strip-repo-cd.test.js`
 *
 * A hook that silently does nothing is worse than no hook, and a hook that
 * rewrites a Bash command WRONGLY is worse still — so the rewrite is proved
 * here before it is wired into settings.json. The negative cases matter more
 * than the positive ones: this must never touch a `cd` that goes anywhere
 * except this repository's own root.
 */

const { rewrite } = require("./strip-repo-cd.cjs");

const payload = (command) =>
  JSON.stringify({ tool_name: "Bash", tool_input: { command } });

/** @type {[string, string, boolean][]} name, command, should it be rewritten */
const CASES = [
  // Rewritten — every spelling the tools actually emit.
  [
    "double-quoted (the one that just prompted)",
    'cd "D:/projects/dota-coach" && grep -n "Phase 7" .planning/ROADMAP.md',
    true,
  ],
  ["bare, forward slashes", "cd D:/projects/dota-coach && ls apps", true],
  ["backslashes", "cd D:\\projects\\dota-coach && cat package.json", true],
  ["single-quoted", "cd 'D:/projects/dota-coach' && pnpm test", true],
  ["MSYS /d/ form", "cd /d/projects/dota-coach && git status", true],
  ["lowercase drive", "cd d:/projects/dota-coach && ls", true],

  // Left alone — anything that would change WHERE a command runs.
  ["no prefix at all", "grep -n foo apps/api/src/app.ts", false],
  ["someone else's cd", "cd /tmp && rm -rf junk", false],
  [
    "a subdirectory of this repo",
    "cd D:/projects/dota-coach/apps && ls",
    false,
  ],
  ["a different repo", "cd D:/projects/other-repo && ls", false],
  [
    "a sibling whose name starts the same",
    "cd D:/projects/dota-coach-old && ls",
    false,
  ],
  ["bare cd with no command after it", "cd D:/projects/dota-coach", false],
  ["cd not at the start", "ls && cd D:/projects/dota-coach && ls", false],
];

let passed = 0;
const failures = [];

for (const [name, command, shouldRewrite] of CASES) {
  const out = rewrite(payload(command));
  const didRewrite = out !== "";
  if (didRewrite !== shouldRewrite) {
    failures.push(
      `${name}: expected ${shouldRewrite ? "rewrite" : "no change"}, got the opposite`,
    );
    continue;
  }
  if (didRewrite) {
    const next = JSON.parse(out).hookSpecificOutput.updatedInput.command;
    if (/^\s*cd\s/i.test(next)) {
      failures.push(`${name}: prefix survived the rewrite → ${next}`);
      continue;
    }
    console.log(`  ok   ${name.padEnd(42)} → ${next}`);
  } else {
    console.log(`  ok   ${name.padEnd(42)} → (unchanged)`);
  }
  passed++;
}

// Malformed input must never crash the hook or blank a command.
for (const [name, stdin] of [
  ["unparseable stdin", "not json"],
  ["no command field", JSON.stringify({ tool_input: {} })],
  ["empty after stripping", payload("cd D:/projects/dota-coach && ")],
]) {
  if (rewrite(stdin) !== "")
    failures.push(`${name}: should have returned "" (no change)`);
  else {
    console.log(`  ok   ${name.padEnd(42)} → (unchanged)`);
    passed++;
  }
}

console.log("");
if (failures.length > 0) {
  console.error(`FAILED — ${failures.length} case(s):`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`PASSED — all ${passed} cases`);

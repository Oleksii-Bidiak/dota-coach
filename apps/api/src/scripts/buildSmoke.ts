import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * ```
 * pnpm build:smoke
 * ```
 *
 * Starts the BUILT bundle and asks it for `/api/health`. **0 vendor calls.**
 *
 * **Why a command and not a unit test.** `pnpm build` was green for weeks while
 * `node dist/server.js` exited 1 at module resolution, because building a
 * bundle never runs it — the same shape as `pnpm test:e2e`, which turbo reports
 * green while executing nothing. This repo has now been bitten twice by a
 * command whose success meant less than it looked like, so the fix for the
 * instance ships with the check for the class: a build is not done until the
 * thing it produced answers a request.
 *
 * It runs on `API_PORT` from the environment like the server it starts, so a
 * dev server already holding the port is a real conflict and is reported as
 * one, not worked around.
 */
const here = dirname(fileURLToPath(import.meta.url));
const apiRoot = join(here, "../..");
const bundle = join(apiRoot, "dist/server.js");

if (!existsSync(bundle)) {
  console.error(`${bundle} is missing — run \`pnpm build\` first.`);
  process.exit(1);
}

const port = process.env.API_PORT ?? "3001";
const child = spawn(process.execPath, [bundle], {
  cwd: apiRoot,
  stdio: ["ignore", "pipe", "pipe"],
});

let output = "";
child.stdout.setEncoding("utf8");
child.stderr.setEncoding("utf8");
child.stdout.on("data", (chunk: string) => (output += chunk));
child.stderr.on("data", (chunk: string) => (output += chunk));

/** Exit code and log, whichever arrives — a crash must not hang the check. */
let exited: number | null = null;
child.on("exit", (code) => (exited = code ?? 1));

const deadline = Date.now() + 30_000;
let served = false;
while (Date.now() < deadline && exited === null && !served) {
  await new Promise((resolve) => setTimeout(resolve, 500));
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/health`);
    if (response.ok) served = true;
  } catch {
    // Not listening yet. The deadline, not this catch, decides failure.
  }
}

child.kill();

if (served) {
  console.log(`build smoke OK — dist/server.js answered /api/health on ${port}`);
  process.exit(0);
}
console.error(
  exited === null
    ? `dist/server.js never answered /api/health on port ${port} within 30s`
    : `dist/server.js exited ${exited} before serving`,
);
console.error(output.trim().slice(0, 2000));
process.exit(1);

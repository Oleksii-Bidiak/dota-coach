/**
 * eval/dumpCase.ts — operator helper for authoring cases: prints the exact
 * template-path report a frozen case produces (locale uk, no LLM), so
 * knownIssues / expect blocks / the case .md are grounded in real output
 * instead of memory. 0 vendor calls — frozen files only.
 *
 * Usage: pnpm --filter @dotacoach/eval exec tsx dumpCase.ts <matchId...>
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { bracketPairUp } from "@dotacoach/core";
import { mapStratzHeroBenchmark, mapStratzMatch } from "@dotacoach/dota-client";

import { composeReport } from "../apps/api/src/services/reportService";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(HERE, "cases", "data");

const ids = process.argv.slice(2).filter((arg) => arg !== "--");
for (const id of ids) {
  const caseFile = JSON.parse(
    readFileSync(join(HERE, "cases", `${id}.case.json`), "utf8"),
  ) as { steamAccountId: number };
  const raw = JSON.parse(readFileSync(join(DATA_DIR, `${id}.json`), "utf8"));
  const match = mapStratzMatch(raw);
  const player = match.players.find(
    (p) => p.steamAccountId === caseFile.steamAccountId,
  );
  if (player === undefined || match.bracket === undefined) {
    console.log(`${id}: player/bracket unresolved`);
    continue;
  }
  const readBench = (suffix: string) => {
    try {
      return JSON.parse(
        readFileSync(join(DATA_DIR, `${id}.benchmark${suffix}.json`), "utf8"),
      );
    } catch {
      return undefined;
    }
  };
  const own = readBench("");
  const higherPair = bracketPairUp(match.bracket);
  const higherRaw = higherPair === undefined ? undefined : readBench("-higher");
  const benchmark =
    own === undefined
      ? undefined
      : mapStratzHeroBenchmark(own, player.heroId, match.bracket, player.role);
  const higherBenchmark =
    higherRaw === undefined || higherPair === undefined
      ? undefined
      : mapStratzHeroBenchmark(
          higherRaw,
          player.heroId,
          higherPair,
          player.role,
        );

  const violations: string[] = [];
  const report = await composeReport({
    match,
    steamAccountId: caseFile.steamAccountId,
    benchmark,
    higherBenchmark,
    locale: "uk",
    onLessonGateViolations: (v) => violations.push(...v.map((x) => x.detail)),
  });
  console.log(`\n===== ${id} =====`);
  console.log(
    `hero=${player.heroId} role=${report.role} bracket=${report.bracket} won=${player.won} K/D/A=${player.kills}/${player.deaths}/${player.assists} imp=${player.imp}`,
  );
  console.log(`narrative: ${report.narrative}`);
  for (const i of report.insights) {
    console.log(
      `- [${i.severity}/${i.kind}] ${i.id}: ${i.title} | ${i.evidence}`,
    );
    if (i.lesson)
      console.log(
        `    why: ${i.lesson.why}\n    action: ${i.lesson.action} (${i.lesson.source})`,
      );
  }
  console.log(`focus: ${JSON.stringify(report.focus ?? null)}`);
  if (violations.length > 0) console.log(`GATE: ${violations.join("; ")}`);
}

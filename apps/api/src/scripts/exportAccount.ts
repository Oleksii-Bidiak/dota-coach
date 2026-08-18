import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";
import { exportAccount } from "../services/accountExport";

/**
 * ```
 * pnpm gdpr:export -- --account <steam32> [--out <dir>]
 * ```
 *
 * Right to portability (SPEC-0013). Operator-run for the same reason erasure
 * was (ADR-0009): a wrong disclosure is worse than a wrong deletion — a
 * deletion is visible, bounded and restorable from a backup, while a
 * disclosure is invisible to its victim and permanent.
 *
 * Writes a directory, not a zip: no archive dependency, and an operator can
 * read what they are about to send someone.
 */
const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    account: { type: "string" },
    out: { type: "string" },
  },
});

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const steamAccountId = Number(values.account);
if (!Number.isInteger(steamAccountId) || steamAccountId <= 0) {
  fail("Usage: pnpm gdpr:export -- --account <steam32> [--out <dir>]");
}

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  fail("DATABASE_URL is not set — there is nothing to export from");
}

const outDir = resolve(values.out ?? `exports/${steamAccountId}`);
const db = createDb(env.DATABASE_URL!);
try {
  const document = await exportAccount(db, steamAccountId);
  mkdirSync(outDir, { recursive: true });

  const write = (name: string, value: unknown): void => {
    writeFileSync(join(outDir, name), `${JSON.stringify(value, null, 2)}\n`);
  };
  write("manifest.json", {
    steamAccountId: document.steamAccountId,
    generatedAt: document.generatedAt,
    sections: document.sections,
  });
  write("history.json", document.data.history);
  write("reports.json", document.data.reports);
  write("rooms.json", document.data.rooms);
  write("room-reports.json", document.data.roomReports);
  write("events.json", document.data.events);
  write("matches.json", document.data.matches);
  write("corpus-labels.json", document.data.corpusLabels);
  write("ingest-runs.json", document.data.ingestRuns);
  write("sessions.json", document.data.sessions);

  writeFileSync(
    join(outDir, "README.md"),
    [
      `# Ваші дані з DotaCoach`,
      "",
      `Акаунт: ${document.steamAccountId}`,
      `Створено: ${document.generatedAt}`,
      "",
      "Формат — JSON: структурований, поширений, машиночитний.",
      "",
      "## Що в кожному файлі",
      "",
      ...document.sections.map(
        (section) =>
          `- \`${section.table}\` — ${section.rows} рядків. ${section.note}`,
      ),
      "",
      "## Чого тут немає",
      "",
      "- Токенів сесій і токенів-посилань кімнат — це діючі ключі доступу, а не запис про минуле.",
      "- Даних інших гравців із ваших матчів, окрім героя і сторони: вони не",
      "  просили передавати їх вам.",
      "- Брекетних середніх і лічильників запитів до вендорів — вони не про вас.",
      "",
      "Питання і видалення: див. `docs/PRIVACY.md`.",
      "",
    ].join("\n"),
  );

  console.log(
    [
      `account ${steamAccountId} exported to ${outDir}`,
      "",
      ...document.sections.map(
        (section) => `  ${section.table.padEnd(24)} ${section.rows}`,
      ),
      "",
      "  Read the manifest before sending this to anyone — it says what each",
      "  section contains and what was deliberately left out.",
    ].join("\n"),
  );
} finally {
  await db.$client.end();
}

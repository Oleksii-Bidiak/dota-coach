import { spawnSync } from "node:child_process";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  createOpenDotaClient,
  mapStratzPlayback,
} from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import {
  createHttpReplayDownloader,
  replayUrl,
} from "../corpus/replayDownload";
import { createDb } from "../db";
import { matchPlayback, matchReplayDerived } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * `pnpm probe:gold-entry` — is per-event gold on the wire after all?
 *
 * The question the founder refused to let go (2026-08-10): «GPM же якось
 * рахується; не вірю, що винагорода за конкретного кріпа ніде не записана».
 * He was right that the search had been too narrow. `value` on a DEATH entry
 * is measured NOT to be gold (1.1% agreement over 1,415 aligned events), and
 * that fact was being carried as if it answered the whole question — while
 * `units.go` already recorded the real shape: `gold_reason`/`xp_reason` are 0
 * on every death entry because **gold and XP travel as their own entry
 * types**.
 *
 * What this probe does: pick a match that has BOTH our parse and a captured
 * vendor playback, re-download its `.dem` (the acquisition CLI deletes a
 * replay after a successful parse — `deleted === parsed`), and run the
 * extended `--dump-combatlog`, which now censuses `DOTA_COMBATLOG_GOLD` by
 * reason code with the value spread per reason.
 *
 * Why the census answers it without decoding the reason enum (which is not in
 * manta's vendored protos, the npcId situation again): a creep bounty is a
 * small number with many distinct values, a hero kill is large and rarer, and
 * a passive tick is one constant repeated. The SHAPE of each reason's value
 * histogram names the candidate, and the vendor's own `csEvents` gold for the
 * same match is the referee.
 *
 * Cost: 1 OpenDota call for the salt (the match is already parsed vendor-side,
 * so no `POST /request` is needed) plus one ~56 MB transfer. The file is
 * deleted afterwards.
 */

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { match: { type: "string" } },
});

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const db = createDb(env.DATABASE_URL);

try {
  let matchId = Number(args.values.match ?? 0);
  if (!Number.isInteger(matchId) || matchId <= 0) {
    // Any match carrying both sources will do; the newest is the one whose
    // replay is furthest from the retention edge.
    const rows = await db
      .select({ matchId: matchReplayDerived.matchId })
      .from(matchReplayDerived)
      .innerJoin(
        matchPlayback,
        eq(matchPlayback.matchId, matchReplayDerived.matchId),
      )
      .orderBy(matchReplayDerived.matchId);
    const candidate = rows[rows.length - 1];
    if (candidate === undefined) {
      console.error("no match carries both a parse and a captured playback");
      process.exit(1);
    }
    matchId = candidate.matchId;
    console.log(
      `${rows.length} matches carry both sources; using the newest: ${matchId}`,
    );
  }

  const opendota = createOpenDotaClient();
  const facts = await opendota.fetchReplayFacts(matchId);
  if (facts.salt === undefined || facts.cluster === undefined) {
    console.error(
      `match ${matchId}: no salt available — run \`pnpm replay:acquire\` first, then retry`,
    );
    process.exit(1);
  }

  const dest = join(tmpdir(), `gold-probe-${matchId}.dem`);
  console.log(`downloading ${matchId} (~56 MB, not budgeted — Valve's CDN)…`);
  const outcome = await createHttpReplayDownloader(fetch, {
    log: (message) => console.log(`  ${message}`),
  }).download(replayUrl(matchId, facts.salt, facts.cluster), dest);
  if (outcome === "expired") {
    console.error(`match ${matchId}: replay EXPIRED — pick a newer one`);
    process.exit(1);
  }

  try {
    // `go run`, not a built binary — Smart App Control refuses freshly built
    // ones on the operator machine (SPEC-0037, RUNBOOK §1c).
    // One command STRING rather than argv: with `shell: true` node warns that
    // an args array is concatenated unescaped, and the path is ours anyway.
    const dump = spawnSync(
      `go run ./cmd/replay-parser "${dest}" --dump-combatlog`,
      {
        cwd: join(
          dirname(fileURLToPath(import.meta.url)),
          "../../../../services/replay-parser",
        ),
        encoding: "utf8",
        maxBuffer: 64 << 20,
        // Windows resolves `go` through PATHEXT, which bare spawn does not do.
        shell: true,
      },
    );
    if (dump.error !== undefined) throw dump.error;
    if (dump.stderr !== "") console.error(dump.stderr);
    const gold = dump.stdout.slice(
      dump.stdout.indexOf("## DOTA_COMBATLOG_GOLD"),
    );
    console.log(`\n=== match ${matchId} ===\n`);
    console.log(gold === "" ? dump.stdout : gold.split("\n## ").slice(0, 1)[0]);

    // THE REFEREE. A census alone only says «a reason code with creep-shaped
    // values exists»; the vendor's own `csEvents` for this same match says
    // what the creep total actually IS. Two numbers settle it — how many
    // creep kills the ten players made, and what they were paid — and any
    // reason code that matches both is the creep bounty, with no enum decoded.
    const [row] = await db
      .select({ raw: matchPlayback.raw })
      .from(matchPlayback)
      .where(eq(matchPlayback.matchId, matchId));
    if (row === undefined) {
      console.log("no captured playback for this match — no referee");
    } else {
      const playback = mapStratzPlayback(row.raw);
      let events = 0;
      let goldSum = 0;
      let withoutGold = 0;
      for (const p of playback.players) {
        for (const event of p.csEvents ?? []) {
          events += 1;
          if (event.gold === undefined) withoutGold += 1;
          else goldSum += event.gold;
        }
      }
      console.log(
        `## the vendor's own csEvents for the same match (the referee)\n` +
          `  events: ${events} (${withoutGold} carry no gold)\n` +
          `  summed gold: ${goldSum}`,
      );

      // THE PER-EVENT JOIN. Totals could only ever say «suggestive» — 13+14
      // landed 1.2% off the count and 5.2% off the sum, and denies, neutrals,
      // couriers and buildings each move that either way. So the reason code
      // is named by matching individual payouts to individual creep kills, or
      // it is not named at all.
      const goldDump = spawnSync(
        `go run ./cmd/replay-parser "${dest}" --dump-gold`,
        {
          cwd: join(
            dirname(fileURLToPath(import.meta.url)),
            "../../../../services/replay-parser",
          ),
          encoding: "utf8",
          maxBuffer: 256 << 20,
          shell: true,
        },
      );
      if (goldDump.error !== undefined) throw goldDump.error;
      const payouts: {
        t: number;
        hero: string;
        value: number;
        reason: number;
      }[] = [];
      for (const line of goldDump.stdout.split("\n")) {
        if (line === "" || line.startsWith("#")) continue;
        const [t, hero, value, reason] = line.split("\t");
        if (reason === undefined) continue;
        payouts.push({
          t: Number(t),
          hero: hero!,
          value: Number(value),
          reason: Number(reason),
        });
      }

      const logHeroes = [...new Set(payouts.map((p) => p.hero))];
      console.log(
        `\n## GOLD recipients in the log (${logHeroes.length}): ${logHeroes.slice(0, 12).join(", ")}`,
      );

      // The recipient is deliberately NOT part of the key, and that is the
      // point rather than a shortcut.
      //
      // The log names heroes by Valve's unit key (`npc_dota_hero_*`) while the
      // vendor names them by id, and this repo has no committed translation —
      // writing one by hand is exactly the unverified table ADR-0015 bans. An
      // earlier attempt here DERIVED the pairing by clock coincidence and it
      // failed honestly: every hero mapped onto whichever name had the most
      // payouts, because unnormalised "hits" reward volume, not agreement.
      //
      // So the question is asked without identity: for each vendor csEvent,
      // does SOME payout of reason R exist within the tolerance carrying the
      // SAME amount? Identification does not need the recipient — if one
      // reason code reproduces the vendor's per-event gold at near-100%, that
      // code is the creep bounty, and the recipient can be resolved later by
      // the parser's own `heroIDByName` (creeps.go), which reads the pairing
      // off the replay's entity classes instead of guessing it.
      const vendorEvents = playback.players.flatMap((p) =>
        (p.csEvents ?? [])
          .filter((e) => e.gold !== undefined)
          .map((e) => ({ t: e.timeSeconds, gold: e.gold! })),
      );
      const byReason = new Map<number, typeof payouts>();
      for (const payout of payouts) {
        const bucket = byReason.get(payout.reason) ?? [];
        bucket.push(payout);
        byReason.set(payout.reason, bucket);
      }

      // Tolerance is swept rather than picked, so «±1 s» cannot be a number
      // chosen after seeing which one flattered the answer (the §F precedent:
      // its time ceiling was moved 5 s → 1 s and the result was printed both
      // ways).
      // FIRST the clock, then the join. SPEC-0037 §E measured that the two
      // sources do not share a zero — STRATZ's first sample is at −89 s (the
      // pre-horn strategy window) while ours starts at the horn — and §F gave
      // up on clock-keyed joining for exactly this reason, aligning by ORDER
      // instead. So a failed (time, value) join proves nothing until the
      // offset has been looked for. Swept, not assumed.
      const bounty = byReason.get(13) ?? [];
      const offsets: { offset: number; exact: number }[] = [];
      for (let offset = -150; offset <= 150; offset += 1) {
        let exact = 0;
        for (const event of vendorEvents) {
          const target = event.t + offset;
          if (
            bounty.some(
              (p) => Math.abs(p.t - target) <= 0.5 && p.value === event.gold,
            )
          ) {
            exact += 1;
          }
        }
        offsets.push({ offset, exact });
      }
      const bestOffsets = [...offsets]
        .sort((a, b) => b.exact - a.exact)
        .slice(0, 3);
      console.log(
        `\n## clock offset sweep (reason=13, ±0.5 s, exact amount), best three:\n` +
          bestOffsets
            .map(
              (o) =>
                `  offset ${o.offset >= 0 ? "+" : ""}${o.offset}s: ${o.exact}/${vendorEvents.length} (${((o.exact / vendorEvents.length) * 100).toFixed(1)}%)`,
            )
            .join("\n"),
      );

      console.log(
        `\n## per-event join, recipient-blind: does reason R reproduce the vendor's gold?`,
      );
      for (const tolerance of [0.5, 1, 2]) {
        const rows = [...byReason.entries()]
          .map(([reason, bucket]) => {
            let sameAmount = 0;
            let anyAmount = 0;
            for (const event of vendorEvents) {
              const near = bucket.filter(
                (p) => Math.abs(p.t - event.t) <= tolerance,
              );
              if (near.length === 0) continue;
              anyAmount += 1;
              if (near.some((p) => p.value === event.gold)) sameAmount += 1;
            }
            return { reason, sameAmount, anyAmount };
          })
          .filter((r) => r.anyAmount > 0)
          .sort((a, b) => b.sameAmount - a.sameAmount)
          .slice(0, 4)
          .map(
            (r) =>
              `reason=${r.reason} ${r.sameAmount}/${vendorEvents.length} exact (${((r.sameAmount / vendorEvents.length) * 100).toFixed(1)}%, ${r.anyAmount} in window)`,
          );
        console.log(`  ±${tolerance}s: ${rows.join("; ")}`);
      }
    }
  } finally {
    // The disk budget guards the corpus, not this probe — clean up regardless.
    await rm(dest, { force: true });
  }
} finally {
  await db.$client.end();
}

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { ATTEMPTED_STREAMS } from "../corpus/streamManifest";

/**
 * CR-01's pin (01.3 gap closure — the SC5 verification gap, `01.3-REVIEW.md`
 * CR-01, `01.3-VERIFICATION.md`'s failed SC5 gap).
 *
 * The storage decomposition (migrations 0017-0019, `postgresReplayStore.ts`'s
 * `residueOf()`) moved every registered stream out of `match_replay_derived
 * .raw` into its own jsonb column. Six call sites across five scripts
 * (`deathStateProbe.ts`, `rankAgreementProbe.ts`, `itemMatchupProbe.ts`,
 * `saveItemWindowProbe.ts` twice, `episodesProbe.ts`) still tested `raw` for
 * presence of a stream key with the pre-decomposition predicate —
 * `raw ? 'key'`, `raw ?| array[...]`, `raw ?& array[...]` — which silently
 * matches zero/near-zero rows for any match parsed by the current parser,
 * with no error. Fixed in this same commit, routed through the
 * `disableCrowdProbe.ts` pattern (`jsonb_exists(rawResidueColumn(), 'key')
 * OR derivedStreamColumn('key') IS NOT NULL`). This pin exists so a SEVENTH
 * instance cannot land unnoticed — six is exactly how this gap reached
 * phase close undisclosed.
 *
 * **The forbidden key list is DERIVED from `streamManifest.ts`'s
 * `ATTEMPTED_STREAMS`, never hardcoded** — a hardcoded copy goes stale the
 * moment a new stream is registered there, which is exactly the drift
 * `streamManifest.test.ts`'s own cross-file pin already guards against for
 * the manifest's other homes (`contract.json`, the Go struct). This is a
 * third: the READ side, over every script rather than one file.
 */

const here = dirname(fileURLToPath(import.meta.url));
/** This file lives in `apps/api/src/scripts/` itself — the directory it scans. */
const scriptsDir = here;

/**
 * Finds `raw <jsonb-operator> <operand>` — the exact shape of the bug,
 * whichever of the three jsonb containment operators it used, across one or
 * several lines (`[^\]]*` and `\s*` both cross newlines by design, since the
 * real occurrences wrapped their `array[...]` operand across lines).
 * Word-bounded so `rawColumn` / `rawResidueColumn()` (the fix's own
 * vocabulary) can never match: `\b` does not fire between two word
 * characters, so `rawC...` never satisfies `\braw\b`.
 */
const OPERATOR_PATTERN =
  /\braw\b\s*(\?\||\?&|\?)\s*(array\s*\[[^\]]*\]|'[^']*')/g;

const QUOTED_STRING = /'([^']*)'/g;

/** Every quoted string named by one `raw <op> <operand>` occurrence. */
function keysIn(matchText: string): string[] {
  return [...matchText.matchAll(QUOTED_STRING)].map((match) => match[1]!);
}

/**
 * The registered decomposed-stream keys a `raw <op> <operand>` occurrence in
 * `source` names, if any — the forbidden set is `ATTEMPTED_STREAMS` itself,
 * so a key that is legitimately NOT decomposed (`creepDeathsUnavailable`,
 * the residue marker that stays in `raw` on every shape) never trips this.
 */
function decomposedStreamHits(source: string): string[] {
  const forbidden = new Set<string>(ATTEMPTED_STREAMS);
  const hits: string[] = [];
  for (const match of source.matchAll(OPERATOR_PATTERN)) {
    for (const key of keysIn(match[0])) {
      if (forbidden.has(key)) hits.push(key);
    }
  }
  return hits;
}

function scriptFiles(): { file: string; source: string }[] {
  return readdirSync(scriptsDir)
    .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
    .map((file) => ({
      file,
      source: readFileSync(join(scriptsDir, file), "utf8"),
    }));
}

describe("no script tests `raw` for a decomposed stream key (CR-01 pin)", () => {
  it("finds no offending call site under apps/api/src/scripts/", () => {
    const offenders = scriptFiles().flatMap(({ file, source }) =>
      decomposedStreamHits(source).map(
        (key) => `${file}: tests \`raw\` for decomposed stream '${key}'`,
      ),
    );
    expect(offenders).toEqual([]);
  });

  it("is not vacuous — the manifest and the directory scan both produced real content", () => {
    // Anti-vacuity, `resourceSampleHasNoConsumer.test.ts`'s style: both
    // halves of the check above must be non-trivial, or a typo'd directory
    // or an empty manifest read would make the assertion pass for the wrong
    // reason rather than for having found nothing.
    expect(ATTEMPTED_STREAMS.length).toBeGreaterThan(20);
    expect(scriptFiles().length).toBeGreaterThan(20);
  });

  it("the detector fires on the exact pre-fix shapes (unit-level, no file I/O)", () => {
    // The three literal predicates CR-01 found, reproduced as strings — the
    // permanent record of the red this pin was watched to produce.
    // 01.3-GAP-SUMMARY.md quotes the live `vitest run` red output from the
    // same regression, reintroduced into a real file and reverted by hand
    // once during this fix's own verification.
    expect(decomposedStreamHits(`raw ? 'modifiers'`)).toEqual(["modifiers"]);
    expect(
      decomposedStreamHits(
        `raw ?| array['itemPurchases','itemUses','modifiers']`,
      ),
    ).toEqual(["itemPurchases", "itemUses", "modifiers"]);
    expect(
      decomposedStreamHits(`raw ?& array['itemPurchases','itemUses']`),
    ).toEqual(["itemPurchases", "itemUses"]);
    // A key OUTSIDE the manifest (a residue marker, never decomposed) must
    // NOT trip the pin — the predicate is about DECOMPOSED streams only.
    expect(decomposedStreamHits(`raw ? 'creepDeathsUnavailable'`)).toEqual([]);
    // The fix's own vocabulary must never false-positive.
    expect(
      decomposedStreamHits(
        `jsonb_exists(rawColumn, 'modifiers') OR derivedStreamColumn("modifiers")`,
      ),
    ).toEqual([]);
  });
});

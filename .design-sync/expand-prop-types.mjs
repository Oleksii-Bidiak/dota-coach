/**
 * Inline the types a component's props REFER to, so the uploaded contract is
 * self-contained.
 *
 * The converter resolves anonymous type literals but keeps a named interface
 * as its name: `entries: readonly HeroSelectRailEntry[]` ships with
 * `HeroSelectRailEntry` defined nowhere in the project. Measured 2026-09-10:
 * **15 of 39 components** reference at least one type they do not define, so a
 * design agent coding against those `.d.ts` files is guessing at the shape.
 *
 * This writes `cfg.dtsPropsFor` — the converter's own per-component override —
 * with those references expanded in place. `dtsPropsFor` is deliberately NOT
 * part of the grade contract (unlike `provider` / `storyImports` /
 * `extraEntries` / `overrides` / forks), so applying it re-emits declarations
 * without clearing a single verified preview grade.
 *
 * Regenerate whenever `packages/ui/src` changes shape:
 *   pnpm --filter @dotacoach/ui build
 *   node .design-sync/expand-prop-types.mjs
 * It reads the BUILT declarations, so it can never drift from the source
 * further than the last build did.
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const DIST = "packages/ui/dist";
const CONFIG = ".design-sync/config.json";
const COMPONENTS = "ds-bundle/components";

/** React and TS built-ins are never expanded — the agent already knows them. */
const KNOWN = new Set([
  "React",
  "ReactNode",
  "ReactElement",
  "JSX",
  "Partial",
  "Readonly",
  "Record",
  "Array",
  "Set",
  "Map",
  "Promise",
  "Exclude",
  "Omit",
  "Pick",
  "Row",
]);

/** Every `export interface X {…}` / `export type X = …;` across the built d.ts. */
function declarations() {
  const out = new Map();
  for (const file of readdirSync(DIST)) {
    if (!file.endsWith(".d.ts")) continue;
    const source = readFileSync(join(DIST, file), "utf8");
    for (const m of source.matchAll(
      /export interface (\w+) \{\n([\s\S]*?)\n\}/g,
    )) {
      out.set(m[1], { kind: "interface", body: m[2] });
    }
    for (const m of source.matchAll(/export type (\w+) = ([^;]+);/g)) {
      out.set(m[1], { kind: "alias", body: m[2].trim() });
    }
  }
  return out;
}

const DECLS = declarations();

/** PascalCase identifiers a type expression leans on. */
function referenced(text) {
  return [
    ...new Set([...text.matchAll(/\b([A-Z]\w+)\b/g)].map((m) => m[1])),
  ].filter((name) => !KNOWN.has(name) && DECLS.has(name));
}

/** An interface body → a one-line inline literal, comments stripped. */
function inlineOf(name, depth) {
  const decl = DECLS.get(name);
  if (!decl || depth > 3) return name;
  if (decl.kind === "alias") return expand(decl.body, depth + 1);
  const members = decl.body
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("/*") && !line.startsWith("*"))
    .map((line) => expand(line, depth + 1));
  return "{ " + members.join(" ") + " }";
}

function expand(text, depth) {
  let out = text;
  for (const name of referenced(text)) {
    out = out.replace(
      new RegExp("\\b" + name + "\\b", "g"),
      inlineOf(name, depth),
    );
  }
  return out;
}

const bodies = {};
for (const group of readdirSync(COMPONENTS)) {
  for (const name of readdirSync(join(COMPONENTS, group))) {
    const dts = join(COMPONENTS, group, name, `${name}.d.ts`);
    if (!existsSync(dts)) continue;
    const source = readFileSync(dts, "utf8");
    const props =
      /export interface \w+Props(?:<[^>]*>)? \{\n([\s\S]*?)\n\}/.exec(source);
    if (!props) continue;
    const expanded = props[1]
      .split("\n")
      .map((line) =>
        line.trim().startsWith("/*") || line.trim().startsWith("*")
          ? line
          : expand(line, 0),
      )
      .join("\n");
    if (expanded !== props[1]) bodies[name] = expanded;
  }
}

const cfg = JSON.parse(readFileSync(CONFIG, "utf8"));
cfg.dtsPropsFor = bodies;
writeFileSync(CONFIG, JSON.stringify(cfg, null, 2) + "\n");
console.log(`dtsPropsFor: ${Object.keys(bodies).length} component(s) expanded`);
console.log(Object.keys(bodies).join(", "));

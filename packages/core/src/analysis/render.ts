import type { Report } from "../domain/report";
import { analyzeMessages, type AnalyzeMessages } from "../i18n/analyze";
import { detectorMessages, type DetectorMessages } from "../i18n/detectors";
import { lessonMessages, type LessonMessages } from "../i18n/lessons";
import type { Locale } from "../i18n/locale";
import { progressMessages, type ProgressMessages } from "../i18n/progress";
import { storyMessages, type StoryMessages } from "../i18n/story";
import {
  MATCHUP_CARDS,
  matchupCardId,
  type MatchupCard,
} from "./lessons/matchupCards";
import { EPISODE_RULES } from "./lessons/episode-rules";

/**
 * Render refs (SPEC-0031 / ADR-0011): every user-visible template string a
 * report ships is described by a REF — the catalog key plus locale-neutral
 * args — produced by the same code path that renders it. Persistence stores
 * refs; display renders them through the CURRENT catalogs in the viewer's
 * locale. The safety invariant: rendering a ref in the generation locale is
 * byte-identical to the string the pipeline rendered at generation time
 * (asserted corpus-wide before the persistence switch).
 */

export type {
  CatalogId,
  InsightRenderRefs,
  RefArg,
  RenderArg,
  RenderRef,
} from "../domain/renderRef";
import type {
  CatalogId,
  RefArg,
  RenderArg,
  RenderRef,
} from "../domain/renderRef";

type Catalogs = {
  detector: DetectorMessages;
  analyze: AnalyzeMessages;
  lesson: LessonMessages;
  progress: ProgressMessages;
  story: StoryMessages;
};

const CATALOGS: {
  [C in CatalogId]: Record<Locale, Catalogs[C]>;
} = {
  detector: detectorMessages,
  analyze: analyzeMessages,
  lesson: lessonMessages,
  progress: progressMessages,
  story: storyMessages,
};

/** A rendered string that carries the ref it was rendered from. */
export interface Rendered {
  text: string;
  ref: RenderRef;
}

const isRefArg = (value: unknown): value is RefArg =>
  typeof value === "object" &&
  value !== null &&
  "$ref" in value &&
  Object.keys(value).length === 1;

/**
 * Renders a stored ref through the CURRENT catalogs. Total for well-formed
 * refs; an unknown catalog key or card id THROWS — a structured row
 * referencing a deleted key is a deploy bug to surface, never a silent
 * blank in a user's report.
 */
export function renderRef(locale: Locale, ref: RenderRef): string {
  if ("lit" in ref) return ref.lit;
  if ("concat" in ref) {
    return ref.concat
      .map((part) => renderRef(locale, part))
      .join(ref.sep ?? "");
  }
  if ("card" in ref) {
    const card = MATCHUP_CARDS.find(
      (candidate: MatchupCard) => matchupCardId(candidate) === ref.card,
    );
    if (card === undefined) {
      throw new Error(`renderRef: unknown matchup card "${ref.card}"`);
    }
    return card[ref.field][locale];
  }
  if ("rule" in ref) {
    const rule = EPISODE_RULES.find((candidate) => candidate.id === ref.rule);
    if (rule === undefined) {
      throw new Error(`renderRef: unknown episode rule "${ref.rule}"`);
    }
    return rule[ref.field][locale];
  }
  const catalog = CATALOGS[ref.msg][locale] as unknown as Record<
    string,
    unknown
  >;
  // Own-property only: refs come from the DB and outlive deploys, and a
  // prototype-inherited key ("toString") would otherwise resolve to a
  // callable and render garbage instead of throwing (review 2026-08-02).
  const entry = Object.prototype.hasOwnProperty.call(catalog, ref.key)
    ? catalog[ref.key]
    : undefined;
  if (entry === undefined) {
    throw new Error(`renderRef: unknown ${ref.msg} catalog key "${ref.key}"`);
  }
  if (typeof entry === "string") return entry;
  const args = (ref.args ?? []).map((arg) => {
    if (isRefArg(arg)) return renderRef(locale, arg.$ref);
    // A stored null IS a serialized undefined: jsonb round-trips through
    // JSON, which has no undefined, so an optional arg that was absent at
    // generation comes back null — and every optional-arg guard in the
    // catalogs checks `=== undefined` (no template distinguishes null;
    // verified 2026-08-20). Without this line a persisted report renders
    // the wrong branch: the founder's own report printed «~null% мапи».
    return arg === null ? undefined : arg;
  });
  return (entry as (...a: unknown[]) => string)(...args);
}

/**
 * Args a catalog function takes, with every string position ALSO accepting
 * a `Rendered` (the text is passed to the function; the ref is stored).
 */
type WithRendered<A extends readonly unknown[]> = {
  [I in keyof A]: A[I] extends string
    ? A[I] | Rendered
    : A[I] extends string | undefined
      ? A[I] | Rendered
      : A[I];
};

type FnKeys<M> = {
  [K in keyof M]: M[K] extends (...args: never[]) => string ? K : never;
}[keyof M];
type StrKeys<M> = {
  [K in keyof M]: M[K] extends string ? K : never;
}[keyof M];

const isRendered = (value: unknown): value is Rendered =>
  typeof value === "object" &&
  value !== null &&
  "text" in value &&
  "ref" in value;

/**
 * The emission helper: one per (catalog, locale). Calls the catalog entry
 * for the TEXT and records the ref in the same motion — one source of
 * truth, byte-equality by construction. `Rendered` values may stand in for
 * string args; their text feeds the call, their ref is stored wrapped.
 */
export interface RefRendererFn<C extends CatalogId> {
  <K extends FnKeys<Catalogs[C]> & string>(
    key: K,
    ...args: Catalogs[C][K] extends (
      ...a: infer A extends readonly unknown[]
    ) => string
      ? WithRendered<A>
      : never
  ): Rendered;
  <K extends StrKeys<Catalogs[C]> & string>(key: K): Rendered;
}

export function refRenderer<C extends CatalogId>(
  catalogId: C,
  locale: Locale,
): RefRendererFn<C> {
  const catalog = CATALOGS[catalogId][locale] as unknown as Record<
    string,
    unknown
  >;
  const impl = (key: string, ...args: unknown[]): Rendered => {
    const entry = Object.prototype.hasOwnProperty.call(catalog, key)
      ? catalog[key]
      : undefined;
    if (entry === undefined) {
      throw new Error(`refRenderer: unknown ${catalogId} key "${key}"`);
    }
    if (typeof entry === "string") {
      return { text: entry, ref: { msg: catalogId, key } };
    }
    const callArgs = args.map((arg) => (isRendered(arg) ? arg.text : arg));
    const refArgs = args.map((arg): RenderArg => {
      if (isRendered(arg)) return { $ref: arg.ref };
      return arg as RenderArg;
    });
    return {
      text: (entry as (...a: unknown[]) => string)(...callArgs),
      ref:
        refArgs.length === 0
          ? { msg: catalogId, key }
          : { msg: catalogId, key, args: refArgs },
    };
  };
  return impl as RefRendererFn<C>;
}

/** Joins rendered parts; the ref remembers the separator. */
export function concatRendered(
  sep: string,
  parts: readonly Rendered[],
): Rendered {
  return {
    text: parts.map((part) => part.text).join(sep),
    ref: { concat: parts.map((part) => part.ref), sep },
  };
}

/** A locale-neutral literal (already-final text, e.g. a joined hero list). */
export function litRendered(text: string): Rendered {
  return { text, ref: { lit: text } };
}

/** Bilingual committed card content as a Rendered. */
export function cardRendered(
  card: MatchupCard,
  field: "why" | "action",
  locale: Locale,
): Rendered {
  return {
    text: card[field][locale],
    ref: { card: matchupCardId(card), field },
  };
}

/** Serving/judge shape guard: refs are persistence plumbing, never output. */
export function stripRenderRefs(report: Report): Report {
  return {
    ...report,
    ...(report.focus === undefined
      ? {}
      : {
          focus: (({ textRef, ...rest }) => {
            void textRef;
            return rest;
          })(report.focus),
        }),
    insights: report.insights.map(({ refs, ...insight }) => {
      void refs;
      return insight;
    }),
  };
}

/**
 * The report's viewport-dependent presentation (SPEC-0083 § Mobile
 * contract), as a NAMED union rather than a boolean or a media query.
 *
 * **Why a union, not `isPhone: boolean`.** A boolean reads fine today and
 * cannot grow a third member — a tablet, a future React Native surface —
 * without becoming a lie (`isPhone: false` meaning "wide" is already a small
 * one). `ReportLayout` names both ends instead, so a third layout is a new
 * union member and a new branch, never a renamed boolean.
 *
 * **Why a prop, not a media query read inside a component.** `packages/ui`
 * bans platform APIs (`packages/ui/CLAUDE.md`) — no `window`, no `document`,
 * so a component here can never read a viewport itself. A `ReportLayout`
 * value is a plain string a caller computes and hands down, which is
 * something a second platform can supply too; a Tailwind `sm:` prefix is
 * not. The one place this repo resolves an actual viewport into a
 * `ReportLayout` is `apps/web/src/useReportLayout.ts` — every consumer here
 * receives the already-resolved value as a required prop.
 */
export type ReportLayout = "phone" | "wide";

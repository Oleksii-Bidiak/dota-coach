import type { Locale } from "./locale";

/**
 * The BCP-47 tag each product locale formats dates and numbers with. `en-GB`
 * rather than `en-US`: day-first reads correctly next to Ukrainian and avoids
 * the 05/07 ambiguity entirely.
 */
export function intlLocale(locale: Locale): string {
  return locale === "uk" ? "uk-UA" : "en-GB";
}

const RELATIVE: Record<Locale, { today: string; yesterday: string }> = {
  uk: { today: "сьогодні", yesterday: "вчора" },
  en: { today: "today", yesterday: "yesterday" },
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Calendar days between two instants, in the runtime's local timezone. */
function calendarDaysApart(fromMs: number, toMs: number): number {
  const startOfDay = (ms: number): number => {
    const date = new Date(ms);
    return new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
    ).getTime();
  };
  return Math.round((startOfDay(toMs) - startOfDay(fromMs)) / MS_PER_DAY);
}

/**
 * A match's start, written the way a player would say it: "сьогодні, 21:30",
 * "вчора, 02:15", "5 лип, 19:40", and the year only when it is not the
 * current one.
 *
 * The time of day is the point. A player scanning their history recognises a
 * game by when they played it, and "5 лип" alone cannot tell two games on the
 * same evening apart.
 *
 * `nowMs` is a parameter, not a hidden `Date.now()` call, so the output is a
 * pure function of its inputs and a test can pin the day.
 */
export function formatMatchDate(
  unixSeconds: number,
  locale: Locale,
  nowMs: number,
): string {
  const ms = unixSeconds * 1000;
  const tag = intlLocale(locale);
  const time = new Intl.DateTimeFormat(tag, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(ms);

  const daysApart = calendarDaysApart(ms, nowMs);
  if (daysApart === 0) return `${RELATIVE[locale].today}, ${time}`;
  if (daysApart === 1) return `${RELATIVE[locale].yesterday}, ${time}`;

  const sameYear = new Date(ms).getFullYear() === new Date(nowMs).getFullYear();
  const date = new Intl.DateTimeFormat(tag, {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(ms);
  return `${date}, ${time}`;
}

/**
 * A date range with no time of day — period windows span days, so an hour
 * would be noise. The year appears only when the range leaves the current one.
 */
export function formatDateRange(
  startUnixSeconds: number,
  endUnixSeconds: number,
  locale: Locale,
  nowMs: number,
): string {
  const currentYear = new Date(nowMs).getFullYear();
  const needsYear =
    new Date(startUnixSeconds * 1000).getFullYear() !== currentYear ||
    new Date(endUnixSeconds * 1000).getFullYear() !== currentYear;
  const format = new Intl.DateTimeFormat(intlLocale(locale), {
    day: "numeric",
    month: "short",
    ...(needsYear ? { year: "numeric" } : {}),
  });
  return `${format.format(startUnixSeconds * 1000)} – ${format.format(endUnixSeconds * 1000)}`;
}

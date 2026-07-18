/**
 * Ukrainian 3-form plural: 1 гра / 2–4 гри / 5+ ігор, with the 11–14
 * exception (11 ігор, 21 гра). English keeps its own `n === 1` logic inside
 * en formatters — this helper is called only from uk ones (and by web chrome).
 */
export function ukPlural(
  n: number,
  one: string,
  few: string,
  many: string,
): string {
  const abs = Math.abs(Math.trunc(n));
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

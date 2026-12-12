const intFormat = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0 });
const pctFormat = new Intl.NumberFormat('cs-CZ', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct0Format = new Intl.NumberFormat('cs-CZ', { style: 'percent', maximumFractionDigits: 0 });

/** 1407084 → "1 407 084" (no-break space as the group separator). */
export const formatInt = (n: number): string => intFormat.format(n);

/** 0.828 → "82,8 %". */
export const formatPercent = (x: number): string => pctFormat.format(x);

/** 0.56 → "56 %". */
export const formatPercent0 = (x: number): string => pct0Format.format(x);

/** Czech plural form: 1 → one, 2–4 → few, otherwise many. */
export function plural(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n);
  if (abs === 1) return one;
  if (abs >= 2 && abs <= 4) return few;
  return many;
}

/** "12 345 obyvatel" with the right plural. */
export const formatPeople = (n: number): string => `${formatInt(n)} ${plural(n, 'obyvatel', 'obyvatelé', 'obyvatel')}`;

/** "12 345 obyv." */
export const formatPeopleShort = (n: number): string => `${formatInt(n)} obyv.`;

/** "část" / "části" / "částí" for n. */
export const partsWord = (n: number): string => plural(n, 'část', 'části', 'částí');

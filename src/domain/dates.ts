/** Datas civis "AAAA-MM-DD" e aritmética no calendário local. Nunca usar toISOString para "hoje". */
export type ISODate = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toStamp(d: Date): string {
  return `${toISODate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parts(iso: ISODate): [number, number, number] {
  const [y = 0, m = 1, d = 1] = iso.slice(0, 10).split('-').map(Number);
  return [y, m, d];
}

export function isValidDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = parts(iso);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Número de dias civis de `from` até `to` (negativo se `to` for anterior). */
export function daysBetween(from: ISODate, to: ISODate): number {
  const [a, b, c] = parts(from);
  const [d, e, f] = parts(to);
  return Math.round((Date.UTC(d, e - 1, f) - Date.UTC(a, b - 1, c)) / 86_400_000);
}

export function addDays(iso: ISODate, n: number): ISODate {
  const [y, m, d] = parts(iso);
  return toISODate(new Date(y, m - 1, d + n, 12));
}

/** 29 de fevereiro passa a 28 nos anos comuns. */
export function addYears(iso: ISODate, n: number): ISODate {
  const [y, m, d] = parts(iso);
  const lastDay = new Date(y + n, m, 0, 12).getDate();
  return `${y + n}-${pad(m)}-${pad(Math.min(d, lastDay))}`;
}

export const maxDate = (a: ISODate, b: ISODate): ISODate => (a > b ? a : b);

export function formatDate(iso: string): string {
  const [y, m, d] = parts(iso);
  return `${pad(d)}/${pad(m)}/${y}`;
}

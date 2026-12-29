import { AUTHORISED, IN_PROGRESS, type Derived, type Status } from './status';
import type { Point } from './types';

export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

/** 'autorizados' é a vista por omissão da lista oficial. */
export type StateFilter = 'autorizados' | 'curso' | 'todos' | Status;

export interface Filters {
  query: string;
  uls: string;
  district: string;
  state: StateFilter;
}

export const DEFAULT_FILTERS: Filters = { query: '', uls: '', district: '', state: 'autorizados' };

export interface Row {
  point: Point;
  derived: Derived;
}

export function matchesState(status: Status, state: StateFilter): boolean {
  if (state === 'todos') return true;
  if (state === 'autorizados') return AUTHORISED.includes(status);
  if (state === 'curso') return IN_PROGRESS.includes(status);
  return status === state;
}

export function filterRows(rows: Row[], f: Filters): Row[] {
  const q = fold(f.query);
  return rows
    .filter(
      ({ point, derived }) =>
        (!q || fold(point.name).includes(q) || fold(point.municipality).includes(q)) &&
        (!f.uls || point.uls === f.uls) &&
        (!f.district || point.district === f.district) &&
        matchesState(derived.status, f.state),
    )
    .sort((a, b) => a.point.name.localeCompare(b.point.name, 'pt'));
}

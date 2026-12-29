import { formatDate } from './dates';
import type { Row } from './search';
import { STATUS_LABEL } from './status';

export const BOM = '\uFEFF';

/** Protege contra fórmulas (também quando há espaços antes) e põe o valor entre aspas. */
export function csvCell(value: string): string {
  const safe = /^\s*[=+\-@]|^[\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toCsv(rows: Row[]): string {
  const header = ['Nome', 'Tipo', 'Setor', 'Entidade promotora', 'Morada', 'Concelho', 'Distrito', 'ULS', 'Estado', 'Válido até'];
  const lines = rows.map(({ point: p, derived: d }) => [
    p.name,
    p.kind,
    p.sector,
    p.operator,
    p.address,
    p.municipality,
    p.district,
    p.uls,
    STATUS_LABEL[d.status],
    d.validUntil ? formatDate(d.validUntil) : '',
  ]);
  return BOM + [header, ...lines].map((l) => l.map(csvCell).join(';')).join('\r\n') + '\r\n';
}

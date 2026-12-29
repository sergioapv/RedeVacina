import { useRef, useState } from 'react';
import { toCsv } from '../../domain/csv';
import { formatDate } from '../../domain/dates';
import { DISTRICTS, ULS_NAMES } from '../../domain/reference';
import { DEFAULT_FILTERS, filterRows, type StateFilter } from '../../domain/search';
import { ALL_STATUSES, STATUS_LABEL } from '../../domain/status';
import { Dialog, Link, plural, StatusBadge } from '../components';
import { useApp } from '../context';

export function List() {
  const { rows, filters, setFilters, today } = useApp();
  const [csv, setCsv] = useState<string | null>(null);
  const shown = filterRows(rows, filters);
  const changed = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);

  return (
    <>
      <div className="heading">
        <h1>Lista oficial</h1>
        <p>Resulta diretamente dos pedidos. Ninguém a preenche à parte.</p>
      </div>

      <div className="filters" role="search">
        <div className="field wide">
          <label htmlFor="pesquisa">Procurar por nome ou concelho</label>
          <input
            id="pesquisa"
            type="search"
            autoComplete="off"
            value={filters.query}
            onChange={(e) => setFilters({ ...filters, query: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="f-estado">Estado</label>
          <select
            id="f-estado"
            value={filters.state}
            onChange={(e) => setFilters({ ...filters, state: e.target.value as StateFilter })}
          >
            <option value="autorizados">Autorizados</option>
            <option value="todos">Todos</option>
            <option value="curso">Em curso</option>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-distrito">Distrito</label>
          <select id="f-distrito" value={filters.district} onChange={(e) => setFilters({ ...filters, district: e.target.value })}>
            <option value="">Todos</option>
            {DISTRICTS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-uls">ULS</label>
          <select id="f-uls" value={filters.uls} onChange={(e) => setFilters({ ...filters, uls: e.target.value })}>
            <option value="">Todas</option>
            {ULS_NAMES.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="list-bar">
        <p aria-live="polite">
          <strong>{plural(shown.length, 'ponto', 'pontos')}</strong>
        </p>
        <div className="row-buttons">
          {changed && (
            <button type="button" className="button quiet" onClick={() => setFilters(DEFAULT_FILTERS)}>
              Limpar filtros
            </button>
          )}
          <button type="button" className="button secondary" disabled={!shown.length} onClick={() => setCsv(toCsv(shown))}>
            Exportar CSV
          </button>
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="empty">
          <p>Nenhum ponto corresponde a estes filtros.</p>
        </div>
      ) : (
        <ul className="points">
          {shown.map(({ point, derived }) => (
            <li key={point.id}>
              <h2>
                <Link to={`ponto-${point.id}`}>{point.name}</Link>
              </h2>
              <p className="meta where">
                {point.municipality} · {point.uls}
              </p>
              <p className="state">
                <StatusBadge status={derived.status} />
              </p>
              <p className="meta until">
                {derived.validUntil && derived.status !== 'aguarda_protocolo' && derived.status !== 'aguarda_spms'
                  ? `Validade: ${formatDate(derived.validUntil)}`
                  : ''}
              </p>
            </li>
          ))}
        </ul>
      )}

      {csv !== null && <CsvDialog csv={csv} filename={`pontos-vacinacao-${today}.csv`} onClose={() => setCsv(null)} />}
    </>
  );
}

function CsvDialog({ csv, filename, onClose }: { csv: string; filename: string; onClose(): void }) {
  const text = useRef<HTMLTextAreaElement>(null);
  const [message, setMessage] = useState('');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(csv);
      setMessage('Copiado.');
    } catch {
      text.current?.select();
      const ok = document.execCommand('copy');
      setMessage(ok ? 'Copiado.' : 'Não foi possível copiar. O texto ficou selecionado para copiar à mão.');
    }
  };

  const download = () => {
    try {
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.append(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage('Se o ficheiro não aparecer, use "Copiar".');
    } catch {
      setMessage('Este navegador não deixou descarregar. Use "Copiar".');
    }
  };

  return (
    <Dialog title="Exportar CSV" onClose={onClose}>
      {(close) => (
        <>
          <p className="meta">Separado por ponto e vírgula, pronto a abrir no Excel.</p>
          <textarea ref={text} readOnly rows={8} value={csv.replace(/^\uFEFF/, '')} aria-label="Conteúdo do CSV" wrap="off" />
          <p role="status" className="meta">
            {message}
          </p>
          <div className="row-buttons">
            <button type="button" className="button" onClick={copy}>
              Copiar
            </button>
            <button type="button" className="button secondary" onClick={download}>
              Descarregar
            </button>
            <button type="button" className="button quiet" onClick={close}>
              Fechar
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}

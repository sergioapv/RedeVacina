import { describe, expect, it } from 'vitest';
import { ActionError, applyAction, createPoint } from './actions';
import { BOM, csvCell, toCsv } from './csv';
import { addDays, addYears, daysBetween, isValidDate, toISODate } from './dates';
import { CHECKLIST } from './reference';
import { DEFAULT_FILTERS, filterRows } from './search';
import { deriveStatus } from './status';
import type { Action, Actor, InspectionInput, NewPointInput, Point } from './types';

const uls: Actor = { role: 'ULS', uls: 'ULS Coimbra' };
const otherUls: Actor = { role: 'ULS', uls: 'ULS Algarve' };
const dgs: Actor = { role: 'DGS' };
const desns: Actor = { role: 'DESNS' };
const spms: Actor = { role: 'SPMS' };

const at = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d!, 10, 0);
};

const inspection = (date: string, outcome: InspectionInput['outcome'] = 'conforme'): InspectionInput => ({
  date,
  outcome,
  checklist: CHECKLIST.map((label) => ({ label, ok: outcome === 'conforme' })),
  notes: outcome === 'conforme' ? '' : 'Sem registo de temperatura',
  attachmentName: 'relatorio.pdf',
});

const input = (date: string): NewPointInput => ({
  name: 'Clínica Exemplo',
  kind: 'Clínica',
  sector: 'Privado',
  operator: 'Exemplo Lda',
  address: 'Rua Inventada 1',
  municipality: 'Coimbra',
  district: 'Coimbra',
  uls: 'ULS Coimbra',
  contactName: 'Pessoa Fictícia',
  contactEmail: 'geral@exemplo.test',
  inspection: inspection(date),
});

const run = (p: Point, a: Action, actor: Actor, day: string) => applyAction(p, a, actor, at(day));
const fav: Action = { type: 'opinion', verdict: 'favoravel', note: '' };
const prof: Action = {
  type: 'professionals',
  list: [
    { name: 'Ana Teste', licence: 'EX-0001', job: 'Enfermeiro' },
    { name: 'Rui Teste', licence: 'EX-0002', job: 'Farmacêutico' },
  ],
};

const created = () => createPoint('001', input('2024-01-05'), uls, at('2024-01-10'));
const approved = () => run(run(created(), fav, dgs, '2024-01-12'), fav, desns, '2024-01-20');
const active = () =>
  [
    [{ type: 'protocol', signedOn: '2024-02-01' }, uls],
    [prof, uls],
    [{ type: 'grant', ids: 'all' }, spms],
  ].reduce((p, [a, who]) => run(p, a as Action, who as Actor, '2024-02-03'), approved());

describe('datas', () => {
  it('usa o calendário local', () => {
    expect(toISODate(new Date(2026, 0, 1, 0, 5))).toBe('2026-01-01');
    expect(toISODate(new Date(2026, 11, 31, 23, 55))).toBe('2026-12-31');
  });
  it('soma dias e anos, incluindo 29 de fevereiro e mudança de hora', () => {
    expect(addYears('2024-02-29', 2)).toBe('2026-02-28');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(daysBetween('2026-01-02', '2026-01-01')).toBe(-1);
    expect(isValidDate('2026-02-30')).toBe(false);
  });
});

describe('circuito', () => {
  it('um pedido novo está com a DGS e a DE-SNS', () => {
    const d = deriveStatus(created(), '2024-01-15');
    expect(d.status).toBe('em_parecer');
    expect(d.waitingOn).toEqual(['DGS', 'DESNS']);
    expect(d.daysWaiting).toBe(5);
  });

  it('só a ULS do território submete', () => {
    expect(() => createPoint('1', input('2024-01-05'), otherUls, at('2024-01-10'))).toThrow(ActionError);
    expect(() => createPoint('1', input('2024-01-05'), dgs, at('2024-01-10'))).toThrow(ActionError);
  });

  it('valida o pedido', () => {
    const bad = (patch: Partial<NewPointInput>) => () =>
      createPoint('1', { ...input('2024-01-05'), ...patch }, uls, at('2024-01-10'));
    expect(bad({ name: '  ' })).toThrow('nome');
    expect(bad({ contactEmail: 'x' })).toThrow('e-mail');
    expect(bad({ inspection: inspection('2024-02-01') })).toThrow('futuro');
    expect(bad({ inspection: inspection('2024-01-05', 'nao_conforme') })).toThrow('conforme');
  });

  it('pedir elementos passa para a ULS e a resposta reabre só esse parecer', () => {
    let p = run(created(), fav, desns, '2024-01-11');
    p = run(p, { type: 'opinion', verdict: 'elementos', note: 'Falta a planta' }, dgs, '2024-01-15');
    let d = deriveStatus(p, '2024-01-25');
    expect(d.status).toBe('aguarda_uls');
    expect(d.waitingOn).toEqual(['ULS']);
    expect(d.daysWaiting).toBe(10);
    p = run(p, { type: 'answer', to: 'DGS', note: 'Segue a planta', attachmentName: '' }, uls, '2024-01-26');
    expect(p.opinions.DGS.status).toBe('pendente');
    expect(p.opinions.DESNS.status).toBe('favoravel');
    d = deriveStatus(p, '2024-01-28');
    expect(d.status).toBe('em_parecer');
    expect(d.waitingOn).toEqual(['DGS']);
    expect(d.daysWaiting).toBe(2);
  });

  it('com elementos pedidos por uma, a outra continua a poder dar parecer', () => {
    const p = run(created(), { type: 'opinion', verdict: 'elementos', note: 'x' }, dgs, '2024-01-15');
    expect(deriveStatus(p, '2024-01-16').waitingOn).toEqual(['ULS', 'DESNS']);
  });

  it('exige nota para desfavorável e para pedir elementos', () => {
    for (const verdict of ['desfavoravel', 'elementos'] as const) {
      expect(() => run(created(), { type: 'opinion', verdict, note: ' ' }, dgs, '2024-01-11')).toThrow('nota');
    }
  });

  it('recusa só depois dos dois pareceres', () => {
    let p = run(created(), { type: 'opinion', verdict: 'desfavoravel', note: 'Sem sala' }, dgs, '2024-01-11');
    expect(deriveStatus(p, '2024-01-11').status).toBe('em_parecer');
    p = run(p, fav, desns, '2024-01-12');
    const d = deriveStatus(p, '2024-01-12');
    expect(d.status).toBe('recusado');
    expect(d.waitingOn).toEqual([]);
    expect(() => run(p, { type: 'protocol', signedOn: '2024-01-12' }, uls, '2024-01-12')).toThrow(ActionError);
  });

  it('impede ações fora do perfil ou fora de ordem', () => {
    expect(() => run(created(), fav, spms, '2024-01-11')).toThrow(ActionError);
    expect(() => run(created(), fav, uls, '2024-01-11')).toThrow(ActionError);
    expect(() => run(run(created(), fav, dgs, '2024-01-11'), fav, dgs, '2024-01-11')).toThrow(ActionError);
    expect(() => run(created(), { type: 'protocol', signedOn: '2024-01-11' }, uls, '2024-01-11')).toThrow(ActionError);
    expect(() => run(created(), prof, uls, '2024-01-11')).toThrow(ActionError);
    expect(() => run(approved(), { type: 'grant', ids: 'all' }, spms, '2024-01-21')).toThrow(ActionError);
    expect(() => run(approved(), prof, otherUls, '2024-01-21')).toThrow('outra ULS');
    expect(() => run(active(), { type: 'renewal', inspection: inspection('2024-03-01') }, uls, '2024-03-01')).toThrow('altura');
  });

  it('protocolo e profissionais em qualquer ordem', () => {
    const a = run(run(approved(), prof, uls, '2024-01-21'), { type: 'protocol', signedOn: '2024-01-22' }, uls, '2024-01-22');
    const b = run(run(approved(), { type: 'protocol', signedOn: '2024-01-22' }, uls, '2024-01-22'), prof, uls, '2024-01-23');
    for (const p of [a, b]) expect(deriveStatus(p, '2024-01-23').status).toBe('aguarda_spms');
  });

  it('rejeita cédulas repetidas', () => {
    const p = run(approved(), prof, uls, '2024-01-21');
    expect(() => run(p, prof, uls, '2024-01-21')).toThrow('repetida');
  });

  it('o primeiro acesso ativa o ponto; os restantes continuam pendentes para a SPMS', () => {
    let p = run(run(approved(), prof, uls, '2024-01-21'), { type: 'protocol', signedOn: '2024-01-22' }, uls, '2024-01-22');
    p = run(p, { type: 'grant', ids: ['001-p1'] }, spms, '2024-01-25');
    const d = deriveStatus(p, '2024-01-30');
    expect(d.status).toBe('ativo');
    expect(d.waitingOn).toEqual(['SPMS']);
    expect(() => run(p, { type: 'grant', ids: ['001-p1'] }, spms, '2024-01-30')).toThrow(ActionError);
    expect(deriveStatus(run(p, { type: 'grant', ids: 'all' }, spms, '2024-01-30'), '2024-01-30').waitingOn).toEqual([]);
  });
});

describe('renovação', () => {
  // Protocolo assinado em 2024-02-01: válido até 2026-02-01.
  it('avisa a 90 dias e passa a atraso depois do prazo', () => {
    const p = active();
    expect(deriveStatus(p, '2025-11-02').status).toBe('ativo');
    expect(deriveStatus(p, '2025-11-03').status).toBe('a_renovar');
    expect(deriveStatus(p, '2026-02-01').status).toBe('a_renovar');
    const late = deriveStatus(p, '2026-02-11');
    expect(late.status).toBe('em_atraso');
    expect(late.daysWaiting).toBe(10);
    expect(late.validUntil).toBe('2026-02-01');
  });

  it('conforme antes do fim prolonga a partir do fim atual', () => {
    const p = run(active(), { type: 'renewal', inspection: inspection('2025-12-01') }, uls, '2025-12-01');
    expect(deriveStatus(p, '2025-12-02')).toMatchObject({ status: 'ativo', validUntil: '2028-02-01' });
  });

  it('conforme depois do fim prolonga a partir de hoje', () => {
    const p = run(active(), { type: 'renewal', inspection: inspection('2026-03-10') }, uls, '2026-03-10');
    expect(deriveStatus(p, '2026-03-10')).toMatchObject({ status: 'ativo', validUntil: '2028-03-10' });
  });

  it('não conforme suspende e uma nova vistoria conforme levanta a suspensão', () => {
    let p = run(active(), { type: 'renewal', inspection: inspection('2025-12-01', 'nao_conforme') }, uls, '2025-12-01');
    expect(deriveStatus(p, '2025-12-05')).toMatchObject({ status: 'suspenso', waitingOn: ['ULS'], daysWaiting: 4 });
    p = run(p, { type: 'renewal', inspection: inspection('2025-12-20') }, uls, '2025-12-20');
    expect(deriveStatus(p, '2025-12-20')).toMatchObject({ status: 'ativo', validUntil: '2028-02-01' });
  });
});

describe('lista e CSV', () => {
  const rows = () => [{ point: active(), derived: deriveStatus(active(), '2024-03-01') }];
  it('pesquisa sem acentos e filtra por estado', () => {
    expect(filterRows(rows(), { ...DEFAULT_FILTERS, query: 'clinica' })).toHaveLength(1);
    expect(filterRows(rows(), { ...DEFAULT_FILTERS, query: 'CoimBRA' })).toHaveLength(1);
    expect(filterRows(rows(), { ...DEFAULT_FILTERS, state: 'curso' })).toHaveLength(0);
  });
  it('protege contra fórmulas', () => {
    for (const s of ['=1+1', '+1', '-1', '@x', '  =x', '\tx']) expect(csvCell(s)).toBe(`"'${s}"`);
    expect(csvCell('a "b"; c')).toBe('"a ""b""; c"');
  });
  it('usa BOM e ponto e vírgula', () => {
    const csv = toCsv(rows());
    expect(csv.startsWith(BOM + '"Nome";"Tipo"')).toBe(true);
    expect(csv).toContain('"Ativo";"01/02/2026"');
  });
});

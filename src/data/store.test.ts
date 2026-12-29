import { describe, expect, it } from 'vitest';
import { toISODate } from '../domain/dates';
import { ALL_STATUSES, deriveStatus } from '../domain/status';
import { buildSeed } from './seed';
import { LocalStore, STORAGE_KEY } from './store';

const memoryStorage = () => {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), map };
};

describe('dados de exemplo', () => {
  // Várias datas, para apanhar fins de mês, 29 de fevereiro e mudanças de hora.
  const days = [new Date(), new Date(2026, 11, 29), new Date(2028, 1, 29), new Date(2030, 2, 1), new Date(2027, 2, 28)];
  it.each(days)('são 24, coerentes e cobrem todos os estados (%s)', (now) => {
    const points = buildSeed(now);
    expect(points).toHaveLength(24);
    const statuses = new Set(points.map((p) => deriveStatus(p, toISODate(now)).status));
    expect([...statuses].sort()).toEqual([...ALL_STATUSES].sort());
  });
});

describe('LocalStore', () => {
  it('guarda entre instâncias e repõe', async () => {
    const storage = memoryStorage();
    const store = new LocalStore(storage);
    await store.apply('001', { type: 'opinion', verdict: 'favoravel', note: '' }, { role: 'DGS' });
    expect((await new LocalStore(storage).get('001'))?.opinions.DGS.status).toBe('favoravel');
    await store.reset();
    expect((await store.get('001'))?.opinions.DGS.status).toBe('pendente');
  });

  it('continua em memória se o armazenamento falhar', async () => {
    const broken = {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('bloqueado');
      },
    };
    const store = new LocalStore(broken);
    await store.apply('001', { type: 'opinion', verdict: 'favoravel', note: '' }, { role: 'DGS' });
    expect((await store.get('001'))?.opinions.DGS.status).toBe('favoravel');
    expect(store.volatile).toBe(true);
  });

  it('recupera de dados corrompidos', async () => {
    const storage = memoryStorage();
    storage.map.set(STORAGE_KEY, '{nada');
    expect(await new LocalStore(storage).list()).toHaveLength(24);
  });
});

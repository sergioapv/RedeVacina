import { useCallback, useEffect, useState } from 'react';

const PREFIX = 'pontos-vacinacao/';
const DRAFTS = `${PREFIX}rascunho/`;
const memory = new Map<string, string>();

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}

function write(key: string, value: string | null): void {
  if (value === null) memory.delete(key);
  else memory.set(key, value);
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // sem armazenamento: fica só em memória
  }
}

export function clearDrafts(): void {
  for (const key of [...memory.keys()]) if (key.startsWith(DRAFTS)) memory.delete(key);
  try {
    Object.keys(window.localStorage)
      .filter((k) => k.startsWith(DRAFTS))
      .forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // nada a limpar
  }
}

function parse<T>(raw: string | null, fallback: T): T {
  if (raw === null) return fallback;
  try {
    const value = JSON.parse(raw) as T;
    const sameShape = typeof value === typeof fallback && Array.isArray(value) === Array.isArray(fallback);
    if (!sameShape || value === null) return fallback;
    return typeof fallback === 'object' && !Array.isArray(fallback) ? { ...fallback, ...value } : value;
  } catch {
    return fallback;
  }
}

/** Estado que sobrevive a sair do ecrã. Devolve também uma função para o apagar. */
function useStored<T>(key: string, initial: T): [T, (next: T) => void, () => void] {
  const [state, setState] = useState(() => ({ key, value: parse(read(key), initial) }));
  let value = state.value;
  if (state.key !== key) {
    value = parse(read(key), initial);
    setState({ key, value });
  }
  const set = useCallback(
    (next: T) => {
      write(key, JSON.stringify(next));
      setState({ key, value: next });
    },
    [key],
  );
  const clear = () => {
    write(key, null);
    setState({ key, value: initial });
  };
  return [value, set, clear];
}

export const useDraft = <T,>(key: string, initial: T) => useStored(DRAFTS + key, initial);
export const useSetting = <T,>(key: string, initial: T) => useStored(PREFIX + key, initial);

/** Rotas só com "#nome". Funciona também dentro de um iframe em sandbox. */
export function useRoute(): [string, (name: string) => void] {
  const current = () => window.location.hash.replace(/^#/, '') || 'tratar';
  const [route, setRoute] = useState(current);
  useEffect(() => {
    const onChange = () => setRoute(current());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  const go = useCallback((name: string) => {
    setRoute(name);
    try {
      window.location.hash = name;
    } catch {
      // a navegação continua a funcionar em memória
    }
    window.scrollTo(0, 0);
  }, []);
  return [route, go];
}

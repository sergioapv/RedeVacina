import { applyAction, createPoint } from '../domain/actions';
import type { Action, Actor, NewPointInput, Point } from '../domain/types';
import { buildSeed } from './seed';

/** Única peça a trocar quando houver backend. */
export interface PointStore {
  list(): Promise<Point[]>;
  get(id: string): Promise<Point | undefined>;
  create(input: NewPointInput, actor: Actor): Promise<Point>;
  apply(id: string, action: Action, actor: Actor): Promise<Point>;
  reset(): Promise<void>;
}

export const STORAGE_KEY = 'pontos-vacinacao/dados/v1';

type KeyValue = Pick<Storage, 'getItem' | 'setItem'>;

function browserStorage(): KeyValue | null {
  try {
    return window.localStorage;
  } catch {
    return null; // iframe em sandbox sem acesso a armazenamento
  }
}

export class LocalStore implements PointStore {
  private memory: Point[] | null = null;
  /** Fica verdadeiro quando não é possível guardar: os dados só duram enquanto a página estiver aberta. */
  volatile = false;

  constructor(
    private storage: KeyValue | null = browserStorage(),
    private now: () => Date = () => new Date(),
  ) {
    this.volatile = !storage;
  }

  private read(): Point[] {
    if (!this.volatile && this.storage) {
      try {
        const raw = this.storage.getItem(STORAGE_KEY);
        if (raw) {
          const data: unknown = JSON.parse(raw);
          if (Array.isArray(data)) return (this.memory = data as Point[]);
        }
        // Sem dados guardados (primeira visita): criar os de exemplo.
        return this.write(buildSeed(this.now()));
      } catch {
        // Dados ilegíveis ou armazenamento bloqueado: continuar em memória.
        this.volatile = true;
      }
    }
    return this.memory ?? this.write(buildSeed(this.now()));
  }

  private write(points: Point[]): Point[] {
    this.memory = points;
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(points));
    } catch {
      this.volatile = true;
    }
    return points;
  }

  async list(): Promise<Point[]> {
    return this.read();
  }

  async get(id: string): Promise<Point | undefined> {
    return this.read().find((p) => p.id === id);
  }

  async create(input: NewPointInput, actor: Actor): Promise<Point> {
    const points = this.read();
    const next = points.reduce((max, p) => Math.max(max, Number(p.id) || 0), 0) + 1;
    const point = createPoint(String(next).padStart(3, '0'), input, actor, this.now());
    this.write([...points, point]);
    return point;
  }

  async apply(id: string, action: Action, actor: Actor): Promise<Point> {
    const points = this.read();
    const current = points.find((p) => p.id === id);
    if (!current) throw new Error('Ponto não encontrado.');
    const updated = applyAction(current, action, actor, this.now());
    this.write(points.map((p) => (p.id === id ? updated : p)));
    return updated;
  }

  async reset(): Promise<void> {
    this.write(buildSeed(this.now()));
  }
}

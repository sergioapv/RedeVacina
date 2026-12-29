import { createContext, useContext } from 'react';
import type { ISODate } from '../domain/dates';
import type { Filters, Row } from '../domain/search';
import type { Action, Actor, NewPointInput, Point, Role } from '../domain/types';

export interface AppState {
  today: ISODate;
  rows: Row[];
  actor: Actor;
  role: Role;
  uls: string;
  viewAs(role: Role, uls?: string): void;
  go(route: string): void;
  filters: Filters;
  setFilters(filters: Filters): void;
  apply(id: string, action: Action, done: string): Promise<Point>;
  create(input: NewPointInput): Promise<Point>;
  reset(): Promise<void>;
  volatile: boolean;
}

export const AppContext = createContext<AppState | null>(null);

export function useApp(): AppState {
  const app = useContext(AppContext);
  if (!app) throw new Error('Sem contexto da aplicação.');
  return app;
}

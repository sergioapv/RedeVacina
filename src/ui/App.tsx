import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LocalStore, type PointStore } from '../data/store';
import { toISODate } from '../domain/dates';
import { DEFAULT_ULS, ULS_NAMES } from '../domain/reference';
import { DEFAULT_FILTERS, type Filters, type StateFilter } from '../domain/search';
import { deriveStatus } from '../domain/status';
import { ROLE_LABEL, type Actor, type Point, type Role } from '../domain/types';
import { Link, roleName } from './components';
import { AppContext, type AppState } from './context';
import { clearDrafts, useRoute, useSetting } from './hooks';
import { About } from './views/About';
import { Detail } from './views/Detail';
import { List } from './views/List';
import { NewRequest } from './views/NewRequest';
import { Queue } from './views/Queue';

const localStore = new LocalStore();
const store: PointStore = localStore;

const SHORTCUTS: Record<string, StateFilter> = {
  'lista-ativos': 'ativo',
  'lista-curso': 'curso',
  'lista-renovar': 'a_renovar',
  'lista-atraso': 'em_atraso',
};

const ROLES: Role[] = ['ULS', 'DGS', 'DESNS', 'SPMS'];

export function App() {
  const [route, navigate] = useRoute();
  const [points, setPoints] = useState<Point[] | null>(null);
  const [profile, setProfile] = useSetting<{ role: Role; uls: string }>('perfil', { role: 'ULS', uls: DEFAULT_ULS });
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [toast, setToast] = useState('');
  const [today, setToday] = useState(() => toISODate(new Date()));
  const main = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  const role = ROLES.includes(profile.role) ? profile.role : 'ULS';
  const uls = ULS_NAMES.includes(profile.uls) ? profile.uls : DEFAULT_ULS;
  const actor: Actor = useMemo(() => (role === 'ULS' ? { role, uls } : { role }), [role, uls]);

  const reload = useCallback(async () => setPoints(await store.list()), []);
  useEffect(() => void reload(), [reload]);

  // Se a página ficar aberta de um dia para o outro, as contagens têm de acompanhar.
  useEffect(() => {
    const refresh = () => setToday(toISODate(new Date()));
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  useEffect(() => {
    const state = SHORTCUTS[route];
    if (state) setFilters({ ...DEFAULT_FILTERS, state });
  }, [route]);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    main.current?.focus({ preventScroll: true });
  }, [route]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const rows = useMemo(() => (points ?? []).map((point) => ({ point, derived: deriveStatus(point, today) })), [points, today]);

  const go = useCallback(
    (name: string) => {
      setToast('');
      // Voltar a escolher o mesmo atalho repõe o filtro.
      const state = SHORTCUTS[name];
      if (state) setFilters({ ...DEFAULT_FILTERS, state });
      navigate(name);
    },
    [navigate],
  );

  const announce = (done: string, point: Point) => {
    const next = [...new Set(deriveStatus(point, today).tasks.map((t) => roleName(t.role, point.uls)))];
    setToast(next.length ? `${done} Está agora com: ${next.join(' e ')}.` : done);
  };

  const app: AppState = {
    today,
    rows,
    actor,
    role,
    uls,
    viewAs: (nextRole, nextUls) => {
      setToast('');
      setProfile({ role: nextRole, uls: nextUls ?? uls });
    },
    go,
    filters,
    setFilters,
    apply: async (id, action, done) => {
      const point = await store.apply(id, action, actor);
      await reload();
      announce(done, point);
      window.scrollTo(0, 0); // mostrar o novo estado, no topo da ficha
      return point;
    },
    create: async (input) => {
      const point = await store.create(input, actor);
      await reload();
      announce('Pedido submetido.', point);
      return point;
    },
    reset: async () => {
      await store.reset();
      clearDrafts();
      setFilters(DEFAULT_FILTERS);
      await reload();
      setToast('Dados de exemplo repostos.');
    },
    volatile: localStore.volatile,
  };

  const mine = rows.reduce(
    (n, { point, derived }) => n + (derived.tasks.some((t) => t.role === role && (role !== 'ULS' || point.uls === uls)) ? 1 : 0),
    0,
  );

  const section = route.startsWith('lista') ? 'lista' : route.startsWith('ponto-') ? 'ponto' : route;
  const nav = [
    { to: 'tratar', label: 'Para tratar', count: mine },
    { to: 'lista', label: 'Lista oficial' },
    ...(role === 'ULS' ? [{ to: 'novo', label: 'Novo pedido' }] : []),
    { to: 'sobre', label: 'Sobre' },
  ];

  return (
    <AppContext.Provider value={app}>
      <button type="button" className="skip" onClick={() => main.current?.focus()}>
        Saltar para o conteúdo
      </button>
      <p className="prototype">Protótipo, dados fictícios</p>
      <header className="top">
        <div className="top-inner">
          <p className="brand">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 22s-7.500-6.200-7.500-12a7.500 7.500 0 0 1 15 0c0 5.800-7.500 12-7.500 12Z" />
              <path d="M12 6.500v7M8.500 10h7" />
            </svg>
            Pontos de vacinação
          </p>
          <div className="profile">
            <label htmlFor="perfil">Ver como</label>
            <select id="perfil" value={role} onChange={(e) => app.viewAs(e.target.value as Role)}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
            {role === 'ULS' && (
              <select aria-label="Qual ULS" value={uls} onChange={(e) => app.viewAs('ULS', e.target.value)}>
                {ULS_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {name.replace('ULS ', '')}
                  </option>
                ))}
              </select>
            )}
          </div>
          <nav aria-label="Principal">
            {nav.map((item) => (
              <Link key={item.to} to={item.to} aria-current={section === item.to ? 'page' : undefined}>
                <span>{item.label}</span>
                {item.count !== undefined && <span className="count">{item.count}</span>}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main ref={main} tabIndex={-1}>
        {!points ? (
          <p>A carregar.</p>
        ) : section === 'lista' ? (
          <List />
        ) : section === 'ponto' ? (
          <Detail id={route.slice('ponto-'.length)} />
        ) : section === 'novo' ? (
          <NewRequest key={uls} />
        ) : section === 'sobre' ? (
          <About />
        ) : (
          <Queue />
        )}
      </main>

      <div className="toast-region" role="status" aria-live="polite">
        {toast && (
          <div className="toast">
            <p>{toast}</p>
            <button type="button" className="button quiet" onClick={() => setToast('')}>
              Fechar
            </button>
          </div>
        )}
      </div>
    </AppContext.Provider>
  );
}

import { daysBetween, formatDate } from '../../domain/dates';
import { IN_PROGRESS, type Status, type TaskKind } from '../../domain/status';
import { ROLE_LABEL, type Role } from '../../domain/types';
import { ago, left, Link, plural, roleName, StatusBadge } from '../components';
import { useApp } from '../context';

const BUTTON: Record<TaskKind, string> = {
  opinion: 'Dar parecer',
  answer: 'Responder',
  setup: 'Completar',
  grant: 'Dar acesso',
  renewal: 'Renovar',
};

export function Queue() {
  const { rows, role, uls, today, viewAs, go } = useApp();
  const count = (statuses: readonly Status[]) => rows.filter((r) => statuses.includes(r.derived.status)).length;
  const summary = [
    { to: 'lista-ativos', n: count(['ativo']), label: 'ativos' },
    { to: 'lista-curso', n: count(IN_PROGRESS), label: 'em curso' },
    { to: 'lista-renovar', n: count(['a_renovar']), label: 'a renovar' },
    { to: 'lista-atraso', n: count(['em_atraso']), label: 'renovação em atraso', late: true },
  ];

  const tasks = rows
    .flatMap(({ point, derived }) =>
      derived.tasks
        .filter((t) => t.role === role && (role !== 'ULS' || point.uls === uls))
        .map((task) => ({ point, derived, task })),
    )
    .sort((a, b) => b.task.days - a.task.days || a.point.name.localeCompare(b.point.name, 'pt'));

  const elsewhere = (['ULS', 'DGS', 'DESNS', 'SPMS'] as Role[])
    .filter((r) => r !== role)
    .map((r) => ({
      role: r,
      n: rows.filter((x) => x.derived.tasks.some((t) => t.role === r && (r !== 'ULS' || x.point.uls === uls))).length,
    }))
    .filter((x) => x.n > 0);

  // Dentro do prazo de renovação o que interessa é quanto falta, e ainda não há atraso.
  const isLate = (t: (typeof tasks)[number]) => t.derived.status !== 'a_renovar' && t.task.days > 30;
  const late = tasks.filter(isLate).length;

  return (
    <>
      <ul className="summary" aria-label="Estado geral">
        {summary.map((s) => (
          <li key={s.to}>
            <Link to={s.to} className={s.late && s.n > 0 ? 'late' : undefined}>
              <strong>{s.n}</strong> <span>{s.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="heading">
        <h1>Para tratar</h1>
        <p>
          {tasks.length === 0
            ? `${roleName(role, uls)} não tem nada pendente.`
            : `${plural(tasks.length, 'ponto', 'pontos')} à espera de ${roleName(role, uls)}${late ? `, ${late} há mais de 30 dias` : ''}.`}
        </p>
      </div>

      {tasks.length === 0 ? (
        <div className="empty">
          <p>Nada a fazer neste perfil.</p>
          {elsewhere.length > 0 && (
            <>
              <p>Há trabalho à espera noutros perfis:</p>
              <div className="row-buttons">
                {elsewhere.map((e) => (
                  <button key={e.role} type="button" className="button secondary" onClick={() => viewAs(e.role)}>
                    Ver como {ROLE_LABEL[e.role]} ({e.n})
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <ol className="queue">
          {tasks.map((item) => {
            const { point, derived, task } = item;
            return (
              <li key={point.id}>
                <div className="queue-what">
                  <h2>
                    <Link to={`ponto-${point.id}`}>{point.name}</Link>
                  </h2>
                  <p className="meta">
                    {point.municipality}
                    {role !== 'ULS' && ` · ${point.uls}`}
                  </p>
                </div>
                <div className="queue-todo">
                  <p>{task.todo}</p>
                  <p className="meta">
                    <StatusBadge status={derived.status} />
                    {task.kind === 'renewal' && derived.validUntil && <span> Validade: {formatDate(derived.validUntil)}</span>}
                  </p>
                </div>
                <p className={`waiting${isLate(item) ? ' late' : ''}`}>
                  {isLate(item) && (
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M8 1.500 15 14H1ZM8 6.500v3M8 11.800v.1" />
                    </svg>
                  )}
                  {derived.status === 'a_renovar' ? left(daysBetween(today, derived.validUntil!)) : ago(task.days)}
                </p>
                <button type="button" className="button" onClick={() => go(`ponto-${point.id}`)}>
                  {BUTTON[task.kind]}
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}

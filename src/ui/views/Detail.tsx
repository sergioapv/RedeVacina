import { useState, type ReactNode } from 'react';
import { daysBetween, formatDate } from '../../domain/dates';
import type { Derived } from '../../domain/status';
import { ASSESSORS, ROLE_LABEL, type Opinion, type Point } from '../../domain/types';
import { ago, left, Link, plural, roleName, StatusBadge } from '../components';
import { useApp } from '../context';
import { AnswerForm, GrantForm, OpinionForm, ProfessionalsForm, ProtocolForm, RenewalForm } from './forms';

export function Detail({ id }: { id: string }) {
  const { rows } = useApp();
  const row = rows.find((r) => r.point.id === id);
  if (!row) {
    return (
      <div className="empty">
        <h1>Ponto não encontrado</h1>
        <p>
          <Link to="lista">Voltar à lista oficial</Link>
        </p>
      </div>
    );
  }
  const { point, derived } = row;
  return (
    <article key={point.id} className="detail">
      <header className="detail-head">
        <h1>{point.name}</h1>
        <p className="meta">
          {point.kind} · {point.municipality} · {point.uls}
        </p>
        <p className="head-state">
          <StatusBadge status={derived.status} />
          <Holder point={point} derived={derived} />
        </p>
      </header>

      <Circuit point={point} derived={derived} />

      <div className="columns">
        <div>
          <ActionPanel point={point} derived={derived} />
          <History point={point} />
        </div>
        <div>
          <Facts point={point} derived={derived} />
        </div>
      </div>
    </article>
  );
}

function Holder({ point, derived }: { point: Point; derived: Derived }) {
  const { today } = useApp();
  const remaining = derived.validUntil ? daysBetween(today, derived.validUntil) : 0;
  const validity = derived.validUntil && `Válido até ${formatDate(derived.validUntil)} (${left(remaining)})`;
  if (derived.status === 'a_renovar') {
    return (
      <span className="holder">
        <span>{validity}</span>
        <span>Vistoria com {point.uls}</span>
      </span>
    );
  }
  if (derived.tasks.length) {
    return (
      <span className="holder">
        {derived.tasks.map((t) => (
          <span key={t.role} className={t.days > 30 ? 'late' : undefined}>
            Com {roleName(t.role, point.uls)} {ago(t.days)}
          </span>
        ))}
      </span>
    );
  }
  return validity && derived.status === 'ativo' ? <span className="holder">{validity}</span> : null;
}

type StepState = 'done' | 'current' | 'todo' | 'stopped';
const STEP_TEXT: Record<StepState, string> = { done: 'concluído', current: 'etapa atual', todo: 'por fazer', stopped: 'parado' };

function Circuit({ point, derived }: { point: Point; derived: Derived }) {
  const s = derived.status;
  const approved = ASSESSORS.every((a) => point.opinions[a].status === 'favoravel');
  const setup = approved && !!point.protocol && point.professionals.length > 0;
  const granted = setup && point.professionals.some((p) => p.accessGrantedOn);
  const steps: [string, StepState][] = [
    ['Pedido', 'done'],
    ['Pareceres', approved ? 'done' : s === 'recusado' ? 'stopped' : 'current'],
    ['Protocolo', setup ? 'done' : s === 'aguarda_protocolo' ? 'current' : 'todo'],
    ['Acesso', granted ? 'done' : s === 'aguarda_spms' ? 'current' : 'todo'],
    [
      s === 'suspenso' ? 'Suspenso' : s === 'a_renovar' || s === 'em_atraso' ? 'Renovar' : 'Ativo',
      s === 'suspenso' ? 'stopped' : granted ? 'current' : 'todo',
    ],
  ];
  return (
    <ol className="circuit" aria-label="Circuito do pedido">
      {steps.map(([label, state], i) => (
        <li key={i} className={state} aria-current={state === 'current' ? 'step' : undefined}>
          <span className="dot" aria-hidden="true">
            {state === 'done' ? '✓' : state === 'stopped' ? '✕' : i + 1}
          </span>
          <span className="step-label">{label}</span>
          <span className="visually-hidden">, {STEP_TEXT[state]}</span>
        </li>
      ))}
    </ol>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function ActionPanel({ point, derived }: { point: Point; derived: Derived }) {
  const { role, uls, viewAs } = useApp();
  const otherUls = role === 'ULS' && uls !== point.uls;
  const mine = otherUls ? [] : derived.tasks.filter((t) => t.role === role);
  const task = mine[0];

  if (task) {
    return (
      <Panel title={task.todo}>
        {task.kind === 'opinion' && <OpinionForm point={point} />}
        {task.kind === 'answer' &&
          ASSESSORS.filter((a) => point.opinions[a].status === 'elementos').map((a) => (
            <AnswerForm key={a} point={point} to={a} />
          ))}
        {task.kind === 'setup' && (
          <>
            {point.protocol ? (
              <p className="done-line">Protocolo assinado em {formatDate(point.protocol.signedOn)}.</p>
            ) : (
              <ProtocolForm point={point} />
            )}
            {point.professionals.length ? (
              <p className="done-line">Lista enviada: {plural(point.professionals.length, 'profissional', 'profissionais')}.</p>
            ) : (
              <ProfessionalsForm point={point} />
            )}
          </>
        )}
        {task.kind === 'grant' && <GrantForm point={point} />}
        {task.kind === 'renewal' && <RenewalForm point={point} />}
      </Panel>
    );
  }

  const others = derived.tasks.filter((t) => t.role !== role || otherUls);
  return (
    <Panel title={others.length || otherUls ? 'Nada a fazer neste perfil' : 'Sem tarefas pendentes'}>
      {derived.status === 'recusado' && <p>O pedido foi recusado. Os motivos estão nos pareceres.</p>}
      {others.map((t) => (
        <div key={t.role} className="handoff">
          <p>
            Falta: {t.todo.charAt(0).toLowerCase() + t.todo.slice(1)}
            {derived.status !== 'a_renovar' && ` (${ago(t.days)})`}.
          </p>
          <button
            type="button"
            className="button secondary"
            onClick={() => viewAs(t.role, t.role === 'ULS' ? point.uls : undefined)}
          >
            Ver como {roleName(t.role, point.uls)}
          </button>
        </div>
      ))}
      {!others.length && derived.status !== 'recusado' && <p>Não há nada à espera de ninguém neste ponto.</p>}
      {!others.length && otherUls && (
        <button type="button" className="button secondary" onClick={() => viewAs('ULS', point.uls)}>
          Ver como {point.uls}
        </button>
      )}
    </Panel>
  );
}

const OPINION_LABEL: Record<Opinion['status'], string> = {
  pendente: 'Pendente',
  favoravel: 'Favorável',
  desfavoravel: 'Desfavorável',
  elementos: 'Pediu elementos',
};

function Facts({ point, derived }: { point: Point; derived: Derived }) {
  const { role, uls } = useApp();
  const [adding, setAdding] = useState(false);
  const approved = ASSESSORS.every((a) => point.opinions[a].status === 'favoravel');
  const canAdd = role === 'ULS' && uls === point.uls && approved && point.professionals.length > 0;
  return (
    <>
      <Panel title="Pareceres">
        <ul className="opinions">
          {ASSESSORS.map((a) => {
            const o = point.opinions[a];
            return (
              <li key={a}>
                <p>
                  <strong>{ROLE_LABEL[a]}</strong>
                  <span className={`verdict verdict-${o.status}`}>
                    {OPINION_LABEL[o.status]}
                    {o.status !== 'pendente' && ` em ${formatDate(o.since)}`}
                  </span>
                </p>
                {o.note && <p className="note">{o.note}</p>}
              </li>
            );
          })}
        </ul>
      </Panel>

      <Panel title="Protocolo">
        {point.protocol ? (
          <dl>
            <dt>Assinado em</dt>
            <dd>{formatDate(point.protocol.signedOn)}</dd>
            <dt>Válido até</dt>
            <dd>{derived.validUntil && formatDate(derived.validUntil)}</dd>
          </dl>
        ) : (
          <p className="meta">Ainda não registado.</p>
        )}
      </Panel>

      <Panel title="Profissionais">
        {point.professionals.length ? (
          <ul className="people">
            {point.professionals.map((p) => (
              <li key={p.id}>
                <p>
                  <strong>{p.name}</strong>
                </p>
                <p className="meta">
                  {p.job} · cédula {p.licence}
                </p>
                <p className="meta">
                  {p.accessGrantedOn ? `Com acesso desde ${formatDate(p.accessGrantedOn)}` : 'Sem acesso à plataforma'}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="meta">Lista ainda não enviada.</p>
        )}
        {canAdd &&
          (adding ? (
            <ProfessionalsForm point={point} />
          ) : (
            <button type="button" className="button secondary" onClick={() => setAdding(true)}>
              Adicionar profissionais
            </button>
          ))}
      </Panel>

      <Panel title="Dados do ponto">
        <dl>
          <dt>Entidade promotora</dt>
          <dd>{point.operator}</dd>
          <dt>Setor</dt>
          <dd>{point.sector}</dd>
          <dt>Morada</dt>
          <dd>
            {point.address}, {point.municipality} ({point.district})
          </dd>
          <dt>Responsável</dt>
          <dd>{point.contactName}</dd>
          <dt>E-mail</dt>
          <dd>{point.contactEmail}</dd>
          <dt>Pedido submetido</dt>
          <dd>{formatDate(point.createdOn)}</dd>
        </dl>
      </Panel>

      <Panel title={point.inspections.length > 1 ? 'Vistorias' : 'Vistoria'}>
        {[...point.inspections].reverse().map((v, i) => (
          <div key={i} className="inspection">
            <p>
              <strong>{v.kind === 'inicial' ? 'Inicial' : 'Renovação'}</strong>, {formatDate(v.date)}:{' '}
              <span className={v.outcome === 'conforme' ? undefined : 'late'}>
                {v.outcome === 'conforme' ? 'Conforme' : 'Não conforme'}
              </span>
            </p>
            {v.notes && <p className="note">{v.notes}</p>}
            {v.attachmentName && <p className="meta">Anexo: {v.attachmentName}</p>}
            <details>
              <summary>
                Checklist ({v.checklist.filter((c) => c.ok).length} de {v.checklist.length} verificados)
              </summary>
              <ul className="checks">
                {v.checklist.map((c) => (
                  <li key={c.label} className={c.ok ? 'ok' : 'nok'}>
                    <span aria-hidden="true">{c.ok ? '✓' : '✕'}</span>
                    <span>
                      {c.label}
                      <span className="visually-hidden">{c.ok ? ': verificado' : ': não verificado'}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          </div>
        ))}
      </Panel>
    </>
  );
}

function History({ point }: { point: Point }) {
  return (
    <Panel title="Histórico">
      <ol className="history">
        {[...point.events].reverse().map((e, i) => (
          <li key={i}>
            <p>{e.text}</p>
            {e.note && <p className="note">{e.note}</p>}
            <p className="meta">
              {e.actor}, {formatDate(e.at)} às {e.at.slice(11)}
            </p>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

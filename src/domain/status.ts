import { addDays, addYears, daysBetween, maxDate, type ISODate } from './dates';
import { ASSESSORS, type Point, type Role } from './types';

export type Status =
  | 'em_parecer'
  | 'aguarda_uls'
  | 'aguarda_protocolo'
  | 'aguarda_spms'
  | 'ativo'
  | 'a_renovar'
  | 'em_atraso'
  | 'suspenso'
  | 'recusado';

export const STATUS_LABEL: Record<Status, string> = {
  em_parecer: 'Em parecer',
  aguarda_uls: 'Aguarda ULS',
  aguarda_protocolo: 'Aguarda protocolo/profissionais',
  aguarda_spms: 'Aguarda SPMS',
  ativo: 'Ativo',
  a_renovar: 'A renovar',
  em_atraso: 'Renovação em atraso',
  suspenso: 'Suspenso',
  recusado: 'Recusado',
};

export const ALL_STATUSES = Object.keys(STATUS_LABEL) as Status[];
export const AUTHORISED: readonly Status[] = ['ativo', 'a_renovar', 'em_atraso'];
export const IN_PROGRESS: readonly Status[] = ['em_parecer', 'aguarda_uls', 'aguarda_protocolo', 'aguarda_spms'];

export const RENEWAL_WARNING_DAYS = 90;

export type TaskKind = 'opinion' | 'answer' | 'setup' | 'grant' | 'renewal';

/** Uma coisa concreta que alguém tem de fazer num ponto. */
export interface Task {
  role: Role;
  kind: TaskKind;
  todo: string;
  since: ISODate;
  days: number;
}

export interface Derived {
  status: Status;
  tasks: Task[];
  waitingOn: Role[];
  /** Dias da tarefa parada há mais tempo; 0 se não há tarefas. */
  daysWaiting: number;
  validUntil: ISODate | null;
}

/** Fim da validade: assinatura + 2 anos, prolongada por cada vistoria de renovação conforme. */
export function validUntil(point: Point): ISODate | null {
  if (!point.protocol) return null;
  let end = addYears(point.protocol.signedOn, 2);
  for (const i of point.inspections) {
    if (i.kind === 'renovacao' && i.outcome === 'conforme') end = addYears(maxDate(end, i.recordedOn), 2);
  }
  return end;
}

export function deriveStatus(point: Point, today: ISODate): Derived {
  const tasks: Task[] = [];
  const add = (role: Role, kind: TaskKind, todo: string, since: ISODate) =>
    tasks.push({ role, kind, todo, since, days: Math.max(0, daysBetween(since, today)) });
  const end = validUntil(point);
  const done = (status: Status): Derived => ({
    status,
    tasks,
    waitingOn: [...new Set(tasks.map((t) => t.role))],
    daysWaiting: tasks.reduce((max, t) => Math.max(max, t.days), 0),
    validUntil: end,
  });

  const opinions = ASSESSORS.map((a) => point.opinions[a]);
  const emitted = opinions.every((o) => o.status === 'favoravel' || o.status === 'desfavoravel');
  if (emitted && opinions.some((o) => o.status === 'desfavoravel')) return done('recusado');

  if (!emitted) {
    const asked = ASSESSORS.filter((a) => point.opinions[a].status === 'elementos');
    if (asked.length) {
      const since = asked.map((a) => point.opinions[a].since).sort()[0]!;
      const who = asked.map((a) => (a === 'DGS' ? 'DGS' : 'DE-SNS')).join(' e ');
      add('ULS', 'answer', `Responder ao pedido de elementos da ${who}`, since);
    }
    for (const a of ASSESSORS) {
      if (point.opinions[a].status === 'pendente') {
        add(a, 'opinion', `Dar parecer da ${a === 'DGS' ? 'DGS' : 'DE-SNS'}`, point.opinions[a].since);
      }
    }
    return done(asked.length ? 'aguarda_uls' : 'em_parecer');
  }

  // Dois pareceres favoráveis.
  const approvedOn = opinions.map((o) => o.since).reduce(maxDate);
  const missingProtocol = !point.protocol;
  const missingProfessionals = point.professionals.length === 0;
  if (missingProtocol || missingProfessionals) {
    const what =
      missingProtocol && missingProfessionals
        ? 'Registar protocolo e profissionais'
        : missingProtocol
          ? 'Registar protocolo'
          : 'Enviar lista de profissionais';
    add('ULS', 'setup', what, approvedOn);
    return done('aguarda_protocolo');
  }

  const ready = maxDate(approvedOn, point.protocol!.recordedOn);
  const pending = point.professionals.filter((p) => !p.accessGrantedOn);
  if (pending.length) {
    const since = pending.map((p) => maxDate(ready, p.addedOn)).sort()[0]!;
    add(
      'SPMS',
      'grant',
      `Conceder acesso a ${pending.length === 1 ? '1 profissional' : `${pending.length} profissionais`}`,
      since,
    );
  }
  if (pending.length === point.professionals.length) return done('aguarda_spms');

  const renewals = point.inspections.filter((i) => i.kind === 'renovacao');
  const last = renewals[renewals.length - 1];
  if (last?.outcome === 'nao_conforme') {
    add('ULS', 'renewal', 'Registar nova vistoria para levantar a suspensão', last.recordedOn);
    return done('suspenso');
  }
  if (today > end!) {
    add('ULS', 'renewal', 'Registar vistoria de renovação (prazo ultrapassado)', end!);
    return done('em_atraso');
  }
  if (daysBetween(today, end!) <= RENEWAL_WARNING_DAYS) {
    add('ULS', 'renewal', 'Registar vistoria de renovação', addDays(end!, -RENEWAL_WARNING_DAYS));
    return done('a_renovar');
  }
  return done('ativo');
}

import { isValidDate, toISODate, toStamp, type ISODate } from './dates';
import { deriveStatus } from './status';
import {
  ASSESSORS,
  ROLE_LABEL,
  type Action,
  type Actor,
  type InspectionInput,
  type NewPointInput,
  type Point,
  type Professional,
} from './types';

export class ActionError extends Error {}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ActionError(message);
}

export function actorName(actor: Actor): string {
  return actor.role === 'ULS' ? (actor.uls ?? 'ULS') : ROLE_LABEL[actor.role];
}

function withEvent(point: Point, actor: Actor, now: Date, text: string, note = ''): Point {
  return {
    ...point,
    events: [...point.events, { at: toStamp(now), role: actor.role, actor: actorName(actor), text, note }],
  };
}

function checkPastDate(date: ISODate, today: ISODate, what: string): void {
  check(isValidDate(date), `Indique ${what}.`);
  check(date <= today, `${what[0]!.toUpperCase()}${what.slice(1)} não pode ser no futuro.`);
}

function checkInspection(i: InspectionInput, today: ISODate): void {
  checkPastDate(i.date, today, 'a data da vistoria');
  check(i.checklist.length > 0, 'A checklist da vistoria está vazia.');
  if (i.outcome === 'conforme') {
    check(
      i.checklist.every((c) => c.ok),
      'Para registar como conforme, todos os pontos da checklist têm de estar verificados.',
    );
  } else {
    check(i.notes.trim(), 'Indique o que não está conforme.');
  }
}

export const REQUIRED_DETAILS = [
  ['name', 'o nome do ponto'],
  ['kind', 'o tipo de estabelecimento'],
  ['operator', 'a entidade promotora'],
  ['address', 'a morada'],
  ['municipality', 'o concelho'],
  ['district', 'o distrito'],
  ['uls', 'a ULS'],
  ['contactName', 'o responsável'],
  ['contactEmail', 'o e-mail de contacto'],
] as const;

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

export function createPoint(id: string, input: NewPointInput, actor: Actor, now: Date): Point {
  const today = toISODate(now);
  check(actor.role === 'ULS', 'Só a ULS pode submeter pedidos.');
  check(actor.uls === input.uls, 'A ULS só pode submeter pedidos do seu território.');
  for (const [field, label] of REQUIRED_DETAILS) check(input[field].trim(), `Indique ${label}.`);
  check(isEmail(input.contactEmail), 'O e-mail de contacto não é válido.');
  checkInspection(input.inspection, today);
  check(input.inspection.outcome === 'conforme', 'O pedido só pode ser submetido com a vistoria conforme.');

  const { inspection, ...details } = input;
  const trimmed = Object.fromEntries(Object.entries(details).map(([k, v]) => [k, v.trim()])) as typeof details;
  const point: Point = {
    ...trimmed,
    id,
    createdOn: today,
    inspections: [{ ...inspection, kind: 'inicial', recordedOn: today, notes: inspection.notes.trim() }],
    opinions: {
      DGS: { status: 'pendente', note: '', since: today },
      DESNS: { status: 'pendente', note: '', since: today },
    },
    protocol: null,
    professionals: [],
    events: [],
  };
  return withEvent(point, actor, now, 'Submeteu o pedido com o relatório de vistoria');
}

/** Devolve um novo ponto; lança ActionError se o perfil não puder ou os dados forem inválidos. */
export function applyAction(point: Point, action: Action, actor: Actor, now: Date): Point {
  const today = toISODate(now);
  const derived = deriveStatus(point, today);
  if (actor.role === 'ULS') check(actor.uls === point.uls, 'Este ponto pertence a outra ULS.');

  switch (action.type) {
    case 'opinion': {
      const role = actor.role;
      check(role === 'DGS' || role === 'DESNS', 'Só a DGS e a DE-SNS dão parecer.');
      check(derived.status !== 'recusado', 'O pedido já foi recusado.');
      check(point.opinions[role].status === 'pendente', 'Não há parecer pendente desta entidade.');
      const note = action.note.trim();
      check(action.verdict === 'favoravel' || note, 'Escreva uma nota a justificar.');
      const text = {
        favoravel: 'Deu parecer favorável',
        desfavoravel: 'Deu parecer desfavorável',
        elementos: 'Pediu elementos',
      }[action.verdict];
      const opinions = { ...point.opinions, [role]: { status: action.verdict, note, since: today } };
      return withEvent({ ...point, opinions }, actor, now, text, note);
    }
    case 'answer': {
      check(actor.role === 'ULS', 'Só a ULS responde a pedidos de elementos.');
      check(ASSESSORS.includes(action.to), 'Entidade desconhecida.');
      check(point.opinions[action.to].status === 'elementos', 'Esta entidade não pediu elementos.');
      const note = action.note.trim();
      check(note, 'Escreva a resposta.');
      const opinions = { ...point.opinions, [action.to]: { status: 'pendente', note: '', since: today } };
      const attached = action.attachmentName ? ` (anexo: ${action.attachmentName})` : '';
      return withEvent({ ...point, opinions }, actor, now, `Respondeu à ${ROLE_LABEL[action.to]}${attached}`, note);
    }
    case 'protocol': {
      check(actor.role === 'ULS', 'Só a ULS regista o protocolo.');
      check(derived.status === 'aguarda_protocolo', 'O protocolo só pode ser registado após os dois pareceres favoráveis.');
      check(!point.protocol, 'O protocolo já está registado.');
      checkPastDate(action.signedOn, today, 'a data de assinatura');
      check(action.signedOn >= point.createdOn, 'A assinatura não pode ser anterior ao pedido.');
      const protocol = { signedOn: action.signedOn, recordedOn: today };
      return withEvent({ ...point, protocol }, actor, now, 'Registou o protocolo assinado');
    }
    case 'professionals': {
      check(actor.role === 'ULS', 'Só a ULS envia a lista de profissionais.');
      const approved = ASSESSORS.every((a) => point.opinions[a].status === 'favoravel');
      check(approved, 'Os profissionais só podem ser enviados após os dois pareceres favoráveis.');
      check(action.list.length > 0, 'Indique pelo menos um profissional.');
      const licences = new Set(point.professionals.map((p) => p.licence.toLowerCase()));
      const added: Professional[] = action.list.map((p, i) => {
        const name = p.name.trim();
        const licence = p.licence.trim();
        const job = p.job.trim();
        check(name && licence && job, 'Preencha nome, n.º de cédula e função de cada profissional.');
        const key = licence.toLowerCase();
        check(!licences.has(key), `A cédula ${licence} está repetida.`);
        licences.add(key);
        return {
          id: `${point.id}-p${point.professionals.length + i + 1}`,
          name,
          licence,
          job,
          addedOn: today,
          accessGrantedOn: null,
        };
      });
      const text = added.length === 1 ? 'Enviou 1 profissional' : `Enviou ${added.length} profissionais`;
      return withEvent({ ...point, professionals: [...point.professionals, ...added] }, actor, now, text);
    }
    case 'grant': {
      check(actor.role === 'SPMS', 'Só a SPMS concede acesso à plataforma.');
      check(
        derived.tasks.some((t) => t.kind === 'grant'),
        'Faltam passos antes de conceder acesso.',
      );
      const pending = point.professionals.filter((p) => !p.accessGrantedOn);
      const ids = action.ids === 'all' ? pending.map((p) => p.id) : action.ids;
      check(ids.length > 0, 'Escolha pelo menos um profissional.');
      check(
        ids.every((id) => pending.some((p) => p.id === id)),
        'Há profissionais que já têm acesso ou não existem.',
      );
      const names = pending.filter((p) => ids.includes(p.id)).map((p) => p.name);
      const professionals = point.professionals.map((p) => (ids.includes(p.id) ? { ...p, accessGrantedOn: today } : p));
      return withEvent({ ...point, professionals }, actor, now, `Concedeu acesso à plataforma: ${names.join(', ')}`);
    }
    case 'renewal': {
      check(actor.role === 'ULS', 'Só a ULS regista vistorias.');
      check(
        derived.status === 'a_renovar' || derived.status === 'em_atraso' || derived.status === 'suspenso',
        'Ainda não é altura de renovar este ponto.',
      );
      checkInspection(action.inspection, today);
      const inspection = {
        ...action.inspection,
        notes: action.inspection.notes.trim(),
        kind: 'renovacao' as const,
        recordedOn: today,
      };
      const text =
        inspection.outcome === 'conforme'
          ? 'Registou vistoria de renovação conforme'
          : 'Registou vistoria não conforme: ponto suspenso';
      return withEvent({ ...point, inspections: [...point.inspections, inspection] }, actor, now, text, inspection.notes);
    }
    default:
      throw new ActionError('Ação desconhecida.');
  }
}

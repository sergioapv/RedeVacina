import type { ISODate } from './dates';

export type Role = 'ULS' | 'DGS' | 'DESNS' | 'SPMS';
export type Assessor = 'DGS' | 'DESNS';

export interface Actor {
  role: Role;
  /** Obrigatório quando role = 'ULS'. */
  uls?: string;
}

export type Verdict = 'favoravel' | 'desfavoravel' | 'elementos';

export interface Opinion {
  status: 'pendente' | Verdict;
  note: string;
  /** Data em que entrou neste estado. */
  since: ISODate;
}

export interface ChecklistItem {
  label: string;
  ok: boolean;
}

export interface Inspection {
  kind: 'inicial' | 'renovacao';
  date: ISODate;
  recordedOn: ISODate;
  outcome: 'conforme' | 'nao_conforme';
  checklist: ChecklistItem[];
  notes: string;
  attachmentName: string;
}

export interface Protocol {
  signedOn: ISODate;
  recordedOn: ISODate;
}

export interface Professional {
  id: string;
  name: string;
  licence: string;
  job: string;
  addedOn: ISODate;
  accessGrantedOn: ISODate | null;
}

export interface HistoryEvent {
  /** Data e hora local "AAAA-MM-DDTHH:mm". */
  at: string;
  role: Role;
  actor: string;
  text: string;
  note: string;
}

export interface PointDetails {
  name: string;
  kind: string;
  sector: 'Privado' | 'Social';
  operator: string;
  address: string;
  municipality: string;
  district: string;
  uls: string;
  contactName: string;
  contactEmail: string;
}

export interface Point extends PointDetails {
  id: string;
  createdOn: ISODate;
  inspections: Inspection[];
  opinions: Record<Assessor, Opinion>;
  protocol: Protocol | null;
  professionals: Professional[];
  events: HistoryEvent[];
}

export interface InspectionInput {
  date: ISODate;
  outcome: 'conforme' | 'nao_conforme';
  checklist: ChecklistItem[];
  notes: string;
  attachmentName: string;
}

export interface NewPointInput extends PointDetails {
  inspection: InspectionInput;
}

export interface ProfessionalInput {
  name: string;
  licence: string;
  job: string;
}

export type Action =
  | { type: 'opinion'; verdict: Verdict; note: string }
  | { type: 'answer'; to: Assessor; note: string; attachmentName: string }
  | { type: 'protocol'; signedOn: ISODate }
  | { type: 'professionals'; list: ProfessionalInput[] }
  | { type: 'grant'; ids: string[] | 'all' }
  | { type: 'renewal'; inspection: InspectionInput };

export const ROLE_LABEL: Record<Role, string> = {
  ULS: 'ULS',
  DGS: 'DGS',
  DESNS: 'DE-SNS',
  SPMS: 'SPMS',
};

export const ASSESSORS: readonly Assessor[] = ['DGS', 'DESNS'];

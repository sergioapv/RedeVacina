import { useRef, useState, type FormEvent } from 'react';
import { formatDate } from '../../domain/dates';
import { CHECKLIST, JOBS } from '../../domain/reference';
import { ROLE_LABEL, type Assessor, type InspectionInput, type Point, type ProfessionalInput, type Verdict } from '../../domain/types';
import { Attachment, Field } from '../components';
import { useApp } from '../context';
import { useDraft } from '../hooks';

/** Trata o envio: impede duplos toques e mostra os erros do domínio junto ao botão. */
function useSubmit() {
  const [error, setError] = useState('');
  const busy = useRef(false);
  const submit = (run: () => Promise<unknown>) => async (e?: FormEvent) => {
    e?.preventDefault();
    if (busy.current) return;
    busy.current = true;
    setError('');
    try {
      await run();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível guardar.');
    } finally {
      busy.current = false;
    }
  };
  const alert = error ? (
    <p className="error" role="alert">
      {error}
    </p>
  ) : null;
  return { submit, alert };
}

const VERDICTS: { value: Verdict; label: string; help: string }[] = [
  { value: 'favoravel', label: 'Favorável', help: 'O pedido avança.' },
  { value: 'elementos', label: 'Pedir elementos', help: 'Volta à ULS para completar.' },
  { value: 'desfavoravel', label: 'Desfavorável', help: 'Recusado depois de ambos os pareceres.' },
];

export function OpinionForm({ point }: { point: Point }) {
  const { apply, role } = useApp();
  const [draft, setDraft, clear] = useDraft<{ verdict: Verdict | ''; note: string }>(`parecer/${point.id}/${role}`, { verdict: '', note: '' });
  const { submit, alert } = useSubmit();
  return (
    <form
      noValidate
      onSubmit={submit(async () => {
        if (!draft.verdict) throw new Error('Escolha o parecer.');
        await apply(point.id, { type: 'opinion', verdict: draft.verdict, note: draft.note }, 'Parecer registado.');
        clear();
      })}
    >
      <fieldset className="choices">
        <legend>Parecer da {ROLE_LABEL[role]}</legend>
        {VERDICTS.map((v) => (
          <label key={v.value} className="choice">
            <input type="radio" name="parecer" checked={draft.verdict === v.value} onChange={() => setDraft({ ...draft, verdict: v.value })} />
            <span>
              <strong>{v.label}</strong>
              <small>{v.help}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <Field label={draft.verdict === 'favoravel' || !draft.verdict ? 'Nota (opcional)' : 'Nota (obrigatória)'}>
        {(p) => <textarea {...p} rows={3} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />}
      </Field>
      {alert}
      <button className="button">Registar parecer</button>
    </form>
  );
}

export function AnswerForm({ point, to }: { point: Point; to: Assessor }) {
  const { apply } = useApp();
  const [draft, setDraft, clear] = useDraft(`resposta/${point.id}/${to}`, { note: '', attachmentName: '' });
  const { submit, alert } = useSubmit();
  const asked = point.opinions[to];
  return (
    <form
      noValidate
      onSubmit={submit(async () => {
        await apply(point.id, { type: 'answer', to, ...draft }, 'Resposta enviada.');
        clear();
      })}
    >
      <blockquote>
        <p>{asked.note}</p>
        <footer>
          Pedido pela {ROLE_LABEL[to]} em {formatDate(asked.since)}
        </footer>
      </blockquote>
      <Field label={`Resposta à ${ROLE_LABEL[to]}`}>
        {(p) => <textarea {...p} rows={3} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />}
      </Field>
      <Attachment label="Anexo (opcional)" value={draft.attachmentName} onChange={(attachmentName) => setDraft({ ...draft, attachmentName })} />
      {alert}
      <button className="button">Enviar à {ROLE_LABEL[to]}</button>
    </form>
  );
}

export function ProtocolForm({ point }: { point: Point }) {
  const { apply, today } = useApp();
  const [signedOn, setSignedOn, clear] = useDraft(`protocolo/${point.id}`, '');
  const { submit, alert } = useSubmit();
  return (
    <form
      noValidate
      onSubmit={submit(async () => {
        await apply(point.id, { type: 'protocol', signedOn }, 'Protocolo registado.');
        clear();
      })}
    >
      <h3>Protocolo</h3>
      <Field label="Data de assinatura" hint="É válido durante 2 anos a partir desta data.">
        {(p) => <input {...p} type="date" min={point.createdOn} max={today} value={signedOn} onChange={(e) => setSignedOn(e.target.value)} />}
      </Field>
      {alert}
      <button className="button">Registar protocolo</button>
    </form>
  );
}

const EMPTY_PERSON: ProfessionalInput = { name: '', licence: '', job: 'Enfermeiro' };

export function ProfessionalsForm({ point }: { point: Point }) {
  const { apply } = useApp();
  const [list, setList, clear] = useDraft<ProfessionalInput[]>(`profissionais/${point.id}`, [EMPTY_PERSON]);
  const { submit, alert } = useSubmit();
  const set = (i: number, patch: Partial<ProfessionalInput>) => setList(list.map((p, j) => (i === j ? { ...p, ...patch } : p)));
  return (
    <form
      noValidate
      onSubmit={submit(async () => {
        await apply(point.id, { type: 'professionals', list: list.filter((p) => p.name.trim() || p.licence.trim()) }, 'Lista de profissionais enviada.');
        clear();
      })}
    >
      <h3>Profissionais</h3>
      {list.map((person, i) => (
        <fieldset key={i} className="person">
          <legend>Profissional {i + 1}</legend>
          <Field label="Nome">{(p) => <input {...p} autoComplete="off" value={person.name} onChange={(e) => set(i, { name: e.target.value })} />}</Field>
          <Field label="N.º de cédula">
            {(p) => <input {...p} autoComplete="off" value={person.licence} onChange={(e) => set(i, { licence: e.target.value })} />}
          </Field>
          <Field label="Função">
            {(p) => (
              <select {...p} value={person.job} onChange={(e) => set(i, { job: e.target.value })}>
                {JOBS.map((j) => (
                  <option key={j}>{j}</option>
                ))}
              </select>
            )}
          </Field>
          {list.length > 1 && (
            <button type="button" className="button quiet" onClick={() => setList(list.filter((_, j) => j !== i))}>
              Retirar
            </button>
          )}
        </fieldset>
      ))}
      <button type="button" className="button secondary" onClick={() => setList([...list, EMPTY_PERSON])}>
        Juntar outra pessoa
      </button>
      {alert}
      <button className="button">Enviar lista</button>
    </form>
  );
}

export function GrantForm({ point }: { point: Point }) {
  const { apply } = useApp();
  const pending = point.professionals.filter((p) => !p.accessGrantedOn);
  const [skipped, setSkipped, clear] = useDraft<string[]>(`acesso/${point.id}`, []);
  const chosen = pending.filter((p) => !skipped.includes(p.id));
  const { submit, alert } = useSubmit();
  const all = chosen.length === pending.length;
  return (
    <form
      onSubmit={submit(async () => {
        await apply(point.id, { type: 'grant', ids: all ? 'all' : chosen.map((p) => p.id) }, 'Acesso concedido.');
        clear();
      })}
    >
      <fieldset className="choices">
        <legend>Acesso à plataforma de registo</legend>
        {pending.map((p) => (
          <label key={p.id} className="choice">
            <input
              type="checkbox"
              checked={!skipped.includes(p.id)}
              onChange={(e) => setSkipped(e.target.checked ? skipped.filter((id) => id !== p.id) : [...skipped, p.id])}
            />
            <span>
              <strong>{p.name}</strong>
              <small>
                {p.job} · cédula {p.licence}
              </small>
            </span>
          </label>
        ))}
      </fieldset>
      {alert}
      <button className="button" disabled={!chosen.length}>
        {all ? (pending.length === 1 ? 'Conceder acesso' : `Conceder acesso a todos (${pending.length})`) : `Conceder acesso a ${chosen.length}`}
      </button>
    </form>
  );
}

export function ChecklistFields({ checked, onChange }: { checked: boolean[]; onChange(next: boolean[]): void }) {
  return (
    <fieldset className="choices">
      <legend>Checklist da vistoria (ilustrativa)</legend>
      {CHECKLIST.map((label, i) => (
        <label key={label} className="choice">
          <input type="checkbox" checked={checked[i] ?? false} onChange={(e) => onChange(CHECKLIST.map((_, j) => (i === j ? e.target.checked : (checked[j] ?? false))))} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

export interface InspectionDraft {
  date: string;
  checked: boolean[];
  notes: string;
  attachmentName: string;
}

export const toInspection = (d: InspectionDraft, outcome: InspectionInput['outcome']): InspectionInput => ({
  date: d.date,
  outcome,
  checklist: CHECKLIST.map((label, i) => ({ label, ok: d.checked[i] ?? false })),
  notes: d.notes,
  attachmentName: d.attachmentName,
});

export function RenewalForm({ point }: { point: Point }) {
  const { apply, today } = useApp();
  const [draft, setDraft, clear] = useDraft<InspectionDraft & { outcome: InspectionInput['outcome'] | '' }>(`renovacao/${point.id}`, {
    date: today,
    checked: [],
    notes: '',
    attachmentName: '',
    outcome: '',
  });
  const { submit, alert } = useSubmit();
  return (
    <form
      noValidate
      onSubmit={submit(async () => {
        if (!draft.outcome) throw new Error('Indique o resultado da vistoria.');
        const done = draft.outcome === 'conforme' ? 'Renovação registada.' : 'Ponto suspenso.';
        await apply(point.id, { type: 'renewal', inspection: toInspection(draft, draft.outcome) }, done);
        clear();
      })}
    >
      <Field label="Data da vistoria">
        {(p) => <input {...p} type="date" max={today} value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />}
      </Field>
      <ChecklistFields checked={draft.checked} onChange={(checked) => setDraft({ ...draft, checked })} />
      <fieldset className="choices">
        <legend>Resultado</legend>
        {(
          [
            ['conforme', 'Conforme', 'Prolonga a validade por 2 anos.'],
            ['nao_conforme', 'Não conforme', 'O ponto fica suspenso.'],
          ] as const
        ).map(([value, label, help]) => (
          <label key={value} className="choice">
            <input type="radio" name="resultado" checked={draft.outcome === value} onChange={() => setDraft({ ...draft, outcome: value })} />
            <span>
              <strong>{label}</strong>
              <small>{help}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <Field label={draft.outcome === 'nao_conforme' ? 'O que não está conforme (obrigatório)' : 'Observações (opcional)'}>
        {(p) => <textarea {...p} rows={3} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />}
      </Field>
      <Attachment label="Relatório (opcional)" value={draft.attachmentName} onChange={(attachmentName) => setDraft({ ...draft, attachmentName })} />
      {alert}
      <button className="button">Registar vistoria</button>
    </form>
  );
}

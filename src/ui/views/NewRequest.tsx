import { useEffect, useRef, useState } from 'react';
import { isEmail } from '../../domain/actions';
import { formatDate } from '../../domain/dates';
import { CHECKLIST, POINT_KINDS, ULS_TERRITORY } from '../../domain/reference';
import type { PointDetails } from '../../domain/types';
import { Attachment, Field, Form } from '../components';
import { useApp } from '../context';
import { useDraft } from '../hooks';
import { ChecklistFields, toInspection, type InspectionDraft } from './forms';

type Draft = InspectionDraft & Omit<PointDetails, 'uls' | 'district'> & { step: number };

const EMPTY: Draft = {
  step: 0,
  name: '',
  kind: '',
  sector: 'Privado',
  operator: '',
  address: '',
  municipality: '',
  contactName: '',
  contactEmail: '',
  date: '',
  checked: [],
  notes: '',
  attachmentName: '',
};

const STEPS = ['Dados do ponto', 'Vistoria', 'Rever e submeter'];
type Errors = Partial<Record<keyof Draft, string>>;

function validate(d: Draft, step: number, today: string): Errors {
  const errors: Errors = {};
  if (step === 0) {
    if (!d.name.trim()) errors.name = 'Indique o nome do ponto.';
    if (!d.kind) errors.kind = 'Escolha o tipo.';
    if (!d.operator.trim()) errors.operator = 'Indique a entidade promotora.';
    if (!d.address.trim()) errors.address = 'Indique a morada.';
    if (!d.municipality) errors.municipality = 'Escolha o concelho.';
    if (!d.contactName.trim()) errors.contactName = 'Indique o responsável.';
    if (!isEmail(d.contactEmail)) errors.contactEmail = 'Indique um e-mail válido, como nome@exemplo.pt.';
  }
  if (step === 1) {
    if (!d.date) errors.date = 'Indique a data da vistoria.';
    else if (d.date > today) errors.date = 'A data não pode ser no futuro.';
    if (!CHECKLIST.every((_, i) => d.checked[i]))
      errors.checked = 'Para submeter, a vistoria tem de ter todos os pontos verificados.';
  }
  return errors;
}

export function NewRequest() {
  const { role, uls, today, viewAs, create, go } = useApp();
  const [draft, setDraft, clear] = useDraft<Draft>(`pedido/${uls}`, EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState('');
  const busy = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(draft.step);
  const step = Math.min(Math.max(draft.step, 0), STEPS.length - 1);

  useEffect(() => {
    if (previousStep.current !== step) {
      previousStep.current = step;
      window.scrollTo(0, 0);
      heading.current?.focus({ preventScroll: true });
    }
  }, [step]);

  if (role !== 'ULS') {
    return (
      <div className="empty">
        <h1>Novo pedido</h1>
        <p>Só a ULS submete pedidos.</p>
        <button type="button" className="button" onClick={() => viewAs('ULS')}>
          Ver como {uls}
        </button>
      </div>
    );
  }

  const territory = ULS_TERRITORY[uls]!;
  const set = (patch: Partial<Draft>) => {
    setDraft({ ...draft, ...patch });
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch))));
  };
  const district = territory.find((t) => t.municipality === draft.municipality)?.district ?? '';

  const focusError = () =>
    window.setTimeout(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"], .choices input')?.focus(), 0);

  const submit = async () => {
    if (busy.current) return;
    setFailure('');
    // No último passo confirma-se tudo outra vez: o rascunho pode ser antigo.
    const toCheck = step === 2 ? [0, 1] : [step];
    for (const s of toCheck) {
      const found = validate(draft, s, today);
      if (Object.keys(found).length) {
        setErrors(found);
        if (s !== step) set({ step: s });
        focusError();
        return;
      }
    }
    if (step < 2) {
      set({ step: step + 1 });
      return;
    }
    busy.current = true;
    try {
      const { step: _step, date: _date, checked: _checked, notes: _notes, attachmentName: _file, ...details } = draft;
      const point = await create({ ...details, district, uls, inspection: toInspection(draft, 'conforme') });
      clear();
      go(`ponto-${point.id}`);
    } catch (err) {
      setFailure(err instanceof Error ? err.message : 'Não foi possível submeter.');
    } finally {
      busy.current = false;
    }
  };

  const text = (key: 'name' | 'operator' | 'address' | 'contactName' | 'contactEmail', label: string, type = 'text') => (
    <Field label={label} error={errors[key]}>
      {(p) => <input {...p} type={type} autoComplete="off" value={draft[key]} onChange={(e) => set({ [key]: e.target.value })} />}
    </Field>
  );

  return (
    <div className="narrow">
      <div className="heading">
        <h1>Novo pedido</h1>
        <p>{uls}. O que escrever fica guardado neste aparelho até submeter.</p>
      </div>

      <ol className="steps" aria-label="Passos">
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={i === step ? 'current' : i < step ? 'done' : undefined}
            aria-current={i === step ? 'step' : undefined}
          >
            <span>{label}</span>
          </li>
        ))}
      </ol>

      <Form formRef={form} onSubmit={submit}>
        <h2 ref={heading} tabIndex={-1}>
          {STEPS[step]}
        </h2>

        {step === 0 && (
          <>
            {text('name', 'Nome do ponto')}
            <Field label="Tipo de estabelecimento" error={errors.kind}>
              {(p) => (
                <select {...p} value={draft.kind} onChange={(e) => set({ kind: e.target.value })}>
                  <option value="">Escolher</option>
                  {POINT_KINDS.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Setor">
              {(p) => (
                <select {...p} value={draft.sector} onChange={(e) => set({ sector: e.target.value as Draft['sector'] })}>
                  <option>Privado</option>
                  <option>Social</option>
                </select>
              )}
            </Field>
            {text('operator', 'Entidade promotora')}
            {text('address', 'Morada')}
            <Field label="Concelho" error={errors.municipality} hint={district ? `Distrito de ${district}` : undefined}>
              {(p) => (
                <select {...p} value={draft.municipality} onChange={(e) => set({ municipality: e.target.value })}>
                  <option value="">Escolher</option>
                  {territory.map((t) => (
                    <option key={t.municipality}>{t.municipality}</option>
                  ))}
                </select>
              )}
            </Field>
            {text('contactName', 'Responsável')}
            {text('contactEmail', 'E-mail de contacto', 'email')}
          </>
        )}

        {step === 1 && (
          <>
            <Field label="Data da vistoria" error={errors.date}>
              {(p) => <input {...p} type="date" max={today} value={draft.date} onChange={(e) => set({ date: e.target.value })} />}
            </Field>
            <ChecklistFields checked={draft.checked} onChange={(checked) => set({ checked })} />
            {errors.checked && (
              <p className="error" role="alert">
                {errors.checked}
              </p>
            )}
            <Field label="Observações (opcional)">
              {(p) => <textarea {...p} rows={3} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} />}
            </Field>
            <Attachment
              label="Relatório de vistoria (opcional)"
              value={draft.attachmentName}
              onChange={(attachmentName) => set({ attachmentName })}
            />
          </>
        )}

        {step === 2 && (
          <>
            <dl className="review">
              <dt>Nome</dt>
              <dd>{draft.name}</dd>
              <dt>Tipo</dt>
              <dd>
                {draft.kind}, setor {draft.sector.toLowerCase()}
              </dd>
              <dt>Entidade promotora</dt>
              <dd>{draft.operator}</dd>
              <dt>Morada</dt>
              <dd>
                {draft.address}, {draft.municipality} ({district})
              </dd>
              <dt>Responsável</dt>
              <dd>
                {draft.contactName}, {draft.contactEmail}
              </dd>
              <dt>Vistoria</dt>
              <dd>Conforme, {draft.date && formatDate(draft.date)}</dd>
              <dt>Anexo</dt>
              <dd>{draft.attachmentName || 'Sem anexo'}</dd>
            </dl>
            <p>Ao submeter, o pedido segue ao mesmo tempo para a DGS e para a DE-SNS.</p>
          </>
        )}

        {failure && (
          <p className="error" role="alert">
            {failure}
          </p>
        )}
        <div className="row-buttons">
          {step > 0 && (
            <button type="button" className="button secondary" onClick={() => set({ step: step - 1 })}>
              Anterior
            </button>
          )}
          <button type="button" className="button" onClick={submit}>
            {step < 2 ? 'Continuar' : 'Submeter pedido'}
          </button>
        </div>
      </Form>
    </div>
  );
}

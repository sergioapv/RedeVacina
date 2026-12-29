import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import type { Status } from '../domain/status';
import { STATUS_LABEL } from '../domain/status';
import { ROLE_LABEL, type Role } from '../domain/types';
import { useApp } from './context';

export function Link({
  to,
  children,
  ...rest
}: {
  to: string;
  children: ReactNode;
  className?: string;
  'aria-current'?: 'page';
}) {
  const { go } = useApp();
  return (
    <a
      {...rest}
      href={`#${to}`}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        go(to);
      }}
    >
      {children}
    </a>
  );
}

/* Cada estado tem forma própria, para não depender só da cor. */
const ICONS: Record<Status, ReactNode> = {
  em_parecer: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 2a6 6 0 0 1 0 12Z" className="fill" />
    </>
  ),
  aguarda_uls: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M10 5.5 6.5 8l3.500 2.500" />
    </>
  ),
  aguarda_protocolo: <path d="M4 2h5.500L12 4.500V14H4ZM6 7h4M6 10h4" />,
  aguarda_spms: (
    <>
      <circle cx="5.500" cy="8" r="3" />
      <path d="M8.500 8H15M12.500 8v3" />
    </>
  ),
  ativo: (
    <>
      <circle cx="8" cy="8" r="7" className="fill" />
      <path d="m4.800 8.200 2.200 2.200 4.200-4.400" className="cut" />
    </>
  ),
  a_renovar: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 4.500V8l2.500 1.500" />
    </>
  ),
  em_atraso: (
    <>
      <path d="M8 1.500 15 14H1Z" />
      <path d="M8 6.500v3M8 11.800v.1" />
    </>
  ),
  suspenso: (
    <>
      <circle cx="8" cy="8" r="7" className="fill" />
      <path d="M4.500 8h7" className="cut" />
    </>
  ),
  recusado: <path d="m4 4 8 8M12 4l-8 8" />,
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`badge badge-${status}`}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        {ICONS[status]}
      </svg>
      {STATUS_LABEL[status]}
    </span>
  );
}

export const ago = (days: number) => (days === 0 ? 'desde hoje' : days === 1 ? 'há 1 dia' : `há ${days} dias`);

export const left = (days: number) => (days === 0 ? 'termina hoje' : days === 1 ? 'falta 1 dia' : `faltam ${days} dias`);

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function roleName(role: Role, uls: string): string {
  return role === 'ULS' ? uls : ROLE_LABEL[role];
}

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: (props: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }) => ReactNode;
}) {
  const id = useId();
  const described = error ? `${id}-erro` : hint ? `${id}-ajuda` : undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': described })}
      {error ? (
        <p className="error" id={`${id}-erro`}>
          {error}
        </p>
      ) : hint ? (
        <p className="hint" id={`${id}-ajuda`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Só guarda o nome do ficheiro: os anexos são simulados. */
export function Attachment({ label, value, onChange }: { label: string; value: string; onChange(name: string): void }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <Field label={label} hint="No protótipo só fica registado o nome do ficheiro.">
      {(props) => (
        <div className="attachment">
          <input
            {...props}
            ref={ref}
            type="file"
            className="visually-hidden"
            onChange={(e) => onChange(e.target.files?.[0]?.name ?? '')}
          />
          <button type="button" className="button secondary" onClick={() => ref.current?.click()}>
            {value ? 'Trocar ficheiro' : 'Escolher ficheiro'}
          </button>
          {value && (
            <>
              <span className="filename">{value}</span>
              <button
                type="button"
                className="button quiet"
                onClick={() => {
                  if (ref.current) ref.current.value = '';
                  onChange('');
                }}
              >
                Remover
              </button>
            </>
          )}
        </div>
      )}
    </Field>
  );
}

/**
 * Formulário sem submissão nativa: um iframe em sandbox sem "allow-forms" bloqueia-a.
 * O botão principal é type="button" e chama onSubmit; a tecla Enter nos campos faz o mesmo.
 */
export function Form({ onSubmit, children, formRef }: { onSubmit(): void; children: ReactNode; formRef?: Ref<HTMLFormElement> }) {
  const onKeyDown = (e: KeyboardEvent) => {
    const field = e.target;
    if (e.key !== 'Enter' || !(field instanceof HTMLInputElement) || field.type === 'file') return;
    e.preventDefault();
    onSubmit();
  };
  return (
    <form ref={formRef} noValidate onSubmit={(e) => e.preventDefault()} onKeyDown={onKeyDown}>
      {children}
    </form>
  );
}

export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose(): void;
  children: (close: () => void) => ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose}>
      <h2 id={id}>{title}</h2>
      {children(() => ref.current?.close())}
    </dialog>
  );
}

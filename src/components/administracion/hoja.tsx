'use client';

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { roleOf } from '@/lib/administration';
import { PANELS } from '@/lib/panels';

/** Ventana de un formulario. Se monta abierta y avisa si se cierra con cambios. */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const changed = useRef(false);
  useEffect(() => {
    const before = document.activeElement;
    dialog.current?.showModal();
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, []);
  const close = () => {
    if (
      !changed.current ||
      window.confirm('Hay cambios sin guardar. ¿Quieres descartarlos?')
    )
      onClose();
  };
  return (
    <dialog
      ref={dialog}
      className="ventana hoja"
      aria-labelledby={heading}
      onInput={() => (changed.current = true)}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="titulo">
        <h2 id={heading}>{title}</h2>
        <button type="button" className="boton" onClick={close}>
          Cerrar
        </button>
      </div>
      {children}
    </dialog>
  );
}

export type Errors = Record<string, string>;
const FormErrors = createContext<Errors>({});

/**
 * Formulario que valida al enviar: resume los errores arriba, los repite junto a
 * cada campo y, si el servidor falla, conserva lo escrito.
 */
export function AdminForm({
  submit,
  danger = false,
  validate,
  save,
  extra,
  children,
}: {
  submit: string;
  danger?: boolean;
  validate?: (form: FormData) => Errors;
  /** Devuelve el motivo si no se pudo guardar. */
  save: (form: FormData) => Promise<string | void>;
  extra?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const summary = useRef<HTMLDivElement>(null);
  const wrong = Object.entries(errors);
  useEffect(() => {
    if (wrong.length || failure) summary.current?.focus();
    // Solo al enviar: corregir un campo no debe mover el foco.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saving]);
  return (
    <form
      noValidate
      onInput={(event) => {
        const field = (event.target as HTMLInputElement).closest(
          '[data-campo]',
        ) as HTMLElement | null;
        const name = field?.dataset.campo;
        if (name && errors[name])
          setErrors(Object.fromEntries(wrong.filter(([key]) => key !== name)));
      }}
      onSubmit={async (event) => {
        event.preventDefault();
        if (saving) return;
        const form = new FormData(event.currentTarget);
        setFailure('');
        setErrors({});
        setSaving(true);
        const found = validate?.(form) ?? {};
        if (Object.keys(found).length) setErrors(found);
        else setFailure((await save(form)) ?? '');
        setSaving(false);
      }}
    >
      {(wrong.length > 0 || failure) && !saving && (
        <div ref={summary} role="alert" tabIndex={-1} className="resumen-mal">
          <b>
            {failure
              ? failure
              : wrong.length === 1
                ? 'Falta corregir un dato'
                : `Faltan ${wrong.length} datos por corregir`}
          </b>
          {!failure && (
            <ul>
              {wrong.map(([name, message]) => (
                <li key={name}>
                  <a
                    href={`#campo-${name}`}
                    onClick={(event) => {
                      event.preventDefault();
                      document
                        .querySelector<HTMLElement>(
                          `[data-campo="${name}"] :is(input, select)`,
                        )
                        ?.focus();
                    }}
                  >
                    {message}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <FormErrors value={errors}>{children}</FormErrors>
      <div className="acciones">
        <button
          type="submit"
          className={danger ? 'boton lleno peligro' : 'boton lleno'}
          aria-disabled={saving}
        >
          {saving ? 'Un momento…' : submit}
        </button>
        {extra}
      </div>
    </form>
  );
}

function useField(name: string) {
  const error = useContext(FormErrors)[name];
  return {
    message: error && (
      <span className="mal" id={`mal-${name}`}>
        {error}
      </span>
    ),
    described: error ? `mal-${name}` : undefined,
    invalid: error ? true : undefined,
  };
}

export function TextField({
  name,
  label,
  hint,
  optional = false,
  ...input
}: {
  name: string;
  label: string;
  hint?: string;
  optional?: boolean;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const { message, described, invalid } = useField(name);
  return (
    <div className="dato" data-campo={name}>
      <label htmlFor={`campo-${name}`}>
        {label}
        {optional && ' (opcional)'}
      </label>
      <input
        id={`campo-${name}`}
        name={name}
        autoComplete="off"
        maxLength={120}
        aria-invalid={invalid}
        aria-describedby={
          [hint && `ayuda-${name}`, described].filter(Boolean).join(' ') ||
          undefined
        }
        {...input}
      />
      {hint && <small id={`ayuda-${name}`}>{hint}</small>}
      {message}
    </div>
  );
}

export function SelectField({
  name,
  label,
  options,
  value,
}: {
  name: string;
  label: string;
  options: ReadonlyArray<readonly [string | number, string]>;
  value?: string | number;
}) {
  const { message, described, invalid } = useField(name);
  return (
    <div className="dato" data-campo={name}>
      <label htmlFor={`campo-${name}`}>{label}</label>
      <select
        id={`campo-${name}`}
        name={name}
        defaultValue={value ?? ''}
        aria-invalid={invalid}
        aria-describedby={described}
      >
        <option value="">Elige una opción</option>
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
      {message}
    </div>
  );
}

/** Grupo de opciones con su nombre y su error. */
export function ChoiceGroup({
  name,
  legend,
  children,
}: {
  name: string;
  legend: string;
  children: React.ReactNode;
}) {
  const { message, described } = useField(name);
  return (
    <fieldset className="dato" data-campo={name} aria-describedby={described}>
      <legend>{legend}</legend>
      {children}
      {message}
    </fieldset>
  );
}

/** Los paneles de un rol, con el color que tienen en el menú. */
export function RolePanels({
  role,
  all = false,
}: {
  role: string | null;
  /** También los que no ve, tachados. */
  all?: boolean;
}) {
  const allowed: readonly string[] = roleOf(role)?.panels ?? [];
  return (
    <ul className="ve">
      {PANELS.filter(({ id }) => all || allowed.includes(id)).map(
        ({ id, name }) =>
          allowed.includes(id) ? (
            <li key={id} data-p={id}>
              {name}
            </li>
          ) : (
            <li key={id} className="no">
              <span className="solo">No ve </span>
              {name}
            </li>
          ),
      )}
    </ul>
  );
}

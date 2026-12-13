import type { ComponentChildren } from 'preact';

/** Legge i campi con FormData: niente form.elements.item / length / namedItem che collidono coi nomi. */
export function readForm(form: HTMLFormElement) {
  const fd = new FormData(form);
  return {
    str: (name: string) => String(fd.get(name) ?? '').trim(),
    all: (name: string) => fd.getAll(name).map(String),
    bool: (name: string) => fd.get(name) === 'on'
  };
}

export function Field({ label, hint, children, id }: { label: string; hint?: ComponentChildren; children: ComponentChildren; id?: string }) {
  return (
    <div class="field">
      <label class="field-label" for={id}>{label}</label>
      {children}
      {hint && <p class="field-hint">{hint}</p>}
    </div>
  );
}

export function Check({ name, label, checked, value }: { name: string; label: ComponentChildren; checked?: boolean; value?: string }) {
  return (
    <label class="check-row">
      <input type="checkbox" name={name} value={value} defaultChecked={checked} class="check-input" />
      <span class="check-box" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
      </span>
      <span>{label}</span>
    </label>
  );
}

export function SheetForm({ onSubmit, children, submit, extra }: {
  onSubmit: (form: HTMLFormElement) => void | Promise<void>;
  children: ComponentChildren;
  submit: string;
  extra?: ComponentChildren;
}) {
  return (
    <form
      class="sheet-form"
      noValidate={false}
      onSubmit={async (e) => {
        e.preventDefault();
        const f = e.currentTarget as HTMLFormElement;
        if (!f.reportValidity()) return;
        const btn = f.querySelector<HTMLButtonElement>('button[type=submit]');
        if (btn) btn.disabled = true;
        try { await onSubmit(f); } finally { if (btn) btn.disabled = false; }
      }}
    >
      <div class="sheet-body">{children}</div>
      <div class="sheet-foot">
        {extra}
        <button type="submit" class="btn btn-primary btn-grow">{submit}</button>
      </div>
    </form>
  );
}

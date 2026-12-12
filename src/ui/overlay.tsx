// Pannelli dal basso (<dialog> modali), schermate a tutto schermo e toast.
// I toast stanno in un popover che viene rialzato sopra l'ultimo dialog aperto:
// i dialog modali vivono nel top layer e altrimenti coprirebbero il toast.
import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { reducedMotion } from '../lib/device';
import { Icon } from './Icon';

const EASE_DRAWER = 'cubic-bezier(0.32, 0.72, 0, 1)';
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';

/* ---------------- Pannelli ---------------- */

export type SheetVariant = 'sheet' | 'full';
interface SheetSpec {
  id: number;
  title?: string;
  variant?: SheetVariant;
  label?: string;
  class?: string;
  render: (close: () => void) => ComponentChildren;
  onClosed?: () => void;
}

const sheets = signal<SheetSpec[]>([]);
const closers = new Map<number, () => void>();
let seq = 0;

export function openSheet(spec: Omit<SheetSpec, 'id'>): () => void {
  const id = ++seq;
  sheets.value = [...sheets.value, { ...spec, id }];
  return () => closers.get(id)?.();
}

export function closeAllSheets() {
  [...closers.values()].reverse().forEach((c) => c());
}

function SheetView({ s }: { s: SheetSpec }) {
  const ref = useRef<HTMLDialogElement>(null);
  const closing = useRef(false);

  const close = () => {
    const d = ref.current;
    if (!d || closing.current) return;
    closing.current = true;
    const finish = () => {
      closers.delete(s.id);
      if (d.open) d.close();
      sheets.value = sheets.value.filter((x) => x.id !== s.id);
      s.onClosed?.();
    };
    if (reducedMotion()) {
      d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: 'ease-out', fill: 'forwards' }).finished.then(finish, finish);
      return;
    }
    // Uscita interrompibile: parte dalla posizione attuale, anche se l'entrata non è finita.
    const from = getComputedStyle(d).transform;
    d.getAnimations().forEach((a) => a.cancel());
    const to = s.variant === 'full' ? 'translateY(24px)' : 'translateY(100%)';
    const anim = d.animate(
      s.variant === 'full'
        ? [{ opacity: 1, transform: from === 'none' ? 'none' : from }, { opacity: 0, transform: to }]
        : [{ transform: from === 'none' ? 'translateY(0)' : from }, { transform: to }],
      { duration: s.variant === 'full' ? 180 : 220, easing: EASE_DRAWER, fill: 'forwards' }
    );
    try { d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-out', fill: 'forwards', pseudoElement: '::backdrop' }); } catch { /* ok */ }
    anim.finished.then(finish, finish);
  };

  useLayoutEffect(() => {
    const d = ref.current!;
    closers.set(s.id, close);
    d.showModal();
    document.documentElement.classList.add('has-modal');
    raiseToasts();
    if (reducedMotion()) {
      d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' });
    } else if (s.variant === 'full') {
      d.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE_OUT });
    } else {
      d.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], { duration: 320, easing: EASE_DRAWER });
      try { d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out', pseudoElement: '::backdrop' }); } catch { /* ok */ }
    }
    // Il focus va al primo campo segnato con data-autofocus, altrimenti al pannello.
    const af = d.querySelector<HTMLElement>('[data-autofocus]');
    if (af) setTimeout(() => af.focus({ preventScroll: true }), s.variant === 'full' ? 0 : 340);
    return () => {
      closers.delete(s.id);
      if (!document.querySelector('dialog[open]')) document.documentElement.classList.remove('has-modal');
    };
  }, []);

  useEffect(() => () => {
    if (!document.querySelector('dialog[open]')) document.documentElement.classList.remove('has-modal');
  }, []);

  return (
    <dialog
      ref={ref}
      class={`${s.variant === 'full' ? 'screen' : 'sheet'} ${s.class || ''}`}
      aria-label={s.label || s.title}
      onCancel={(e) => { e.preventDefault(); close(); }}
      onClick={(e) => { if (e.target === ref.current && s.variant !== 'full') close(); }}
    >
      {s.variant === 'full' ? s.render(close) : (
        <div class="sheet-inner">
          <div class="sheet-grip" aria-hidden="true" />
          {s.title && (
            <header class="sheet-head">
              <h2>{s.title}</h2>
              <button type="button" class="icon-btn" aria-label="Chiudi" onClick={close}><Icon name="close" /></button>
            </header>
          )}
          {s.render(close)}
        </div>
      )}
    </dialog>
  );
}

export function SheetHost() {
  return <>{sheets.value.map((s) => <SheetView key={s.id} s={s} />)}</>;
}

/** Conferma con un pannello. Restituisce true se l'utente conferma. */
export function confirmSheet(opts: { title: string; body?: ComponentChildren; confirm: string; danger?: boolean; cancel?: string }): Promise<boolean> {
  return new Promise((resolve) => {
    let answered = false;
    openSheet({
      title: opts.title,
      onClosed: () => { if (!answered) resolve(false); },
      render: (close) => (
        <div class="sheet-body">
          {opts.body && <div class="confirm-body">{opts.body}</div>}
          <div class="sheet-actions">
            <button type="button" class="btn btn-secondary" onClick={close}>{opts.cancel || 'Annulla'}</button>
            <button
              type="button"
              class={`btn ${opts.danger ? 'btn-danger' : 'btn-primary'}`}
              data-autofocus
              onClick={() => { answered = true; resolve(true); close(); }}
            >{opts.confirm}</button>
          </div>
        </div>
      )
    });
  });
}

/* ---------------- Toast ---------------- */

interface ToastSpec { id: number; msg: string; action?: { label: string; fn: () => void }; leaving?: boolean }
const toasts = signal<ToastSpec[]>([]);
let toastHost: HTMLElement | null = null;
let tseq = 0;

export function toast(msg: string, opts: { action?: { label: string; fn: () => void }; duration?: number } = {}) {
  const id = ++tseq;
  // Un toast alla volta: il nuovo sostituisce il precedente.
  toasts.value = [{ id, msg, action: opts.action }];
  raiseToasts();
  const ms = opts.duration ?? (opts.action ? 6000 : 3200);
  setTimeout(() => dismissToast(id), ms);
}

function dismissToast(id: number) {
  if (!toasts.value.some((t) => t.id === id)) return;
  toasts.value = toasts.value.map((t) => (t.id === id ? { ...t, leaving: true } : t));
  setTimeout(() => { toasts.value = toasts.value.filter((t) => t.id !== id); }, reducedMotion() ? 0 : 160);
}

function raiseToasts() {
  const h = toastHost;
  if (!h) return;
  if (typeof h.showPopover === 'function') {
    try {
      if (h.matches(':popover-open')) h.hidePopover();
      h.showPopover();
      return;
    } catch { /* riserva sotto */ }
  }
  // Senza popover API: il contenitore dei toast si sposta dentro l'ultimo dialog aperto.
  const open = document.querySelectorAll('dialog[open]');
  const target = (open[open.length - 1] as HTMLElement) || document.body;
  if (h.parentElement !== target) target.appendChild(h);
}

export function ToastHost() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { toastHost = ref.current; raiseToasts(); }, []);
  useEffect(() => { raiseToasts(); }, [toasts.value.length]);
  return (
    <div ref={ref} class="toasts" popover="manual" role="status" aria-live="polite">
      {toasts.value.map((t) => (
        <div key={t.id} class={`toast${t.leaving ? ' is-leaving' : ''}`}>
          <span>{t.msg}</span>
          {t.action && (
            <button type="button" class="toast-action" onClick={() => { t.action!.fn(); dismissToast(t.id); }}>{t.action.label}</button>
          )}
        </div>
      ))}
    </div>
  );
}

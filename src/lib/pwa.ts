import { signal } from '@preact/signals';
import { saveSettings, settings } from '../db/store';

export const updateReady = signal(false);
let waiting: ServiceWorker | null = null;

interface BeforeInstallPromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
export const installEvent = signal<BeforeInstallPromptEvent | null>(null);

addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent.value = e as BeforeInstallPromptEvent; });
addEventListener('appinstalled', () => { installEvent.value = null; });

export async function promptInstall() {
  const e = installEvent.value;
  if (!e) return false;
  await e.prompt();
  const { outcome } = await e.userChoice;
  installEvent.value = null;
  return outcome === 'accepted';
}

export function registerSW() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  // Ricarica su controllerchange solo se all'avvio c'era già un service worker:
  // alla prima visita (magari da un link #import) la pagina non deve ricaricarsi.
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });

  const base = import.meta.env.BASE_URL;
  navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).then((reg) => {
    const markWaiting = (w: ServiceWorker | null) => {
      if (w && navigator.serviceWorker.controller) { waiting = w; updateReady.value = true; }
    };
    markWaiting(reg.waiting);
    const track = (w: ServiceWorker | null) => w?.addEventListener('statechange', () => { if (w.state === 'installed') markWaiting(w); });
    track(reg.installing);
    reg.addEventListener('updatefound', () => track(reg.installing));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => { /* senza service worker l'app funziona solo online */ });
}

export function applyUpdate() {
  if (waiting) waiting.postMessage({ type: 'SKIP_WAITING' });
  else location.reload();
}

/** Chiede al browser di non cancellare i dati. Va chiamata dopo il primo documento salvato. */
export async function requestPersist(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    const already = await navigator.storage.persisted();
    const ok = already || (await navigator.storage.persist());
    if (ok !== !!settings.value.persisted) await saveSettings({ persisted: ok });
    return ok;
  } catch { return false; }
}

export async function storageInfo() {
  try {
    const est = await navigator.storage?.estimate?.();
    const persisted = (await navigator.storage?.persisted?.()) ?? false;
    return { usage: est?.usage ?? null, quota: est?.quota ?? null, persisted };
  } catch { return { usage: null, quota: null, persisted: false }; }
}

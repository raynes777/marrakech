import { computed, signal } from '@preact/signals';
import { saveSettings, settings } from '../db/store';

declare const __BUILD_ID__: string;
export const BUILD_ID = __BUILD_ID__;

export const updateReady = signal(false); // il service worker nuovo è già scaricato e aspetta
export const newerOnline = signal(false); // il sito ha una build più recente di questa
export const updateAvailable = computed(() => updateReady.value || newerOnline.value);
export const updating = signal(false);
let waiting: ServiceWorker | null = null;
let registration: ServiceWorkerRegistration | null = null;
const base = import.meta.env.BASE_URL;

/** Confronta questa build con quella pubblicata. Non passa dalla cache. */
export async function checkForUpdate(): Promise<'new' | 'same' | 'offline'> {
  registration?.update().catch(() => {});
  try {
    const r = await fetch(`${base}version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return 'offline';
    const { build } = await r.json() as { build?: string };
    const isNew = !!build && build > BUILD_ID;
    newerOnline.value = isNew;
    return isNew ? 'new' : 'same';
  } catch { return 'offline'; }
}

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

  navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).then((reg) => {
    registration = reg;
    const markWaiting = (w: ServiceWorker | null) => {
      if (w && navigator.serviceWorker.controller) { waiting = w; updateReady.value = true; }
    };
    markWaiting(reg.waiting);
    const track = (w: ServiceWorker | null) => w?.addEventListener('statechange', () => { if (w.state === 'installed') markWaiting(w); });
    track(reg.installing);
    reg.addEventListener('updatefound', () => track(reg.installing));
    checkForUpdate();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkForUpdate(); });
  }).catch(() => { /* senza service worker l'app funziona solo online */ });
}

/** Aspetta che il service worker nuovo finisca di scaricarsi. */
async function waitForWaiting(ms: number): Promise<ServiceWorker | null> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (registration?.waiting) return registration.waiting;
    await new Promise((r) => setTimeout(r, 400));
  }
  return null;
}

/** Ultima risorsa: toglie il service worker e la cache dell'app, poi ricarica. I dati (IndexedDB) restano. */
async function hardReload() {
  if (navigator.onLine) {
    try {
      for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
      for (const k of await caches.keys()) await caches.delete(k);
    } catch { /* ricarico comunque */ }
  }
  location.reload();
}

export async function applyUpdate() {
  if (updating.value) return;
  updating.value = true;
  const activate = (w: ServiceWorker) => {
    w.postMessage({ type: 'SKIP_WAITING' }); // al cambio di controller la pagina si ricarica
    setTimeout(hardReload, 8000); // se il cambio non arriva
  };
  if (waiting) { activate(waiting); return; }
  if (!('serviceWorker' in navigator) || !registration) { location.reload(); return; }
  try { await registration.update(); } catch { /* provo comunque */ }
  const w = await waitForWaiting(30000);
  if (w) activate(w);
  else await hardReload();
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

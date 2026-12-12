import { signal } from '@preact/signals';

export const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const online = signal(navigator.onLine);
addEventListener('online', () => (online.value = true));
addEventListener('offline', () => (online.value = false));

/** Copia negli appunti. La riserva con textarea va dentro il dialog aperto, se c'è (top layer). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* riserva sotto */ }
  const host = (document.querySelector('dialog[open]:last-of-type') as HTMLElement) || document.body;
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
  host.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  return ok;
}

/** Tiene lo schermo acceso finché la funzione restituita non viene chiamata. */
export function keepAwake(): () => void {
  let lock: WakeLockSentinel | null = null;
  let active = true;
  const request = async () => {
    try {
      if ('wakeLock' in navigator && document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen');
    } catch { /* non supportato o negato: lo schermo segue le impostazioni del telefono */ }
  };
  const onVis = () => { if (active && document.visibilityState === 'visible') request(); };
  document.addEventListener('visibilitychange', onVis);
  request();
  return () => {
    active = false;
    document.removeEventListener('visibilitychange', onVis);
    lock?.release().catch(() => {});
    lock = null;
  };
}

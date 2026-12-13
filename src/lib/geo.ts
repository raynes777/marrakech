import { signal } from '@preact/signals';
import type { Coords } from './maps';

export const myPos = signal<(Coords & { at: number }) | null>(null);

/** Distanza in metri (formula dell'emisenoverso). */
export function distance(a: Coords, b: Coords) {
  const R = 6371e3, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Errore di posizione; `denied`: bloccata dal telefono o dal browser, serve cambiare le impostazioni. */
export class GeoError extends Error {
  constructor(msg: string, public denied = false) { super(msg); }
}

/** Posizione attuale. Il GPS funziona anche senza rete. */
export function getPosition(maxAge = 30000): Promise<Coords & { acc?: number }> {
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext) { reject(new GeoError('La posizione funziona solo dall’app pubblicata (indirizzo https), non da un indirizzo di prova.')); return; }
    if (!('geolocation' in navigator)) { reject(new GeoError('Questo browser non dà accesso alla posizione.')); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const c = { lat: Math.round(p.coords.latitude * 1e6) / 1e6, lng: Math.round(p.coords.longitude * 1e6) / 1e6 };
        myPos.value = { ...c, at: Date.now() };
        resolve({ ...c, acc: Math.round(p.coords.accuracy) });
      },
      (err) => {
        if (err.code === 1) { reject(new GeoError('La posizione è bloccata per questa app.', true)); return; }
        reject(new GeoError(err.code === 3
          ? 'Il GPS non ha risposto in tempo. Spostati all\'aperto e riprova.'
          : 'Posizione non disponibile. Controlla che la localizzazione del telefono sia attiva e riprova.'));
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: maxAge }
    );
  });
}

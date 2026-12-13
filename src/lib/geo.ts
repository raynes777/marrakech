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

/** Posizione attuale. Il GPS funziona anche senza rete. */
export function getPosition(maxAge = 30000): Promise<Coords & { acc?: number }> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) { reject(new Error('Questo browser non dà accesso alla posizione.')); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const c = { lat: Math.round(p.coords.latitude * 1e6) / 1e6, lng: Math.round(p.coords.longitude * 1e6) / 1e6 };
        myPos.value = { ...c, at: Date.now() };
        resolve({ ...c, acc: Math.round(p.coords.accuracy) });
      },
      (err) => {
        const msg = err.code === 1
          ? 'Posizione non consentita. Attivala nelle impostazioni del telefono per questa app e riprova.'
          : err.code === 3
            ? 'Il GPS non ha risposto in tempo. Spostati all\'aperto e riprova.'
            : 'Posizione non disponibile. Controlla che il GPS sia attivo e riprova.';
        reject(new Error(msg));
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: maxAge }
    );
  });
}

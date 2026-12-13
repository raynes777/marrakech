// Plus Code (Open Location Code), quelli che Google Maps mostra in ogni scheda: "CXQF+2V Marrakech"
// o interi "8C6RJXQF+2V". Contengono la posizione: si leggono senza rete e senza servizi.
// Algoritmo pubblico di Google (github.com/google/open-location-code), ridotto a quello che serve.
import type { Coords } from './maps';

const ALPHABET = '23456789CFGHJMPQRVWX';
const PAIR_RES = [20, 1, 0.05, 0.0025, 0.000125];
const SEP = 8; // posizione del "+" in un codice intero

/** Codice intero → centro dell'area. */
function decodeFull(code: string): Coords | null {
  const clean = code.replace('+', '').replace(/0+$/, '').toUpperCase();
  if (clean.length < 2 || clean.length % 2 === 1 && clean.length < 10) return null;
  let lat = -90, lng = -180, latRes = 0, lngRes = 0;
  const pairs = Math.min(clean.length, 10);
  for (let i = 0; i < pairs; i += 2) {
    const a = ALPHABET.indexOf(clean[i]), b = ALPHABET.indexOf(clean[i + 1]);
    if (a < 0 || b < 0) return null;
    latRes = lngRes = PAIR_RES[i / 2];
    lat += a * latRes;
    lng += b * lngRes;
  }
  // Oltre le 10 cifre: griglia 4 colonne × 5 righe.
  for (let i = 10; i < clean.length; i++) {
    const d = ALPHABET.indexOf(clean[i]);
    if (d < 0) return null;
    latRes /= 5; lngRes /= 4;
    lat += Math.floor(d / 4) * latRes;
    lng += (d % 4) * lngRes;
  }
  return { lat: lat + latRes / 2, lng: lng + lngRes / 2 };
}

/** Prime `n` cifre del codice di un punto (per completare un codice corto). */
function encodePrefix(c: Coords, n: number) {
  let lat = Math.min(Math.max(c.lat, -90), 89.9999999) + 90, lng = (((c.lng + 180) % 360) + 360) % 360;
  let out = '';
  for (let i = 0; out.length < n; i++) {
    const r = PAIR_RES[i];
    const a = Math.floor(lat / r), b = Math.floor(lng / r);
    out += ALPHABET[a] + ALPHABET[b];
    lat -= a * r; lng -= b * r;
  }
  return out.slice(0, n);
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;

/** Trova un Plus Code nel testo e lo converte. I codici corti si completano con `ref`, il punto più vicino noto. */
export function parsePlusCode(text: string, ref: Coords): Coords | null {
  const m = String(text || '').toUpperCase().match(/(?:^|[^0-9A-Z])([23456789CFGHJMPQRVWX]{2,8}\+[23456789CFGHJMPQRVWX]{2,7})(?![0-9A-Z])/);
  if (!m) return null;
  const code = m[1];
  const sep = code.indexOf('+');
  if (sep === SEP) { const c = decodeFull(code); return c && { lat: round(c.lat), lng: round(c.lng) }; }
  if (sep % 2 === 1 || sep > SEP) return null;
  const pad = SEP - sep;
  const res = Math.pow(20, 2 - pad / 2);
  const c = decodeFull(encodePrefix(ref, pad) + code);
  if (!c) return null;
  let { lat, lng } = c;
  // Il codice corto vale per l'area più vicina al riferimento: se è uscito dall'altra parte, correggo.
  if (ref.lat + res / 2 < lat && lat - res >= -90) lat -= res;
  else if (ref.lat - res / 2 > lat && lat + res <= 90) lat += res;
  if (ref.lng + res / 2 < lng) lng -= res;
  else if (ref.lng - res / 2 > lng) lng += res;
  return { lat: round(lat), lng: round(lng) };
}

const MARRAKECH: Coords = { lat: 31.6295, lng: -7.9891 };
const ESSAOUIRA: Coords = { lat: 31.5125, lng: -9.77 };
/** Riferimento per i codici corti: la posizione attuale se sei in zona, Essaouira se il testo la nomina, altrimenti Marrakech. */
export function plusRef(text: string, here?: Coords | null): Coords {
  if (/essaouira|sidi kaouki|ghazoua|diabat|الصويرة/i.test(text)) return ESSAOUIRA;
  if (/marrakech|marrakesh|agafay|palmeraie|مراكش/i.test(text)) return MARRAKECH;
  if (here && Math.abs(here.lat - 31.5) < 1.2 && here.lng > -10.3 && here.lng < -7.2) return here;
  return MARRAKECH;
}

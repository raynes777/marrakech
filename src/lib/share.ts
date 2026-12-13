// Condivisione dei posti senza server: JSON compresso (deflate-raw) in base64url.
// Formato compatibile con la v1: "z" + dati compressi, oppure "j" + JSON non compresso.
// Si condivide come link "#import=…" o come codice "MRK1.…".
import type { Place } from '../db/types';

const SHARE_FIELDS = ['id', 'name', 'cat', 'link', 'web', 'lat', 'lng', 'address', 'addressAr', 'notes', 'updatedAt'] as const;
export type SharedPlace = Pick<Place, (typeof SHARE_FIELDS)[number]>;

function toB64url(bytes: Uint8Array) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64url(s: string) {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const res = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof CompressionStream !== 'undefined') {
    try { return await pipe(bytes, new CompressionStream('deflate-raw' as CompressionFormat)); } catch { /* riserva sotto */ }
  }
  const { deflateSync } = await import('fflate');
  return deflateSync(bytes, { level: 9 });
}

async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'undefined') {
    try { return await pipe(bytes, new DecompressionStream('deflate-raw' as CompressionFormat)); } catch { /* riserva sotto */ }
  }
  const { inflateSync } = await import('fflate');
  return inflateSync(bytes);
}

export async function encodePlaces(places: Place[]): Promise<string> {
  const items = places.map((p) => Object.fromEntries(SHARE_FIELDS.filter((k) => p[k] != null && p[k] !== '').map((k) => [k, p[k]])));
  const json = new TextEncoder().encode(JSON.stringify({ v: 1, items }));
  try { return 'z' + toB64url(await deflate(json)); }
  catch { return 'j' + toB64url(json); }
}

export async function decodePlaces(code: string): Promise<SharedPlace[]> {
  const prefix = code[0];
  let bytes: Uint8Array;
  try { bytes = fromB64url(code.slice(1)); } catch { throw new Error('Il codice è incompleto. Copialo di nuovo per intero e riprova.'); }
  if (prefix === 'z') {
    try { bytes = await inflate(bytes); } catch { throw new Error('Il codice è incompleto. Copialo di nuovo per intero e riprova.'); }
  } else if (prefix !== 'j') throw new Error('Questo non è un codice dell\'app. Deve iniziare con MRK1.');
  let data: { items?: unknown };
  try { data = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new Error('Il codice è incompleto. Copialo di nuovo per intero e riprova.'); }
  if (!data || !Array.isArray(data.items)) throw new Error('Il codice non contiene posti.');
  return (data.items as SharedPlace[]).filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string');
}

/** Estrae il codice da un link "#import=…", da "MRK1.…" o dal codice nudo. */
export function extractCode(text: string): string | null {
  const t = String(text || '').trim();
  let m = t.match(/#import=([A-Za-z0-9_-]+)/);
  if (m) return m[1];
  m = t.match(/MRK1\.([A-Za-z0-9_-]+)/);
  if (m) return m[1];
  if (/^[jz][A-Za-z0-9_-]{8,}$/.test(t)) return t;
  return null;
}

export const appBase = () => location.origin + location.pathname.replace(/index\.html$/, '');
export const shareLink = (code: string) => `${appBase()}#import=${code}`;
export const shareCode = (code: string) => `MRK1.${code}`;

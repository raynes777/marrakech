// Mappa offline: tessere, font e icone di public/map/ (npm run map). Si scaricano una volta
// in una cache tutta loro, fuori dalla precache dell'app, e da lì MapLibre li legge con il
// protocollo mrkmap://. Niente richieste alla rete mentre si usa la mappa.
import { gunzipSync } from 'fflate';

const CACHE = 'marrakech-map-v2';
// Copie vecchie della mappa (v1: solo Marrakech): si cancellano e si riscarica la nuova.
const OLD = ['marrakech-map-v1'];
const BASE = new URL(`${import.meta.env.BASE_URL}map/`, location.origin).href;
const FONTS = ['Noto Sans Regular', 'Noto Sans Medium', 'Noto Sans Italic'];
const RANGES = ['0-255', '256-511', '768-1023', '8192-8447'];
const SMALL = [
  'index.json',
  ...FONTS.flatMap((f) => RANGES.map((r) => `fonts/${f}/${r}.pbf`)),
  ...['light.json', 'light.png', 'light@2x.json', 'light@2x.png'].map((s) => `sprites/${s}`)
];
const url = (path: string) => new URL(path, BASE).href;

export interface MapPlace { name: string; at: [number, number, number] }
export interface MapIndex { v: number; build: string; bbox: [number, number, number, number]; places?: MapPlace[]; minzoom: number; maxzoom: number; size: number; attribution: string; tiles: Record<string, [number, number]> }

/** La mappa è sul telefono? 'old' se c'era solo una copia superata, ora cancellata. */
export async function mapReady(): Promise<'ready' | 'missing' | 'old'> {
  try {
    const keys = await caches.keys();
    const old = keys.filter((k) => OLD.includes(k));
    await Promise.all(old.map((k) => caches.delete(k)));
    if (!keys.includes(CACHE)) return old.length ? 'old' : 'missing';
    const c = await caches.open(CACHE);
    return (await c.match(url('index.json'))) && (await c.match(url('tiles.bin'))) ? 'ready' : 'missing';
  } catch { return 'missing'; }
}

/** Scarica tutto; `onProgress` riceve la frazione scaricata (0–1). Scrive in cache solo a download completo. */
export async function downloadMap(onProgress: (f: number) => void, signal?: AbortSignal) {
  const c = await caches.open(CACHE);
  const small = await Promise.all(SMALL.map(async (p) => {
    const r = await fetch(url(p), { cache: 'no-store', signal });
    if (!r.ok) throw new Error(`${p}: ${r.status}`);
    return [p, await r.blob()] as const;
  }));
  const res = await fetch(url('tiles.bin'), { cache: 'no-store', signal });
  if (!res.ok || !res.body) throw new Error(`tiles.bin: ${res.status}`);
  const total = Number(res.headers.get('content-length')) || 0;
  const reader = res.body.getReader();
  const parts: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length;
    if (total) onProgress(got / total);
  }
  const bin = new Blob(parts as BlobPart[], { type: 'application/octet-stream' });
  const index = JSON.parse(await small.find(([p]) => p === 'index.json')![1].text()) as MapIndex;
  if (bin.size !== index.size) throw new Error('Download incompleto');
  for (const [p, b] of small) await c.put(url(p), new Response(b));
  await c.put(url('tiles.bin'), new Response(bin));
  data = null;
}

export async function deleteMap() { data = null; await caches.delete(CACHE); }

export async function mapSize(): Promise<number> {
  try { if (!(await caches.has(CACHE))) return 0; const r = await (await caches.open(CACHE)).match(url('tiles.bin')); return r ? (await r.blob()).size : 0; } catch { return 0; }
}

let data: Promise<{ index: MapIndex; tiles: Blob }> | null = null;
export function loadMap() {
  return (data ??= (async () => {
    const c = await caches.open(CACHE);
    const [i, t] = await Promise.all([c.match(url('index.json')), c.match(url('tiles.bin'))]);
    if (!i || !t) throw new Error('Mappa non scaricata');
    return { index: await i.json() as MapIndex, tiles: await t.blob() };
  })().catch((e) => { data = null; throw e; }));
}

/** Gestore di mrkmap://tiles/z/x/y, mrkmap://fonts/…, mrkmap://sprites/… per maplibregl.addProtocol. */
export async function mapProtocol(params: { url: string; type?: string }) {
  const path = decodeURIComponent(params.url.replace(/^mrkmap:\/\//, ''));
  if (path.startsWith('tiles/')) {
    const { index, tiles } = await loadMap();
    const hit = index.tiles[path.slice(6)];
    if (!hit) return { data: new ArrayBuffer(0) }; // mare, deserto: tessera vuota
    const gz = new Uint8Array(await tiles.slice(hit[0], hit[0] + hit[1]).arrayBuffer());
    const raw = gunzipSync(gz);
    return { data: raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) };
  }
  const r = await (await caches.open(CACHE)).match(url(path));
  if (!r) {
    if (path.startsWith('fonts/')) return { data: new ArrayBuffer(0) }; // caratteri non latini: niente glifi
    throw new Error(`Manca ${path}`);
  }
  return { data: params.type === 'json' ? await r.json() : await r.arrayBuffer() };
}

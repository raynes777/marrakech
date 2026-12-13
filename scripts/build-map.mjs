// Ritaglia dalla mappa mondiale di Protomaps (OpenStreetMap) Marrakech, Agafay ed Essaouira
// e la salva in public/map/: index.json (posizione di ogni tessera) e tiles.bin (tessere gzip).
// L'app scarica i due file una volta e disegna la mappa senza rete.
// Uso: npm run map [AAAAMMGG]  ·  solo font e icone: npm run map -- --assets-only
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { FetchSource, PMTiles } from 'pmtiles';

// Riquadri: sud, ovest, nord, est. Ognuno con i suoi zoom; una tessera presa da più riquadri si salva una volta.
// La regione copre il viaggio intero (strada Marrakech–Essaouira compresa) con poco dettaglio;
// le zone e le città aggiungono il dettaglio dove si sta. Le zone sono le stesse di scripts/build-pois.mjs.
const REGION = [31.25, -9.9, 31.8, -7.8];
const AREAS = [
  { name: 'Regione', bbox: REGION, z: [7, 12] },
  { name: 'Marrakech e Agafay', bbox: [31.32, -8.32, 31.76, -7.85], z: [13, 14] },
  { name: 'Marrakech città', bbox: [31.56, -8.08, 31.72, -7.92], z: [15, 15] },
  { name: 'Essaouira e costa', bbox: [31.33, -9.86, 31.62, -9.62], z: [13, 14] },
  { name: 'Essaouira città', bbox: [31.48, -9.79, 31.54, -9.73], z: [15, 15] }
];
// Dove salta la mappa con i pulsanti in alto (lng, lat, zoom).
const PLACES = [
  { name: 'Marrakech', at: [-7.9891, 31.6295, 13.5] },
  { name: 'Essaouira', at: [-9.7655, 31.5085, 14] }
];
const MINZOOM = Math.min(...AREAS.map((a) => a.z[0])), MAXZOOM = Math.max(...AREAS.map((a) => a.z[1]));

const SKIP_TILES = process.argv.includes('--assets-only');
if (!SKIP_TILES) {
  const build = process.argv.find((a) => /^\d{8}$/.test(a)) || (await (await fetch('https://build-metadata.protomaps.dev/builds.json')).json()).at(-1).key.replace('.pmtiles', '');
  const url = `https://build.protomaps.com/${build}.pmtiles`;
  const archive = new PMTiles(new FetchSource(url));
  const header = await archive.getHeader();
  console.log(`Mappa del ${build}, zoom ${header.minZoom}–${header.maxZoom}`);

  const lon2x = (lon, z) => Math.floor(((lon + 180) / 360) * 2 ** z);
  const lat2y = (lat, z) => { const r = (lat * Math.PI) / 180; return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z); };
  const range = ([s, w, n, e], z) => ({ x0: lon2x(w, z), x1: lon2x(e, z), y0: lat2y(n, z), y1: lat2y(s, z) });

  const want = new Set();
  for (const a of AREAS) for (let z = a.z[0]; z <= a.z[1]; z++) {
    const r = range(a.bbox, z);
    for (let x = r.x0; x <= r.x1; x++) for (let y = r.y0; y <= r.y1; y++) want.add(`${z}/${x}/${y}`);
  }
  const jobs = [...want].map((k) => k.split('/').map(Number));
  console.log(`${jobs.length} tessere da leggere`);

  const out = new Map();
  let done = 0, empty = 0;
  async function worker() {
    while (jobs.length) {
      const [z, x, y] = jobs.shift();
      for (let attempt = 0; ; attempt++) {
        try {
          const t = await archive.getZxy(z, x, y);
          if (t?.data?.byteLength) out.set(`${z}/${x}/${y}`, gzipSync(Buffer.from(t.data), { level: 9 }));
          else empty++;
          break;
        } catch (e) {
          if (attempt >= 4) throw e;
          await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
        }
      }
      if (++done % 250 === 0) process.stdout.write(`${done} `);
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  console.log(`\n${out.size} tessere, ${empty} vuote`);

  // Archivio: tessere una dopo l'altra, ordinate per zoom; l'indice dice dove inizia e quanto è lunga ognuna.
  const keys = [...out.keys()].sort((a, b) => { const [za, xa, ya] = a.split('/').map(Number), [zb, xb, yb] = b.split('/').map(Number); return za - zb || xa - xb || ya - yb; });
  const tiles = {};
  let offset = 0;
  for (const k of keys) { const len = out.get(k).length; tiles[k] = [offset, len]; offset += len; }
  const dir = new URL('../public/map/', import.meta.url);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL('tiles.bin', dir), Buffer.concat(keys.map((k) => out.get(k))));
  const index = { v: 2, build, bbox: REGION, places: PLACES, minzoom: MINZOOM, maxzoom: MAXZOOM, size: offset, attribution: '© OpenStreetMap, Protomaps', tiles };
  writeFileSync(new URL('index.json', dir), JSON.stringify(index));
  console.log(`Salvati public/map/tiles.bin (${(offset / 1048576).toFixed(1)} MB) e index.json (${(JSON.stringify(index).length / 1024).toFixed(0)} KB)`);
}

// Font e icone dello stile, in locale: niente risorse remote. Solo i caratteri latini:
// le etichette in arabo lo stile le sostituisce con il nome francese o inglese.
const ASSETS = 'https://protomaps.github.io/basemaps-assets';
const FONTS = ['Noto Sans Regular', 'Noto Sans Medium', 'Noto Sans Italic'];
const RANGES = ['0-255', '256-511', '768-1023', '8192-8447'];
let assetBytes = 0;
for (const f of FONTS) {
  const d = new URL(`../public/map/fonts/${f}/`, import.meta.url);
  mkdirSync(d, { recursive: true });
  for (const r of RANGES) {
    const res = await fetch(`${ASSETS}/fonts/${encodeURIComponent(f)}/${r}.pbf`);
    if (!res.ok) throw new Error(`Font ${f} ${r}: HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    writeFileSync(new URL(`${r}.pbf`, d), buf);
    assetBytes += buf.length;
  }
}
const sd = new URL('../public/map/sprites/', import.meta.url);
mkdirSync(sd, { recursive: true });
for (const s of ['light.json', 'light.png', 'light@2x.json', 'light@2x.png']) {
  const res = await fetch(`${ASSETS}/sprites/v4/${s}`);
  if (!res.ok) throw new Error(`Sprite ${s}: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(new URL(s, sd), buf);
  assetBytes += buf.length;
}
console.log(`Font e icone: ${(assetBytes / 1024).toFixed(0)} KB`);

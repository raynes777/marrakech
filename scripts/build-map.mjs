// Ritaglia dalla mappa mondiale di Protomaps (OpenStreetMap) la zona di Marrakech e Agafay
// e la salva in public/map/: index.json (posizione di ogni tessera) e tiles.bin (tessere gzip).
// L'app scarica i due file una volta e disegna la mappa senza rete.
// Uso: npm run map [AAAAMMGG]  ·  solo font e icone: npm run map -- --assets-only
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { FetchSource, PMTiles } from 'pmtiles';

// Stesso riquadro della copia dei posti (scripts/build-pois.mjs): sud, ovest, nord, est.
const BBOX = [31.32, -8.32, 31.76, -7.85];
// Zoom pieno dove si cammina (medina, Guéliz, Hivernage, Palmeraie); fuori basta meno dettaglio.
const CITY = [31.56, -8.08, 31.72, -7.92];
const MINZOOM = 9, MAXZOOM = 15, OUTER_MAXZOOM = 14;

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

  const jobs = [];
  for (let z = MINZOOM; z <= MAXZOOM; z++) {
    const box = z > OUTER_MAXZOOM ? CITY : BBOX;
    const r = range(box, z);
    for (let x = r.x0; x <= r.x1; x++) for (let y = r.y0; y <= r.y1; y++) jobs.push([z, x, y]);
  }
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
  const index = { v: 1, build, bbox: BBOX, minzoom: MINZOOM, maxzoom: MAXZOOM, size: offset, attribution: '© OpenStreetMap, Protomaps', tiles };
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

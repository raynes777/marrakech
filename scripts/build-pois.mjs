// Scarica una volta da OpenStreetMap (Overpass) i posti con un nome di Marrakech e dintorni
// (Palmeraie, Agafay, lago di Lalla Takerkoust) e di Essaouira con la costa fino a Sidi Kaouki,
// e li salva in public/data/pois.json.
// L'app li usa per "Sono qui" anche senza rete. Uso: npm run pois
import { mkdirSync, writeFileSync } from 'node:fs';

// sud, ovest, nord, est. Le stesse zone della mappa offline (scripts/build-map.mjs).
const BOXES = [
  [31.32, -8.32, 31.76, -7.85], // Marrakech: da Lalla Takerkoust (sud-ovest) alla Palmeraie (nord-est)
  [31.33, -9.86, 31.62, -9.62] // Essaouira, Diabat, Ghazoua, Sidi Kaouki
];
const KEYS = ['amenity', 'tourism', 'historic', 'shop', 'leisure', 'craft'];
const SKIP_AMENITY = new Set(['parking', 'parking_entrance', 'parking_space', 'bench', 'waste_basket', 'waste_disposal', 'recycling', 'bicycle_parking',
  'motorcycle_parking', 'vending_machine', 'telephone', 'drinking_water', 'shelter', 'toilets', 'charging_station', 'atm', 'post_box', 'grit_bin', 'clock']);
const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://z.overpass-api.de/api/interpreter', 'https://lz4.overpass-api.de/api/interpreter'];

const sel = (b) => `${KEYS.map((k) => `nwr["name"]["${k}"](${b});`).join('')}nwr["name"]["place"="square"](${b});`;
const query = `[out:json][timeout:300][maxsize:536870912];(${BOXES.map((b) => sel(b.join(','))).join('')});out center tags;`;

const ARABIC = /[؀-ۿ]/;
const pickName = (t) => {
  const n = t.name || '';
  return (ARABIC.test(n) ? t['name:fr'] || t['name:en'] || t['name:it'] || n : n).trim();
};
const typeOf = (t) => {
  if (t.place === 'square') return 'place=square';
  for (const k of ['tourism', 'historic', 'amenity', 'shop', 'leisure', 'craft']) if (t[k]) return `${k}=${t[k]}`;
};

async function download() {
  for (let round = 0; round < 4; round++) {
    for (const url of ENDPOINTS) {
      try {
        process.stdout.write(`Scarico da ${url}… `);
        const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: query }), headers: { 'User-Agent': 'marrakech-trip-pwa/2 (build script)' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        console.log(`ok, ${json.elements.length} elementi`);
        return json.elements;
      } catch (e) { console.log(`no (${e.message})`); }
    }
    const wait = 15 * 2 ** round;
    console.log(`Riprovo tra ${wait} s`);
    await new Promise((r) => setTimeout(r, wait * 1000));
  }
  throw new Error('Overpass non risponde: riprova più tardi.');
}

const elements = await download();
const types = [];
const typeIdx = new Map();
const rows = [];
const seen = new Set();
for (const e of elements) {
  const t = e.tags || {};
  if (t.amenity && SKIP_AMENITY.has(t.amenity) && !t.tourism && !t.historic) continue;
  if (t.tourism === 'information') continue; // cartelli e pannelli, non posti
  const lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
  const name = pickName(t), type = typeOf(t);
  if (lat == null || lng == null || !name || !type) continue;
  const la = Math.round(lat * 1e5), ln = Math.round(lng * 1e5);
  const key = `${name}|${la >> 4}|${ln >> 4}`; // stesso nome a pochi metri: una volta sola
  if (seen.has(key)) continue;
  seen.add(key);
  if (!typeIdx.has(type)) { typeIdx.set(type, types.length); types.push(type); }
  // Nome arabo, utile da mostrare al tassista: name:ar, o name se è già in arabo.
  const ar = (t['name:ar'] || (ARABIC.test(t.name || '') ? t.name : '') || '').trim();
  rows.push(ar && ar !== name ? [la, ln, typeIdx.get(type), name, ar] : [la, ln, typeIdx.get(type), name]);
}
rows.sort((a, b) => a[0] - b[0]);
const out = { v: 3, at: new Date().toISOString().slice(0, 10), boxes: BOXES, src: '© OpenStreetMap contributors, ODbL', types, p: rows };
mkdirSync(new URL('../public/data/', import.meta.url), { recursive: true });
const file = new URL('../public/data/pois.json', import.meta.url);
writeFileSync(file, JSON.stringify(out));
console.log(`Salvati ${rows.length} posti, ${types.length} tipi, ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`);

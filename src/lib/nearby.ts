// Posti nei dintorni da OpenStreetMap, gratis e senza chiavi. Serve la rete.
// Prima Photon (Komoot, risponde in meno di un secondo), poi Overpass come riserva.
// Le coordinate partono verso questi server solo quando l'utente tocca "Sono qui".
import { distance } from './geo';
import type { Coords } from './maps';
import type { CatId } from '../db/types';

export interface NearbyPoi { id: string; name: string; what?: string; cat: CatId; ar?: string; lat: number; lng: number; d: number }

const OVERPASS = 'https://overpass-api.de/api/interpreter';

const SKIP_AMENITY = new Set(['parking', 'parking_entrance', 'parking_space', 'bench', 'waste_basket', 'waste_disposal', 'recycling', 'bicycle_parking',
  'motorcycle_parking', 'vending_machine', 'telephone', 'drinking_water', 'shelter', 'toilets', 'charging_station', 'atm', 'post_box', 'grit_bin', 'clock']);

const LABELS: Record<string, Record<string, string>> = {
  amenity: {
    restaurant: 'Ristorante', cafe: 'Caffè', bar: 'Bar', fast_food: 'Cibo veloce', ice_cream: 'Gelateria', marketplace: 'Mercato',
    place_of_worship: 'Luogo di culto', pharmacy: 'Farmacia', bank: 'Banca', theatre: 'Teatro', cinema: 'Cinema', arts_centre: 'Centro d’arte',
    library: 'Biblioteca', bus_station: 'Autobus', taxi: 'Taxi', hospital: 'Ospedale', clinic: 'Clinica', post_office: 'Posta', fountain: 'Fontana',
    public_bath: 'Hammam', spa: 'Spa', police: 'Polizia', doctors: 'Medico', dentist: 'Dentista', school: 'Scuola', fuel: 'Benzina', bureau_de_change: 'Cambio'
  },
  tourism: {
    attraction: 'Attrazione', museum: 'Museo', gallery: 'Galleria', hotel: 'Hotel', guest_house: 'Riad o pensione', hostel: 'Ostello',
    viewpoint: 'Belvedere', artwork: 'Opera d’arte', apartment: 'Appartamento'
  },
  historic: { monument: 'Monumento', city_gate: 'Porta', palace: 'Palazzo', castle: 'Fortezza', memorial: 'Memoriale', tomb: 'Tomba', building: 'Edificio storico' },
  shop: {
    bakery: 'Panetteria', pastry: 'Pasticceria', clothes: 'Abbigliamento', carpet: 'Tappeti', jewelry: 'Gioielli', spices: 'Spezie', gift: 'Souvenir',
    souvenir: 'Souvenir', supermarket: 'Supermercato', convenience: 'Alimentari', leather: 'Pelletteria', books: 'Libreria', cosmetics: 'Cosmetici',
    tea: 'Tè', shoes: 'Scarpe', bag: 'Borse', art: 'Arte', antiques: 'Antiquariato', craft: 'Artigianato', mall: 'Centro commerciale'
  },
  leisure: { park: 'Parco', garden: 'Giardino', spa: 'Spa' },
  craft: {}
};
const FALLBACK: Record<string, string> = { amenity: '', tourism: 'Turismo', historic: 'Luogo storico', shop: 'Negozio', leisure: 'Svago', craft: 'Artigiano' };

// Stesso posto con grafie diverse (Jemaa, Jamaâ, Djemaa el-Fna): confronto senza vocali,
// accenti e parole generiche.
const GENERIC = new Set(['place', 'placa', 'piazza', 'plaza', 'square', 'la', 'le', 'les', 'el', 'al', 'de', 'du', 'des', 'di', 'the']);
export function nameKey(x: string) {
  const words = x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((w) => w && !GENERIC.has(w));
  const k = words.join('').replace(/dj/g, 'j').replace(/[aeiouy]/g, '').replace(/(.)\1+/g, '$1');
  return k || x.toLowerCase().trim();
}

const KEYS = ['tourism', 'historic', 'amenity', 'shop', 'leisure', 'craft'];
function label(tags: Record<string, string>) {
  if (tags.place === 'square') return 'Piazza';
  for (const k of KEYS) {
    const v = tags[k];
    if (v) return LABELS[k][v] || FALLBACK[k] || undefined;
  }
}
// Categoria dell'app proposta dal tipo OpenStreetMap; si può sempre cambiare prima di salvare.
const EAT = new Set(['restaurant', 'cafe', 'bar', 'pub', 'fast_food', 'ice_cream', 'food_court']);
const EAT_SHOP = new Set(['bakery', 'pastry', 'confectionery']);
const SLEEP = new Set(['hotel', 'guest_house', 'hostel', 'motel', 'apartment', 'camp_site', 'chalet']);
const SEE_AMENITY = new Set(['place_of_worship', 'theatre', 'arts_centre', 'fountain', 'cinema', 'library']);
function catOf(t: Record<string, string>): CatId {
  if (t.amenity && EAT.has(t.amenity)) return 'mangiare';
  if (t.shop && EAT_SHOP.has(t.shop)) return 'mangiare';
  if (t.tourism && SLEEP.has(t.tourism)) return 'dormire';
  if (t.shop || t.craft || t.amenity === 'marketplace') return 'shopping';
  if (t.tourism || t.historic || t.place === 'square' || t.leisure === 'park' || t.leisure === 'garden' || (t.amenity && SEE_AMENITY.has(t.amenity))) return 'vedere';
  return 'altro';
}

/** Solo posti veri: niente strade, quartieri, parcheggi o panchine. */
const isPoi = (t: Record<string, string>) =>
  t.place === 'square' || (KEYS.some((k) => t[k]) && !(t.amenity && SKIP_AMENITY.has(t.amenity)) && t.tourism !== 'information');

// Il nome latino si legge meglio del solo arabo: name:fr o name:en quando name è in arabo.
const ARABIC = /[؀-ۿ]/;
function pickName(t: Record<string, string>) {
  const n = t.name || '';
  if (ARABIC.test(n)) return t['name:fr'] || t['name:en'] || t['name:it'] || n;
  return n;
}

function collect(c: Coords, radius: number, items: Array<{ id: string; tags: Record<string, string>; lat?: number; lng?: number }>) {
  const seen = new Map<string, NearbyPoi>();
  for (const it of items) {
    const name = pickName(it.tags).trim();
    if (it.lat == null || it.lng == null || !name || !isPoi(it.tags)) continue;
    const ar = it.tags['name:ar'] || (ARABIC.test(it.tags.name || '') ? it.tags.name : '') || undefined;
    const poi: NearbyPoi = { id: it.id, name, what: label(it.tags), cat: catOf(it.tags), ...(ar && ar !== name ? { ar } : {}), lat: it.lat, lng: it.lng, d: distance(c, { lat: it.lat, lng: it.lng }) };
    if (poi.d > radius) continue;
    const key = nameKey(name);
    const prev = seen.get(key);
    if (!prev || poi.d < prev.d) seen.set(key, poi);
  }
  return [...seen.values()].sort((x, y) => x.d - y.d);
}

async function photon(c: Coords, radius: number, signal?: AbortSignal) {
  const url = `https://photon.komoot.io/reverse?lat=${c.lat}&lon=${c.lng}&limit=50&radius=${(radius / 1000).toFixed(2)}&lang=fr`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(String(res.status));
  const json = await res.json() as { features: Array<{ geometry: { coordinates: [number, number] }; properties: { name?: string; osm_key: string; osm_value: string; osm_type: string; osm_id: number } }> };
  const T: Record<string, string> = { N: 'node', W: 'way', R: 'relation' };
  return collect(c, radius, (json.features || []).map((f) => ({
    id: `osm:${T[f.properties.osm_type] || f.properties.osm_type}/${f.properties.osm_id}`,
    tags: { name: f.properties.name || '', [f.properties.osm_key]: f.properties.osm_value },
    lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0]
  })));
}

async function overpass(c: Coords, radius: number, signal?: AbortSignal) {
  const a = `(around:${Math.round(radius)},${c.lat},${c.lng})`;
  const q = `[out:json][timeout:10];(${KEYS.map((k) => `nwr["name"]["${k}"]${a};`).join('')}nwr["name"]["place"="square"]${a};);out center tags 120;`;
  const res = await fetch(OVERPASS, { method: 'POST', body: new URLSearchParams({ data: q }), signal });
  if (!res.ok) throw new Error(String(res.status));
  const json = await res.json() as { elements: Array<{ type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }> };
  return collect(c, radius, (json.elements || []).map((e) => ({ id: `osm:${e.type}/${e.id}`, tags: e.tags || {}, lat: e.lat ?? e.center?.lat, lng: e.lon ?? e.center?.lon })));
}

// Copia offline dei posti di Marrakech, Agafay ed Essaouira (npm run pois): si carica al primo "Sono qui"
// e resta nella cache dell'app, quindi funziona anche senza rete.
interface LocalData { v: number; at: string; boxes: Array<[number, number, number, number]>; types: string[]; p: Array<[number, number, number, string, string?]> }
let local: Promise<LocalData | null> | null = null;
const loadLocal = () => (local ??= fetch(`${import.meta.env.BASE_URL}data/pois.json`)
  .then((r) => (r.ok ? r.json() as Promise<LocalData> : null))
  .catch(() => { local = null; return null; }));

/** Data della copia offline (AAAA-MM-GG), se c'è. */
export const localDate = async () => (await loadLocal())?.at;

async function fromLocal(c: Coords, radius: number) {
  const d = await loadLocal();
  if (!d) return null;
  const inside = d.boxes.some(([s, w, n, e]) => c.lat >= s && c.lat <= n && c.lng >= w && c.lng <= e);
  if (!inside) return null; // fuori dalle zone scaricate
  // Righe ordinate per latitudine: cerco l'inizio della fascia con una ricerca binaria.
  const dLat = Math.round((radius / 111320) * 1e5), lat0 = Math.round(c.lat * 1e5);
  let lo = 0, hi = d.p.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (d.p[m][0] < lat0 - dLat) lo = m + 1; else hi = m; }
  const items = [];
  for (let i = lo; i < d.p.length && d.p[i][0] <= lat0 + dLat; i++) {
    const [la, ln, ti, name, ar] = d.p[i];
    const [k, v] = d.types[ti].split('=');
    items.push({ id: `osm:local/${la},${ln}`, tags: { name, [k]: v, ...(ar ? { 'name:ar': ar } : {}) }, lat: la / 1e5, lng: ln / 1e5 });
  }
  return collect(c, radius, items);
}

/** Cerca un posto per nome nella copia sul telefono. Nome uguale (anche con grafie diverse)
 *  prima, poi nome che contiene la ricerca; a parità, il più vicino a `near`. */
export async function findLocalByName(q: string, near: Coords): Promise<NearbyPoi | null> {
  const d = await loadLocal();
  const query = q.trim();
  if (!d || query.length < 3) return null;
  const key = nameKey(query);
  const flat = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const fq = flat(query);
  let best: { score: number; dist: number; i: number } | null = null;
  d.p.forEach(([la, ln, , name], i) => {
    const fn = flat(name);
    const score = nameKey(name) === key ? 3 : fq.length >= 5 && (fn.includes(fq) || (fn.length >= 6 && fq.includes(fn))) ? 2 : 0;
    if (!score) return;
    const dist = distance(near, { lat: la / 1e5, lng: ln / 1e5 });
    if (!best || score > best.score || (score === best.score && dist < best.dist)) best = { score, dist, i };
  });
  if (!best) return null;
  const [la, ln, ti, name, ar] = d.p[(best as { i: number }).i];
  const [k, v] = d.types[ti].split('=');
  const tags: Record<string, string> = { name, [k]: v };
  return { id: `osm:local/${la},${ln}`, name, what: label(tags), cat: catOf(tags), ...(ar ? { ar } : {}), lat: la / 1e5, lng: ln / 1e5, d: (best as { dist: number }).dist };
}

export async function fetchNearby(c: Coords, radius: number, signal?: AbortSignal): Promise<{ list: NearbyPoi[]; offline: boolean }> {
  const list = await fromLocal(c, radius);
  if (list && (list.length || !navigator.onLine)) return { list, offline: true };
  if (!navigator.onLine) throw new Error('offline');
  try { return { list: await photon(c, radius, signal), offline: false }; }
  catch (e) {
    if ((e as Error)?.name === 'AbortError') throw e;
    return { list: await overpass(c, radius, signal), offline: false };
  }
}

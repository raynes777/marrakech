// Posizione dal nome e indirizzi dalla posizione, per non cercarli a mano.
// - Nome → posizione: prima la copia OpenStreetMap sul telefono (anche senza rete), poi Photon.
// - Posizione → indirizzi in francese e in arabo: Nominatim (OpenStreetMap), serve la rete.
//   Al massimo una richiesta al secondo, come chiede il servizio.
import type { CatId } from '../db/types';
import type { Coords } from './maps';
import { findLocalByName } from './nearby';

export interface Found { name: string; lat: number; lng: number; ar?: string; cat?: CatId; what?: string; online?: boolean }

const MARRAKECH: Coords = { lat: 31.6295, lng: -7.9891 };
// Dove ha senso cercare: Marrakech, Agafay, Essaouira e la strada in mezzo, larghi.
const REGION = { s: 30.9, w: -10.2, n: 32.1, e: -7.3 };
const inRegion = (c: Coords) => c.lat >= REGION.s && c.lat <= REGION.n && c.lng >= REGION.w && c.lng <= REGION.e;
const ARABIC = /[\u0621-\u064A]/; // lettere arabe (non la sola virgola araba)

/** Trova la posizione di un posto dal nome. `near`: dove sei, per scegliere tra omonimi. */
export async function findPlace(name: string, near?: Coords | null, signal?: AbortSignal): Promise<Found | null> {
  const local = await findLocalByName(name, near && inRegion(near) ? near : MARRAKECH);
  if (local) return { name: local.name, lat: local.lat, lng: local.lng, ar: local.ar, cat: local.cat, what: local.what };
  if (!navigator.onLine) return null;
  const bias = near && inRegion(near) ? near : MARRAKECH;
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(name)}&lat=${bias.lat}&lon=${bias.lng}&limit=8&lang=fr`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(String(res.status));
  const json = await res.json() as { features: Array<{ geometry: { coordinates: [number, number] }; properties: { name?: string } }> };
  const hit = (json.features || []).find((f) => f.properties.name && inRegion({ lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] }));
  if (!hit) return null;
  const [lng, lat] = hit.geometry.coordinates;
  return { name: hit.properties.name!, lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6, online: true };
}

type NomAddr = Record<string, string | undefined>;
let lastCall = 0;
async function reverse(c: Coords, lang: 'fr' | 'ar', signal?: AbortSignal) {
  const wait = lastCall + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${c.lat}&lon=${c.lng}&zoom=18&addressdetails=1&accept-language=${lang}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json() as { address?: NomAddr }).address || {};
}

const road = (a: NomAddr) => a.road || a.pedestrian || a.footway;
const area = (a: NomAddr) => [a.neighbourhood || a.quarter, a.suburb, a.city || a.town || a.village];
const uniq = (l: Array<string | undefined>) => l.filter((x, i): x is string => !!x && l.indexOf(x) === i);

// Tipo di strada in arabo, come sui cartelli bilingui marocchini; il nome resta in lettere latine.
const ROAD_AR: Array<[RegExp, string]> = [
  [/^(rue|r\.)\s+/i, 'زنقة '], [/^(avenue|av\.?)\s+/i, 'شارع '], [/^(boulevard|bd\.?)\s+/i, 'شارع '],
  [/^place\s+/i, 'ساحة '], [/^derb\s+/i, 'درب '], [/^route\s+/i, 'طريق '], [/^impasse\s+/i, 'زقاق '], [/^rond-point\s+/i, 'مدار ']
];
const roadAr = (latin: string) => { for (const [re, ar] of ROAD_AR) if (re.test(latin)) return latin.replace(re, ar); return latin; };

/** Indirizzi dalla posizione.
 *  Francese: "179 Rue …, Guéliz, Marrakech". Arabo: le parti scritte in arabo quando OpenStreetMap le ha;
 *  la strada c'è sempre (tipo in arabo, nome in lettere latine se manca quello arabo), così il tassista la trova. */
export async function lookupAddresses(c: Coords, signal?: AbortSignal): Promise<{ fr?: string; ar?: string }> {
  const f = await reverse(c, 'fr', signal);
  const a = await reverse(c, 'ar', signal);
  const num = f.house_number;
  const frRoad = road(f);
  const fr = uniq([frRoad && num ? `${num} ${frRoad}` : frRoad, ...area(f)]).join(', ');
  const arRoadName = road(a) && ARABIC.test(road(a)!) ? road(a) : frRoad ? roadAr(frRoad) : undefined;
  const arRoad = arRoadName && num ? `${num} ${arRoadName}` : arRoadName;
  // Quartiere e città: in arabo se ci sono, altrimenti il nome latino (meglio di niente).
  const arArea = area(a).map((x, i) => (x && ARABIC.test(x) ? x : area(f)[i]));
  const ar = uniq([arRoad, ...arArea]).join('، ');
  return { fr: fr || undefined, ar: ar && ARABIC.test(ar) ? ar : undefined };
}

/** Indirizzo arabo per il tassista: nome arabo del posto, se c'è, poi quartiere e città. */
export const arabicAddress = (arName?: string, arAddr?: string) => uniq([arName, arAddr]).join('، ');

import { computed, signal } from '@preact/signals';
import { DB } from './db';
import { mapsQueryUrl } from '../lib/maps';
import { SEED_PACK, SEED_PLACES, SEED_RIAD, SEED_SOS } from './seed';
import type { AnyRecord, Doc, Gift, Pack, Place, Plan, Settings, Sos, StoredFile, Taxi } from './types';

export const uid = () =>
  (globalThis.crypto && 'randomUUID' in crypto ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

const DEFAULT_SETTINGS: Settings = { title: 'Marrakech', start: '', end: '', rate: '' };

export const records = signal<AnyRecord[]>([]);
export const settings = signal<Settings>({ ...DEFAULT_SETTINGS });
export const ready = signal(false);
export const loadError = signal<string | null>(null);

const ofKind = <T extends AnyRecord>(k: T['kind']) => computed(() => records.value.filter((r) => r.kind === k) as T[]);
export const places = ofKind<Place>('place');
export const plans = ofKind<Plan>('plan');
export const gifts = ofKind<Gift>('gift');
export const docs = ofKind<Doc>('doc');
export const taxis = ofKind<Taxi>('taxi');
export const sosList = ofKind<Sos>('sos');
export const packList = ofKind<Pack>('pack');

const RETIRED = new Set(['visit']);
const isRetired = (r: { kind: string }) => RETIRED.has(r.kind);

export async function load() {
  try {
    const [all, saved] = await Promise.all([DB.all(), DB.getMeta<Settings>('settings')]);
    // Voci di funzioni tolte (il vecchio diario "Sono qui" del programma): si cancellano.
    for (const r of all) if (isRetired(r)) await DB.del(r.id);
    records.value = all.filter((r) => !isRetired(r));
    settings.value = { ...DEFAULT_SETTINGS, ...(saved || {}) };
    if (seedLevel() < SEED_V) await seed(seedLevel());
    ready.value = true;
  } catch (e) {
    loadError.value = (e as Error)?.message || 'Il browser non permette di salvare dati.';
  }
}

// 1: emergenze e bagagli. 2: posti noti. 3: il nostro riad (posto e scheda per il tassista).
// 4: note del riad corrette (tolto il riferimento al Café Clock).
const SEED_V = 7;
const seedLevel = () => settings.value.seedV ?? (settings.value.seeded ? 1 : 0);

/** Aggiunge solo i gruppi di dati iniziali più nuovi di `from`: una voce cancellata non torna. */
async function seed(from = 0) {
  // Id fissi e updatedAt minimo: unendo un backup o un altro telefono non si creano doppioni,
  // e una voce modificata dall'utente vince sempre su quella iniziale.
  const t = 1;
  const have = new Set(records.value.map((r) => r.id));
  const recs: AnyRecord[] = [
    ...SEED_SOS.map((s, i): Sos => ({ id: `seed-sos-${i}`, kind: 'sos', createdAt: t, updatedAt: t, order: i, ...s })),
    ...SEED_PACK.map((x, i): Pack => ({ id: `seed-pk-${x.slug}`, kind: 'pack', createdAt: t, updatedAt: t, order: i, group: x.group, text: x.text, done: false }))
  ].filter(() => from < 1);
  recs.push(...SEED_PLACES.filter(() => from < 2).map(({ slug, address, notes, ...p }): Place => ({
    id: `seed-place-${slug}`, kind: 'place', createdAt: t, updatedAt: t, ...p,
    link: mapsQueryUrl([p.name, address, 'Marrakech'].filter(Boolean).join(', ')), ...(address ? { address } : {}), ...(notes ? { notes } : {})
  })));
  // Un posto che l'utente ha già salvato con lo stesso nome non viene aggiunto di nuovo.
  const norm = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const names = new Set(records.value.filter((r): r is Place => r.kind === 'place').map((p) => norm(p.name)));
  const taxiNames = new Set(records.value.filter((r): r is Taxi => r.kind === 'taxi').map((x) => norm(x.name)));
  if (from < 3) {
    const R = SEED_RIAD;
    // Stesso id del link di import inviato prima: importarlo di nuovo aggiorna questa voce.
    recs.push(
      { id: 'riad-alice-terrace', kind: 'place', createdAt: t, updatedAt: t, name: R.name, cat: 'dormire', address: R.address, addressAr: R.addressAr, lat: R.lat, lng: R.lng, link: R.link, notes: R.placeNotes } as Place,
      { id: 'seed-taxi-riad', kind: 'taxi', createdAt: t, updatedAt: t, label: 'Riad', name: R.name, address: R.address, addressAr: R.addressAr, phone: R.phone, notes: R.taxiNotes, link: R.link,
        primary: !records.value.some((r) => r.kind === 'taxi' && (r as Taxi).primary) } as Taxi
    );
  }
  // Correzioni alle voci iniziali già presenti, solo se l'utente non le ha mai modificate (updatedAt 1).
  const fixes: AnyRecord[] = [];
  if (from >= 3 && from < 6) {
    for (const r of records.value) {
      if (r.updatedAt !== 1) continue;
      if (r.id === 'riad-alice-terrace') fixes.push({ ...r, notes: SEED_RIAD.placeNotes } as Place);
      if (r.id === 'seed-taxi-riad' && from < 5) fixes.push({ ...r, notes: SEED_RIAD.taxiNotes } as Taxi);
    }
  }
  // 7: lista bagagli in sezioni. Le voci della prima lista diventano quelle nuove tenendo la spunta;
  // quelle senza corrispondenza spariscono; una voce eliminata dall'utente non torna.
  const drop: string[] = [];
  if (from >= 1 && from < 7) {
    const byId = new Map(records.value.map((r) => [r.id, r]));
    for (let i = 0; i < 13; i++) {
      const old = byId.get(`seed-pack-${i}`) as Pack | undefined;
      if (!old) continue;
      const k = SEED_PACK.findIndex((x) => x.from === i);
      if (k < 0) { drop.push(old.id); continue; }
      fixes.push({ ...old, text: SEED_PACK[k].text, group: SEED_PACK[k].group, order: k, updatedAt: Date.now() } as Pack);
    }
    recs.push(...SEED_PACK.map((x, i): Pack | null => x.from != null ? null
      : { id: `seed-pk-${x.slug}`, kind: 'pack', createdAt: t, updatedAt: t, order: i, group: x.group, text: x.text, done: false })
      .filter((x): x is Pack => !!x));
  }
  const fresh = recs.filter((r) => !have.has(r.id) && !(r.kind === 'place' && names.has(norm(r.name)))
    && !(r.kind === 'taxi' && taxiNames.has(norm(r.name))));
  await DB.putMany([...fresh, ...fixes]);
  const fixed = new Map(fixes.map((r) => [r.id, r]));
  records.value = [...records.value.map((r) => fixed.get(r.id) || r), ...fresh];
  for (const id of drop) await remove(id);
  await saveSettings({ seeded: true, seedV: SEED_V });
}

/** Salva una voce: aggiorna updatedAt e la lista in memoria. */
export async function save<T extends AnyRecord>(rec: T): Promise<T> {
  const now = Date.now();
  const out = { ...rec, updatedAt: now, createdAt: rec.createdAt || now } as T;
  await DB.put(out);
  const list = records.value;
  const i = list.findIndex((r) => r.id === out.id);
  records.value = i < 0 ? [...list, out] : list.map((r) => (r.id === out.id ? out : r));
  return out;
}

export async function remove(id: string) {
  const rec = records.value.find((r) => r.id === id);
  await DB.del(id);
  if (rec?.kind === 'doc') await DB.delFile(id).catch(() => {});
  records.value = records.value.filter((r) => r.id !== id);
}

export async function saveSettings(patch: Partial<Settings>) {
  settings.value = { ...settings.value, ...patch };
  await DB.setMeta('settings', settings.value);
}

/** Unisce voci arrivate da un import o da un backup: per ogni id tiene la più recente. */
export async function merge(incoming: AnyRecord[], keepLocal?: (cur: AnyRecord, inc: AnyRecord) => Partial<AnyRecord>) {
  const byId = new Map(records.value.map((r) => [r.id, r]));
  const toWrite: AnyRecord[] = [];
  let added = 0, updated = 0;
  for (const inc of incoming.filter((r) => !isRetired(r))) {
    const cur = byId.get(inc.id);
    if (!cur) { toWrite.push(inc); added++; }
    else if ((inc.updatedAt || 0) > (cur.updatedAt || 0)) {
      toWrite.push({ ...cur, ...inc, ...(keepLocal ? keepLocal(cur, inc) : {}) } as AnyRecord);
      updated++;
    }
  }
  if (toWrite.length) {
    await DB.putMany(toWrite);
    const w = new Map(toWrite.map((r) => [r.id, r]));
    records.value = [...records.value.filter((r) => !w.has(r.id)), ...toWrite];
  }
  return { added, updated, written: toWrite };
}

/** Sostituisce tutti i dati con quelli di un backup. Poi aggiorna i dati iniziali se il backup è più vecchio. */
export async function replaceAll(recs: AnyRecord[], s: Partial<Settings>, files: Array<[string, StoredFile]>) {
  const persisted = settings.value.persisted; // dipende dal telefono, non dal backup
  recs = recs.filter((r) => !isRetired(r));
  await DB.clearAll();
  records.value = [];
  await DB.putMany(recs);
  for (const [id, f] of files) await DB.putFile(id, f);
  records.value = recs;
  settings.value = { ...DEFAULT_SETTINGS, ...s, persisted };
  await DB.setMeta('settings', settings.value);
  if (seedLevel() < SEED_V) await seed(seedLevel());
}

export async function wipeAll() {
  await DB.clearAll();
  records.value = [];
  settings.value = { ...DEFAULT_SETTINGS };
  await seed();
}

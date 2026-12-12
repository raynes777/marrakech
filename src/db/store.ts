import { computed, signal } from '@preact/signals';
import { DB } from './db';
import { SEED_PACK, SEED_SOS } from './seed';
import type { AnyRecord, Doc, Gift, Pack, Place, Plan, Settings, Sos, Taxi } from './types';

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

export async function load() {
  try {
    const [all, saved] = await Promise.all([DB.all(), DB.getMeta<Settings>('settings')]);
    records.value = all;
    settings.value = { ...DEFAULT_SETTINGS, ...(saved || {}) };
    if (!settings.value.seeded) await seed();
    ready.value = true;
  } catch (e) {
    loadError.value = (e as Error)?.message || 'Il browser non permette di salvare dati.';
  }
}

async function seed() {
  // Id fissi e updatedAt minimo: unendo un backup o un altro telefono non si creano doppioni,
  // e una voce modificata dall'utente vince sempre su quella iniziale.
  const t = 1;
  const have = new Set(records.value.map((r) => r.id));
  const recs: AnyRecord[] = [
    ...SEED_SOS.map((s, i): Sos => ({ id: `seed-sos-${i}`, kind: 'sos', createdAt: t, updatedAt: t, order: i, ...s })),
    ...SEED_PACK.map((text, i): Pack => ({ id: `seed-pack-${i}`, kind: 'pack', createdAt: t, updatedAt: t, order: i, text, done: false }))
  ].filter((r) => !have.has(r.id));
  await DB.putMany(recs);
  records.value = [...records.value, ...recs];
  await saveSettings({ seeded: true });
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
  for (const inc of incoming) {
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

export async function wipeAll() {
  await DB.clearAll();
  records.value = [];
  settings.value = { ...DEFAULT_SETTINGS };
  await seed();
}

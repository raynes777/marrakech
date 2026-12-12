// IndexedDB: stesso database della v1 ("marrakech-trip"), così i dati già salvati restano.
import type { AnyRecord, Kind, StoredFile } from './types';

const DB_NAME = 'marrakech-trip';
let dbp: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('records')) d.createObjectStore('records', { keyPath: 'id' }).createIndex('kind', 'kind');
        if (!d.objectStoreNames.contains('files')) d.createObjectStore('files');
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta');
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.onblocked = () => reject(new Error('Il database è aperto in un\'altra scheda. Chiudila e riprova.'));
    });
  }
  return dbp;
}

const req = <T>(r: IDBRequest<T>) => new Promise<T>((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

async function store(name: 'records' | 'files' | 'meta', mode: IDBTransactionMode = 'readonly') {
  return (await open()).transaction(name, mode).objectStore(name);
}

function done(tx: IDBTransaction) {
  return new Promise<void>((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });
}

export const DB = {
  async all(): Promise<AnyRecord[]> { return req((await store('records')).getAll()); },
  async byKind(kind: Kind): Promise<AnyRecord[]> { return req((await store('records')).index('kind').getAll(kind)); },
  async get(id: string): Promise<AnyRecord | undefined> { return req((await store('records')).get(id)); },
  async put(rec: AnyRecord) { await req((await store('records', 'readwrite')).put(rec)); },
  async putMany(recs: AnyRecord[]) {
    const tx = (await open()).transaction('records', 'readwrite');
    const s = tx.objectStore('records');
    recs.forEach((r) => s.put(r));
    await done(tx);
  },
  async del(id: string) { await req((await store('records', 'readwrite')).delete(id)); },
  async putFile(id: string, f: StoredFile) { await req((await store('files', 'readwrite')).put(f, id)); },
  async getFile(id: string): Promise<StoredFile | undefined> { return req((await store('files')).get(id)); },
  async delFile(id: string) { await req((await store('files', 'readwrite')).delete(id)); },
  async fileKeys(): Promise<string[]> { return req((await store('files')).getAllKeys()) as Promise<string[]>; },
  async getMeta<T>(k: string): Promise<T | undefined> { return req((await store('meta')).get(k)); },
  async setMeta(k: string, v: unknown) { await req((await store('meta', 'readwrite')).put(v, k)); },
  async clearAll() {
    const tx = (await open()).transaction(['records', 'files', 'meta'], 'readwrite');
    tx.objectStore('records').clear();
    tx.objectStore('files').clear();
    tx.objectStore('meta').clear();
    await done(tx);
  }
};

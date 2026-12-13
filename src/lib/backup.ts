// Backup: un unico file JSON con tutte le voci, le impostazioni e i documenti in base64.
// Il formato è quello della v1 ({ app: 'marrakech-trip', v: 1, … }), così i backup vecchi si ripristinano.
import { DB } from '../db/db';
import { merge, records, replaceAll, saveSettings, settings } from '../db/store';
import type { AnyRecord, Settings, StoredFile } from '../db/types';
import { todayISO } from './format';
import { shareOrDownload, type ShareResult } from './files';

interface BackupFile {
  app: 'marrakech-trip';
  v: number;
  exportedAt: string;
  settings: Settings;
  records: AnyRecord[];
  files: Record<string, { name: string; type: string; b64: string }>;
}

function b64FromBuf(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function bufFromB64(b64: string) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out.buffer;
}

export async function makeBackup(): Promise<ShareResult> {
  const files: BackupFile['files'] = {};
  for (const k of await DB.fileKeys()) {
    const f = await DB.getFile(k);
    if (f) files[k] = { name: f.name, type: f.type, b64: b64FromBuf(f.buf) };
  }
  const data: BackupFile = { app: 'marrakech-trip', v: 2, exportedAt: new Date().toISOString(), settings: settings.value, records: records.value, files };
  const name = `marrakech-backup-${todayISO()}.json`;
  return shareOrDownload(JSON.stringify(data), name, 'application/json', 'Backup Marrakech');
}

export async function readBackup(file: File): Promise<BackupFile> {
  let data: BackupFile;
  try { data = JSON.parse(await file.text()); }
  catch { throw new Error('Questo file non si legge come backup. Scegli il file .json salvato dall\'app.'); }
  if (!data || data.app !== 'marrakech-trip' || !Array.isArray(data.records)) {
    throw new Error('Questo file non è un backup dell\'app. Scegli il file che inizia con "marrakech-backup".');
  }
  return data;
}

/** Sostituisce tutto con il backup. I file si decodificano prima di cancellare: un backup rotto non lascia l'app vuota. */
export async function replaceWithBackup(data: BackupFile) {
  const files: Array<[string, StoredFile]> = Object.entries(data.files || {}).map(([id, f]) => [id, { name: f.name, type: f.type, buf: bufFromB64(f.b64) }]);
  await replaceAll(data.records, data.settings || {}, files);
  return { records: data.records.length, files: files.length };
}

export async function restoreBackup(data: BackupFile) {
  const res = await merge(data.records);
  // Documenti: i file si scrivono per le voci nuove o aggiornate, e per quelle che non hanno ancora il file.
  const keys = new Set(await DB.fileKeys());
  const written = new Set(res.written.map((r) => r.id));
  let filesRestored = 0;
  for (const [id, f] of Object.entries(data.files || {})) {
    if (written.has(id) || !keys.has(id)) {
      await DB.putFile(id, { name: f.name, type: f.type, buf: bufFromB64(f.b64) });
      filesRestored++;
    }
  }
  const s = data.settings || ({} as Settings);
  const cur = settings.value;
  await saveSettings({
    title: cur.title && cur.title !== 'Marrakech' ? cur.title : s.title || cur.title,
    start: cur.start || s.start || '',
    end: cur.end || s.end || '',
    rate: cur.rate || s.rate || ''
  });
  return { ...res, filesRestored };
}

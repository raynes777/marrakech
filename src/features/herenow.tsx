// "Sono qui" in Posti: trova dove sei e propone i posti intorno (copia OpenStreetMap salvata
// sul telefono, o la rete). Tocchi quello giusto, o scrivi il nome, e finisce tra i Posti
// con le coordinate e la categoria già messe.
import { useEffect, useRef, useState } from 'preact/hooks';
import { places, save, uid } from '../db/store';
import { CAT_IDS, CATS, type CatId, type Place } from '../db/types';
import { fmtDistance } from '../lib/format';
import { distance, GeoError, getPosition } from '../lib/geo';
import type { Coords } from '../lib/maps';
import { fetchNearby, nameKey, type NearbyPoi } from '../lib/nearby';
import { arabicAddress, lookupAddresses } from '../lib/geocode';
import { Field, SheetForm, readForm } from '../ui/fields';
import { openSheet, toast } from '../ui/overlay';
import { openLocationHelp } from './lochelp';

const distText = (d?: number) => { if (d == null) return ''; const f = fmtDistance(d); return f.unit ? `${f.value} ${f.unit}` : 'qui'; };
/** Raggio di ricerca: più largo se il GPS è impreciso, ma mai troppo. */
const radiusFor = (acc?: number) => Math.min(350, Math.max(150, (acc || 0) * 1.5));

export function hereNow(onSaved?: (id: string) => void) {
  openSheet({ title: 'Dove sei?', render: (close) => <HereNow close={close} onSaved={onSaved} /> });
}

type Osm = { state: 'idle' | 'loading' | 'ok' | 'offline' | 'error'; list: NearbyPoi[]; local?: boolean };
type Gps = { state: 'locating' | 'ok' | 'error'; msg?: string; denied?: boolean };

function HereNow({ close, onSaved }: { close: () => void; onSaved?: (id: string) => void }) {
  const [pos, setPos] = useState<(Coords & { acc?: number }) | null>(null);
  const [gps, setGps] = useState<Gps>({ state: 'locating' });
  const [osm, setOsm] = useState<Osm>({ state: 'idle', list: [] });
  const [choice, setChoice] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const [cat, setCat] = useState<CatId>('vedere');
  const abort = useRef<AbortController | null>(null);

  const locate = async () => {
    setGps({ state: 'locating' });
    try { const c = await getPosition(10000); setPos(c); setGps({ state: 'ok' }); loadNearby(c); }
    catch (e) { setGps({ state: 'error', msg: (e as Error).message, denied: e instanceof GeoError && e.denied }); }
  };
  const loadNearby = async (c: Coords & { acc?: number }) => {
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    const timer = setTimeout(() => ac.abort(), 20000);
    setOsm({ state: 'loading', list: [] });
    try { const r = await fetchNearby(c, radiusFor(c.acc), ac.signal); setOsm({ state: 'ok', list: r.list, local: r.offline }); }
    catch { if (abort.current === ac) setOsm({ state: navigator.onLine ? 'error' : 'offline', list: [] }); }
    finally { clearTimeout(timer); }
  };
  useEffect(() => { locate(); return () => abort.current?.abort(); }, []);

  // Posti già salvati qui vicino: non li ripropongo, li cito soltanto.
  const saved = pos ? places.value
    .filter((p) => p.lat != null && p.lng != null)
    .map((p) => ({ p, d: distance(pos, { lat: p.lat!, lng: p.lng! }) }))
    .filter((x) => x.d <= Math.max(200, radiusFor(pos.acc)))
    .sort((a, b) => a.d - b.d) : [];
  const savedKeys = new Set(saved.map((x) => nameKey(x.p.name)));
  const cands = osm.list.filter((o) => !savedKeys.has(nameKey(o.name))).slice(0, 15);
  const picked = cands.find((c) => c.id === choice);

  const pick = (o: NearbyPoi) => { setChoice(o.id); setManual(''); setCat(o.cat); };

  return (
    <SheetForm submit="Salva nei posti" onSubmit={async (form) => {
      const f = readForm(form);
      const name = picked ? picked.name : manual.trim();
      if (!name) { toast('Scegli un posto o scrivi il nome.'); return; }
      const lat = picked?.lat ?? pos?.lat, lng = picked?.lng ?? pos?.lng;
      const now = Date.now();
      const rec: Place = {
        id: uid(), kind: 'place', createdAt: now, updatedAt: now, name, cat,
        lat: lat ?? null, lng: lng ?? null, notes: f.str('notes'),
        ...(picked?.ar ? { addressAr: picked.ar } : {})
      };
      await save<Place>(rec);
      close();
      toast(lat != null ? `“${name}” salvato nei posti` : `“${name}” salvato, senza posizione`);
      onSaved?.(rec.id);
      // Indirizzi in francese e arabo, con la rete: arrivano dopo, senza far aspettare.
      if (lat != null && lng != null && navigator.onLine) {
        lookupAddresses({ lat, lng }).then(async (a) => {
          const cur = places.value.find((x) => x.id === rec.id);
          if (!cur) return;
          const ar = arabicAddress(picked?.ar, a.ar);
          if ((!cur.address && a.fr) || (cur.addressAr === (picked?.ar || '') && ar && ar !== cur.addressAr) || (!cur.addressAr && ar)) {
            await save<Place>({ ...cur, address: cur.address || a.fr || '', addressAr: cur.addressAr && cur.addressAr !== (picked?.ar || '') ? cur.addressAr : ar || cur.addressAr || '' });
          }
        }).catch(() => { /* senza indirizzi: si completano dal modulo */ });
      }
    }}>
      <GpsStatus gps={gps} pos={pos} retry={locate} />

      <Field label={cands.length ? 'Scrivi il nome, o scegli qui sotto' : 'Nome del posto'} id="hn-name">
        <input id="hn-name" class="input" value={manual} autoComplete="off" placeholder="Bottega di lampade nel souk"
          onInput={(e) => { const v = (e.target as HTMLInputElement).value; setManual(v); if (v.trim()) setChoice(null); }} />
      </Field>

      {gps.state === 'ok' && (
        <>
          {cands.length > 0 && (
            <fieldset class="field pick-group">
              <legend class="field-label">Qui intorno</legend>
              <div class="pick-list">
                {cands.map((c) => (
                  <label key={c.id} class="pick-row">
                    <input type="radio" name="hn-choice" class="pick-input" value={c.id} checked={choice === c.id} onChange={() => pick(c)} />
                    <span class="pick-text"><span class="pick-name">{c.name}</span><span class="pick-meta">{[c.what, distText(c.d)].filter(Boolean).join(' · ')}</span></span>
                    <span class="pick-dot" aria-hidden="true" />
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <OsmStatus osm={osm} empty={cands.length === 0} retry={() => pos && loadNearby(pos)} />
          {saved.length > 0 && (
            <p class="ci-status">Già nei tuoi posti: {saved.slice(0, 3).map((x) => x.p.name).join(', ')}{saved.length > 3 ? ` e altri ${saved.length - 3}` : ''}.</p>
          )}
        </>
      )}

      <div class="field" style={{ marginTop: '16px' }}>
        <span class="field-label" id="hn-cat">Categoria</span>
        <div class="seg" role="radiogroup" aria-labelledby="hn-cat">
          {CAT_IDS.map((c) => (
            <label key={c}>
              <input type="radio" name="hn-cat" value={c} checked={cat === c} onChange={() => setCat(c)} />
              <span><i class="stamp" style={{ '--c': CATS[c].color }} />{CATS[c].label}</span>
            </label>
          ))}
        </div>
      </div>

      <Field label="Note" id="hn-notes">
        <textarea id="hn-notes" name="notes" class="textarea" rows={2} placeholder="Cosa c’è, prezzi, da tornarci…" />
      </Field>
    </SheetForm>
  );
}

function GpsStatus({ gps, pos, retry }: { gps: Gps; pos: (Coords & { acc?: number }) | null; retry: () => void }) {
  if (gps.state === 'locating') return <p class="ci-status" role="status"><span class="ci-pulse" aria-hidden="true" />Cerco la posizione…</p>;
  if (gps.state === 'error') return (
    <div class="notice is-saffron" role="status">
      <div class="grow"><strong>Posizione non trovata</strong><p>{gps.msg} Puoi comunque scrivere il nome qui sotto: il posto si salva senza posizione.</p>
        <div class="notice-actions">
          {gps.denied && <button type="button" class="btn btn-primary btn-small" onClick={openLocationHelp}>Come attivarla</button>}
          <button type="button" class="btn btn-secondary btn-small" onClick={retry}>Riprova</button>
        </div></div>
    </div>
  );
  return pos?.acc && pos.acc > 100
    ? <p class="ci-status" role="status">Posizione poco precisa (±{pos.acc} m): controlla che il posto proposto sia quello giusto.</p>
    : null;
}

function OsmStatus({ osm, empty, retry }: { osm: Osm; empty: boolean; retry: () => void }) {
  if (osm.state === 'loading') return <p class="ci-status" role="status"><span class="ci-pulse" aria-hidden="true" />Cerco i posti qui intorno…</p>;
  if (osm.state === 'offline') return <p class="ci-status">Sei fuori dalla zona salvata sul telefono e senza rete: scrivi il nome, salvo la tua posizione.</p>;
  if (osm.state === 'error') return (
    <p class="ci-status">OpenStreetMap non risponde. <button type="button" class="link-btn ci-retry" onClick={retry}>Riprova</button></p>
  );
  if (osm.state === 'ok') return (
    <p class="ci-status">{empty ? 'Nessun posto con un nome qui intorno: scrivilo tu. ' : ''}Dati <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>{osm.local ? ', copia salvata sul telefono' : ''}</p>
  );
  return null;
}

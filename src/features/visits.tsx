// "Sono qui": salva dove siamo e quando. Propone le attività di oggi, i posti salvati e,
// con la rete, i posti dei dintorni da OpenStreetMap. Si può sempre scrivere a mano.
import { useEffect, useRef, useState } from 'preact/hooks';
import { places, plans, remove, save, uid, visits } from '../db/store';
import { CATS, type Visit } from '../db/types';
import { fmtDistance, isoOf, pad, todayISO } from '../lib/format';
import { distance, GeoError, getPosition } from '../lib/geo';
import { openLocationHelp } from './lochelp';
import { mapsSearchUrl, placeMapsUrl, type Coords } from '../lib/maps';
import { fetchNearby, nameKey, type NearbyPoi } from '../lib/nearby';
import { Icon } from '../ui/Icon';
import { Field, SheetForm, readForm } from '../ui/fields';
import { confirmSheet, openSheet, toast } from '../ui/overlay';

export const visitDay = (v: Visit) => isoOf(new Date(v.at));
export const visitTime = (v: Visit) => { const d = new Date(v.at); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const byAt = (a: Visit, b: Visit) => a.at - b.at;
export const visitsOn = (day: string) => visits.value.filter((v) => visitDay(v) === day).sort(byAt);

interface Candidate { key: string; name: string; meta: string; lat?: number; lng?: number; source: Visit['source']; refId: string; what?: string; d?: number }

const distText = (d?: number) => { if (d == null) return ''; const f = fmtDistance(d); return f.unit ? `${f.value} ${f.unit}` : 'qui'; };

/** Raggio di ricerca: più largo se il GPS è impreciso, ma mai troppo. */
const radiusFor = (acc?: number) => Math.min(350, Math.max(150, (acc || 0) * 1.5));

export function checkIn(onSaved?: (day: string) => void) {
  openSheet({ title: 'Dove sei?', render: (close) => <CheckIn close={close} onSaved={onSaved} /> });
}

type Osm = { state: 'idle' | 'loading' | 'ok' | 'offline' | 'error'; list: NearbyPoi[]; local?: boolean };

function CheckIn({ close, onSaved }: { close: () => void; onSaved?: (day: string) => void }) {
  const at = useRef(Date.now()).current;
  const [pos, setPos] = useState<(Coords & { acc?: number }) | null>(null);
  const [gps, setGps] = useState<{ state: 'locating' | 'ok' | 'error'; msg?: string; denied?: boolean }>({ state: 'locating' });
  const [osm, setOsm] = useState<Osm>({ state: 'idle', list: [] });
  const [choice, setChoice] = useState<string | null>(null);
  const [manual, setManual] = useState('');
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

  // Attività di oggi: quelle vicine, o senza coordinate (non sappiamo dove sono).
  const today = todayISO();
  const near = (d?: number) => d == null || d <= 600;
  const planCands: Candidate[] = plans.value.filter((p) => p.date === today).map((p) => {
    const pl = p.placeId ? places.value.find((x) => x.id === p.placeId) : undefined;
    const hasC = pl && pl.lat != null && pl.lng != null;
    const d = pos && hasC ? distance(pos, { lat: pl!.lat!, lng: pl!.lng! }) : undefined;
    return { key: 'plan:' + p.id, name: p.title, meta: [p.time, pl?.name !== p.title ? pl?.name : '', distText(d)].filter(Boolean).join(' · '),
      lat: hasC ? pl!.lat! : undefined, lng: hasC ? pl!.lng! : undefined, source: 'plan' as const, refId: p.id, d };
  }).filter((c) => near(c.d)).sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9));
  const planPlaceIds = new Set(plans.value.filter((p) => p.date === today && p.placeId).map((p) => p.placeId));

  const placeCands: Candidate[] = pos ? places.value
    .filter((p) => p.lat != null && p.lng != null && !planPlaceIds.has(p.id))
    .map((p) => ({ p, d: distance(pos, { lat: p.lat!, lng: p.lng! }) }))
    .filter((x) => x.d <= Math.max(400, radiusFor(pos.acc)))
    .sort((a, b) => a.d - b.d)
    .map(({ p, d }) => ({ key: 'place:' + p.id, name: p.name, meta: [CATS[p.cat]?.label, distText(d)].filter(Boolean).join(' · '),
      lat: p.lat!, lng: p.lng!, source: 'place' as const, refId: p.id, what: CATS[p.cat]?.label, d })) : [];

  const known = new Set([...planCands, ...placeCands].map((c) => nameKey(c.name)));
  const osmCands: Candidate[] = osm.list.filter((o) => !known.has(nameKey(o.name))).slice(0, 15)
    .map((o) => ({ key: o.id, name: o.name, meta: [o.what, distText(o.d)].filter(Boolean).join(' · '), lat: o.lat, lng: o.lng, source: 'osm' as const, refId: o.id, what: o.what, d: o.d }));

  const all = [...planCands, ...placeCands, ...osmCands];
  const picked = all.find((c) => c.key === choice);

  return (
    <SheetForm submit="Salva dove sono" onSubmit={async (form) => {
      const f = readForm(form);
      const name = picked ? picked.name : manual.trim();
      if (!name) { toast('Scegli un posto o scrivi dove sei.'); return; }
      const now = Date.now();
      const lat = picked?.lat ?? pos?.lat, lng = picked?.lng ?? pos?.lng;
      await save<Visit>({
        id: uid(), kind: 'visit', createdAt: now, updatedAt: now, at, name,
        ...(lat != null && lng != null ? { lat, lng } : {}), ...(pos?.acc ? { acc: pos.acc } : {}),
        source: picked ? picked.source : 'manual', ...(picked ? { refId: picked.refId } : {}),
        ...(picked?.what ? { what: picked.what } : {}), notes: f.str('notes')
      });
      close();
      toast(`Salvato alle ${visitTime({ at } as Visit)}`);
      onSaved?.(isoOf(new Date(at)));
    }}>
      <GpsStatus gps={gps} pos={pos} retry={locate} />

      <div class="ci-manual">
        <Field label={all.length ? 'Scrivi dove sei, o scegli qui sotto' : 'Scrivi dove sei'} id="ci-name">
          <input id="ci-name" class="input" value={manual} autoComplete="off" placeholder="Bottega di lampade nel souk"
            onInput={(e) => { const v = (e.target as HTMLInputElement).value; setManual(v); if (v.trim()) setChoice(null); }} />
        </Field>
      </div>

      {planCands.length > 0 && <PickGroup title="In programma oggi" list={planCands} choice={choice} pick={(k) => { setChoice(k); setManual(''); }} />}
      {placeCands.length > 0 && <PickGroup title="Nei tuoi posti" list={placeCands} choice={choice} pick={(k) => { setChoice(k); setManual(''); }} />}

      {gps.state === 'ok' && (
        <>
          {osmCands.length > 0 && <PickGroup title="Nei dintorni" list={osmCands} choice={choice} pick={(k) => { setChoice(k); setManual(''); }} />}
          <OsmStatus osm={osm} empty={osmCands.length === 0} retry={() => pos && loadNearby(pos)} />
        </>
      )}

      <Field label="Nota" id="ci-notes">
        <textarea id="ci-notes" name="notes" class="textarea" rows={2} placeholder="Cosa avete visto, comprato, mangiato…" />
      </Field>
    </SheetForm>
  );
}

function GpsStatus({ gps, pos, retry }: { gps: { state: string; msg?: string; denied?: boolean }; pos: (Coords & { acc?: number }) | null; retry: () => void }) {
  if (gps.state === 'locating') return <p class="ci-status" role="status"><span class="ci-pulse" aria-hidden="true" />Cerco la posizione…</p>;
  if (gps.state === 'error') return (
    <div class="notice is-saffron" role="status">
      <div class="grow"><strong>Posizione non trovata</strong><p>{gps.msg} Puoi comunque scrivere dove sei qui sotto.</p>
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
  if (osm.state === 'loading') return <p class="ci-status" role="status"><span class="ci-pulse" aria-hidden="true" />Cerco i posti nei dintorni…</p>;
  if (osm.state === 'offline') return <p class="ci-status">Sei fuori dalla zona salvata sul telefono e senza rete: vedo solo il programma e i tuoi posti.</p>;
  if (osm.state === 'error') return (
    <p class="ci-status">OpenStreetMap non risponde. <button type="button" class="link-btn ci-retry" onClick={retry}>Riprova</button></p>
  );
  if (osm.state === 'ok') return (
    <p class="ci-status">{empty ? 'Nessun posto con un nome nei dintorni. ' : ''}Dintorni da <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>{osm.local ? ', copia salvata sul telefono' : ''}</p>
  );
  return null;
}

function PickGroup({ title, list, choice, pick }: { title: string; list: Candidate[]; choice: string | null; pick: (k: string) => void }) {
  return (
    <fieldset class="field pick-group">
      <legend class="field-label">{title}</legend>
      <div class="pick-list">
        {list.map((c) => (
          <label key={c.key} class="pick-row">
            <input type="radio" name="ci-choice" class="pick-input" value={c.key} checked={choice === c.key} onChange={() => pick(c.key)} />
            <span class="pick-text"><span class="pick-name">{c.name}</span>{c.meta && <span class="pick-meta">{c.meta}</span>}</span>
            <span class="pick-dot" aria-hidden="true" />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Riga del diario nel programma. */
export function VisitRow({ v }: { v: Visit }) {
  const hasC = v.lat != null && v.lng != null;
  const place = v.source === 'place' && v.refId ? places.value.find((p) => p.id === v.refId) : undefined;
  const url = place ? placeMapsUrl(place) : hasC ? mapsSearchUrl({ lat: v.lat!, lng: v.lng! }) : '';
  return (
    <div class="act-row visit-row">
      <p class="act-time">{visitTime(v).replace(/^0/, '')}</p>
      <div style={{ minWidth: 0 }}>
        <button type="button" class="act-body" onClick={() => editVisit(v)}>
          <span class="act-title" style={{ display: 'block' }}>{v.name}</span>
        </button>
        {(v.what || v.source === 'manual') && <p class="act-notes">{v.what || 'Scritto a mano'}</p>}
        {v.notes && <p class="act-notes">{v.notes}</p>}
      </div>
      {url
        ? <a class="icon-btn visit-map" href={url} target="_blank" rel="noopener" aria-label={`Apri “${v.name}” in Maps`}><Icon name="map" size={20} /></a>
        : <span />}
    </div>
  );
}

export function editVisit(v: Visit) {
  openSheet({
    title: 'Modifica la tappa',
    render: (close) => (
      <SheetForm
        submit="Salva le modifiche"
        extra={
          <button type="button" class="icon-btn is-outline" aria-label="Elimina la tappa" onClick={async () => {
            if (await confirmSheet({ title: 'Eliminare la tappa?', body: <p>“{v.name}” sparirà dal diario.</p>, confirm: 'Elimina', danger: true })) {
              await remove(v.id); close(); toast('Tappa eliminata');
            }
          }}><Icon name="trash" /></button>
        }
        onSubmit={async (form) => {
          const f = readForm(form);
          const [h, m] = (f.str('time') || visitTime(v)).split(':').map(Number);
          const d = new Date(v.at); d.setHours(h, m, 0, 0);
          await save<Visit>({ ...v, updatedAt: Date.now(), name: f.str('name') || v.name, at: d.getTime(), notes: f.str('notes') });
          close(); toast('Modifiche salvate');
        }}
      >
        <Field label="Dove" id="vi-name">
          <input id="vi-name" name="name" class="input" required defaultValue={v.name} autoComplete="off" />
        </Field>
        <Field label="Ora" id="vi-time">
          <input id="vi-time" name="time" class="input" type="time" required defaultValue={visitTime(v)} />
        </Field>
        <Field label="Nota" id="vi-notes">
          <textarea id="vi-notes" name="notes" class="textarea" rows={2} defaultValue={v.notes || ''} />
        </Field>
      </SheetForm>
    )
  });
}

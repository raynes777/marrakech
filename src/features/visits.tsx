// Diario delle tappe salvate con il vecchio "Sono qui" del programma: restano visibili e
// modificabili. Il "Sono qui" di adesso sta in Posti (herenow.tsx) e salva un posto.
import { places, remove, save, visits } from '../db/store';
import type { Visit } from '../db/types';
import { isoOf, pad } from '../lib/format';
import { mapsSearchUrl, placeMapsUrl } from '../lib/maps';
import { Icon } from '../ui/Icon';
import { Field, SheetForm, readForm } from '../ui/fields';
import { confirmSheet, openSheet, toast } from '../ui/overlay';

export const visitDay = (v: Visit) => isoOf(new Date(v.at));
export const visitTime = (v: Visit) => { const d = new Date(v.at); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const byAt = (a: Visit, b: Visit) => a.at - b.at;
export const visitsOn = (day: string) => visits.value.filter((v) => visitDay(v) === day).sort(byAt);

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

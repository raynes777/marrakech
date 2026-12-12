// Schermata per il tassista: alto contrasto, frase in darija e francese, nome enorme, schermo sempre acceso.
import { useEffect, useState } from 'preact/hooks';
import { save, taxis, uid, remove, places } from '../db/store';
import type { Taxi } from '../db/types';
import { keepAwake } from '../lib/device';
import { telHref } from '../lib/format';
import { placeMapsUrl } from '../lib/maps';
import { Icon } from '../ui/Icon';
import { Field, Check, SheetForm, readForm } from '../ui/fields';
import { confirmSheet, openSheet, toast } from '../ui/overlay';
import { go } from '../state';

export interface TaxiCard { name: string; address?: string; addressAr?: string; phone?: string; notes?: string; link?: string; lat?: number | null; lng?: number | null; label?: string }

export const sortedTaxis = () => [...taxis.value].sort((a, b) => Number(!!b.primary) - Number(!!a.primary) || a.createdAt - b.createdAt);

function TaxiScreen({ cards, start, close }: { cards: TaxiCard[]; start: number; close: () => void }) {
  const [i, setI] = useState(start);
  const c = cards[i];
  useEffect(() => keepAwake(), []);
  const mapUrl = placeMapsUrl(c);
  return (
    <div class="taxi" lang="it">
      <div class="taxi-top">
        <button type="button" class="icon-btn" aria-label="Chiudi" onClick={close}><Icon name="close" size={26} stroke={2} /></button>
        <p class="taxi-awake">Schermo sempre acceso</p>
      </div>
      <div class="taxi-ask">
        <p class="ar" lang="ar" dir="rtl">عافاك، ديني لهاد العنوان</p>
        <p class="fr" lang="fr">S'il vous plaît, emmenez-moi à cette adresse</p>
      </div>
      <div class="taxi-rule" />
      <h1 class="taxi-name">{c.name}</h1>
      {c.addressAr && (
        <div class="taxi-ar ar" lang="ar" dir="rtl">
          <p class="a">{c.addressAr}</p>
        </div>
      )}
      {c.address && <p class="taxi-fr" lang="fr">{c.address}</p>}
      {c.notes && <p class="taxi-notes">{c.notes}</p>}
      <div class="taxi-spacer" />
      <div class="taxi-actions">
        {c.phone && <a class="taxi-call" href={telHref(c.phone)}><Icon name="phone" stroke={2} />Chiama</a>}
        <a class="taxi-map" href={mapUrl} target="_blank" rel="noopener"><Icon name="pin" stroke={2} />Mappa</a>
      </div>
      {cards.length > 1 && (
        <div class="taxi-switch" role="group" aria-label="Altre schede">
          {cards.map((x, j) => (
            <button key={j} type="button" aria-pressed={j === i} onClick={() => setI(j)}>{x.label || x.name}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export function openTaxiScreen(cards: TaxiCard[], start = 0) {
  if (!cards.length) return;
  openSheet({ variant: 'full', label: 'Scheda per il tassista', class: 'is-taxi', render: (close) => <TaxiScreen cards={cards} start={start} close={close} /> });
}

/** Pulsante in testata: apre la scheda principale; se non ce ne sono, propone di crearla. */
export function openTaxiFromHeader() {
  const list = sortedTaxis();
  if (list.length) { openTaxiScreen(list, 0); return; }
  const stay = places.value.find((p) => p.cat === 'dormire');
  openSheet({
    title: 'Scheda per il tassista',
    render: (close) => (
      <div class="sheet-body">
        <p class="prose">Prepara l'indirizzo del riad da mostrare al tassista, con la versione in arabo. Se non ce l'hai, chiedila al riad su WhatsApp.</p>
        <div class="sheet-actions">
          {stay && <button type="button" class="btn btn-secondary" onClick={() => { close(); openTaxiScreen([placeToCard(stay)]); }}>Mostra {stay.name}</button>}
          <button type="button" class="btn btn-primary" data-autofocus onClick={() => { close(); editTaxi(); }}>Crea la scheda</button>
        </div>
      </div>
    )
  });
}

/** Dai Posti: niente note personali né telefono. */
export const placeToCard = (p: { name: string; address?: string; addressAr?: string; link?: string; lat?: number | null; lng?: number | null }): TaxiCard =>
  ({ name: p.name, address: p.address, addressAr: p.addressAr, link: p.link, lat: p.lat, lng: p.lng });

export function editTaxi(t?: Taxi) {
  const isNew = !t;
  openSheet({
    title: isNew ? 'Nuova scheda' : 'Modifica scheda',
    render: (close) => (
      <SheetForm
        submit={isNew ? 'Salva la scheda' : 'Salva le modifiche'}
        extra={!isNew && (
          <button type="button" class="icon-btn is-outline" aria-label="Elimina la scheda" onClick={async () => {
            if (await confirmSheet({ title: 'Eliminare la scheda?', body: <p>“{t!.label || t!.name}” sparirà da questo telefono.</p>, confirm: 'Elimina', danger: true })) {
              await remove(t!.id); close(); toast('Scheda eliminata');
            }
          }}><Icon name="trash" /></button>
        )}
        onSubmit={async (form) => {
          const f = readForm(form);
          const primary = f.bool('primary') || (isNew && taxis.value.length === 0);
          if (primary) for (const o of taxis.value) if (o.primary && o.id !== t?.id) await save({ ...o, primary: false });
          const now = Date.now();
          await save<Taxi>({
            id: t?.id || uid(), kind: 'taxi', createdAt: t?.createdAt || now, updatedAt: now,
            label: f.str('label'), name: f.str('name'), address: f.str('address'), addressAr: f.str('addressAr'),
            phone: f.str('phone'), notes: f.str('notes'), link: f.str('link'), primary
          });
          close();
          toast(isNew ? 'Scheda salvata' : 'Modifiche salvate');
        }}
      >
        <Field label="Etichetta" id="tx-label" hint="Per riconoscerla: Riad, Aeroporto…">
          <input id="tx-label" name="label" class="input" defaultValue={t?.label || ''} placeholder="Riad" />
        </Field>
        <Field label="Nome da mostrare" id="tx-name">
          <input id="tx-name" name="name" class="input" required defaultValue={t?.name || ''} placeholder="Riad Dar…" data-autofocus />
        </Field>
        <Field label="Indirizzo in francese" id="tx-addr">
          <textarea id="tx-addr" name="address" class="textarea" rows={2} lang="fr" defaultValue={t?.address || ''} placeholder="Derb…, Médina" />
        </Field>
        <Field label="Indirizzo in arabo" id="tx-ar" hint="Copialo dalla prenotazione o chiedilo al riad.">
          <textarea id="tx-ar" name="addressAr" class="textarea ar" rows={2} dir="rtl" lang="ar" defaultValue={t?.addressAr || ''} />
        </Field>
        <Field label="Telefono" id="tx-phone">
          <input id="tx-phone" name="phone" class="input" type="tel" inputMode="tel" defaultValue={t?.phone || ''} placeholder="+212…" />
        </Field>
        <Field label="Indicazioni per il tassista" id="tx-notes">
          <textarea id="tx-notes" name="notes" class="textarea" rows={2} defaultValue={t?.notes || ''} placeholder="Lasciarci a Bab…, poi 3 minuti a piedi" />
        </Field>
        <Field label="Link di Google Maps" id="tx-link">
          <input id="tx-link" name="link" class="input" type="url" inputMode="url" defaultValue={t?.link || ''} placeholder="https://maps.app.goo.gl/…" />
        </Field>
        <Check name="primary" label="Scheda principale: si apre dal pulsante Tassista" checked={t ? !!t.primary : taxis.value.length === 0} />
      </SheetForm>
    )
  });
}

export function TaxiCards() {
  const list = sortedTaxis();
  return (
    <>
      <button type="button" class="link-btn back" onClick={() => go('more')}><Icon name="back" />Altro</button>
      <div class="page-head">
        <div><h1 class="page-title">Tassista</h1><p class="page-sub">Le schede da mostrare in taxi</p></div>
        <button type="button" class="icon-btn is-filled" aria-label="Nuova scheda" onClick={() => editTaxi()}><Icon name="plus" stroke={2} /></button>
      </div>
      {!list.length ? (
        <div class="empty">
          <h3>Aggiungi il tuo riad</h3>
          <p>Copia l'indirizzo dalla prenotazione. Se non hai la versione in arabo, chiedila al riad su WhatsApp.</p>
          <button type="button" class="btn btn-primary" onClick={() => editTaxi()}>Crea la scheda</button>
        </div>
      ) : (
        <ul class="rows">
          {list.map((t, i) => (
            <li key={t.id} class="row">
              <div class="row-main">
                <span class="stamp" style={{ '--c': t.primary ? 'var(--zafferano)' : 'var(--grigio)' }} />
                <button type="button" class="row-text act-body" onClick={() => editTaxi(t)}>
                  <p class="row-title">{t.label || t.name}</p>
                  <p class="row-meta">{t.primary ? 'Principale · ' : ''}{t.address || t.name}</p>
                </button>
                <button type="button" class="btn btn-taxi btn-small" onClick={() => openTaxiScreen(list, i)}>Mostra</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

import { useEffect, useRef, useState } from 'preact/hooks';
import { packList, remove, save, saveSettings, settings, sosList, taxis, uid, wipeAll } from '../db/store';
import { SOS_VERIFIED_ON } from '../db/seed';
import type { Pack, Sos } from '../db/types';
import { PACK_GROUPS } from '../db/seed';
import { makeBackup, readBackup, replaceWithBackup, restoreBackup } from '../lib/backup';
import { isIOS, isStandalone } from '../lib/device';
import { fmtRange, fmtSize, num, telHref } from '../lib/format';
import { BUILD_ID, checkForUpdate, installEvent, promptInstall, requestPersist, storageInfo } from '../lib/pwa';
import { go, sub } from '../state';
import { Icon } from '../ui/Icon';
import { Field, SheetForm, readForm } from '../ui/fields';
import { confirmSheet, openSheet, toast } from '../ui/overlay';
import { TaxiCards } from './taxi';

declare const __APP_VERSION__: string;

export function MoreView() {
  switch (sub.value) {
    case 'taxi': return <TaxiCards />;
    case 'sos': return <SosPage />;
    case 'pack': return <PackPage />;
    case 'data': return <DataPage />;
    case 'install': return <InstallPage />;
    default: return <MoreMenu />;
  }
}

function MoreMenu() {
  const s = settings.value;
  const packDone = packList.value.filter((p) => p.done).length;
  const items: Array<{ icon: string; label: string; hint: string; on: () => void }> = [
    { icon: 'trip', label: 'Viaggio', hint: s.start && s.end ? `${s.title} · ${fmtRange(s.start, s.end)}${num(s.rate) ? ` · 1 € = ${s.rate} DH` : ''}` : 'Imposta date e cambio', on: editTrip },
    { icon: 'car', label: 'Schede per il tassista', hint: taxis.value.length ? `${taxis.value.length} ${taxis.value.length === 1 ? 'scheda' : 'schede'}` : 'Aggiungi l’indirizzo del riad', on: () => go('more', 'taxi') },
    { icon: 'sos', label: 'Emergenze', hint: 'Numeri utili con chiamata diretta', on: () => go('more', 'sos') },
    { icon: 'bag', label: 'Bagagli', hint: `${packDone} di ${packList.value.length} pronti`, on: () => go('more', 'pack') },
    { icon: 'save', label: 'Backup e dati', hint: 'Salva, ripristina, spazio usato', on: () => go('more', 'data') },
    { icon: 'import', label: 'Installa sul telefono', hint: isStandalone() ? 'App già installata' : 'Usala come un’app, anche offline', on: () => go('more', 'install') }
  ];
  return (
    <>
      <div class="page-head"><div><h1 class="page-title">Altro</h1></div></div>
      <ul class="menu">
        {items.map((it) => (
          <li key={it.label}>
            <button type="button" class="menu-item" onClick={it.on}>
              <Icon name={it.icon} />
              <span class="grow">{it.label}<small>{it.hint}</small></span>
              <Icon name="chevron" size={20} />
            </button>
          </li>
        ))}
      </ul>
      <VersionRow />
      <p class="fine">I dati restano solo su questo telefono.</p>
    </>
  );
}

const buildLabel = () => {
  const d = new Date(BUILD_ID);
  return isNaN(d.getTime()) ? '' : d.toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

function VersionRow() {
  const [busy, setBusy] = useState(false);
  return (
    <div class="version-row">
      <p>Versione {__APP_VERSION__}<small>Pubblicata il {buildLabel()}</small></p>
      <button type="button" class="btn btn-secondary btn-small" disabled={busy} onClick={async () => {
        setBusy(true);
        const r = await checkForUpdate();
        setBusy(false);
        toast(r === 'new' ? 'C’è una versione nuova: tocca Aggiorna in alto.' : r === 'same' ? 'L’app è aggiornata.' : 'Senza rete non posso controllare.');
        if (r === 'new') scrollTo({ top: 0, behavior: 'smooth' });
      }}>{busy ? 'Controllo…' : 'Cerca aggiornamenti'}</button>
    </div>
  );
}

function BackLink() {
  return <button type="button" class="link-btn back" onClick={() => go('more')}><Icon name="back" />Altro</button>;
}

/* ---------------- Viaggio ---------------- */

export function editTrip() {
  const s = settings.value;
  openSheet({
    title: 'Il viaggio',
    render: (close) => (
      <SheetForm
        submit="Salva"
        onSubmit={async (form) => {
          const f = readForm(form);
          const start = f.str('start'), end = f.str('end');
          if (start && end && end < start) { toast('Il ritorno è prima della partenza. Controlla le date.'); return; }
          const rate = f.str('rate');
          if (rate && !(num(rate)! > 0)) { toast('Il cambio deve essere un numero, per esempio 10,8.'); return; }
          await saveSettings({ title: f.str('title') || 'Marrakech', start, end, rate });
          close();
          toast('Viaggio salvato');
        }}
      >
        <Field label="Nome del viaggio" id="tr-title">
          <input id="tr-title" name="title" class="input" defaultValue={s.title} placeholder="Marrakech" autoComplete="off" />
        </Field>
        <div class="grid2" style={{ marginTop: 16 }}>
          <Field label="Partenza" id="tr-start"><input id="tr-start" name="start" type="date" class="input" defaultValue={s.start} data-autofocus /></Field>
          <Field label="Ritorno" id="tr-end"><input id="tr-end" name="end" type="date" class="input" defaultValue={s.end} /></Field>
        </div>
        <Field label="Cambio: dirham per 1 euro" id="tr-rate" hint="Serve per vedere in euro i totali dei regali. Controllalo in banca o al cambio.">
          <input id="tr-rate" name="rate" class="input" inputMode="decimal" defaultValue={s.rate} placeholder="10,8" autoComplete="off" />
        </Field>
      </SheetForm>
    )
  });
}

/* ---------------- Emergenze ---------------- */

function SosPage() {
  const list = [...sosList.value].sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || a.createdAt - b.createdAt);
  return (
    <>
      <BackLink />
      <div class="page-head">
        <div><h1 class="page-title">Emergenze</h1><p class="page-sub">Tocca Chiama per telefonare subito</p></div>
        <button type="button" class="icon-btn is-filled" aria-label="Aggiungi un numero" onClick={() => editSos()}><Icon name="plus" stroke={2} /></button>
      </div>
      <div>
        {list.map((s) => (
          <div key={s.id} class="sos-row">
            <button type="button" class="row-text act-body" onClick={() => editSos(s)}>
              <span class="row-title" style={{ display: 'block' }}>{s.label}</span>
              {s.number ? <span class="sos-num" style={{ display: 'block' }}>{s.number}</span> : <span class="row-meta" style={{ display: 'block', color: 'var(--majorelle)' }}>Aggiungi il numero</span>}
              {s.notes && <span class="row-meta" style={{ display: 'block' }}>{s.notes}</span>}
            </button>
            {s.number && <a class="call" href={telHref(s.number)} aria-label={`Chiama ${s.label}`}><Icon name="phone" size={18} stroke={2} />Chiama</a>}
          </div>
        ))}
      </div>
      <p class="fine">Numeri verificati il {SOS_VERIFIED_ON} su viaggiaresicuri.it e sui siti del Consolato Generale a Casablanca e dell'Ambasciata a Rabat. Prima di partire ricontrolla su viaggiaresicuri.it.</p>
    </>
  );
}

function editSos(s?: Sos) {
  const isNew = !s;
  openSheet({
    title: isNew ? 'Nuovo numero' : 'Modifica numero',
    render: (close) => (
      <SheetForm
        submit="Salva"
        extra={!isNew && (
          <button type="button" class="icon-btn is-outline" aria-label="Elimina il numero" onClick={async () => {
            if (await confirmSheet({ title: 'Eliminare il numero?', body: <p>“{s!.label}” sparirà dalla lista.</p>, confirm: 'Elimina', danger: true })) {
              await remove(s!.id); close(); toast('Numero eliminato');
            }
          }}><Icon name="trash" /></button>
        )}
        onSubmit={async (form) => {
          const f = readForm(form);
          const now = Date.now();
          await save<Sos>({ id: s?.id || uid(), kind: 'sos', createdAt: s?.createdAt || now, updatedAt: now, order: s?.order ?? 500, label: f.str('label'), number: f.str('number'), notes: f.str('notes') });
          close();
          toast('Numero salvato');
        }}
      >
        <Field label="Nome" id="sos-label"><input id="sos-label" name="label" class="input" required defaultValue={s?.label || ''} placeholder="Assicurazione di viaggio" autoComplete="off" /></Field>
        <Field label="Numero" id="sos-num"><input id="sos-num" name="number" class="input" type="tel" inputMode="tel" defaultValue={s?.number || ''} placeholder="+39…" data-autofocus /></Field>
        <Field label="Note" id="sos-notes"><textarea id="sos-notes" name="notes" class="textarea" rows={2} defaultValue={s?.notes || ''} placeholder="Numero di polizza, orari…" /></Field>
      </SheetForm>
    )
  });
}

/* ---------------- Bagagli ---------------- */

function PackPage() {
  const list = [...packList.value].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt - b.createdAt);
  const done = list.filter((p) => p.done).length;
  // Sezioni nell'ordine della lista; le voci aggiunte a mano (o di sezioni sconosciute) vanno in fondo.
  const known = new Set(PACK_GROUPS.map((g) => g.id));
  const sections = [
    ...PACK_GROUPS.map((g) => ({ ...g, items: list.filter((p) => p.group === g.id) })),
    { id: 'mie', label: 'Le mie voci', note: undefined as string | undefined, items: list.filter((p) => !p.group || !known.has(p.group)) }
  ].filter((g) => g.items.length);
  const inputRef = useRef<HTMLInputElement>(null);
  const add = async (e: Event) => {
    e.preventDefault();
    const text = inputRef.current?.value.trim();
    if (!text) return;
    const now = Date.now();
    await save<Pack>({ id: uid(), kind: 'pack', createdAt: now, updatedAt: now, text, done: false, order: now });
    if (inputRef.current) inputRef.current.value = '';
    inputRef.current?.focus();
  };
  return (
    <>
      <BackLink />
      <div class="page-head"><div><h1 class="page-title">Bagagli</h1><p class="page-sub">{done} di {list.length} pronti</p></div></div>
      <form class="toolbar" onSubmit={add} style={{ marginBottom: 14 }}>
        <label class="search" style={{ color: 'var(--inchiostro)' }}>
          <span class="visually-hidden">Nuova voce</span>
          <input ref={inputRef} class="search-input" placeholder="Aggiungi una voce tua" enterKeyHint="done" autoComplete="off" />
        </label>
        <button type="submit" class="icon-btn is-filled" aria-label="Aggiungi"><Icon name="plus" stroke={2} /></button>
      </form>
      {sections.map((g) => {
        const n = g.items.filter((p) => p.done).length;
        return (
          <section key={g.id} class="pack-group">
            <h2 class="section-title">{g.label} · {n} di {g.items.length}</h2>
            {g.note && <p class="pack-note">{g.note}</p>}
            <div>
              {g.items.map((p) => (
                <div key={p.id} class={`pack-row${p.done ? ' is-done' : ''}`}>
                  <label class="check-row">
                    <input type="checkbox" class="check-input" checked={!!p.done} onChange={() => save({ ...p, done: !p.done })} />
                    <span class="check-box" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span>
                    <span>{p.text}</span>
                  </label>
                  <button type="button" class="icon-btn" aria-label={`Togli “${p.text}”`} onClick={() => remove(p.id)}><Icon name="close" size={18} /></button>
                </div>
              ))}
            </div>
          </section>
        );
      })}
      {done > 0 && (
        <button type="button" class="btn btn-secondary btn-block" style={{ marginTop: 18 }} onClick={async () => {
          for (const p of list) if (p.done) await save({ ...p, done: false });
          toast('Spunte tolte');
        }}>Togli tutte le spunte</button>
      )}
    </>
  );
}

/* ---------------- Dati ---------------- */

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Unire o sostituire: unire è la scelta sicura, quindi viene prima. */
function restoreChoice(when: string, n: number, docs: number): Promise<'merge' | 'replace' | null> {
  return new Promise((resolve) => {
    let answered = false;
    const pick = (m: 'merge' | 'replace', close: () => void) => { answered = true; resolve(m); close(); };
    openSheet({
      title: 'Ripristinare il backup?',
      onClosed: () => { if (!answered) resolve(null); },
      render: (close) => (
        <div class="sheet-body">
          <div class="confirm-body"><p>Backup del {when}: {plural(n, 'voce', 'voci')} e {plural(docs, 'documento', 'documenti')}.</p></div>
          <div class="restore-choices">
            <button type="button" class="restore-choice is-primary" data-autofocus onClick={() => pick('merge', close)}>
              <strong>Unisci ai dati attuali</strong>
              <span>Aggiunge quello che manca. Per ogni voce resta la versione più recente.</span>
            </button>
            <button type="button" class="restore-choice" onClick={() => pick('replace', close)}>
              <strong>Sostituisci tutto</strong>
              <span>Cancella i dati di adesso e rimette esattamente quelli del backup.</span>
            </button>
          </div>
          <div class="sheet-actions"><button type="button" class="btn btn-secondary btn-grow" onClick={close}>Annulla</button></div>
        </div>
      )
    });
  });
}

function DataPage() {
  const [info, setInfo] = useState<{ usage: number | null; quota: number | null; persisted: boolean } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [mapBytes, setMapBytes] = useState(0);
  const refresh = () => {
    storageInfo().then(setInfo);
    import('../lib/mapdata').then((m) => m.mapSize()).then(setMapBytes, () => setMapBytes(0));
  };
  useEffect(() => { refresh(); }, []);

  const doBackup = async () => {
    setBusy('backup');
    try {
      const r = await makeBackup();
      if (r === 'shared') toast('Backup pronto');
      else if (r === 'downloaded') toast('Backup salvato nei download');
    } catch { toast('Backup non riuscito. Riprova; se il problema resta, libera spazio sul telefono.'); }
    finally { setBusy(null); }
  };

  const doRestore = async (file: File) => {
    try {
      const data = await readBackup(file);
      const when = new Date(data.exportedAt).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
      const nDocs = Object.keys(data.files || {}).length;
      const mode = await restoreChoice(when, data.records.length, nDocs);
      if (!mode) return;
      if (mode === 'replace') {
        const sure = await confirmSheet({
          title: 'Sostituire tutto?',
          body: <><p>I dati di adesso spariranno da questo telefono: restano solo quelli del backup del {when}. Non si può annullare.</p><p>Se vuoi tenerli, annulla e salva prima un backup.</p></>,
          confirm: 'Sostituisci tutto',
          danger: true
        });
        if (!sure) return;
        setBusy('restore');
        const r = await replaceWithBackup(data);
        toast(`Dati sostituiti: ${plural(r.records, 'voce', 'voci')} e ${plural(r.files, 'documento', 'documenti')}`);
      } else {
        setBusy('restore');
        const r = await restoreBackup(data);
        toast(`Ripristino fatto: ${r.added} aggiunte, ${r.updated} aggiornate, ${plural(r.filesRestored, 'documento', 'documenti')}`);
      }
      requestPersist();
      refresh();
    } catch (e) { toast((e as Error).message); }
    finally { setBusy(null); if (fileRef.current) fileRef.current.value = ''; }
  };

  const wipe = async () => {
    const ok = await confirmSheet({
      title: 'Cancellare tutto?',
      body: <><p>Posti, programma, regali, documenti e schede spariranno da questo telefono. Non si può annullare.</p><p>Se vuoi tenerli, fai prima un backup.</p></>,
      confirm: 'Cancella tutto',
      danger: true
    });
    if (!ok) return;
    await wipeAll();
    toast('Dati cancellati');
    refresh();
  };

  return (
    <>
      <BackLink />
      <div class="page-head"><div><h1 class="page-title">Backup e dati</h1></div></div>
      <p class="prose">I dati stanno solo su questo telefono. Il backup è un unico file con tutto, documenti compresi: salvalo su Drive, iCloud o mandalo a te stesso.</p>
      <div class="sheet-actions" style={{ flexDirection: 'column', marginTop: 16 }}>
        <button type="button" class="btn btn-primary btn-block" onClick={doBackup} disabled={!!busy}><Icon name="download" />{busy === 'backup' ? 'Preparo il backup…' : 'Salva un backup'}</button>
        <button type="button" class="btn btn-secondary btn-block" onClick={() => fileRef.current?.click()} disabled={!!busy}><Icon name="restore" />{busy === 'restore' ? 'Ripristino…' : 'Ripristina da un backup'}</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) doRestore(f); }} />
      </div>

      <h2 class="section-title">Spazio</h2>
      <div class="kv"><span>Usato dall’app</span><span>{info?.usage != null ? fmtSize(info.usage) : '—'}</span></div>
      <div class="kv"><span>Protezione dei dati</span><span>{info ? (info.persisted ? 'Attiva' : 'Non attiva') : '—'}</span></div>
      {info && !info.persisted && (<>
        <p class="field-hint" style={{ marginTop: 8 }}>
          Senza protezione il browser può cancellare i dati se lo spazio finisce. Si attiva da sola dopo il primo documento; su iPhone serve installare l’app.
        </p>
        <p style={{ marginTop: 10 }}>
          <button type="button" class="btn btn-secondary btn-small" onClick={async () => { const ok = await requestPersist(); toast(ok ? 'Protezione attiva' : 'Il browser non l’ha concessa. Installa l’app e riprova.'); refresh(); }}>Attiva ora</button>
        </p>
      </>)}

      {mapBytes > 0 && (<>
        <div class="kv"><span>Mappa offline</span><span>{fmtSize(mapBytes)}</span></div>
        <p style={{ marginTop: 10 }}>
          <button type="button" class="btn btn-secondary btn-small" onClick={async () => {
            const ok = await confirmSheet({ title: 'Togliere la mappa?', body: <p>Libera spazio sul telefono. I tuoi posti restano; per rivedere la mappa dovrai riscaricarla con internet.</p>, confirm: 'Togli la mappa' });
            if (!ok) return;
            await (await import('../lib/mapdata')).deleteMap();
            toast('Mappa tolta dal telefono');
            refresh();
          }}>Togli la mappa</button>
        </p>
      </>)}

      <h2 class="section-title">Zona pericolosa</h2>
      <button type="button" class="btn btn-secondary btn-block" style={{ color: 'var(--melograno)' }} onClick={wipe}><Icon name="trash" />Cancella tutto</button>
      <p class="fine">Versione {__APP_VERSION__}.</p>
    </>
  );
}

/* ---------------- Installazione ---------------- */

function InstallPage() {
  const standalone = isStandalone();
  return (
    <>
      <BackLink />
      <div class="page-head"><div><h1 class="page-title">Installa</h1><p class="page-sub">{standalone ? 'Stai già usando l’app installata' : 'Si apre dalla schermata Home, anche offline'}</p></div></div>
      {installEvent.value && (
        <button type="button" class="btn btn-primary btn-block" style={{ marginBottom: 18 }} onClick={promptInstall}><Icon name="import" />Installa l'app</button>
      )}
      <h2 class="section-title">iPhone</h2>
      <div class="prose">
        <ol>
          <li>Apri questa pagina in Safari.</li>
          <li>Tocca Condividi, il quadrato con la freccia in su.</li>
          <li>Scegli “Aggiungi alla schermata Home”, poi Aggiungi.</li>
        </ol>
        <p>I dati di Safari e quelli dell'app installata sono separati: dopo l'installazione aggiungi i dati dall'app, oppure passali con un backup.</p>
      </div>
      <h2 class="section-title">Android</h2>
      <div class="prose">
        <ol>
          <li>Apri questa pagina in Chrome.</li>
          <li>Tocca il menu ⋮ in alto a destra.</li>
          <li>Scegli “Installa app” o “Aggiungi a schermata Home”.</li>
        </ol>
      </div>
      <h2 class="section-title">Offline</h2>
      <p class="prose">Dopo la prima apertura con la rete l'app funziona anche in modalità aereo: posti, programma, documenti e scheda del tassista. Servono la rete solo Maps e le telefonate.</p>
      {isIOS && !standalone && <p class="fine">Stai usando Safari: ricordati che i dati inseriti qui non passano all'app installata.</p>}
    </>
  );
}


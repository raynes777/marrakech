import { signal } from '@preact/signals';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { merge, places, remove, save, uid } from '../db/store';
import { CATS, CAT_IDS, type CatId, type Place } from '../db/types';
import { copyText, isIOS, isStandalone } from '../lib/device';
import { fmtDistance } from '../lib/format';
import { distance, getPosition, myPos } from '../lib/geo';
import { helpIfDenied } from './lochelp';
import { arabicAddress, findPlace, lookupAddresses } from '../lib/geocode';
import { parsePlusCode, plusRef } from '../lib/olc';
import { hereNow } from './herenow';
import { mapsQueryUrl, parseCoords, parseMapsText, placeMapsUrl, walkUrl, webUrl, type Coords } from '../lib/maps';
import { WebLink } from '../ui/WebLink';
import { decodePlaces, encodePlaces, extractCode, shareCode, shareLink, type SharedPlace } from '../lib/share';
import { Icon } from '../ui/Icon';
import { Check, Field, SheetForm, readForm } from '../ui/fields';
import { confirmSheet, openSheet, toast } from '../ui/overlay';
import { openTaxiScreen, placeToCard } from './taxi';

const query = signal('');
const filter = signal<'all' | 'fav' | CatId>('all');
const nearMe = signal(false);
const openId = signal<string | null>(null);
const view = signal<'list' | 'map'>('list');
// La mappa (MapLibre) si scarica solo quando serve: l'avvio dell'app resta leggero.
const mapModule = signal<typeof import('./mapview') | null>(null);
let mapLoading: Promise<void> | null = null;
const loadMapModule = () => (mapLoading ??= import('./mapview').then((m) => { mapModule.value = m; }).catch(() => { mapLoading = null; toast('La mappa non si apre. Riprova.'); }));

// Dopo "Sono qui": mostro il posto appena salvato, aperto, senza filtri che lo nascondano.
function reveal(id: string) {
  query.value = '';
  filter.value = 'all';
  openId.value = id;
  if (view.value === 'list') setTimeout(() => document.querySelector('.row-main[aria-expanded="true"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 80);
}

const hasCoords = (p: Place) => p.lat != null && p.lng != null && Number.isFinite(p.lat) && Number.isFinite(p.lng);

export function PlacesView() {
  const all = places.value;
  const pos = myPos.value;
  const q = query.value.trim().toLowerCase();
  const [locating, setLocating] = useState(false);

  // Tolto l'ultimo preferito: il filtro torna a Tutti, così non si riattiva da solo al prossimo cuore.
  if (filter.value === 'fav' && !all.some((p) => p.fav)) filter.value = 'all';

  const list = useMemo(() => {
    const f = filter.value;
    let l = all.filter((p) => f === 'all' || (f === 'fav' ? p.fav : p.cat === f));
    if (q) l = l.filter((p) => [p.name, p.address, p.notes, p.addressAr].some((s) => s && s.toLowerCase().includes(q)));
    const withDist = l.map((p) => ({ p, d: pos && hasCoords(p) ? distance(pos, { lat: p.lat!, lng: p.lng! }) : null }));
    if (nearMe.value && pos) withDist.sort((a, b) => (a.d ?? Infinity) - (b.d ?? Infinity));
    else withDist.sort((a, b) => Number(!a.p.fav) - Number(!b.p.fav) || Number(!!a.p.visited) - Number(!!b.p.visited) || a.p.name.localeCompare(b.p.name, 'it'));
    return withDist;
  }, [all, pos, q, filter.value, nearMe.value]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: all.length, fav: 0 };
    for (const p of all) { c[p.cat] = (c[p.cat] || 0) + 1; if (p.fav) c.fav++; }
    return c;
  }, [all]);

  const toggleNear = async () => {
    if (nearMe.value) { nearMe.value = false; return; }
    setLocating(true);
    try { await getPosition(); nearMe.value = true; }
    catch (e) { if (!helpIfDenied(e)) toast((e as Error).message); }
    finally { setLocating(false); }
  };

  return (
    <>
      <div class="page-head">
        <div>
          <h1 class="page-title">Posti</h1>
          <p class="page-sub">{all.length ? `${all.length} ${all.length === 1 ? 'posto salvato' : 'posti salvati'}` : 'Ancora nessun posto'}</p>
        </div>
        {all.length > 0 && (
          <button type="button" class="btn btn-secondary btn-small view-btn" onClick={() => { view.value = view.value === 'map' ? 'list' : 'map'; if (view.value === 'map') loadMapModule(); }}>
            <Icon name={view.value === 'map' ? 'list' : 'map'} size={18} />{view.value === 'map' ? 'Elenco' : 'Mappa'}
          </button>
        )}
      </div>

      <div class="toolbar">
        <label class="search">
          <Icon name="search" size={20} />
          <span class="visually-hidden">Cerca tra i posti</span>
          <input
            class="search-input"
            type="search"
            enterKeyHint="search"
            placeholder="Cerca un posto"
            value={query.value}
            onInput={(e) => (query.value = (e.target as HTMLInputElement).value)}
          />
        </label>
        <button type="button" class="icon-btn is-filled" aria-label="Aggiungi un posto" onClick={() => editPlace()}><Icon name="plus" stroke={2} /></button>
      </div>

      {all.length > 0 && (
        <div class="chips" role="group" aria-label="Filtra per categoria">
          <button type="button" class="chip" aria-pressed={filter.value === 'all'} onClick={() => (filter.value = 'all')}>Tutti <span class="count">{counts.all}</span></button>
          {counts.fav > 0 && (
            <button type="button" class="chip chip-fav" aria-pressed={filter.value === 'fav'} onClick={() => (filter.value = filter.value === 'fav' ? 'all' : 'fav')}>
              <Icon name="heart" size={16} stroke={2} />Preferiti <span class="count">{counts.fav}</span>
            </button>
          )}
          {CAT_IDS.filter((c) => counts[c]).map((c) => (
            <button key={c} type="button" class="chip" aria-pressed={filter.value === c} onClick={() => (filter.value = filter.value === c ? 'all' : c)}>
              <span class="stamp" style={{ '--c': CATS[c].color }} />{CATS[c].label}
            </button>
          ))}
        </div>
      )}

      {all.length > 0 && (
        <div class="listbar">
          {view.value === 'list' && (
            <button type="button" class="toggle" aria-pressed={nearMe.value} onClick={toggleNear} disabled={locating}>
              <Icon name="nav" size={16} stroke={2} />{locating ? 'Cerco la posizione…' : 'Vicino a me'}
            </button>
          )}
          <span class="grow" />
          <button type="button" class="btn btn-secondary btn-small here-btn" onClick={() => hereNow(reveal)}><Icon name="here" size={18} stroke={2} />Sono qui</button>
          <button type="button" class="icon-btn" aria-label="Importa o condividi i posti" onClick={placesMenu}><Icon name="more" /></button>
        </div>
      )}

      {!all.length ? (
        <div class="empty">
          <h2>Salva il primo posto</h2>
          <p>In Google Maps tocca Condividi, copia il link e incollalo qui. Oppure salva il punto in cui ti trovi, anche senza rete.</p>
          <div class="notice-actions">
            <button type="button" class="btn btn-primary" onClick={() => editPlace()}><Icon name="plus" stroke={2} />Aggiungi un posto</button>
            <button type="button" class="btn btn-secondary" onClick={() => hereNow(reveal)}><Icon name="here" size={20} stroke={2} />Sono qui</button>
            <button type="button" class="btn btn-secondary" onClick={() => openImport()}><Icon name="import" />Importa</button>
          </div>
        </div>
      ) : view.value === 'map' ? (
        mapModule.value ? <mapModule.value.PlacesMap list={list.map((x) => x.p)} /> : <p class="map-status" role="status">Apro la mappa…</p>
      ) : !list.length ? (
        <div class="empty">
          <h2>Nessun posto trovato</h2>
          <p>Prova con un'altra parola o togli il filtro.</p>
          <button type="button" class="btn btn-secondary" onClick={() => { query.value = ''; filter.value = 'all'; }}>Mostra tutti</button>
        </div>
      ) : (
        <ul class="rows">
          {list.map(({ p, d }) => <PlaceRow key={p.id} p={p} d={d} />)}
        </ul>
      )}
    </>
  );
}

function PlaceRow({ p, d }: { p: Place; d: number | null }) {
  const open = openId.value === p.id;
  const dist = d != null ? fmtDistance(d) : null;
  const meta = p.visited ? 'Visto' : CATS[p.cat]?.label;
  return (
    <li class={`row${p.visited ? ' is-muted' : ''}`}>
      <div class="row-head">
      <button type="button" class="row-main" aria-expanded={open} onClick={() => (openId.value = open ? null : p.id)}>
        <span class={`stamp${p.visited ? ' is-hollow' : ''}`} style={{ '--c': CATS[p.cat]?.color }} />
        <span class="row-text">
          <span class="row-title" style={{ display: 'block' }}>{p.name}</span>
          {meta && <span class="row-meta" style={{ display: 'block' }}>{meta}</span>}
          {p.address && <span class="row-meta row-addr" style={{ display: 'block' }}>{p.address}</span>}
        </span>
        {dist && <span class="row-dist">{dist.value}<small>{dist.unit}</small></span>}
      </button>
      <FavButton p={p} />
      </div>
      {open && <div class="row-detail reveal"><PlaceDetail p={p} /></div>}
    </li>
  );
}

/** Arabo, note e azioni di un posto: nell'elenco e nella scheda della mappa. */
/** Cuore dei preferiti: un tocco aggiunge o toglie. */
export function FavButton({ p }: { p: Place }) {
  return (
    <button type="button" class="fav-btn" aria-pressed={!!p.fav} aria-label={p.fav ? `Togli “${p.name}” dai preferiti` : `Aggiungi “${p.name}” ai preferiti`}
      onClick={async () => { await save({ ...p, fav: !p.fav }); toast(p.fav ? 'Tolto dai preferiti' : 'Aggiunto ai preferiti'); }}>
      <Icon name="heart" size={22} stroke={1.9} />
    </button>
  );
}

export function PlaceDetail({ p }: { p: Place }) {
  return (
    <>
      {p.addressAr && <p class="row-ar ar" lang="ar" dir="rtl">{p.addressAr}</p>}
      {p.notes && <p class="row-notes">{p.notes}</p>}
      <WebLink url={p.web} />
      <div class="actions">
        <a class="act" href={placeMapsUrl(p)} target="_blank" rel="noopener"><Icon name="pin" size={18} class="ic-blue" /><span>Maps</span></a>
        <a class="act" href={walkUrl(p)} target="_blank" rel="noopener"><Icon name="walk" size={18} class="ic-green" /><span>A piedi</span></a>
        <button type="button" class="act is-taxi" onClick={() => openTaxiScreen([placeToCard(p)])}><Icon name="car" size={18} /><span>Tassista</span></button>
        <button type="button" class="act" aria-label={`Altre azioni per ${p.name}`} onClick={() => rowMenu(p)}><Icon name="more" size={18} /></button>
      </div>
    </>
  );
}

function rowMenu(p: Place) {
  openSheet({
    title: p.name,
    render: (close) => (
      <ul class="menu menu-sheet">
        <li><button type="button" class="menu-item" onClick={() => { close(); openShare([p]); }}><Icon name="share" /><span class="grow">Condividi</span></button></li>
        <li><button type="button" class="menu-item" onClick={() => { close(); editPlace(p); }}><Icon name="edit" /><span class="grow">Modifica</span></button></li>
        <li><button type="button" class="menu-item" onClick={async () => { close(); await save({ ...p, visited: !p.visited }); toast(p.visited ? 'Segnato da vedere' : 'Segnato come visto'); }}><Icon name="check" /><span class="grow">{p.visited ? 'Segna come da vedere' : 'Segna come visto'}</span></button></li>
        <li><button type="button" class="menu-item" onClick={async () => {
          close();
          if (await confirmSheet({ title: 'Eliminare il posto?', body: <p>“{p.name}” sparirà da questo telefono. Le attività del programma collegate restano.</p>, confirm: 'Elimina', danger: true })) {
            await remove(p.id); toast('Posto eliminato');
          }
        }}><Icon name="trash" /><span class="grow">Elimina</span></button></li>
      </ul>
    )
  });
}

/** Completa tutti i posti: posizione dal nome dove manca, indirizzi francese e arabo dove mancano. */
async function fillAll() {
  const todo = places.value.filter((p) => !hasCoords(p) || !p.address || !p.addressAr);
  if (!todo.length) { toast('Tutti i posti hanno già posizione e indirizzi.'); return; }
  if (!navigator.onLine) { toast('Serve la rete per cercare gli indirizzi.'); return; }
  const ok = await confirmSheet({
    title: 'Completare i posti?',
    body: <p>{todo.length === 1 ? '1 posto' : `${todo.length} posti`} senza posizione o indirizzi. Li cerco su OpenStreetMap e riempio solo i campi vuoti. Ci vuole circa {Math.max(5, todo.length * 3)} secondi.</p>,
    confirm: 'Completa'
  });
  if (!ok) return;
  let n = 0, fixed = 0, located = 0;
  for (const p of todo) {
    toast(`Completo i posti: ${++n} di ${todo.length}…`);
    try {
      let c: Coords | null = hasCoords(p) ? { lat: p.lat!, lng: p.lng! } : null;
      let arName: string | undefined;
      const f = await findPlace(p.name, c).catch(() => null);
      if (!c && f) { c = { lat: f.lat, lng: f.lng }; located++; }
      if (f?.ar && c && distance(c, f) < 120) arName = f.ar;
      if (!c) continue;
      const a = !p.address || !p.addressAr ? await lookupAddresses(c) : {};
      const cur = places.value.find((x) => x.id === p.id);
      if (!cur) continue;
      const next: Place = { ...cur, lat: hasCoords(cur) ? cur.lat : c.lat, lng: hasCoords(cur) ? cur.lng : c.lng,
        address: cur.address || a.fr || '', addressAr: cur.addressAr || arabicAddress(arName, a.ar) || '' };
      if (next.lat !== cur.lat || next.address !== (cur.address || '') || next.addressAr !== (cur.addressAr || '')) { await save<Place>(next); fixed++; }
    } catch { /* un posto non trovato non ferma gli altri */ }
  }
  toast(fixed
    ? `Completati ${fixed} di ${todo.length} posti${located ? `, ${located} con la posizione trovata dal nome: controllali sulla mappa` : ''}.`
    : 'Non ho trovato niente da aggiungere.');
}

function placesMenu() {
  openSheet({
    title: 'I tuoi posti',
    render: (close) => (
      <ul class="menu menu-sheet">
        <li><button type="button" class="menu-item" onClick={() => { close(); openImport(); }}><Icon name="import" /><span class="grow">Importa<small>Incolla un codice o un link ricevuto</small></span></button></li>
        <li><button type="button" class="menu-item" onClick={() => { close(); fillAll(); }}><Icon name="search" /><span class="grow">Completa posizioni e indirizzi<small>Da OpenStreetMap, solo dove mancano</small></span></button></li>
        <li><button type="button" class="menu-item" onClick={() => { close(); openShare(places.value); }}><Icon name="share" /><span class="grow">Condividi tutti<small>{places.value.length} posti, con link o codice</small></span></button></li>
      </ul>
    )
  });
}

/* ---------------- Modulo ---------------- */

export function editPlace(p?: Place, preset?: Partial<Place>) {
  const isNew = !p;
  openSheet({
    title: isNew ? 'Nuovo posto' : 'Modifica posto',
    render: (close) => <PlaceForm p={p} preset={preset} close={close} />
  });
  void isNew;
}

function PlaceForm({ p, preset, close }: { p?: Place; preset?: Partial<Place>; close: () => void }) {
  const isNew = !p;
  const init = { ...preset, ...p };
  const formRef = useRef<HTMLFormElement | null>(null);
  const [status, setStatus] = useState<{ msg: string; warn?: boolean; action?: { label: string; href: string } } | null>(null);
  const [locating, setLocating] = useState(false);

  const setField = (name: string, value: string, onlyIfEmpty = false) => {
    const el = formRef.current?.querySelector<HTMLInputElement>(`[name="${name}"]`);
    if (el && (!onlyIfEmpty || !el.value.trim())) el.value = value;
  };

  // Coordinate scritte, o un Plus Code di Google Maps ("CXQF+2V Marrakech").
  const coordsOf = (t: string) => parseCoords(t) || parsePlusCode(t, plusRef(t, myPos.value));
  const getVal = (name: string) => formRef.current?.querySelector<HTMLInputElement>(`[name="${name}"]`)?.value.trim() || '';
  const catTouched = useRef(false);
  const setCat = (c: CatId) => { const el = formRef.current?.querySelector<HTMLInputElement>(`input[name="cat"][value="${c}"]`); if (el) el.checked = true; };
  const [filling, setFilling] = useState(false);
  const fillAbort = useRef<AbortController | null>(null);
  const fillTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => { fillAbort.current?.abort(); clearTimeout(fillTimer.current); }, []);

  // Completa da OpenStreetMap: posizione dal nome (se manca), poi indirizzi francese e arabo
  // (solo nei campi vuoti: quello che hai scritto tu non si tocca).
  const autoFill = async (quiet = false) => {
    fillAbort.current?.abort();
    const ac = new AbortController();
    fillAbort.current = ac;
    const name = getVal('name');
    let c: Coords | null = coordsOf(getVal('coords'));
    if (c && !parseCoords(getVal('coords'))) setField('coords', `${c.lat}, ${c.lng}`);
    const said: string[] = [];
    let arName: string | undefined;
    setFilling(true);
    try {
      if (!c) {
        if (!name) { if (!quiet) setStatus({ msg: 'Scrivi il nome del posto, poi riprova.', warn: true }); return; }
        setStatus({ msg: `Cerco “${name}”…` });
        const f = await findPlace(name, myPos.value, ac.signal);
        if (ac.signal.aborted) return;
        if (!f) {
          setStatus({ msg: `“${name}” non è su OpenStreetMap. Aprilo in Google Maps, copia il Plus Code (tipo CXQF+2V Marrakech, nella scheda del posto) e incollalo ${isNew ? 'nel riquadro in alto' : 'in Coordinate'}. Oppure, se sei lì, tocca “Qui”.`, warn: true,
            action: { label: 'Cerca in Google Maps', href: mapsQueryUrl(`${name}, Marocco`) } });
          return;
        }
        c = { lat: f.lat, lng: f.lng };
        arName = f.ar;
        setField('coords', `${f.lat}, ${f.lng}`);
        if (isNew && f.cat && !catTouched.current) setCat(f.cat);
        said.push(`Posizione trovata: “${f.name}”${f.what ? `, ${f.what.toLowerCase()}` : ''}. Controlla che sia il posto giusto.`);
      } else if (name) {
        // Posizione già nota: prendo il nome arabo se il posto è nella copia sul telefono.
        const f = await findPlace(name, c, ac.signal).catch(() => null);
        if (f?.ar && distance(c, f) < 120) arName = f.ar;
      }
      const needFr = !getVal('address'), needAr = !getVal('addressAr');
      if (needFr || needAr) {
        if (!navigator.onLine) {
          if (needAr && arName) { setField('addressAr', arName, true); said.push('Aggiunto il nome in arabo.'); }
          said.push('Gli indirizzi li cerco quando torna la rete: tocca di nuovo “Trova posizione e indirizzi”.');
        } else {
          setStatus({ msg: [...said, 'Cerco gli indirizzi…'].join(' ') });
          const a = await lookupAddresses(c, ac.signal);
          if (ac.signal.aborted) return;
          const ar = arabicAddress(arName, a.ar);
          const added = [needFr && a.fr && 'francese', needAr && ar && 'arabo'].filter(Boolean);
          if (needFr && a.fr) setField('address', a.fr, true);
          if (needAr && ar) setField('addressAr', ar, true);
          said.push(added.length ? `Indirizzo in ${added.join(' e ')} aggiunto: controllalo.` : 'Nessun indirizzo trovato per questo punto.');
        }
      } else if (!said.length && !quiet) said.push('Posizione e indirizzi ci sono già.');
      if (said.length) setStatus({ msg: said.join(' ') });
    } catch {
      if (!ac.signal.aborted) setStatus({ msg: 'OpenStreetMap non risponde. Riprova tra poco.', warn: true });
    } finally {
      if (fillAbort.current === ac) setFilling(false);
    }
  };

  const applyPaste = (text: string) => {
    clearTimeout(fillTimer.current);
    if (!text.trim()) { setStatus(null); return; }
    // Un Plus Code ha già la posizione: lo tolgo dal testo, così non diventa il nome.
    const pc = parsePlusCode(text, plusRef(text, myPos.value));
    const r = parseMapsText(pc ? text.replace(/[23456789CFGHJMPQRVWX]{2,8}\+[23456789CFGHJMPQRVWX]{2,7}[^\n]*/i, '') : text);
    if (pc && !r.coords) r.coords = pc;
    if (r.name) setField('name', r.name, !isNew);
    if (r.address) setField('address', r.address, true);
    if (r.link) setField('link', r.link);
    if (r.coords) setField('coords', `${r.coords.lat}, ${r.coords.lng}`);
    if (!r.name && !r.coords) {
      setStatus(r.shortLink
        ? { msg: 'Il link breve di Maps non contiene né il nome né la posizione. Scrivi il nome qui sotto e tocca “Trova posizione e indirizzi”.', warn: true }
        : { msg: 'Non riconosco questo testo. Incolla quello che condivide Google Maps.', warn: true });
      return;
    }
    setStatus({ msg: pc ? 'Plus Code letto: posizione trovata.' : r.coords ? 'Trovate le coordinate.' : `Trovato il nome. Cerco la posizione…` });
    // Aspetto che l'incolla sia finito, poi completo da solo.
    fillTimer.current = setTimeout(() => autoFill(true), 500);
  };

  const useHere = async () => {
    setLocating(true);
    try {
      const c = await getPosition();
      setField('coords', `${c.lat}, ${c.lng}`);
      setStatus({ msg: 'Posizione attuale salvata nelle coordinate.' });
      formRef.current?.querySelector<HTMLInputElement>('[name="name"]')?.focus();
      autoFill(true);
    } catch (e) { setStatus({ msg: (e as Error).message, warn: true }); helpIfDenied(e); }
    finally { setLocating(false); }
  };

  const pasteFromClipboard = async () => {
    try {
      const t = await navigator.clipboard.readText();
      const ta = formRef.current?.querySelector<HTMLTextAreaElement>('[name="paste"]');
      if (ta) ta.value = t;
      applyPaste(t);
    } catch { setStatus({ msg: 'Non posso leggere gli appunti. Tieni premuto nel riquadro e scegli Incolla.', warn: true }); }
  };

  return (
    <div ref={(el) => { formRef.current = el?.querySelector('form') || null; }} style={{ display: 'contents' }}>
      <SheetForm
        submit={isNew ? 'Salva il posto' : 'Salva le modifiche'}
        onSubmit={async (form) => {
          const f = readForm(form);
          const c = coordsOf(f.str('coords'));
          if (f.str('coords') && !c) { setStatus({ msg: 'Le coordinate non sono valide. Scrivile come 31.6295, -7.9811 o incolla un Plus Code, oppure svuota il campo.', warn: true }); return; }
          if (f.str('web') && !webUrl(f.str('web'))) { setStatus({ msg: 'Il link del sito non è valido. Incollalo intero, per esempio instagram.com/nomeposto, oppure svuota il campo.', warn: true }); return; }
          const now = Date.now();
          await save<Place>({
            ...(p || {}),
            id: p?.id || uid(), kind: 'place', createdAt: p?.createdAt || now, updatedAt: now,
            name: f.str('name'), cat: (f.str('cat') as CatId) || 'vedere', link: f.str('link'), web: webUrl(f.str('web')),
            lat: c ? c.lat : null, lng: c ? c.lng : null,
            address: f.str('address'), addressAr: f.str('addressAr'), notes: f.str('notes'), visited: f.bool('visited')
          });
          close();
          toast(isNew ? 'Posto salvato' : 'Modifiche salvate');
        }}
        extra={!isNew && (
          <button type="button" class="icon-btn is-outline" aria-label="Elimina il posto" onClick={async () => {
            if (await confirmSheet({ title: 'Eliminare il posto?', body: <p>“{p!.name}” sparirà da questo telefono.</p>, confirm: 'Elimina', danger: true })) {
              await remove(p!.id); close(); toast('Posto eliminato');
            }
          }}><Icon name="trash" /></button>
        )}
      >
        {isNew && (
          <div class="paste-box">
            <Field label="Da Google Maps" id="pl-paste" hint="In Maps tocca Condividi, poi Copia, e incolla qui. Va bene anche il Plus Code del posto.">
              <textarea
                id="pl-paste" name="paste" class="textarea" rows={2} data-autofocus
                placeholder="Incolla il link o il testo condiviso"
                onInput={(e) => applyPaste((e.target as HTMLTextAreaElement).value)}
              />
            </Field>
            <div class="toolbar">
              {'clipboard' in navigator && 'readText' in (navigator.clipboard || {}) && (
                <button type="button" class="btn btn-secondary btn-small btn-grow" onClick={pasteFromClipboard}><Icon name="paste" size={18} />Incolla</button>
              )}
              <button type="button" class="btn btn-secondary btn-small btn-grow" onClick={useHere} disabled={locating}><Icon name="here" size={18} />{locating ? 'Cerco…' : 'Qui'}</button>
            </div>
            {status && <p class={`paste-status${status.warn ? ' is-warn' : ''}`} role="status"><Icon name={status.warn ? 'info' : 'check'} size={18} /><span>{status.msg}{status.action && <> <a href={status.action.href} target="_blank" rel="noopener">{status.action.label}</a></>}</span></p>}
          </div>
        )}
        <Field label="Nome" id="pl-name">
          <input id="pl-name" name="name" class="input" required defaultValue={init.name || ''} placeholder="Jardin Majorelle" autoComplete="off" />
        </Field>
        <button type="button" class="link-btn fill-btn" onClick={() => autoFill()} disabled={filling}>
          <Icon name="search" size={18} stroke={2} />{filling ? 'Cerco…' : 'Trova posizione e indirizzi'}
        </button>
        {!isNew && status && <p class={`paste-status${status.warn ? ' is-warn' : ''}`} role="status"><Icon name={status.warn ? 'info' : 'check'} size={18} /><span>{status.msg}{status.action && <> <a href={status.action.href} target="_blank" rel="noopener">{status.action.label}</a></>}</span></p>}
        <div class="field" style={{ marginTop: '16px' }}>
          <span class="field-label" id="pl-cat">Categoria</span>
          <div class="seg" role="radiogroup" aria-labelledby="pl-cat" onChange={() => { catTouched.current = true; }}>
            {CAT_IDS.map((c) => (
              <label key={c}>
                <input type="radio" name="cat" value={c} defaultChecked={(init.cat || 'vedere') === c} />
                <span><i class="stamp" style={{ '--c': CATS[c].color }} />{CATS[c].label}</span>
              </label>
            ))}
          </div>
        </div>
        <Field label="Indirizzo" id="pl-addr">
          <input id="pl-addr" name="address" class="input" defaultValue={init.address || ''} placeholder="Rue Yves Saint Laurent" autoComplete="off" />
        </Field>
        <Field label="Indirizzo in arabo" id="pl-ar" hint="Utile da mostrare al tassista.">
          <input id="pl-ar" name="addressAr" class="input ar" dir="rtl" lang="ar" defaultValue={init.addressAr || ''} autoComplete="off" />
        </Field>
        <Field label="Note" id="pl-notes">
          <textarea id="pl-notes" name="notes" class="textarea" rows={2} defaultValue={init.notes || ''} placeholder="Orari, prezzi, cosa ordinare…" />
        </Field>
        <div class="coords-line" style={{ marginTop: '16px' }}>
          <Field label="Coordinate" id="pl-coords">
            <input id="pl-coords" name="coords" class="input" inputMode="decimal" autoComplete="off"
              defaultValue={init.lat != null && init.lng != null ? `${init.lat}, ${init.lng}` : ''} placeholder="31.6295, -7.9811 o CXQF+2V" />
          </Field>
          {!isNew && <button type="button" class="btn btn-secondary btn-small" onClick={useHere} disabled={locating} style={{ minHeight: '48px' }}><Icon name="here" size={18} />Qui</button>}
        </div>

        <Field label="Link di Google Maps" id="pl-link">
          <input id="pl-link" name="link" class="input" type="url" inputMode="url" defaultValue={init.link || ''} placeholder="https://maps.app.goo.gl/…" autoComplete="off" />
        </Field>
        <Field label="Sito o Instagram" id="pl-web" hint="Facoltativo. Il sito del posto o il post in cui l’avete trovato.">
          <input id="pl-web" name="web" class="input" type="text" inputMode="url" defaultValue={init.web || ''} placeholder="instagram.com/…" autoComplete="off" autoCapitalize="off" spellcheck={false} />
        </Field>
        <div style={{ marginTop: '12px' }}><Check name="visited" label="Visto" checked={!!init.visited} /></div>
      </SheetForm>
    </div>
  );
}

/* ---------------- Condivisione ---------------- */

export async function openShare(list: Place[]) {
  if (!list.length) { toast('Non ci sono posti da condividere.'); return; }
  let code: string;
  try { code = await encodePlaces(list); } catch { toast('Non riesco a preparare la condivisione. Riprova.'); return; }
  const link = shareLink(code);
  const codeText = shareCode(code);
  const what = list.length === 1 ? `“${list[0].name}”` : `${list.length} posti`;
  const message = `${what} per il viaggio a Marrakech.\nApri il link, oppure copia il codice e incollalo nell'app in Posti, Importa:\n${link}\n\n${codeText}`;
  openSheet({
    title: list.length === 1 ? 'Condividi il posto' : 'Condividi i posti',
    render: () => (
      <div class="sheet-body">
        <p class="prose">Manda {what} senza server: i dati viaggiano dentro il link e il codice.</p>
        <div class="sheet-actions" style={{ flexDirection: 'column' }}>
          {'share' in navigator && (
            <button type="button" class="btn btn-primary btn-block" data-autofocus onClick={async () => {
              try { await navigator.share({ title: 'Posti a Marrakech', text: message }); }
              catch (e) { if ((e as Error)?.name !== 'AbortError') toast('Condivisione non riuscita. Usa Copia codice.'); }
            }}><Icon name="share" />Invia link e codice</button>
          )}
          <button type="button" class="btn btn-secondary btn-block" onClick={async () => toast((await copyText(codeText)) ? 'Codice copiato' : 'Non riesco a copiare. Riprova.')}><Icon name="copy" />Copia codice</button>
          <button type="button" class="btn btn-secondary btn-block" onClick={async () => toast((await copyText(link)) ? 'Link copiato' : 'Non riesco a copiare. Riprova.')}><Icon name="copy" />Copia link</button>
        </div>
        <p class="fine">Su iPhone i link si aprono in Safari e non nell'app installata. Chi riceve fa prima con il codice: lo copia e lo incolla in Posti, Importa.</p>
      </div>
    )
  });
}

/* ---------------- Importazione ---------------- */

export function openImport(prefill = '', fromLink = false) {
  openSheet({ title: 'Importa posti', render: (close) => <ImportForm prefill={prefill} fromLink={fromLink} close={close} /> });
}

function ImportForm({ prefill, fromLink, close }: { prefill: string; fromLink: boolean; close: () => void }) {
  const [text, setText] = useState(prefill);
  const [items, setItems] = useState<SharedPlace[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const safariNotApp = fromLink && isIOS && !isStandalone();

  const check = async (t: string) => {
    setText(t);
    const code = extractCode(t);
    if (!t.trim()) { setItems(null); setErr(null); return; }
    if (!code) { setItems(null); setErr('Non trovo un codice. Incolla il messaggio ricevuto, il link oppure il codice che inizia con MRK1.'); return; }
    try { const r = await decodePlaces(code); setItems(r); setErr(r.length ? null : 'Il codice non contiene posti.'); }
    catch (e) { setItems(null); setErr((e as Error).message); }
  };

  useEffect(() => { if (prefill) check(prefill); }, []);

  const doImport = async () => {
    if (!items?.length) return;
    const now = Date.now();
    const recs = items.map((it) => ({ ...it, kind: 'place' as const, cat: (it.cat || 'altro') as CatId, createdAt: now, updatedAt: it.updatedAt || now, visited: false } as Place));
    const { added, updated } = await merge(recs, (cur) => ({ visited: (cur as Place).visited, fav: (cur as Place).fav }));
    close();
    toast(added + updated === 0 ? 'Avevi già tutti questi posti.' : `Importati: ${added} nuovi, ${updated} aggiornati`);
  };

  const code = extractCode(text);
  return (
    <div class="sheet-body">
      {safariNotApp && (
        <div class="notice is-saffron">
          <Icon name="info" />
          <div class="grow">
            <strong>Sei in Safari, non nell'app</strong>
            <p>I dati di Safari e quelli dell'app installata sono separati. Copia il codice, apri l'app dalla schermata Home e incollalo in Posti, Importa.</p>
            <div class="notice-actions">
              <button type="button" class="btn btn-taxi btn-small" onClick={async () => toast(code && (await copyText(shareCode(code))) ? 'Codice copiato. Ora apri l’app.' : 'Non riesco a copiare. Riprova.')}><Icon name="copy" size={18} />Copia codice</button>
            </div>
          </div>
        </div>
      )}
      <Field label="Codice o link ricevuto" id="imp-code">
        <textarea id="imp-code" class="textarea" rows={4} value={text} data-autofocus={!prefill || undefined}
          placeholder="Incolla qui il messaggio, il link o il codice MRK1…"
          onInput={(e) => check((e.target as HTMLTextAreaElement).value)} />
      </Field>
      {err && <p class="paste-status is-warn" role="alert" style={{ marginTop: '10px' }}><Icon name="info" size={18} />{err}</p>}
      {items && items.length > 0 && (
        <>
          <p class="section-title">{items.length === 1 ? '1 posto' : `${items.length} posti`}</p>
          <ul class="rows">
            {items.slice(0, 8).map((it) => (
              <li key={it.id} class="row"><div class="row-main" style={{ minHeight: 0, padding: '10px 0' }}>
                <span class="stamp" style={{ '--c': CATS[(it.cat as CatId) || 'altro']?.color }} />
                <span class="row-text"><span class="row-title" style={{ display: 'block' }}>{it.name}</span></span>
              </div></li>
            ))}
          </ul>
          {items.length > 8 && <p class="fine" style={{ marginTop: '8px' }}>e altri {items.length - 8}.</p>}
        </>
      )}
      <div class="sheet-actions">
        <button type="button" class="btn btn-primary btn-block" disabled={!items?.length} onClick={doImport}>
          {safariNotApp ? 'Importa qui in Safari' : 'Importa'}
        </button>
      </div>
    </div>
  );
}

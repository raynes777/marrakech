'use strict';
/* Marrakech – app di viaggio offline.
   Tutti i dati restano nel browser del telefono (IndexedDB). */

const VERSION = '1.0.0';

/* ================= Utility ================= */
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (self.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : null; };
const fmtNum = (n) => n == null ? '' : n.toLocaleString('it-IT', { maximumFractionDigits: 2 });
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayDiff = (a, b) => Math.round((Date.parse(a + 'T12:00:00') - Date.parse(b + 'T12:00:00')) / 864e5);
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fmtDay = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtSize = (b) => b < 1024 * 1024 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1024 / 1024).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' MB';
const telHref = (n) => 'tel:' + String(n || '').replace(/[^\d+]/g, '');
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const ICONS = {
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8C10.5 4.5 6.5 4 6.5 6.5S10 8 12 8zm0 0c1.5-3.5 5.5-4 5.5-1.5S14 8 12 8z"/>',
  doc: '<path d="M6.5 3h7.5l4 4v14h-11.5z"/><path d="M14 3v4h4M9.5 12h5M9.5 16h5"/>',
  more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  car: '<path d="M5 16v-5l2-5h10l2 5v5M3.5 11h17M5 16h14M6.5 16v2.5M17.5 16v2.5"/><circle cx="8.5" cy="13.5" r=".6"/><circle cx="15.5" cy="13.5" r=".6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  share: '<path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v7.5h14V12"/>',
  nav: '<path d="M4 11 20 4l-7 16-2-7z"/>',
  map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6z"/><path d="M9 4v14M15 6v14"/>',
  phone: '<path d="M5 4h4l1.5 4.5-2.5 1.5a11 11 0 0 0 6 6l1.5-2.5L20 15v4a1.5 1.5 0 0 1-1.5 1.5A16.5 16.5 0 0 1 3.5 5.5 1.5 1.5 0 0 1 5 4z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.3-4.3"/>',
  locate: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  sos: '<path d="M12 3.5 21 19.5H3z"/><path d="M12 10v4.5M12 17.2v.1"/>',
  bag: '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V5a3 3 0 0 1 6 0v2M4 12h16"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4 5.3 5.3"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 19.5h14"/>',
  file: '<path d="M6.5 3h7.5l4 4v14h-11.5z"/><path d="M14 3v4h4"/>',
  minus: '<path d="M5 12h14"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>'
};
const ic = (name) => `<span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg></span>`;
function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => { el.outerHTML = ic(el.dataset.icon); });
}

/* ================= Database ================= */
const DB_NAME = 'marrakech-trip';
let dbPromise;
function openDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('records')) d.createObjectStore('records', { keyPath: 'id' }).createIndex('kind', 'kind');
        if (!d.objectStoreNames.contains('files')) d.createObjectStore('files');
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta');
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  return dbPromise;
}
const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function st(name, mode = 'readonly') { return (await openDB()).transaction(name, mode).objectStore(name); }

const DB = {
  async all(kind) { return reqP((await st('records')).index('kind').getAll(kind)); },
  async allRecords() { return reqP((await st('records')).getAll()); },
  async get(id) { return reqP((await st('records')).get(id)); },
  async put(rec) {
    rec.updatedAt = Date.now();
    if (!rec.createdAt) rec.createdAt = rec.updatedAt;
    await reqP((await st('records', 'readwrite')).put(rec));
    return rec;
  },
  async putRaw(rec) { return reqP((await st('records', 'readwrite')).put(rec)); },
  async del(id) { return reqP((await st('records', 'readwrite')).delete(id)); },
  async putFile(id, obj) { return reqP((await st('files', 'readwrite')).put(obj, id)); },
  async getFile(id) { return reqP((await st('files')).get(id)); },
  async delFile(id) { return reqP((await st('files', 'readwrite')).delete(id)); },
  async fileKeys() { return reqP((await st('files')).getAllKeys()); },
  async getMeta(k) { return reqP((await st('meta')).get(k)); },
  async setMeta(k, v) { return reqP((await st('meta', 'readwrite')).put(v, k)); }
};

/* ================= State ================= */
const S = {
  tab: 'places',
  sub: null,
  settings: { title: 'Marrakech', start: '', end: '', rate: '' },
  placeFilter: 'all',
  placeQuery: '',
  sortDist: false,
  myPos: null
};
try { S.tab = sessionStorage.getItem('tab') || 'places'; } catch (e) { /* storage non disponibile */ }

const CATS = {
  vedere: { l: 'Da vedere', c: '#2E3BB8' },
  mangiare: { l: 'Mangiare e bere', c: '#B87A00' },
  shopping: { l: 'Shopping', c: '#C2384B' },
  dormire: { l: 'Dormire', c: '#0E7C66' },
  altro: { l: 'Altro', c: '#6B6F8A' }
};
const DOC_CATS = { volo: 'Voli e trasporti', hotel: 'Hotel e riad', identita: 'Documenti personali', assicurazione: 'Assicurazione', attivita: 'Attività ed escursioni', altro: 'Altro' };

/* ================= Seeds ================= */
const SEED_SOS = [
  { label: 'Polizia (in città)', number: '19', notes: '' },
  { label: 'Emergenze da cellulare', number: '112', notes: 'Collega alla polizia.' },
  { label: 'Ambulanza e vigili del fuoco', number: '15', notes: 'Protezione civile.' },
  { label: 'Emergenza medica (SAMU)', number: '141', notes: '' },
  { label: 'Gendarmeria reale', number: '177', notes: 'Fuori dalle città e sulle strade.' },
  { label: 'Polizia turistica Marrakech', number: '+212 524 384 601', notes: '' },
  { label: 'Consolato Generale d’Italia a Casablanca', number: '+212 522 437 070', notes: 'Competente anche per Marrakech. 21 Avenue Hassan Souktani, Casablanca.' },
  { label: 'Consolato a Casablanca: emergenze', number: '+212 661 217 332', notes: 'Fuori orario, solo per emergenze.' },
  { label: 'Ambasciata d’Italia a Rabat: emergenze', number: '+212 661 221 324', notes: 'Centralino: +212 537 219 730.' },
  { label: 'Consolato onorario d’Italia a Marrakech', number: '', notes: '2 Rue Ibn Aicha, Immeuble Bella, 4° piano, Guéliz. Indirizzo da verificare.' },
  { label: 'Assicurazione di viaggio', number: '', notes: 'Aggiungi il numero di assistenza e il numero di polizza.' },
  { label: 'Blocco carte di credito', number: '', notes: 'Trovi il numero sul sito o sull’app della tua banca.' }
];
const SEED_PACK = [
  'Passaporto', 'Carta di credito e bancomat', 'Un po’ di contanti in euro da cambiare', 'Giacca o pile per la sera',
  'Scarpe comode per la medina', 'Foulard o sciarpa', 'Occhiali da sole e crema solare', 'Farmaci personali',
  'Power bank e cavi', 'Borsa ripiegabile per i regali', 'Spazio libero in valigia per i souvenir'
];

async function seedIfNeeded() {
  if (S.settings.seeded) return;
  let i = 0;
  for (const s of SEED_SOS) await DB.put({ id: uid(), kind: 'sos', order: i++, ...s });
  i = 0;
  for (const t of SEED_PACK) await DB.put({ id: uid(), kind: 'pack', order: i++, text: t, done: false });
  S.settings.seeded = true;
  await saveSettings();
}
async function saveSettings() { await DB.setMeta('settings', S.settings); }

/* ================= UI helpers ================= */
let toastTimer;
function toastEl() {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  return t;
}
function rescueToast(from) { const t = document.getElementById('toast'); if (t && from.contains(t)) document.body.appendChild(t); }
function toast(msg, action, ms = 3200) {
  const t = toastEl();
  const host = [...document.querySelectorAll('dialog[open]')].pop() || document.body;
  if (t.parentNode !== host) host.appendChild(t);
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
  if (action) t.querySelector('button').onclick = () => { t.classList.remove('show'); action.fn(); };
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), action ? 9000 : ms);
}

function ask(msg, okLabel = 'Conferma', danger = false) {
  const d = $('#ask');
  rescueToast(d);
  d.innerHTML = `<form method="dialog"><p>${esc(msg)}</p><div class="row">
    <button class="btn" value="no">Annulla</button>
    <button class="btn ${danger ? 'danger' : 'primary'}" value="ok">${esc(okLabel)}</button></div></form>`;
  return new Promise((res) => {
    d.onclose = () => res(d.returnValue === 'ok');
    d.returnValue = '';
    d.showModal();
  });
}

const F = {
  text: (n, l, v = '', o = {}) => `<label class="f"><span>${l}</span><input name="${n}" type="${o.type || 'text'}" value="${esc(v)}"${o.req ? ' required' : ''}${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}${o.attrs ? ' ' + o.attrs : ''}>${o.hint ? `<small>${o.hint}</small>` : ''}</label>`,
  area: (n, l, v = '', o = {}) => `<label class="f"><span>${l}</span><textarea name="${n}"${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}${o.attrs ? ' ' + o.attrs : ''}>${esc(v)}</textarea>${o.hint ? `<small>${o.hint}</small>` : ''}</label>`,
  select: (n, l, v, opts) => `<label class="f"><span>${l}</span><select name="${n}">${Object.entries(opts).map(([k, t]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`,
  check: (n, l, v) => `<label class="f-check"><input type="checkbox" name="${n}"${v ? ' checked' : ''}><span>${l}</span></label>`
};

/* Apre il pannello dal basso con un modulo */
function openSheet({ title, body, onSave, onDelete, saveLabel = 'Salva', onReady, noFooterSave }) {
  const d = $('#sheet');
  rescueToast(d);
  d.innerHTML = `<form novalidate>
    <header><h2>${esc(title)}</h2><button type="button" class="x" data-close aria-label="Chiudi">${ic('close')}</button></header>
    <div class="sheet-body">${body}</div>
    <footer>
      ${onDelete ? `<button type="button" class="btn danger" data-del>${ic('trash')}Elimina</button>` : ''}
      <span class="spacer"></span>
      <button type="button" class="btn" data-close>${noFooterSave ? 'Chiudi' : 'Annulla'}</button>
      ${noFooterSave ? '' : `<button type="submit" class="btn primary">${esc(saveLabel)}</button>`}
    </footer></form>`;
  const form = d.querySelector('form');
  d.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => d.close()));
  if (onDelete) d.querySelector('[data-del]').onclick = async () => {
    d.close();
    if (await ask('Vuoi eliminarlo? Non si può annullare.', 'Elimina', true)) { await onDelete(); await render(); toast('Eliminato'); }
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const bad = [...form.querySelectorAll('[required]')].find((i) => !i.value.trim() && !(i.type === 'file' && i.files.length));
    if (bad) { bad.focus(); bad.style.borderColor = 'var(--rose)'; toast('Compila i campi obbligatori'); return; }
    try {
      const ok = await onSave(form);
      if (ok === false) return;
      d.close();
      await render();
    } catch (err) {
      console.error(err);
      toast('Non è stato possibile salvare: ' + (err && err.message ? err.message : 'errore'));
    }
  };
  d.onclick = (e) => { if (e.target === d) d.close(); };
  d.showModal();
  if (onReady) onReady(form);
}
const field = (form, n) => form.elements.namedItem(n);
const val = (form, n) => { const el = field(form, n); return el ? String(el.value || '').trim() : ''; };
const chk = (form, n) => { const el = field(form, n); return !!(el && el.checked); };

/* ================= Maps helpers ================= */
function parseCoords(text) {
  if (!text) return null;
  let t = String(text);
  try { t = decodeURIComponent(t); } catch (e) { /* lascia il testo com'è */ }
  const pats = [/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/, /@(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/, /[?&](?:q|query|ll|destination|center)=(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/, /^\s*(-?\d{1,2}\.\d+)\s*[,; ]\s*(-?\d{1,3}\.\d+)\s*$/];
  for (const p of pats) {
    const m = t.match(p);
    if (m) {
      const lat = parseFloat(m[1]), lng = parseFloat(m[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
    }
  }
  return null;
}
function placeQuery(p) { return [p.name, p.address, 'Marrakech'].filter(Boolean).join(', '); }
function mapsUrl(p) {
  if (p.link) return p.link;
  if (p.lat != null && p.lng != null) return `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(placeQuery(p))}`;
}
function dirUrl(p) {
  const dest = p.lat != null && p.lng != null ? `${p.lat},${p.lng}` : encodeURIComponent(placeQuery(p));
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=walking`;
}
function distM(a, b) {
  const R = 6371000, toR = (x) => (x * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const fmtDist = (m) => (m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' km');
function getPos() {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('Posizione non disponibile su questo dispositivo'));
    navigator.geolocation.getCurrentPosition(
      (p) => res({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }),
      (e) => rej(new Error(e.code === 1 ? 'Permesso di posizione negato. Attivalo nelle impostazioni.' : 'Posizione non trovata. Riprova all’aperto.')),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 }
    );
  });
}

/* ================= Render ================= */
async function render() {
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === S.tab));
  renderHeader();
  const v = $('#view');
  let html = '';
  try {
    if (S.tab === 'places') html = await viewPlaces();
    else if (S.tab === 'plan') html = await viewPlan();
    else if (S.tab === 'gifts') html = await viewGifts();
    else if (S.tab === 'docs') html = await viewDocs();
    else if (S.tab === 'more') {
      if (S.sub === 'taxi') html = await viewTaxiList();
      else if (S.sub === 'sos') html = await viewSos();
      else if (S.sub === 'pack') html = await viewPack();
      else html = await viewMore();
    }
  } catch (err) {
    console.error(err);
    html = `<div class="empty"><strong>Qualcosa non ha funzionato</strong><p>${esc(err.message || err)}</p></div>`;
  }
  v.innerHTML = html;
  if (S.tab === 'places') await renderPlaceList();
  if (S.tab === 'docs') hydrateThumbs();
  if (S.tab === 'more' && !S.sub) fillStorageInfo();
  const showFab = S.tab !== 'more' || (S.sub === 'taxi' || S.sub === 'sos');
  $('#fab').hidden = !showFab;
}

function renderHeader() {
  const s = S.settings;
  $('#tripTitle').textContent = s.title || 'Marrakech';
  let line = 'Imposta le date del viaggio in Altro';
  if (s.start) {
    const t = todayISO();
    const toStart = dayDiff(s.start, t);
    const end = s.end || s.start;
    if (toStart > 1) line = `Si parte tra ${toStart} giorni`;
    else if (toStart === 1) line = 'Si parte domani';
    else if (dayDiff(end, t) >= 0) {
      const n = dayDiff(t, s.start) + 1, tot = dayDiff(end, s.start) + 1;
      line = toStart === 0 ? `Si parte oggi, giorno 1 di ${tot}` : `Giorno ${n} di ${tot}`;
    } else line = 'Viaggio concluso. Bentornato!';
  }
  $('#countdown').textContent = line;
}

function setTab(tab) {
  S.tab = tab; S.sub = null;
  try { sessionStorage.setItem('tab', tab); } catch (e) { /* ignora */ }
  render();
  window.scrollTo(0, 0);
}

/* ---------- Posti ---------- */
async function viewPlaces() {
  const all = await DB.all('place');
  const chips = [['all', 'Tutti', null], ...Object.entries(CATS).map(([k, c]) => [k, c.l, c.c])]
    .map(([k, l, c]) => `<button class="chip${S.placeFilter === k ? ' on' : ''}" data-action="place-filter" data-v="${k}">${c ? `<span class="dot" style="--c:${c}"></span>` : ''}${esc(l)}</button>`).join('');
  return `
    <div class="sec-head"><h2>Posti</h2>
      <div class="sec-actions">
        <button class="btn ghost" data-action="places-import">${ic('download')}Importa</button>
        <button class="btn ghost" data-action="places-share-all"${all.length ? '' : ' disabled'}>${ic('share')}Condividi</button>
      </div></div>
    ${all.length ? `
    <label class="search">${ic('search')}<input type="search" id="placeSearch" placeholder="Cerca tra i posti" value="${esc(S.placeQuery)}" aria-label="Cerca tra i posti"></label>
    <div class="chips">${chips}
      <button class="chip${S.sortDist ? ' on' : ''}" data-action="place-sortdist">${ic('locate')}Vicino a me</button></div>` : ''}
    <div id="placeList" class="list"></div>`;
}

async function renderPlaceList() {
  const host = $('#placeList');
  if (!host) return;
  const all = await DB.all('place');
  if (!all.length) {
    host.innerHTML = `<div class="empty"><strong>Nessun posto salvato</strong>
      <p>Tocca + e incolla un link di Google Maps, oppure salva il punto in cui ti trovi.</p>
      <button class="btn primary" data-action="place-add">${ic('plus')}Aggiungi un posto</button></div>`;
    return;
  }
  const q = S.placeQuery.toLowerCase();
  let list = all.filter((p) => (S.placeFilter === 'all' || p.cat === S.placeFilter) &&
    (!q || [p.name, p.notes, p.address].join(' ').toLowerCase().includes(q)));
  if (S.sortDist && S.myPos) {
    list.forEach((p) => (p._d = p.lat != null ? distM(S.myPos, p) : Infinity));
    list.sort((a, b) => a._d - b._d);
  } else {
    list.sort((a, b) => (a.visited - b.visited) || a.name.localeCompare(b.name, 'it'));
  }
  if (!list.length) { host.innerHTML = `<p class="lead">Nessun posto corrisponde alla ricerca.</p>`; return; }
  host.innerHTML = list.map((p) => {
    const c = CATS[p.cat] || CATS.altro;
    const dist = S.sortDist && S.myPos && p._d !== Infinity ? `, ${fmtDist(p._d)}` : '';
    return `<article class="card${p.visited ? ' done' : ''}">
      <div class="place-head">
        <div class="tap" data-action="place-edit" data-id="${p.id}">
          <span class="dot" style="--c:${c.c}"></span>
          <div><h3>${esc(p.name)}${p.visited ? '<span class="badge">Visto</span>' : ''}</h3>
            <p class="sub">${esc(c.l)}${dist}${p.address ? ', ' + esc(p.address) : ''}</p>
            ${p.notes ? `<p class="notes">${esc(p.notes)}</p>` : ''}</div>
        </div>
        <button class="btn icon-only ghost head-share" data-action="place-share" data-id="${p.id}" aria-label="Condividi">${ic('share')}</button>
        <button class="tick${p.visited ? ' on' : ''}" data-action="place-visited" data-id="${p.id}" aria-label="${p.visited ? 'Segna come da vedere' : 'Segna come visto'}">${ic('check')}</button>
      </div>
      <div class="row-actions place-actions">
        <a class="btn" href="${esc(mapsUrl(p))}" target="_blank" rel="noopener">${ic('map')}Maps</a>
        <a class="btn" href="${esc(dirUrl(p))}" target="_blank" rel="noopener">${ic('nav')}Percorso</a>
        <button class="btn" data-action="place-taxi" data-id="${p.id}">${ic('car')}Tassista</button>
      </div></article>`;
  }).join('');
}

function placeForm(p = {}) {
  const isNew = !p.id;
  const coords = p.lat != null ? `${p.lat}, ${p.lng}` : '';
  openSheet({
    title: isNew ? 'Nuovo posto' : 'Modifica posto',
    body: `
      ${F.area('link', 'Link di Google Maps', p.link || '', { ph: 'Incolla qui il link o il testo condiviso da Google Maps', attrs: 'rows="2" style="min-height:60px"', hint: 'In Google Maps: apri il posto, tocca Condividi, poi Copia link.' })}
      ${F.text('name', 'Nome', p.name || '', { req: true, ph: 'Es. Jardin Majorelle' })}
      ${F.select('cat', 'Categoria', p.cat || 'vedere', Object.fromEntries(Object.entries(CATS).map(([k, c]) => [k, c.l])))}
      <label class="f"><span>Coordinate</span>
        <div class="inline"><input name="coords" type="text" inputmode="decimal" value="${esc(coords)}" placeholder="31.6417, -7.9934">
        <button type="button" class="btn" data-geo>${ic('locate')}Qui</button></div>
        <small>Facoltative. “Qui” salva il punto in cui ti trovi, anche offline.</small></label>
      ${F.text('address', 'Indirizzo', p.address || '', { ph: 'Es. Rue Yves Saint Laurent' })}
      ${F.text('addressAr', 'Indirizzo in arabo', p.addressAr || '', { attrs: 'dir="rtl" lang="ar"', hint: 'Facoltativo, utile da mostrare al tassista.' })}
      ${F.area('notes', 'Note', p.notes || '', { ph: 'Orari, prezzi, cosa ordinare…' })}
      ${F.check('visited', 'Già visto', p.visited)}`,
    onReady: (form) => {
      const linkEl = form.elements.link;
      const fill = () => {
        const txt = linkEl.value;
        const url = (txt.match(/https?:\/\/\S+/) || [])[0];
        if (!form.elements.name.value.trim()) {
          const first = txt.split('\n').map((s) => s.trim()).find((s) => s && !/^https?:\/\//.test(s));
          if (first && url) form.elements.name.value = first;
        }
        const c = parseCoords(url || txt);
        if (c && !form.elements.coords.value.trim()) form.elements.coords.value = `${c.lat}, ${c.lng}`;
      };
      linkEl.addEventListener('input', fill);
      linkEl.addEventListener('paste', () => setTimeout(fill, 0));
      form.querySelector('[data-geo]').onclick = async (e) => {
        const b = e.currentTarget; b.disabled = true;
        try { const pos = await getPos(); form.elements.coords.value = `${pos.lat}, ${pos.lng}`; toast('Posizione salvata'); }
        catch (err) { toast(err.message); }
        b.disabled = false;
      };
      if (isNew) setTimeout(() => linkEl.focus(), 250);
    },
    onSave: async (form) => {
      const raw = val(form, 'link');
      const url = (raw.match(/https?:\/\/\S+/) || [])[0] || '';
      const c = parseCoords(val(form, 'coords')) || parseCoords(url);
      const rec = Object.assign(p, {
        id: p.id || uid(), kind: 'place',
        name: val(form, 'name'), cat: val(form, 'cat'), link: url,
        lat: c ? c.lat : null, lng: c ? c.lng : null,
        address: val(form, 'address'), addressAr: val(form, 'addressAr'),
        notes: val(form, 'notes'), visited: chk(form, 'visited')
      });
      await DB.put(rec);
      toast(isNew ? 'Posto salvato' : 'Modifiche salvate');
    },
    onDelete: isNew ? null : () => DB.del(p.id)
  });
}

/* ---------- Condivisione posti (link o codice, senza server) ---------- */
const SHARE_FIELDS = ['id', 'name', 'cat', 'link', 'lat', 'lng', 'address', 'addressAr', 'notes', 'updatedAt'];
function b64urlFromBytes(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function bytesFromB64url(str) {
  const b = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}
async function pipeBytes(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}
async function encodePlaces(places) {
  const items = places.map((p) => Object.fromEntries(SHARE_FIELDS.filter((k) => p[k] != null && p[k] !== '').map((k) => [k, p[k]])));
  let bytes = new TextEncoder().encode(JSON.stringify({ v: 1, items }));
  let prefix = 'j';
  if (typeof CompressionStream !== 'undefined') {
    try { bytes = await pipeBytes(bytes, new CompressionStream('deflate-raw')); prefix = 'z'; } catch (e) { /* senza compressione */ }
  }
  return prefix + b64urlFromBytes(bytes);
}
async function decodePlaces(code) {
  const prefix = code[0];
  let bytes = bytesFromB64url(code.slice(1));
  if (prefix === 'z') {
    if (typeof DecompressionStream === 'undefined') throw new Error('Questo browser è troppo vecchio per leggere il codice. Aggiornalo e riprova.');
    bytes = await pipeBytes(bytes, new DecompressionStream('deflate-raw'));
  } else if (prefix !== 'j') throw new Error('Codice non valido');
  const data = JSON.parse(new TextDecoder().decode(bytes));
  if (!data || !Array.isArray(data.items)) throw new Error('Codice non valido');
  return data.items.filter((p) => p && p.id && p.name);
}
function extractCode(text) {
  const t = String(text || '').trim();
  let m = t.match(/#import=([A-Za-z0-9_-]+)/);
  if (m) return m[1];
  m = t.match(/MRK1\.([A-Za-z0-9_-]+)/);
  if (m) return m[1];
  if (/^[jz][A-Za-z0-9_-]{8,}$/.test(t)) return t;
  return null;
}
function shareBase() { return location.origin + location.pathname.replace(/index\.html$/, ''); }

async function sharePlaces(places) {
  const code = await encodePlaces(places);
  const link = `${shareBase()}#import=${code}`;
  const codeText = `MRK1.${code}`;
  const n = places.length;
  const what = n === 1 ? `“${places[0].name}”` : `${n} posti`;
  openSheet({
    title: n === 1 ? 'Condividi il posto' : `Condividi ${n} posti`,
    noFooterSave: true,
    body: `
      <p class="lead" style="margin-top:0">Chi riceve deve avere installato questa stessa app. I tuoi documenti e le altre liste non vengono condivisi.</p>
      <div class="stack">
        ${navigator.share ? `<button type="button" class="btn primary big" data-s="share">${ic('share')}Invia il link</button>` : ''}
        <button type="button" class="btn big" data-s="link">Copia il link</button>
        <button type="button" class="btn big" data-s="code">Copia il codice</button>
      </div>
      <p class="lead" style="margin:16px 0 6px">Su iPhone i link si aprono in Safari e non nell’app: chi riceve copia il codice e lo incolla in Posti, Importa.</p>
      <div class="share-code">${esc(codeText)}</div>`,
    onReady: (form) => {
      form.querySelectorAll('[data-s]').forEach((b) => (b.onclick = async () => {
        const kind = b.dataset.s;
        try {
          if (kind === 'share') {
            await navigator.share({ title: 'Posti a Marrakech', text: `Ti mando ${what} per l’app del viaggio.\n\nCodice da incollare in Posti, Importa:\n${codeText}\n\nOppure apri il link:`, url: link });
          } else {
            await copyText(kind === 'link' ? link : codeText);
            toast(kind === 'link' ? 'Link copiato' : 'Codice copiato');
          }
        } catch (e) { if (e && e.name !== 'AbortError') toast('Condivisione non riuscita'); }
      }));
    }
  });
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return; } catch (e) { /* fallback */ }
  const ta = document.createElement('textarea');
  ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
  ([...document.querySelectorAll('dialog[open]')].pop() || document.body).appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
}

function importForm(prefill = '') {
  openSheet({
    title: 'Importa posti',
    saveLabel: 'Importa',
    body: `${F.area('code', 'Codice o link ricevuto', prefill, { ph: 'Incolla qui il messaggio, il link o il codice MRK1…', attrs: 'rows="5"' })}
      <p class="lead">I posti già presenti vengono aggiornati, non duplicati.</p>`,
    onReady: (form) => setTimeout(() => form.elements.code.focus(), 250),
    onSave: async (form) => {
      const code = extractCode(val(form, 'code'));
      if (!code) { toast('Non trovo un codice valido nel testo'); return false; }
      await importCode(code);
    }
  });
}
async function importCode(code) {
  const items = await decodePlaces(code);
  let added = 0, updated = 0;
  for (const it of items) {
    const cur = await DB.get(it.id);
    if (!cur) { await DB.putRaw({ ...it, kind: 'place', visited: false, createdAt: Date.now(), updatedAt: it.updatedAt || Date.now() }); added++; }
    else if ((it.updatedAt || 0) > (cur.updatedAt || 0)) { await DB.putRaw({ ...cur, ...it, kind: 'place', visited: cur.visited }); updated++; }
  }
  const parts = [];
  if (added) parts.push(added === 1 ? '1 posto aggiunto' : `${added} posti aggiunti`);
  if (updated) parts.push(updated === 1 ? '1 aggiornato' : `${updated} aggiornati`);
  toast(parts.length ? parts.join(', ') : 'Nessuna novità: avevi già tutto');
  S.tab = 'places'; S.sub = null;
}
async function handleIncomingImport(code) {
  let items;
  try { items = await decodePlaces(code); } catch (e) { toast(e.message || 'Link non valido'); return; }
  const n = items.length;
  const iosBrowser = isIOS && !isStandalone();
  if (iosBrowser) {
    openSheet({
      title: n === 1 ? 'Hai ricevuto un posto' : `Hai ricevuto ${n} posti`,
      noFooterSave: true,
      body: `<p class="lead" style="margin-top:0">Sei in Safari. Se usi l’app installata sulla schermata Home, copia il codice e incollalo lì in Posti, Importa: i dati di Safari e dell’app sono separati.</p>
        <div class="stack">
          <button type="button" class="btn primary big" data-c>Copia il codice</button>
          <button type="button" class="btn big" data-here>Importa qui in Safari</button>
        </div>`,
      onReady: (form) => {
        form.querySelector('[data-c]').onclick = async () => { await copyText('MRK1.' + code); toast('Codice copiato. Ora apri l’app.'); };
        form.querySelector('[data-here]').onclick = async () => { $('#sheet').close(); await importCode(code); render(); };
      }
    });
    return;
  }
  const names = items.slice(0, 4).map((p) => p.name).join(', ') + (n > 4 ? '…' : '');
  if (await ask(`Importare ${n === 1 ? 'questo posto' : n + ' posti'}? ${names}`, 'Importa')) { await importCode(code); render(); }
}

/* ---------- Programma ---------- */
function tripDays() {
  const { start, end } = S.settings;
  if (!start) return [];
  const e = end && dayDiff(end, start) >= 0 ? end : start;
  const n = Math.min(dayDiff(e, start) + 1, 31);
  return Array.from({ length: n }, (_, i) => addDays(start, i));
}
async function viewPlan() {
  const items = await DB.all('plan');
  const places = Object.fromEntries((await DB.all('place')).map((p) => [p.id, p]));
  const days = tripDays();
  const dates = [...new Set([...days, ...items.map((i) => i.date).filter(Boolean)])].sort();
  const undated = items.filter((i) => !i.date);
  const t = todayISO();
  if (!items.length && !days.length) {
    return `<div class="sec-head"><h2>Programma</h2></div>
      <div class="empty"><strong>Organizza le giornate</strong>
      <p>Imposta le date del viaggio per vedere un giorno dopo l’altro, poi aggiungi visite, prenotazioni e orari.</p>
      <div class="row-actions" style="justify-content:center">
        <button class="btn primary" data-action="trip-settings">${ic('cal')}Imposta le date</button>
        <button class="btn" data-action="plan-add">${ic('plus')}Aggiungi</button></div></div>`;
  }
  const itemHtml = (i) => {
    const p = i.placeId && places[i.placeId];
    return `<div class="plan-item${i.done ? ' done' : ''}">
      <button class="tick${i.done ? ' on' : ''}" data-action="plan-done" data-id="${i.id}" aria-label="Fatto">${ic('check')}</button>
      ${i.time ? `<span class="time">${esc(i.time)}</span>` : ''}
      <div class="body" data-action="plan-edit" data-id="${i.id}">
        <strong>${esc(i.title)}</strong>
        ${i.notes ? `<p class="notes" style="margin:2px 0 0">${esc(i.notes)}</p>` : ''}
      </div>
      ${p ? `<a class="btn icon-only" href="${esc(mapsUrl(p))}" target="_blank" rel="noopener" aria-label="Apri ${esc(p.name)} in Maps">${ic('map')}</a>` : ''}
    </div>`;
  };
  const dayHtml = dates.map((d) => {
    const its = items.filter((i) => i.date === d).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
    const idx = days.indexOf(d);
    return `<section class="day${d === t ? ' today' : ''}">
      <div class="day-head"><h3>${esc(fmtDay(d))}</h3><small>${d === t ? 'Oggi' : idx >= 0 ? `Giorno ${idx + 1}` : ''}</small></div>
      <div class="card">${its.length ? its.map(itemHtml).join('') :
        `<div class="free"><span>Giornata libera</span><button class="btn ghost" data-action="plan-add" data-date="${d}">${ic('plus')}Aggiungi</button></div>`}</div>
    </section>`;
  }).join('');
  return `<div class="sec-head"><h2>Programma</h2>
      ${days.length ? '' : `<div class="sec-actions"><button class="btn ghost" data-action="trip-settings">${ic('cal')}Date</button></div>`}</div>
    ${dayHtml}
    ${undated.length ? `<section class="day"><div class="day-head"><h3>Da organizzare</h3></div><div class="card">${undated.map(itemHtml).join('')}</div></section>` : ''}`;
}
async function planForm(i = {}) {
  const isNew = !i.id;
  const places = (await DB.all('place')).sort((a, b) => a.name.localeCompare(b.name, 'it'));
  const days = tripDays();
  const dateField = days.length
    ? F.select('date', 'Giorno', i.date ?? (days.includes(todayISO()) ? todayISO() : days[0]), { '': 'Da organizzare', ...Object.fromEntries(days.map((d, n) => [d, `Giorno ${n + 1}, ${fmtDay(d)}`])), ...(i.date && !days.includes(i.date) ? { [i.date]: fmtDay(i.date) } : {}) })
    : F.text('date', 'Giorno', i.date || '', { type: 'date' });
  openSheet({
    title: isNew ? 'Nuova attività' : 'Modifica attività',
    body: `${F.text('title', 'Cosa', i.title || '', { req: true, ph: 'Es. Visita a Palazzo Bahia' })}
      <div class="two">${dateField}${F.text('time', 'Ora', i.time || '', { type: 'time' })}</div>
      ${places.length ? F.select('placeId', 'Posto collegato', i.placeId || '', { '': 'Nessuno', ...Object.fromEntries(places.map((p) => [p.id, p.name])) }) : ''}
      ${F.area('notes', 'Note', i.notes || '', { ph: 'Codice prenotazione, punto d’incontro…' })}`,
    onReady: (form) => { if (isNew && i.date !== undefined && form.elements.date) form.elements.date.value = i.date; },
    onSave: async (form) => {
      Object.assign(i, { id: i.id || uid(), kind: 'plan', title: val(form, 'title'), date: val(form, 'date'), time: val(form, 'time'), placeId: val(form, 'placeId'), notes: val(form, 'notes'), done: !!i.done });
      await DB.put(i);
      toast(isNew ? 'Aggiunta al programma' : 'Modifiche salvate');
    },
    onDelete: isNew ? null : () => DB.del(i.id)
  });
}

/* ---------- Regali ---------- */
async function viewGifts() {
  const gifts = await DB.all('gift');
  if (!gifts.length) {
    return `<div class="sec-head"><h2>Regali</h2></div>
      <div class="empty"><strong>Nessun regalo in lista</strong>
      <p>Segna per chi è, cosa prendere e quanto vuoi spendere. Nei souk annota il prezzo chiesto e quello pagato.</p>
      <button class="btn primary" data-action="gift-add">${ic('plus')}Aggiungi un regalo</button></div>`;
  }
  const bought = gifts.filter((g) => g.bought).length;
  const spent = gifts.reduce((s, g) => s + (g.bought ? num(g.paid) || 0 : 0), 0);
  const budget = gifts.reduce((s, g) => s + (num(g.budget) || 0), 0);
  const rate = num(S.settings.rate);
  const eur = (dh) => (rate ? ` (circa ${fmtNum(Math.round(dh / rate))} €)` : '');
  const groups = {};
  gifts.forEach((g) => { (groups[g.person || ''] = groups[g.person || ''] || []).push(g); });
  const names = Object.keys(groups).sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'it')));
  return `<div class="sec-head"><h2>Regali</h2></div>
    <div class="progress"><div class="bar"><i style="width:${Math.round((bought / gifts.length) * 100)}%"></i></div>
      <p>${bought} di ${gifts.length} presi${spent ? `, spesi ${fmtNum(spent)} DH${eur(spent)}` : ''}${budget ? `. Budget totale ${fmtNum(budget)} DH${eur(budget)}` : ''}</p></div>
    ${names.map((n) => {
      const list = groups[n].sort((a, b) => (a.bought - b.bought) || (a.createdAt - b.createdAt));
      const done = list.filter((g) => g.bought).length;
      return `<h3 class="group-title">${esc(n || 'Senza destinatario')}<small>${done} di ${list.length}</small></h3>
        <div class="card tight">${list.map((g) => {
          const meta = [];
          if (num(g.budget) != null) meta.push(`budget ${fmtNum(num(g.budget))} DH`);
          if (num(g.asked) != null) meta.push(`chiesto ${fmtNum(num(g.asked))} DH`);
          if (num(g.paid) != null) meta.push(`pagato ${fmtNum(num(g.paid))} DH`);
          if (g.notes) meta.push(esc(g.notes));
          return `<div class="check-row${g.bought ? ' done' : ''}">
            <button class="tick${g.bought ? ' on' : ''}" data-action="gift-toggle" data-id="${g.id}" aria-label="Preso">${ic('check')}</button>
            <div class="body" data-action="gift-edit" data-id="${g.id}"><strong>${esc(g.item)}</strong>${meta.length ? `<span class="meta">${meta.join(', ')}</span>` : ''}</div>
          </div>`;
        }).join('')}</div>`;
    }).join('')}`;
}
async function giftForm(g = {}) {
  const isNew = !g.id;
  const persons = [...new Set((await DB.all('gift')).map((x) => x.person).filter(Boolean))];
  openSheet({
    title: isNew ? 'Nuovo regalo' : 'Modifica regalo',
    body: `${F.text('person', 'Per chi', g.person || '', { ph: 'Es. Mamma', attrs: 'list="personList" autocomplete="off"' })}
      <datalist id="personList">${persons.map((p) => `<option value="${esc(p)}">`).join('')}</datalist>
      ${F.text('item', 'Cosa', g.item || '', { req: true, ph: 'Es. Babbucce in pelle, taglia 38' })}
      <div class="three">
        ${F.text('budget', 'Budget DH', g.budget || '', { attrs: 'inputmode="decimal"' })}
        ${F.text('asked', 'Chiesto DH', g.asked || '', { attrs: 'inputmode="decimal"' })}
        ${F.text('paid', 'Pagato DH', g.paid || '', { attrs: 'inputmode="decimal"' })}
      </div>
      ${F.area('notes', 'Note', g.notes || '', { ph: 'Colore, negozio, dove l’hai visto…' })}
      ${F.check('bought', 'Preso', g.bought)}`,
    onSave: async (form) => {
      Object.assign(g, { id: g.id || uid(), kind: 'gift', person: val(form, 'person'), item: val(form, 'item'), budget: val(form, 'budget'), asked: val(form, 'asked'), paid: val(form, 'paid'), notes: val(form, 'notes'), bought: chk(form, 'bought') });
      await DB.put(g);
      toast(isNew ? 'Regalo aggiunto' : 'Modifiche salvate');
    },
    onDelete: isNew ? null : () => DB.del(g.id)
  });
}

/* ---------- Documenti ---------- */
const isPdf = (type, name) => type === 'application/pdf' || /\.pdf$/i.test(name || '');
const isImg = (type) => /^image\//.test(type || '');
async function viewDocs() {
  const docs = await DB.all('doc');
  if (!docs.length) {
    return `<div class="sec-head"><h2>Documenti</h2></div>
      <div class="empty"><strong>Nessun documento</strong>
      <p>Carica prenotazioni, biglietti, assicurazione e una foto del passaporto. Restano sul telefono e si aprono anche offline.</p>
      <button class="btn primary" data-action="doc-add">${ic('upload')}Carica un documento</button></div>`;
  }
  const groups = {};
  docs.forEach((d) => { (groups[d.cat] = groups[d.cat] || []).push(d); });
  return `<div class="sec-head"><h2>Documenti</h2></div>
    ${Object.keys(DOC_CATS).filter((k) => groups[k]).map((k) => `
      <h3 class="group-title">${esc(DOC_CATS[k])}</h3>
      <div class="list">${groups[k].sort((a, b) => a.title.localeCompare(b.title, 'it')).map((d) => `
        <article class="card"><div class="doc-row" data-action="doc-open" data-id="${d.id}">
          <div class="doc-ic" data-thumb="${isImg(d.fileType) ? d.fileId : ''}">${isPdf(d.fileType, d.fileName) ? 'PDF' : isImg(d.fileType) ? '' : ic('file')}</div>
          <div class="doc-body"><h3>${esc(d.title)}</h3><p class="sub">${esc(fmtSize(d.size || 0))}${d.notes ? ', ' + esc(d.notes) : ''}</p></div>
          <button class="btn icon-only" data-action="doc-edit" data-id="${d.id}" aria-label="Modifica">${ic('edit')}</button>
        </div></article>`).join('')}</div>`).join('')}`;
}
const thumbURLs = [];
async function hydrateThumbs() {
  while (thumbURLs.length) URL.revokeObjectURL(thumbURLs.pop());
  for (const el of document.querySelectorAll('[data-thumb]')) {
    const id = el.dataset.thumb;
    if (!id) continue;
    const f = await DB.getFile(id);
    if (!f) continue;
    const u = URL.createObjectURL(new Blob([f.buf], { type: f.type }));
    thumbURLs.push(u);
    el.innerHTML = `<img src="${u}" alt="">`;
  }
}
function docForm(d = {}) {
  const isNew = !d.id;
  openSheet({
    title: isNew ? 'Nuovo documento' : 'Modifica documento',
    body: `<label class="f"><span>${isNew ? 'File' : 'Sostituisci il file (facoltativo)'}</span>
        <label class="file-pick">${ic('upload')}<span data-fname>${isNew ? 'Scegli un PDF o una foto' : esc(d.fileName || 'File attuale')}</span>
        <input type="file" name="file"${isNew ? ' required' : ''}></label></label>
      ${F.text('title', 'Titolo', d.title || '', { req: true, ph: 'Es. Prenotazione riad' })}
      ${F.select('cat', 'Tipo', d.cat || 'hotel', DOC_CATS)}
      ${F.text('notes', 'Note', d.notes || '', { ph: 'Es. Codice prenotazione AB123' })}`,
    onReady: (form) => {
      form.elements.file.onchange = () => {
        const f = form.elements.file.files[0];
        if (!f) return;
        form.querySelector('[data-fname]').textContent = `${f.name} (${fmtSize(f.size)})`;
        if (!form.elements.title.value.trim()) form.elements.title.value = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      };
    },
    onSave: async (form) => {
      const f = form.elements.file.files[0];
      if (isNew && !f) { toast('Scegli un file'); return false; }
      if (f && f.size > 60 * 1024 * 1024 && !(await ask(`Il file pesa ${fmtSize(f.size)}. Salvarlo comunque? Occupa molto spazio.`, 'Salva'))) return false;
      if (f) {
        const buf = await f.arrayBuffer();
        const fileId = d.fileId || uid();
        await DB.putFile(fileId, { buf, type: f.type || (isPdf('', f.name) ? 'application/pdf' : 'application/octet-stream'), name: f.name });
        Object.assign(d, { fileId, fileName: f.name, fileType: f.type || (isPdf('', f.name) ? 'application/pdf' : ''), size: f.size });
      }
      Object.assign(d, { id: d.id || uid(), kind: 'doc', title: val(form, 'title'), cat: val(form, 'cat'), notes: val(form, 'notes') });
      await DB.put(d);
      if (navigator.storage && navigator.storage.persist) { try { await navigator.storage.persist(); } catch (e) { /* ignora */ } }
      toast(isNew ? 'Documento salvato sul telefono' : 'Modifiche salvate');
    },
    onDelete: isNew ? null : async () => { if (d.fileId) await DB.delFile(d.fileId); await DB.del(d.id); }
  });
}

/* Visualizzatore documenti (PDF con pdf.js, immagini) */
let pdfLib = null, viewerURL = null, viewerToken = 0;
async function loadPdf() {
  if (!pdfLib) {
    pdfLib = await import('./vendor/pdf.min.js');
    pdfLib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.js', document.baseURI).href;
  }
  return pdfLib;
}
async function openDoc(id) {
  const d = await DB.get(id);
  const f = d && (await DB.getFile(d.fileId));
  if (!f) { toast('File non trovato'); return; }
  const v = $('#viewer');
  const token = ++viewerToken;
  const blob = new Blob([f.buf], { type: f.type || 'application/octet-stream' });
  if (viewerURL) URL.revokeObjectURL(viewerURL);
  viewerURL = URL.createObjectURL(blob);
  const pdf = isPdf(f.type, f.name), img = isImg(f.type);
  v.innerHTML = `<div class="viewer-bar">
      <button class="btn" data-v="close">${ic('back')}Chiudi</button>
      <strong>${esc(d.title)}</strong>
      ${pdf || img ? `<button class="btn icon-only" data-v="out" aria-label="Riduci">${ic('minus')}</button><button class="btn icon-only" data-v="in" aria-label="Ingrandisci">${ic('plus')}</button>` : ''}
      <button class="btn icon-only" data-v="share" aria-label="Condividi o salva">${ic('share')}</button>
    </div><div class="viewer-body"></div>`;
  v.hidden = false;
  document.body.style.overflow = 'hidden';
  const body = v.querySelector('.viewer-body');
  let zoom = 1;
  let redraw = () => {};
  if (img) {
    body.innerHTML = `<img alt="${esc(d.title)}" src="${viewerURL}">`;
    const im = body.querySelector('img');
    redraw = () => { im.style.width = `${Math.round((body.clientWidth - 16) * zoom)}px`; };
    redraw();
  } else if (pdf) {
    body.innerHTML = `<p class="viewer-msg">Apertura del PDF…</p>`;
    try {
      const lib = await loadPdf();
      const doc = await lib.getDocument({ data: new Uint8Array(f.buf.slice(0)), isEvalSupported: false }).promise;
      redraw = async () => {
        const my = ++viewerToken;
        body.innerHTML = '';
        const cssW = Math.round((body.clientWidth - 16) * zoom);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        for (let n = 1; n <= doc.numPages; n++) {
          if (my !== viewerToken) return;
          const page = await doc.getPage(n);
          const base = page.getViewport({ scale: 1 });
          const scale = (cssW / base.width) * dpr;
          const vp = page.getViewport({ scale });
          const c = document.createElement('canvas');
          c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
          c.style.width = cssW + 'px'; c.style.height = Math.round(vp.height / dpr) + 'px';
          body.appendChild(c);
          await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        }
      };
      if (token === viewerToken) await redraw();
    } catch (err) {
      console.error(err);
      body.innerHTML = `<p class="viewer-msg">Non riesco a mostrare questo PDF qui. Usa il pulsante Condividi per aprirlo con un’altra app.</p>`;
    }
  } else {
    body.innerHTML = `<p class="viewer-msg">L’anteprima non è disponibile per questo tipo di file.<br>Usa il pulsante Condividi per aprirlo con un’altra app.</p>`;
  }
  v.onclick = async (e) => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    const a = b.dataset.v;
    if (a === 'close') closeViewer();
    else if (a === 'in' && zoom < 3) { zoom = Math.min(3, zoom + 0.5); redraw(); }
    else if (a === 'out' && zoom > 1) { zoom = Math.max(1, zoom - 0.5); redraw(); }
    else if (a === 'share') {
      const file = new File([blob], f.name || d.title, { type: blob.type });
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: d.title });
        else { const l = document.createElement('a'); l.href = viewerURL; l.download = f.name || d.title; document.body.appendChild(l); l.click(); l.remove(); }
      } catch (err) { if (err && err.name !== 'AbortError') toast('Condivisione non riuscita'); }
    }
  };
}
function closeViewer() {
  viewerToken++;
  const v = $('#viewer');
  v.hidden = true; v.innerHTML = '';
  document.body.style.overflow = '';
  if (viewerURL) { URL.revokeObjectURL(viewerURL); viewerURL = null; }
}

/* ---------- Tassista ---------- */
let wakeLock = null;
async function showTaxi(t) {
  const el = $('#taxi');
  const hasMap = t.link || t.lat != null || t.address || t.name;
  el.innerHTML = `<div class="taxi-inner">
    <button class="taxi-close" data-t="close">Chiudi</button>
    <p class="taxi-ask" dir="rtl" lang="ar">عافاك، ديني لهاد العنوان</p>
    <p class="taxi-ask-fr" lang="fr">S’il vous plaît, emmenez-moi à cette adresse</p>
    <h2 class="taxi-name">${esc(t.name || 'Indirizzo')}</h2>
    ${t.addressAr ? `<p class="taxi-ar" dir="rtl" lang="ar">${esc(t.addressAr)}</p>` : ''}
    ${t.address ? `<p class="taxi-fr" lang="fr">${esc(t.address)}</p>` : ''}
    ${t.notes ? `<p class="taxi-note" lang="fr">${esc(t.notes)}</p>` : ''}
    <div class="taxi-actions">
      ${t.phone ? `<a href="${esc(telHref(t.phone))}">${ic('phone')}Chiama</a>` : ''}
      ${hasMap ? `<a class="${t.phone ? 'alt' : ''}" href="${esc(mapsUrl(t))}" target="_blank" rel="noopener">${ic('map')}Mappa</a>` : ''}
    </div></div>`;
  el.hidden = false;
  document.body.style.overflow = 'hidden';
  el.querySelector('[data-t=close]').onclick = closeTaxi;
  try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* non disponibile */ }
}
function closeTaxi() {
  const el = $('#taxi');
  el.hidden = true; el.innerHTML = '';
  document.body.style.overflow = '';
  if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
}
async function taxiCards() {
  return (await DB.all('taxi')).sort((a, b) => (b.primary ? 1 : 0) - (a.primary ? 1 : 0) || a.createdAt - b.createdAt);
}
async function openPrimaryTaxi() {
  const cards = await taxiCards();
  if (cards.length) return showTaxi(cards[0]);
  const stay = (await DB.all('place')).find((p) => p.cat === 'dormire');
  if (stay) return showTaxi({ ...stay, notes: '', phone: '' });
  toast('Aggiungi prima l’indirizzo del tuo riad');
  S.tab = 'more'; S.sub = 'taxi';
  await render();
  taxiForm();
}
async function viewTaxiList() {
  const cards = await taxiCards();
  return `<div class="sub-head"><button class="back" data-action="back">${ic('back')}Altro</button><h2>Mostra al tassista</h2></div>
    <p class="lead">Una schermata grande e leggibile con l’indirizzo in arabo e francese. Il pulsante Tassista in alto apre sempre il primo della lista.</p>
    ${cards.length ? `<div class="list">${cards.map((t, n) => `
      <article class="card">
        <div class="tap" data-action="taxi-edit" data-id="${t.id}"><div>
          <h3>${esc(t.label || t.name)}${n === 0 ? '<span class="badge">Principale</span>' : ''}</h3>
          <p class="sub">${esc([t.label ? t.name : '', t.address].filter(Boolean).join(', '))}</p>
          ${t.addressAr ? `<p class="notes" dir="rtl" lang="ar">${esc(t.addressAr)}</p>` : ''}</div></div>
        <div class="row-actions"><button class="btn primary" data-action="taxi-show" data-id="${t.id}">${ic('car')}Mostra</button>
          ${t.phone ? `<a class="btn" href="${esc(telHref(t.phone))}">${ic('phone')}Chiama</a>` : ''}</div>
      </article>`).join('')}</div>`
    : `<div class="empty"><strong>Aggiungi il tuo riad</strong><p>Copia l’indirizzo dalla prenotazione. Se non hai la versione in arabo, chiedila al riad su WhatsApp.</p>
        <button class="btn primary" data-action="taxi-add">${ic('plus')}Aggiungi indirizzo</button></div>`}`;
}
function taxiForm(t = {}) {
  const isNew = !t.id;
  openSheet({
    title: isNew ? 'Nuovo indirizzo' : 'Modifica indirizzo',
    body: `${F.text('label', 'Etichetta', t.label || '', { ph: 'Es. Il nostro riad' })}
      ${F.text('name', 'Nome da mostrare', t.name || '', { req: true, ph: 'Es. Riad Dar Zitoun' })}
      ${F.text('address', 'Indirizzo in francese', t.address || '', { ph: 'Es. 12 Derb Sidi Bouloukat, Médina' })}
      ${F.text('addressAr', 'Indirizzo in arabo', t.addressAr || '', { attrs: 'dir="rtl" lang="ar"' })}
      ${F.text('phone', 'Telefono', t.phone || '', { type: 'tel', ph: '+212…' })}
      ${F.area('notes', 'Indicazioni per l’autista', t.notes || '', { ph: 'Es. Près de Bab Doukkala, après la mosquée' })}
      ${F.text('link', 'Link di Google Maps', t.link || '', { type: 'url' })}
      ${F.check('primary', 'Indirizzo principale', isNew ? true : t.primary)}`,
    onSave: async (form) => {
      const primary = chk(form, 'primary');
      if (primary) for (const o of await DB.all('taxi')) if (o.primary && o.id !== t.id) { o.primary = false; await DB.put(o); }
      const link = val(form, 'link');
      const c = parseCoords(link);
      Object.assign(t, { id: t.id || uid(), kind: 'taxi', label: val(form, 'label'), name: val(form, 'name'), address: val(form, 'address'), addressAr: val(form, 'addressAr'), phone: val(form, 'phone'), notes: val(form, 'notes'), link, lat: c ? c.lat : null, lng: c ? c.lng : null, primary });
      await DB.put(t);
      toast('Indirizzo salvato');
    },
    onDelete: isNew ? null : () => DB.del(t.id)
  });
}

/* ---------- Emergenze ---------- */
async function viewSos() {
  const list = (await DB.all('sos')).sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || a.createdAt - b.createdAt);
  return `<div class="sub-head"><button class="back" data-action="back">${ic('back')}Altro</button><h2>Emergenze</h2></div>
    <p class="note">Numeri raccolti da fonti pubbliche a dicembre 2026. Le fonti non sempre concordano, quindi controllali prima di partire. Toccali per modificarli.</p>
    <div class="list">${list.map((s) => `
      <article class="card">
        <div class="tap" data-action="sos-edit" data-id="${s.id}"><div>
          <h3>${esc(s.label)}</h3>
          ${s.number ? `<div class="sos-num">${esc(s.number)}</div>` : ''}
          ${s.notes ? `<p class="notes">${esc(s.notes)}</p>` : ''}</div></div>
        <div class="row-actions">${s.number
          ? `<a class="btn primary" href="${esc(telHref(s.number))}">${ic('phone')}Chiama</a>`
          : `<button class="btn" data-action="sos-edit" data-id="${s.id}">${ic('edit')}Aggiungi numero</button>`}</div>
      </article>`).join('')}</div>`;
}
function sosForm(s = {}) {
  const isNew = !s.id;
  openSheet({
    title: isNew ? 'Nuovo contatto' : 'Modifica contatto',
    body: `${F.text('label', 'Nome', s.label || '', { req: true, ph: 'Es. Assicurazione di viaggio' })}
      ${F.text('number', 'Numero', s.number || '', { type: 'tel', ph: '+39…' })}
      ${F.area('notes', 'Note', s.notes || '', { ph: 'Numero di polizza, orari…' })}`,
    onSave: async (form) => {
      Object.assign(s, { id: s.id || uid(), kind: 'sos', label: val(form, 'label'), number: val(form, 'number'), notes: val(form, 'notes'), order: s.order ?? 500 });
      await DB.put(s);
      toast('Contatto salvato');
    },
    onDelete: isNew ? null : () => DB.del(s.id)
  });
}

/* ---------- Bagagli ---------- */
async function viewPack() {
  const list = (await DB.all('pack')).sort((a, b) => (a.done - b.done) || (a.order ?? 999) - (b.order ?? 999) || a.createdAt - b.createdAt);
  const done = list.filter((p) => p.done).length;
  return `<div class="sub-head"><button class="back" data-action="back">${ic('back')}Altro</button><h2>Bagagli</h2></div>
    ${list.length ? `<div class="progress"><div class="bar"><i style="width:${Math.round((done / list.length) * 100)}%"></i></div><p>${done} di ${list.length} in valigia</p></div>` : ''}
    <form class="quick-add" id="packAdd"><input type="text" name="t" placeholder="Aggiungi qualcosa da portare" aria-label="Aggiungi qualcosa da portare" enterkeyhint="done"><button class="btn primary" type="submit">${ic('plus')}</button></form>
    ${list.length ? `<div class="card tight">${list.map((p) => `
      <div class="check-row${p.done ? ' done' : ''}">
        <button class="tick${p.done ? ' on' : ''}" data-action="pack-toggle" data-id="${p.id}" aria-label="In valigia">${ic('check')}</button>
        <div class="body" data-action="pack-toggle" data-id="${p.id}"><strong>${esc(p.text)}</strong></div>
        <button class="btn icon-only ghost" data-action="pack-edit" data-id="${p.id}" aria-label="Modifica">${ic('edit')}</button>
      </div>`).join('')}</div>
      ${done ? `<div class="row-actions"><button class="btn" data-action="pack-reset">Togli tutte le spunte</button></div>` : ''}` : ''}`;
}
function packForm(p) {
  openSheet({
    title: 'Modifica',
    body: F.text('text', 'Cosa portare', p.text, { req: true }),
    onSave: async (form) => { p.text = val(form, 'text'); await DB.put(p); },
    onDelete: () => DB.del(p.id)
  });
}

/* ---------- Altro ---------- */
async function viewMore() {
  const [taxi, sos, pack] = await Promise.all([DB.all('taxi'), DB.all('sos'), DB.all('pack')]);
  const packed = pack.filter((p) => p.done).length;
  const s = S.settings;
  const dates = s.start ? `${new Date(s.start + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })} – ${new Date((s.end || s.start) + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' })}` : 'Non impostate';
  return `<div class="sec-head"><h2>Altro</h2></div>
    <div class="tiles">
      <button class="tile wide" data-action="open-sub" data-v="taxi">${ic('car')}<div><strong>Mostra al tassista</strong><small style="color:#3A3415">${taxi.length ? (taxi.length === 1 ? '1 indirizzo' : taxi.length + ' indirizzi') : 'Aggiungi il tuo riad'}</small></div></button>
      <button class="tile" data-action="open-sub" data-v="sos">${ic('sos')}<div><strong>Emergenze</strong><small>${sos.length} contatti</small></div></button>
      <button class="tile" data-action="open-sub" data-v="pack">${ic('bag')}<div><strong>Bagagli</strong><small>${packed} di ${pack.length} in valigia</small></div></button>
    </div>

    <section class="settings-block">
      <h3>Viaggio</h3>
      <div class="kv"><span>Nome</span><span>${esc(s.title || 'Marrakech')}</span></div>
      <div class="kv"><span>Date</span><span>${esc(dates)}</span></div>
      <div class="kv"><span>Cambio</span><span>${s.rate ? `1 € = ${esc(s.rate)} DH` : 'Non impostato'}</span></div>
      <div class="row" style="margin-top:12px"><button class="btn" data-action="trip-settings">${ic('edit')}Modifica</button></div>
    </section>

    <section class="settings-block">
      <h3>Backup</h3>
      <p>Salva tutto in un file, documenti compresi. Ti serve se cambi telefono, se cancelli i dati del browser o per passare la lista all’altra persona.</p>
      <div class="row">
        <button class="btn primary" data-action="backup-save">${ic('download')}Salva backup</button>
        <button class="btn" data-action="backup-restore">${ic('upload')}Ripristina</button>
      </div>
    </section>

    <section class="settings-block">
      <h3>Spazio sul telefono</h3>
      <div id="storageInfo"><p>Calcolo in corso…</p></div>
    </section>

    ${isStandalone() ? '' : `<section class="settings-block">
      <h3>Installa l’app</h3>
      <p>${isIOS ? 'In Safari tocca Condividi, poi “Aggiungi alla schermata Home”. Inserisci i dati dall’app installata: su iPhone i dati di Safari e quelli dell’app sono separati.' : 'Dal menu del browser scegli “Installa app” o “Aggiungi a schermata Home”.'}</p>
      ${deferredPrompt ? `<div class="row"><button class="btn primary" data-action="install">Installa</button></div>` : ''}
    </section>`}

    <section class="settings-block">
      <h3>Cancella i dati</h3>
      <p>Elimina posti, liste e documenti da questo telefono.</p>
      <div class="row"><button class="btn danger" data-action="wipe">${ic('trash')}Cancella tutto</button></div>
    </section>
    <p class="fine">Versione ${VERSION}. I dati restano solo su questo dispositivo.</p>`;
}
async function fillStorageInfo() {
  const el = $('#storageInfo');
  if (!el) return;
  let html = '';
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const e = await navigator.storage.estimate();
      html += `<div class="kv"><span>Spazio usato</span><span>${fmtSize(e.usage || 0)}</span></div>`;
    }
    if (navigator.storage && navigator.storage.persisted) {
      const p = await navigator.storage.persisted();
      html += `<div class="kv"><span>Protetto dalla pulizia automatica</span><span>${p ? 'Sì' : 'No'}</span></div>`;
      if (!p) html += `<div class="row" style="margin-top:12px"><button class="btn" data-action="persist">Proteggi i dati</button></div>`;
    }
  } catch (e) { /* ignora */ }
  el.innerHTML = html || '<p>Informazione non disponibile su questo browser.</p>';
}
function tripForm() {
  const s = S.settings;
  openSheet({
    title: 'Viaggio',
    body: `${F.text('title', 'Nome del viaggio', s.title || 'Marrakech', { req: true })}
      <div class="two">${F.text('start', 'Partenza', s.start || '', { type: 'date' })}${F.text('end', 'Ritorno', s.end || '', { type: 'date' })}</div>
      ${F.text('rate', 'Dirham per 1 euro', s.rate || '', { attrs: 'inputmode="decimal"', ph: 'Es. 10,8', hint: 'Facoltativo: serve per vedere i totali dei regali anche in euro. Controlla il cambio del giorno.' })}`,
    onSave: async (form) => {
      const start = val(form, 'start'); let end = val(form, 'end');
      if (start && end && dayDiff(end, start) < 0) { toast('Il ritorno è prima della partenza'); return false; }
      Object.assign(S.settings, { title: val(form, 'title'), start, end, rate: val(form, 'rate') });
      await saveSettings();
      toast('Viaggio aggiornato');
    }
  });
}

/* ---------- Backup ---------- */
function b64FromBuf(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function bufFromB64(b64) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out.buffer;
}
async function backupSave() {
  toast('Preparo il backup…');
  const records = await DB.allRecords();
  const files = {};
  for (const k of await DB.fileKeys()) {
    const f = await DB.getFile(k);
    if (f) files[k] = { name: f.name, type: f.type, b64: b64FromBuf(f.buf) };
  }
  const data = { app: 'marrakech-trip', v: 1, exportedAt: new Date().toISOString(), settings: S.settings, records, files };
  const name = `marrakech-backup-${todayISO()}.json`;
  const file = new File([JSON.stringify(data)], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Backup Marrakech' });
      toast('Backup pronto');
      return;
    }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const u = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 10000);
  toast('Backup salvato nei download');
}
async function backupRestore(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch (e) { toast('Questo file non è un backup valido'); return; }
  if (!data || data.app !== 'marrakech-trip' || !Array.isArray(data.records)) { toast('Questo file non è un backup dell’app'); return; }
  if (!(await ask(`Unire il backup del ${new Date(data.exportedAt).toLocaleDateString('it-IT')} con i dati attuali? Per ogni voce viene tenuta la versione più recente.`, 'Ripristina'))) return;
  let n = 0;
  for (const r of data.records) {
    if (!r || !r.id || !r.kind) continue;
    const cur = await DB.get(r.id);
    if (!cur || (r.updatedAt || 0) > (cur.updatedAt || 0)) { await DB.putRaw(r); n++; }
  }
  const have = new Set(await DB.fileKeys());
  for (const [k, f] of Object.entries(data.files || {})) {
    if (!have.has(k) && f && f.b64) await DB.putFile(k, { name: f.name, type: f.type, buf: bufFromB64(f.b64) });
  }
  if (data.settings) {
    for (const k of ['title', 'start', 'end', 'rate']) if (!S.settings[k] && data.settings[k]) S.settings[k] = data.settings[k];
    S.settings.seeded = true;
    await saveSettings();
  }
  toast(n ? `Ripristinate ${n} voci` : 'Nessuna novità nel backup');
  render();
}

/* ================= Banner installazione ================= */
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; renderBanner(); if (S.tab === 'more') render(); });
window.addEventListener('appinstalled', () => { deferredPrompt = null; renderBanner(); });
function renderBanner() {
  const b = $('#banner');
  if (isStandalone() || S.settings.bannerOff) { b.innerHTML = ''; return; }
  let text, btn = '';
  if (isIOS) text = 'Per usarla offline installala: tocca Condividi, poi “Aggiungi alla schermata Home”. Poi inserisci i dati dall’app, non da Safari.';
  else if (deferredPrompt) { text = 'Installa l’app per aprirla dalla schermata Home e usarla offline.'; btn = `<button class="btn primary" data-action="install">Installa</button>`; }
  else text = 'Per usarla offline installala dal menu del browser: “Installa app” o “Aggiungi a schermata Home”.';
  b.innerHTML = `<div class="banner"><div><p>${esc(text)}${btn ? `<span class="row">${btn}</span>` : ''}</p>
    <button class="btn icon-only ghost" data-action="banner-off" aria-label="Chiudi">${ic('close')}</button></div></div>`;
}

/* ================= Azioni ================= */
const actions = {
  fab: () => {
    if (S.tab === 'places') return placeForm();
    if (S.tab === 'plan') return planForm();
    if (S.tab === 'gifts') return giftForm();
    if (S.tab === 'docs') return docForm();
    if (S.sub === 'taxi') return taxiForm();
    if (S.sub === 'sos') return sosForm();
  },
  'place-add': () => placeForm(),
  'place-edit': async (el) => placeForm(await DB.get(el.dataset.id)),
  'place-visited': async (el) => { const p = await DB.get(el.dataset.id); p.visited = !p.visited; await DB.put(p); renderPlaceList(); },
  'place-taxi': async (el) => { const p = await DB.get(el.dataset.id); showTaxi({ ...p, notes: '', phone: '' }); },
  'place-share': async (el) => sharePlaces([await DB.get(el.dataset.id)]),
  'places-share-all': async () => {
    const all = await DB.all('place');
    const list = S.placeFilter === 'all' ? all : all.filter((p) => p.cat === S.placeFilter);
    if (list.length) sharePlaces(list);
  },
  'places-import': () => importForm(),
  'place-filter': (el) => { S.placeFilter = el.dataset.v; document.querySelectorAll('[data-action=place-filter]').forEach((c) => c.classList.toggle('on', c === el)); renderPlaceList(); },
  'place-sortdist': async (el) => {
    if (S.sortDist) { S.sortDist = false; el.classList.remove('on'); return renderPlaceList(); }
    el.disabled = true;
    try { S.myPos = await getPos(); S.sortDist = true; el.classList.add('on'); await renderPlaceList(); }
    catch (err) { toast(err.message); }
    el.disabled = false;
  },
  'plan-add': (el) => planForm(el.dataset.date !== undefined ? { date: el.dataset.date } : {}),
  'plan-edit': async (el) => planForm(await DB.get(el.dataset.id)),
  'plan-done': async (el) => { const i = await DB.get(el.dataset.id); i.done = !i.done; await DB.put(i); render(); },
  'gift-add': () => giftForm(),
  'gift-edit': async (el) => giftForm(await DB.get(el.dataset.id)),
  'gift-toggle': async (el) => {
    const g = await DB.get(el.dataset.id);
    g.bought = !g.bought; await DB.put(g); await render();
    if (g.bought && !g.paid) toast('Preso! Vuoi segnare quanto hai pagato?', { label: 'Segna', fn: () => giftForm(g) });
  },
  'doc-add': () => docForm(),
  'doc-open': (el) => openDoc(el.dataset.id),
  'doc-edit': async (el) => docForm(await DB.get(el.dataset.id)),
  'taxi-primary': () => openPrimaryTaxi(),
  'taxi-add': () => taxiForm(),
  'taxi-edit': async (el) => taxiForm(await DB.get(el.dataset.id)),
  'taxi-show': async (el) => showTaxi(await DB.get(el.dataset.id)),
  'sos-edit': async (el) => sosForm(await DB.get(el.dataset.id)),
  'pack-toggle': async (el) => { const p = await DB.get(el.dataset.id); p.done = !p.done; await DB.put(p); render(); },
  'pack-edit': async (el) => packForm(await DB.get(el.dataset.id)),
  'pack-reset': async () => { for (const p of await DB.all('pack')) if (p.done) { p.done = false; await DB.put(p); } render(); },
  'open-sub': (el) => { S.sub = el.dataset.v; render(); window.scrollTo(0, 0); },
  back: () => { S.sub = null; render(); window.scrollTo(0, 0); },
  'trip-settings': () => tripForm(),
  'backup-save': () => backupSave(),
  'backup-restore': () => $('#restoreInput').click(),
  persist: async () => {
    let ok = false;
    try { ok = await navigator.storage.persist(); } catch (e) { /* ignora */ }
    toast(ok ? 'Dati protetti' : 'Il browser non lo consente. Installa l’app e fai un backup.');
    fillStorageInfo();
  },
  install: async () => { if (!deferredPrompt) return; deferredPrompt.prompt(); await deferredPrompt.userChoice.catch(() => {}); deferredPrompt = null; renderBanner(); render(); },
  'banner-off': async () => { S.settings.bannerOff = true; await saveSettings(); renderBanner(); },
  wipe: async () => {
    if (!(await ask('Cancellare tutti i dati di questo telefono, documenti compresi? Se non hai un backup non potrai recuperarli.', 'Cancella tutto', true))) return;
    (await openDB()).close();
    dbPromise = null;
    await new Promise((res) => { const r = indexedDB.deleteDatabase(DB_NAME); r.onsuccess = r.onerror = r.onblocked = () => res(); });
    location.reload();
  }
};

document.addEventListener('click', (e) => {
  const tab = e.target.closest('.tabs [data-tab]');
  if (tab) return setTab(tab.dataset.tab);
  const el = e.target.closest('[data-action]');
  if (!el || el.closest('dialog')) return;
  const fn = actions[el.dataset.action];
  if (fn) { e.preventDefault(); Promise.resolve(fn(el)).catch((err) => { console.error(err); toast(err.message || 'Errore'); }); }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'placeSearch') { S.placeQuery = e.target.value; renderPlaceList(); }
});
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'packAdd') return;
  e.preventDefault();
  const input = e.target.elements.t;
  const text = input.value.trim();
  if (!text) return;
  await DB.put({ id: uid(), kind: 'pack', text, done: false, order: Date.now() });
  await render();
  const again = $('#packAdd input');
  if (again) again.focus();
});
$('#restoreInput').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) backupRestore(f); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('#taxi').hidden) closeTaxi();
  else if (!$('#viewer').hidden) closeViewer();
});
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'visible' && !$('#taxi').hidden && 'wakeLock' in navigator) {
    try { wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* ignora */ }
  }
});
['sheet', 'ask'].forEach((id) => document.getElementById(id).addEventListener('close', (e) => rescueToast(e.target)));
function updateOnline() { $('#offline').hidden = navigator.onLine; }
window.addEventListener('online', updateOnline);
window.addEventListener('offline', updateOnline);

/* ================= Avvio ================= */
async function init() {
  hydrateIcons();
  updateOnline();
  let pendingImport = null;
  const m = location.hash.match(/^#import=([A-Za-z0-9_-]+)/);
  if (m) { pendingImport = m[1]; history.replaceState(null, '', location.pathname + location.search); S.tab = 'places'; }
  try {
    const saved = await DB.getMeta('settings');
    if (saved) S.settings = Object.assign(S.settings, saved);
    await seedIfNeeded();
  } catch (err) {
    console.error(err);
    $('#view').innerHTML = `<div class="empty"><strong>Archivio non disponibile</strong><p>Il browser non permette di salvare dati. Se sei in navigazione privata, aprila in una scheda normale.</p></div>`;
    return;
  }
  renderBanner();
  await render();
  if (pendingImport) handleIncomingImport(pendingImport);
}

if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then((reg) => {
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) {
            toast('È pronta una nuova versione dell’app', { label: 'Aggiorna', fn: () => w.postMessage('skip') });
          }
        });
      });
    }).catch((err) => console.warn('Service worker non registrato', err));
  });
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });
}

init();

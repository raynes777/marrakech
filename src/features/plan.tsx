import { signal } from '@preact/signals';
import { docs, places, plans, remove, save, settings, uid, visits } from '../db/store';
import { DOC_CATS, type Doc, type DocCat, type Plan, type Visit } from '../db/types';
import { dayDiff, fmtDayLong, telHref, waHref, waNumber, fmtDayNum, fmtRange, fmtWeekdayShort, todayISO, tripDays } from '../lib/format';
import { placeMapsUrl, webUrl } from '../lib/maps';
import { WebLink } from '../ui/WebLink';
import { Icon } from '../ui/Icon';
import { Check, Field, SheetForm, readForm } from '../ui/fields';
import { confirmSheet, openSheet, toast } from '../ui/overlay';
import { editDoc } from './docs';
import { editTrip } from './more';
import { openViewer } from './viewer';
import { checkIn, visitDay, visitsOn, VisitRow } from './visits';

const DOC_ORDER = Object.keys(DOC_CATS) as DocCat[];
const byDocCat = (a: Doc, b: Doc) => DOC_ORDER.indexOf(a.cat || 'altro') - DOC_ORDER.indexOf(b.cat || 'altro') || a.title.localeCompare(b.title, 'it');

const picked = signal<string | null>(null); // giorno scelto, null = automatico

const hm = (t: string) => t.replace(/^0(?=\d:)/, '');
const byTime = (a: Plan, b: Plan) => (a.time || '99:99').localeCompare(b.time || '99:99') || a.createdAt - b.createdAt;

export function PlanView() {
  const s = settings.value;
  const days = tripDays(s.start, s.end);
  const today = todayISO();
  const all = plans.value;
  const unscheduled = all.filter((p) => !p.date || !days.includes(p.date)).sort(byTime);
  const stray = visits.value.filter((v) => !days.includes(visitDay(v))).sort((a, b) => a.at - b.at);

  if (!days.length) {
    return (
      <>
        <div class="page-head"><div><h1 class="page-title">Programma</h1></div></div>
        <button type="button" class="btn btn-secondary checkin-btn" style={{ marginBottom: '16px' }} onClick={() => checkIn()}>
          <Icon name="here" size={20} stroke={2} />Sono qui
        </button>
        <div class="empty">
          <h2>Imposta le date del viaggio</h2>
          <p>Con partenza e ritorno l'app crea i giorni del viaggio, e ogni giorno ha le sue attività.</p>
          <button type="button" class="btn btn-primary" onClick={editTrip}>Imposta le date</button>
        </div>
        {unscheduled.length > 0 && <Unscheduled list={unscheduled} />}
        {stray.length > 0 && <Diary title="Dove siamo stati" list={stray} withDate />}
      </>
    );
  }

  const auto = days.includes(today) ? today : dayDiff(today, days[0]) < 0 ? days[0] : days[days.length - 1];
  const sel = picked.value && days.includes(picked.value) ? picked.value : auto;
  const idx = days.indexOf(sel);
  const list = all.filter((p) => p.date === sel).sort(byTime);
  const counts = new Map<string, number>();
  all.forEach((p) => p.date && counts.set(p.date, (counts.get(p.date) || 0) + 1));
  visits.value.forEach((v) => { const d = visitDay(v); counts.set(d, (counts.get(d) || 0) + 1); });
  const dayVisits = visitsOn(sel);

  return (
    <>
      <div class="page-head">
        <div>
          <p class="page-sub" style={{ marginTop: 0, marginBottom: '4px' }}>{fmtDayLong(sel)}{sel === today ? ' · oggi' : ''}</p>
          <h1 class="page-title">Giorno {idx + 1}</h1>
        </div>
        <button type="button" class="icon-btn is-filled" aria-label="Aggiungi un'attività" onClick={() => editPlan(undefined, sel)}><Icon name="plus" stroke={2} /></button>
      </div>

      <div class="days" role="group" aria-label={`Giorni del viaggio, ${fmtRange(s.start, s.end)}`}>
        {days.map((d) => {
          const isToday = d === today;
          return (
            <button key={d} type="button" aria-pressed={d === sel} aria-label={`${fmtDayLong(d)}${isToday ? ', oggi' : ''}`}
              class={`day${isToday ? ' is-today' : ''}${d < today ? ' is-past' : ''}`} onClick={() => (picked.value = d)}>
              <span class="day-wd">{isToday ? 'oggi' : fmtWeekdayShort(d)}</span>
              <span class="day-n">{fmtDayNum(d)}</span>
              {counts.get(d) ? <span class="day-dot" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>

      <button type="button" class="btn btn-secondary checkin-btn" onClick={() => checkIn((d) => { if (days.includes(d)) picked.value = d; })}>
        <Icon name="here" size={20} stroke={2} />Sono qui
      </button>

      <div style={{ marginTop: '18px' }}>
        {list.length ? (
          <div>{list.map((p) => <ActivityRow key={p.id} p={p} />)}</div>
        ) : (
          <FreeDay day={sel} />
        )}
      </div>

      {dayVisits.length > 0 && <Diary title="Dove siamo stati" list={dayVisits} />}
      {stray.length > 0 && <Diary title="Fuori dalle date del viaggio" list={stray} withDate />}

      {unscheduled.length > 0 && <Unscheduled list={unscheduled} />}
      {unscheduled.length === 0 && (
        <button type="button" class="link-btn" style={{ marginTop: '16px' }} onClick={() => editPlan(undefined, '')}><Icon name="plus" size={18} />Aggiungi un'idea da organizzare</button>
      )}
    </>
  );
}

function FreeDay({ day }: { day: string }) {
  return (
    <div class="free-day">
      <div><h2>Giornata libera</h2><p>Niente in programma</p></div>
      <button type="button" class="btn btn-primary btn-small" onClick={() => editPlan(undefined, day)}>Aggiungi</button>
    </div>
  );
}

function Diary({ title, list, withDate }: { title: string; list: Visit[]; withDate?: boolean }) {
  // Fuori dalle date del viaggio le tappe si raggruppano per giorno.
  const groups = withDate ? [...new Set(list.map(visitDay))] : [''];
  return (
    <section class="diary">
      <h2 class="section-title">{title} · {list.length}</h2>
      {groups.map((g) => (
        <div key={g}>
          {g && <p class="diary-day">{fmtDayLong(g)}</p>}
          <div>{list.filter((v) => !g || visitDay(v) === g).map((v) => <VisitRow key={v.id} v={v} />)}</div>
        </div>
      ))}
    </section>
  );
}

function Unscheduled({ list }: { list: Plan[] }) {
  return (
    <>
      <p class="section-title">Da organizzare · {list.length}</p>
      <div>{list.map((p) => <ActivityRow key={p.id} p={p} />)}</div>
    </>
  );
}

function ActivityRow({ p }: { p: Plan }) {
  const place = p.placeId ? places.value.find((x) => x.id === p.placeId) : undefined;
  // I documenti eliminati spariscono da soli: teniamo solo gli id che esistono ancora.
  const linked = (p.docIds || []).map((id) => docs.value.find((d) => d.id === id)).filter((d): d is Doc => !!d);
  return (
    <div class={`act-row${p.done ? ' is-done' : ''}`}>
      <p class={`act-time${p.time ? '' : ' is-empty'}`} aria-label={p.time ? (p.end ? `Dalle ${hm(p.time)} alle ${hm(p.end)}` : `Alle ${hm(p.time)}`) : 'Senza orario'}>
        {p.time ? hm(p.time) : '—'}
        {p.time && p.end && <span class="act-end">– {hm(p.end)}</span>}
      </p>
      <div style={{ minWidth: 0 }}>
        <button type="button" class="act-body" onClick={() => editPlan(p)}>
          <span class="act-title" style={{ display: 'block' }}>{p.title}</span>
        </button>
        {place && (
          <a class="act-place" href={placeMapsUrl(place)} target="_blank" rel="noopener">
            <Icon name="pin" size={15} stroke={2} />{place.name} · Maps
          </a>
        )}
        {linked.map((d) => (
          <button key={d.id} type="button" class="act-place act-doc" aria-label={`Apri il documento “${d.title}”`} onClick={() => openViewer(d, () => editDoc(d))}>
            <Icon name="doc" size={15} stroke={2} /><span>{d.title}</span>
          </button>
        ))}
        <WebLink url={p.web} />
        {p.phone && (
          <div class="act-contact">
            <a class="btn btn-secondary btn-small" href={telHref(p.phone)} aria-label={`Chiama ${p.phone}`}><Icon name="phone" size={16} stroke={2} />Chiama</a>
            {waNumber(p.phone) && (
              <a class="btn btn-secondary btn-small" href={waHref(p.phone)} target="_blank" rel="noopener noreferrer" aria-label={`Scrivi su WhatsApp a ${p.phone}`}><Icon name="chat" size={16} stroke={2} />WhatsApp</a>
            )}
          </div>
        )}
        {p.notes && <p class="act-notes">{p.notes}</p>}
      </div>
      <button type="button" class="tick" aria-pressed={!!p.done} aria-label={p.done ? `Segna “${p.title}” come da fare` : `Segna “${p.title}” come fatto`}
        onClick={() => save({ ...p, done: !p.done })}>
        <span class="tick-box"><svg viewBox="0 0 24 24" width="16" height="16"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span>
      </button>
    </div>
  );
}

export function editPlan(p?: Plan, day?: string) {
  const isNew = !p;
  const s = settings.value;
  const days = tripDays(s.start, s.end);
  const sortedPlaces = [...places.value].sort((a, b) => a.name.localeCompare(b.name, 'it'));
  const sortedDocs = [...docs.value].sort(byDocCat);
  const linkedIds = new Set(p?.docIds || []);
  const date = p ? p.date || '' : day ?? '';
  openSheet({
    title: isNew ? 'Nuova attività' : 'Modifica attività',
    render: (close) => (
      <SheetForm
        submit={isNew ? 'Salva l’attività' : 'Salva le modifiche'}
        extra={!isNew && (
          <button type="button" class="icon-btn is-outline" aria-label="Elimina l'attività" onClick={async () => {
            if (await confirmSheet({ title: 'Eliminare l’attività?', body: <p>“{p!.title}” sparirà dal programma.</p>, confirm: 'Elimina', danger: true })) {
              await remove(p!.id); close(); toast('Attività eliminata');
            }
          }}><Icon name="trash" /></button>
        )}
        onSubmit={async (form) => {
          const f = readForm(form);
          if (f.str('web') && !webUrl(f.str('web'))) { toast('Il link non è valido. Incollalo intero, oppure svuota il campo.'); (form.elements.namedItem('web') as HTMLInputElement | null)?.focus(); return; }
          if (f.str('phone') && f.str('phone').replace(/\D/g, '').length < 6) { toast('Il numero di telefono è troppo corto. Controllalo, oppure svuota il campo.'); (form.elements.namedItem('phone') as HTMLInputElement | null)?.focus(); return; }
          if (f.str('end') && !f.str('time')) { toast('Metti anche l’ora di inizio, oppure togli la fine.'); (form.elements.namedItem('time') as HTMLInputElement | null)?.focus(); return; }
          const now = Date.now();
          await save<Plan>({
            id: p?.id || uid(), kind: 'plan', createdAt: p?.createdAt || now, updatedAt: now,
            title: f.str('title'), date: f.str('date'), time: f.str('time'), end: f.str('time') ? f.str('end') : '', placeId: f.str('placeId'), docIds: f.all('docIds'), web: webUrl(f.str('web')), phone: f.str('phone'), notes: f.str('notes'), done: f.bool('done')
          });
          close();
          toast(isNew ? 'Attività salvata' : 'Modifiche salvate');
        }}
      >
        <Field label="Cosa" id="pl-title">
          <input id="pl-title" name="title" class="input" required defaultValue={p?.title || ''} placeholder="Visita alla Medersa" data-autofocus autoComplete="off" />
        </Field>
        <Field label="Giorno" id="pl-date">
          {days.length ? (
            <select id="pl-date" name="date" class="select">
              <option value="" selected={!date}>Da organizzare</option>
              {days.map((d, i) => <option key={d} value={d} selected={d === date}>Giorno {i + 1} · {fmtDayLong(d)}</option>)}
              {date && !days.includes(date) && <option value={date} selected>{fmtDayLong(date)}</option>}
            </select>
          ) : (
            <input id="pl-date" name="date" class="input" type="date" defaultValue={date} />
          )}
        </Field>
        <div class="grid2">
          <Field label="Inizio" id="pl-time">
            <input id="pl-time" name="time" class="input" type="time" defaultValue={p?.time || ''} />
          </Field>
          <Field label="Fine" id="pl-end" hint="Facoltativa">
            <input id="pl-end" name="end" class="input" type="time" defaultValue={p?.end || ''} />
          </Field>
        </div>
        <Field label="Posto" id="pl-place" hint={sortedPlaces.length ? 'Con un posto collegato puoi aprirlo in Maps dal programma.' : 'Salva prima il posto in Posti per collegarlo qui.'}>
          <select id="pl-place" name="placeId" class="select" disabled={!sortedPlaces.length}>
            <option value="" selected={!p?.placeId}>Nessuno</option>
            {sortedPlaces.map((x) => <option key={x.id} value={x.id} selected={x.id === p?.placeId}>{x.name}</option>)}
          </select>
        </Field>
        {sortedDocs.length ? (
          <fieldset class="field">
            <legend class="field-label">Documenti</legend>
            <div class="doc-checks">
              {sortedDocs.map((d) => (
                <Check key={d.id} name="docIds" value={d.id} checked={linkedIds.has(d.id)}
                  label={<span class="doc-check-text"><span>{d.title}</span><span class="field-hint">{DOC_CATS[d.cat || 'altro']}</span></span>} />
              ))}
            </div>
            <p class="field-hint">Quelli scelti si aprono con un tocco dal programma.</p>
          </fieldset>
        ) : (
          <div class="field">
            <p class="field-label">Documenti</p>
            <p class="field-hint">Carica biglietti e prenotazioni in Documenti per collegarli qui.</p>
          </div>
        )}
        <Field label="Link" id="pl-web" hint="Facoltativo. Biglietti online, sito, post Instagram.">
          <input id="pl-web" name="web" class="input" type="text" inputMode="url" defaultValue={p?.web || ''} placeholder="https://…" autoComplete="off" autoCapitalize="off" spellcheck={false} />
        </Field>
        <Field label="Telefono" id="pl-phone" hint="Facoltativo. Meglio con il prefisso: +212 Marocco, +39 Italia.">
          <input id="pl-phone" name="phone" class="input" type="tel" inputMode="tel" defaultValue={p?.phone || ''} placeholder="+212 6 12 34 56 78" autoComplete="off" />
        </Field>
        <Field label="Note" id="pl-notes">
          <textarea id="pl-notes" name="notes" class="textarea" rows={2} defaultValue={p?.notes || ''} placeholder="Orari, con chi, cosa portare…" />
        </Field>
        {!isNew && <div style={{ marginTop: '12px' }}><Check name="done" label="Fatto" checked={!!p?.done} /></div>}
      </SheetForm>
    )
  });
}

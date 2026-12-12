import { signal } from '@preact/signals';
import { places, plans, remove, save, settings, uid } from '../db/store';
import type { Plan } from '../db/types';
import { dayDiff, fmtDayLong, fmtDayNum, fmtRange, fmtWeekdayShort, todayISO, tripDays } from '../lib/format';
import { placeMapsUrl } from '../lib/maps';
import { Icon } from '../ui/Icon';
import { Check, Field, SheetForm, readForm } from '../ui/fields';
import { confirmSheet, openSheet, toast } from '../ui/overlay';
import { editTrip } from './more';

const picked = signal<string | null>(null); // giorno scelto, null = automatico

const byTime = (a: Plan, b: Plan) => (a.time || '99:99').localeCompare(b.time || '99:99') || a.createdAt - b.createdAt;

export function PlanView() {
  const s = settings.value;
  const days = tripDays(s.start, s.end);
  const today = todayISO();
  const all = plans.value;
  const unscheduled = all.filter((p) => !p.date || !days.includes(p.date)).sort(byTime);

  if (!days.length) {
    return (
      <>
        <div class="page-head"><div><h1 class="page-title">Programma</h1></div></div>
        <div class="empty">
          <h3>Imposta le date del viaggio</h3>
          <p>Con partenza e ritorno l'app crea i giorni del viaggio, e ogni giorno ha le sue attività.</p>
          <button type="button" class="btn btn-primary" onClick={editTrip}>Imposta le date</button>
        </div>
        {unscheduled.length > 0 && <Unscheduled list={unscheduled} />}
      </>
    );
  }

  const auto = days.includes(today) ? today : dayDiff(today, days[0]) < 0 ? days[0] : days[days.length - 1];
  const sel = picked.value && days.includes(picked.value) ? picked.value : auto;
  const idx = days.indexOf(sel);
  const list = all.filter((p) => p.date === sel).sort(byTime);
  const next = days[idx + 1];
  const nextList = next ? all.filter((p) => p.date === next) : [];
  const counts = new Map<string, number>();
  all.forEach((p) => p.date && counts.set(p.date, (counts.get(p.date) || 0) + 1));

  return (
    <>
      <div class="page-head">
        <div>
          <p class="page-sub" style={{ marginTop: 0, marginBottom: 4 }}>{fmtDayLong(sel)}{sel === today ? ' · oggi' : ''}</p>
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

      <div style={{ marginTop: 18 }}>
        {list.length ? (
          <div>{list.map((p) => <ActivityRow key={p.id} p={p} />)}</div>
        ) : (
          <FreeDay day={sel} />
        )}
      </div>

      {next && list.length > 0 && nextList.length === 0 && (
        <div style={{ marginTop: 22 }}>
          <p class="section-title" style={{ marginTop: 0 }}>{fmtDayLong(next)} · Giorno {idx + 2}</p>
          <FreeDay day={next} />
        </div>
      )}

      {unscheduled.length > 0 && <Unscheduled list={unscheduled} />}
      {unscheduled.length === 0 && (
        <button type="button" class="link-btn" style={{ marginTop: 16 }} onClick={() => editPlan(undefined, '')}><Icon name="plus" size={18} />Aggiungi un'idea da organizzare</button>
      )}
    </>
  );
}

function FreeDay({ day }: { day: string }) {
  return (
    <div class="free-day">
      <div><h3>Giornata libera</h3><p>Niente in programma</p></div>
      <button type="button" class="btn btn-primary btn-small" onClick={() => editPlan(undefined, day)}>Aggiungi</button>
    </div>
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
  return (
    <div class={`act-row${p.done ? ' is-done' : ''}`}>
      <p class={`act-time${p.time ? '' : ' is-empty'}`}>{p.time ? p.time.replace(/^0/, '') : '—'}</p>
      <div style={{ minWidth: 0 }}>
        <button type="button" class="act-body" onClick={() => editPlan(p)}>
          <span class="act-title" style={{ display: 'block' }}>{p.title}</span>
        </button>
        {place && (
          <a class="act-place" href={placeMapsUrl(place)} target="_blank" rel="noopener">
            <Icon name="pin" size={15} stroke={2} />{place.name} · Maps
          </a>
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
          const now = Date.now();
          await save<Plan>({
            id: p?.id || uid(), kind: 'plan', createdAt: p?.createdAt || now, updatedAt: now,
            title: f.str('title'), date: f.str('date'), time: f.str('time'), placeId: f.str('placeId'), notes: f.str('notes'), done: f.bool('done')
          });
          close();
          toast(isNew ? 'Attività salvata' : 'Modifiche salvate');
        }}
      >
        <Field label="Cosa" id="pl-title">
          <input id="pl-title" name="title" class="input" required defaultValue={p?.title || ''} placeholder="Visita alla Medersa" data-autofocus autoComplete="off" />
        </Field>
        <div class="grid2" style={{ marginTop: 16 }}>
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
          <Field label="Ora" id="pl-time">
            <input id="pl-time" name="time" class="input" type="time" defaultValue={p?.time || ''} />
          </Field>
        </div>
        <Field label="Posto" id="pl-place" hint={sortedPlaces.length ? 'Con un posto collegato puoi aprirlo in Maps dal programma.' : 'Salva prima il posto in Posti per collegarlo qui.'}>
          <select id="pl-place" name="placeId" class="select" disabled={!sortedPlaces.length}>
            <option value="" selected={!p?.placeId}>Nessuno</option>
            {sortedPlaces.map((x) => <option key={x.id} value={x.id} selected={x.id === p?.placeId}>{x.name}</option>)}
          </select>
        </Field>
        <Field label="Note" id="pl-notes">
          <textarea id="pl-notes" name="notes" class="textarea" rows={2} defaultValue={p?.notes || ''} placeholder="Biglietti, orari, con chi…" />
        </Field>
        {!isNew && <div style={{ marginTop: 12 }}><Check name="done" label="Fatto" checked={!!p?.done} /></div>}
      </SheetForm>
    )
  });
}

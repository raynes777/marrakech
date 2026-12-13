import { gifts, remove, save, settings, uid } from '../db/store';
import type { Gift } from '../db/types';
import { fmtNum, num } from '../lib/format';
import { Icon } from '../ui/Icon';
import { Check, Field, SheetForm, readForm } from '../ui/fields';
import { confirmSheet, openSheet, toast } from '../ui/overlay';

const dh = (n: number | null) => (n == null ? '' : `${fmtNum(n)} DH`);

export function GiftsView() {
  const all = gifts.value;
  const rate = num(settings.value.rate);
  const eur = (n: number) => (rate && rate > 0 ? `≈ ${fmtNum(n / rate)} €` : '');

  const groups = new Map<string, Gift[]>();
  [...all].sort((a, b) => a.createdAt - b.createdAt).forEach((g) => {
    const k = g.person || 'Senza nome';
    groups.set(k, [...(groups.get(k) || []), g]);
  });
  const persons = [...groups.keys()].sort((a, b) => a.localeCompare(b, 'it'));
  const taken = all.filter((g) => g.done).length;
  const budget = all.reduce((s, g) => s + (num(g.budget) || 0), 0);
  const paid = all.reduce((s, g) => s + (num(g.paid) || 0), 0);

  return (
    <>
      <div class="page-head">
        <div>
          <h1 class="page-title">Regali</h1>
          <p class="page-sub">{all.length ? `${taken} di ${all.length} presi` : 'Una lista per non dimenticare nessuno'}</p>
        </div>
        <button type="button" class="icon-btn is-filled" aria-label="Aggiungi un regalo" onClick={() => editGift()}><Icon name="plus" stroke={2} /></button>
      </div>

      {!all.length ? (
        <div class="empty">
          <h2>Per chi porti qualcosa?</h2>
          <p>Scrivi per chi, cosa e quanto vuoi spendere. Nei souk segni il prezzo chiesto e quello pagato.</p>
          <button type="button" class="btn btn-primary" onClick={() => editGift()}>Aggiungi un regalo</button>
        </div>
      ) : (
        <>
          <div class="summary">
            <div>
              <p class="lbl">Speso</p>
              <p class="big">{fmtNum(paid)} <small style={{ fontSize: '15px' }}>DH</small></p>
              {paid > 0 && <p class="eur">{eur(paid)}</p>}
            </div>
            <div>
              <p class="lbl">Budget</p>
              <p class="big">{fmtNum(budget)} <small style={{ fontSize: '15px' }}>DH</small></p>
              {budget > 0 && <p class="eur">{eur(budget)}</p>}
            </div>
            <div class="progress" role="progressbar" aria-label="Regali presi" aria-valuemin={0} aria-valuemax={all.length} aria-valuenow={taken}>
              <span style={{ transform: `scaleX(${all.length ? taken / all.length : 0})` }} />
            </div>
          </div>
          {!rate && (
            <button type="button" class="link-btn" onClick={async () => { const { editTrip } = await import('./more'); editTrip(); }}>
              <Icon name="info" size={18} />Imposta il cambio per vedere gli euro
            </button>
          )}
          {persons.map((person) => {
            const list = groups.get(person)!;
            const n = list.filter((g) => g.done).length;
            return (
              <section key={person}>
                <div class="person"><h2>{person}</h2><span>{n} di {list.length}</span></div>
                <div>{list.map((g) => <GiftRow key={g.id} g={g} />)}</div>
              </section>
            );
          })}
        </>
      )}
    </>
  );
}

function GiftRow({ g }: { g: Gift }) {
  const paid = num(g.paid), asked = num(g.asked), budget = num(g.budget);
  const toggle = async () => {
    const next = await save({ ...g, done: !g.done });
    if (next.done && paid == null) {
      toast('Segnato come preso', { action: { label: 'Segna quanto hai pagato', fn: () => editGift(next, true) } });
    }
  };
  return (
    <div class={`gift-row${g.done ? ' is-done' : ''}`}>
      <button type="button" class="act-body" onClick={() => editGift(g)}>
        <span class="act-title" style={{ display: 'block' }}>{g.item}</span>
        {g.notes && <span class="act-notes" style={{ display: 'block' }}>{g.notes}</span>}
        {!g.done && asked != null && <span class="act-notes" style={{ display: 'block' }}>Chiesto {dh(asked)}</span>}
      </button>
      <p class="gift-price">
        {paid != null ? <><b>{fmtNum(paid)}</b> DH</> : budget != null ? <>fino a {fmtNum(budget)} DH</> : ''}
      </p>
      <button type="button" class="tick" aria-pressed={!!g.done} aria-label={g.done ? `Segna “${g.item}” come da prendere` : `Segna “${g.item}” come preso`} onClick={toggle}>
        <span class="tick-box"><svg viewBox="0 0 24 24" width="16" height="16"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span>
      </button>
    </div>
  );
}

export function editGift(g?: Gift, focusPaid = false) {
  const isNew = !g;
  const persons = [...new Set(gifts.value.map((x) => x.person).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'it'));
  openSheet({
    title: isNew ? 'Nuovo regalo' : 'Modifica regalo',
    render: (close) => (
      <SheetForm
        submit={isNew ? 'Salva il regalo' : 'Salva le modifiche'}
        extra={!isNew && (
          <button type="button" class="icon-btn is-outline" aria-label="Elimina il regalo" onClick={async () => {
            if (await confirmSheet({ title: 'Eliminare il regalo?', body: <p>“{g!.item}” per {g!.person} sparirà dalla lista.</p>, confirm: 'Elimina', danger: true })) {
              await remove(g!.id); close(); toast('Regalo eliminato');
            }
          }}><Icon name="trash" /></button>
        )}
        onSubmit={async (form) => {
          const f = readForm(form);
          const now = Date.now();
          await save<Gift>({
            id: g?.id || uid(), kind: 'gift', createdAt: g?.createdAt || now, updatedAt: now,
            person: f.str('person'), item: f.str('what'), budget: f.str('budget'), asked: f.str('asked'), paid: f.str('paid'),
            notes: f.str('notes'), done: f.bool('taken')
          });
          close();
          toast(isNew ? 'Regalo salvato' : 'Modifiche salvate');
        }}
      >
        <Field label="Per chi" id="gf-person">
          <input id="gf-person" name="person" class="input" required list="gf-persons" defaultValue={g?.person || ''} placeholder="Mamma" autoComplete="off" data-autofocus={!focusPaid || undefined} />
          <datalist id="gf-persons">{persons.map((p) => <option key={p} value={p} />)}</datalist>
        </Field>
        <Field label="Cosa" id="gf-what">
          <input id="gf-what" name="what" class="input" required defaultValue={g?.item || ''} placeholder="Babbucce in pelle" autoComplete="off" />
        </Field>
        <div class="grid2" style={{ marginTop: '16px', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <Field label="Budget" id="gf-budget"><input id="gf-budget" name="budget" class="input" inputMode="decimal" defaultValue={g?.budget || ''} placeholder="DH" /></Field>
          <Field label="Chiesto" id="gf-asked"><input id="gf-asked" name="asked" class="input" inputMode="decimal" defaultValue={g?.asked || ''} placeholder="DH" /></Field>
          <Field label="Pagato" id="gf-paid"><input id="gf-paid" name="paid" class="input" inputMode="decimal" defaultValue={g?.paid || ''} placeholder="DH" data-autofocus={focusPaid || undefined} /></Field>
        </div>
        <p class="field-hint" style={{ marginTop: '6px' }}>Prezzi in dirham.</p>
        <Field label="Note" id="gf-notes">
          <textarea id="gf-notes" name="notes" class="textarea" rows={2} defaultValue={g?.notes || ''} placeholder="Taglia, colore, negozio…" />
        </Field>
        <div style={{ marginTop: '12px' }}><Check name="taken" label="Preso" checked={!!g?.done} /></div>
      </SheetForm>
    )
  });
}

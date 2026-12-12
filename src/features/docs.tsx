import { useEffect, useState } from 'preact/hooks';
import { DB } from '../db/db';
import { docs, remove, save, uid } from '../db/store';
import { DOC_CATS, type Doc, type DocCat } from '../db/types';
import { fmtSize } from '../lib/format';
import { isImage, isPdf, readAsArrayBuffer } from '../lib/files';
import { requestPersist } from '../lib/pwa';
import { Icon } from '../ui/Icon';
import { Field, SheetForm, readForm } from '../ui/fields';
import { confirmSheet, openSheet, toast } from '../ui/overlay';
import { openViewer } from './viewer';

const CAT_ORDER = Object.keys(DOC_CATS) as DocCat[];

export function DocsView() {
  const all = docs.value;
  const groups = CAT_ORDER.map((c) => ({ c, list: all.filter((d) => (d.cat || 'altro') === c).sort((a, b) => a.title.localeCompare(b.title, 'it')) })).filter((g) => g.list.length);
  return (
    <>
      <div class="page-head">
        <div>
          <h1 class="page-title">Documenti</h1>
          <p class="page-sub">{all.length ? 'Si aprono anche senza rete' : 'Biglietti e prenotazioni sempre a portata'}</p>
        </div>
        <button type="button" class="icon-btn is-filled" aria-label="Aggiungi un documento" onClick={() => editDoc()}><Icon name="plus" stroke={2} /></button>
      </div>
      {!all.length ? (
        <div class="empty">
          <h2>Carica il primo documento</h2>
          <p>Biglietti aerei, prenotazione del riad, assicurazione, una foto del passaporto. Restano sul telefono e si aprono anche offline.</p>
          <button type="button" class="btn btn-primary" onClick={() => editDoc()}>Carica un documento</button>
        </div>
      ) : groups.map((g) => (
        <section key={g.c}>
          <h2 class="section-title">{DOC_CATS[g.c]}</h2>
          <div class="doc-list">
            {g.list.map((d) => (
              <button key={d.id} type="button" class="doc-row" onClick={() => openViewer(d, () => editDoc(d))}>
                <Thumb d={d} />
                <span class="row-text">
                  <span class="row-title" style={{ display: 'block' }}>{d.title}</span>
                  <span class="row-meta" style={{ display: 'block' }}>{[typeLabel(d), d.size ? fmtSize(d.size) : '', d.notes].filter(Boolean).join(' · ')}</span>
                </span>
                <Icon name="chevron" size={20} class="muted" />
              </button>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

const typeLabel = (d: Doc) => isPdf(d.fileType, d.fileName) ? 'PDF' : isImage(d.fileType, d.fileName) ? 'Foto' : (d.fileName?.split('.').pop() || 'File').toUpperCase();

function Thumb({ d }: { d: Doc }) {
  const [url, setUrl] = useState<string | null>(null);
  const img = isImage(d.fileType, d.fileName);
  useEffect(() => {
    if (!img) return;
    let u: string | null = null, live = true;
    DB.getFile(d.id).then((f) => {
      if (!f || !live) return;
      u = URL.createObjectURL(new Blob([f.buf], { type: f.type }));
      setUrl(u);
    });
    return () => { live = false; if (u) URL.revokeObjectURL(u); };
  }, [d.id, d.updatedAt]);
  return (
    <span class="thumb" aria-hidden="true">
      {url ? <img src={url} alt="" /> : <Icon name={img ? 'image' : 'doc'} size={24} />}
      {!url && isPdf(d.fileType, d.fileName) && <span class="ext">PDF</span>}
    </span>
  );
}

export function editDoc(d?: Doc) {
  const isNew = !d;
  openSheet({
    title: isNew ? 'Nuovo documento' : 'Modifica documento',
    render: (close) => <DocForm d={d} close={close} />
  });
}

function DocForm({ d, close }: { d?: Doc; close: () => void }) {
  const isNew = !d;
  const [picked, setPicked] = useState<File | null>(null);
  const [title, setTitle] = useState(d?.title || '');
  return (
    <SheetForm
      submit={isNew ? 'Salva il documento' : 'Salva le modifiche'}
      extra={!isNew && (
        <button type="button" class="icon-btn is-outline" aria-label="Elimina il documento" onClick={async () => {
          if (await confirmSheet({ title: 'Eliminare il documento?', body: <p>“{d!.title}” e il suo file spariranno da questo telefono.</p>, confirm: 'Elimina', danger: true })) {
            await remove(d!.id); close(); toast('Documento eliminato');
          }
        }}><Icon name="trash" /></button>
      )}
      onSubmit={async (form) => {
        const f = readForm(form);
        if (isNew && !picked) { toast('Scegli prima un file.'); return; }
        const id = d?.id || uid();
        const now = Date.now();
        let fileMeta = { fileName: d?.fileName, fileType: d?.fileType, size: d?.size };
        if (picked) {
          try {
            const buf = await readAsArrayBuffer(picked);
            await DB.putFile(id, { name: picked.name, type: picked.type || 'application/octet-stream', buf });
            fileMeta = { fileName: picked.name, fileType: picked.type, size: picked.size };
          } catch {
            toast('Non riesco a salvare il file: lo spazio potrebbe essere finito. Libera spazio e riprova.');
            return;
          }
        }
        await save<Doc>({
          id, kind: 'doc', createdAt: d?.createdAt || now, updatedAt: now,
          title: f.str('title') || picked?.name || 'Documento', cat: (f.str('cat') as DocCat) || 'altro', notes: f.str('notes'), ...fileMeta
        });
        close();
        toast(isNew ? 'Documento salvato' : 'Modifiche salvate');
        requestPersist();
      }}
    >
      <Field label={isNew ? 'File' : 'Sostituisci il file'} id="dc-file" hint={picked ? `${picked.name} · ${fmtSize(picked.size)}` : isNew ? 'PDF, foto o qualsiasi altro file.' : `Attuale: ${d?.fileName || 'file salvato'}`}>
        <input id="dc-file" type="file" class="input" required={isNew}
          onChange={(e) => {
            const file = (e.target as HTMLInputElement).files?.[0] || null;
            setPicked(file);
            if (file && !title) setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim());
          }} />
      </Field>
      <Field label="Titolo" id="dc-title">
        <input id="dc-title" name="title" class="input" required value={title} onInput={(e) => setTitle((e.target as HTMLInputElement).value)} placeholder="Volo di andata" autoComplete="off" />
      </Field>
      <Field label="Tipo" id="dc-cat">
        <select id="dc-cat" name="cat" class="select">
          {CAT_ORDER.map((c) => <option key={c} value={c} selected={c === (d?.cat || 'volo')}>{DOC_CATS[c]}</option>)}
        </select>
      </Field>
      <Field label="Note" id="dc-notes">
        <textarea id="dc-notes" name="notes" class="textarea" rows={2} defaultValue={d?.notes || ''} placeholder="Codice prenotazione, orari…" />
      </Field>
    </SheetForm>
  );
}

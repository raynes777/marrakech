// Visualizzatore a tutto schermo: PDF con pdf.js incluso nell'app, immagini con zoom.
// Niente navigazione verso URL blob: su iOS la PWA resterebbe senza un modo per tornare indietro.
import { useEffect, useRef, useState } from 'preact/hooks';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { DB } from '../db/db';
import type { Doc, StoredFile } from '../db/types';
import { isImage, isPdf, shareOrDownload } from '../lib/files';
import { Icon } from '../ui/Icon';
import { openSheet, toast } from '../ui/overlay';

type PdfLib = typeof import('pdfjs-dist');
let pdfjs: Promise<PdfLib> | null = null;
function loadPdfjs(): Promise<PdfLib> {
  if (!pdfjs) {
    pdfjs = import('pdfjs-dist/legacy/build/pdf.mjs').then((lib) => {
      const l = lib as unknown as PdfLib;
      l.GlobalWorkerOptions.workerSrc = workerUrl;
      return l;
    });
    pdfjs.catch(() => { pdfjs = null; });
  }
  return pdfjs;
}

const ZOOMS = [1, 1.5, 2, 3, 4];
const MAX_PIXELS = 12_000_000; // limite prudente per i canvas su iOS

export function openViewer(doc: Doc, onEdit?: () => void) {
  openSheet({ variant: 'full', label: doc.title, render: (close) => <Viewer doc={doc} close={close} onEdit={onEdit} /> });
}

function Viewer({ doc, close, onEdit }: { doc: Doc; close: () => void; onEdit?: () => void }) {
  const [file, setFile] = useState<StoredFile | null | undefined>(undefined);
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(1);
  zoomRef.current = zoom;

  useEffect(() => { DB.getFile(doc.id).then((f) => setFile(f || null), () => setFile(null)); }, [doc.id]);

  const kind = file ? (isPdf(file.type, file.name) ? 'pdf' : isImage(file.type, file.name) ? 'image' : 'other') : null;

  // Cambio di zoom mantenendo fermo il punto al centro (o sotto le dita).
  const applyZoom = (next: number, cx?: number, cy?: number) => {
    const stage = stageRef.current;
    const z = Math.min(4, Math.max(1, Math.round(next * 100) / 100));
    if (!stage || z === zoomRef.current) return;
    const r = stage.getBoundingClientRect();
    const px = cx ?? r.width / 2, py = cy ?? r.height / 2;
    const ratio = z / zoomRef.current;
    const sx = (stage.scrollLeft + px) * ratio - px;
    const sy = (stage.scrollTop + py) * ratio - py;
    setZoom(z);
    requestAnimationFrame(() => { stage.scrollLeft = sx; stage.scrollTop = sy; });
  };

  // Pizzico con due dita: anteprima con transform, poi il contenuto si ridisegna alla nuova scala.
  useEffect(() => {
    const stage = stageRef.current, content = contentRef.current;
    if (!stage || !content) return;
    const pts = new Map<number, { x: number; y: number }>();
    let startDist = 0, scale = 1, center = { x: 0, y: 0 }, lastTap = 0;
    const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) {
        startDist = dist(); scale = 1;
        const [a, b] = [...pts.values()];
        const r = stage.getBoundingClientRect();
        center = { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top };
        content.style.transformOrigin = `${stage.scrollLeft + center.x}px ${stage.scrollTop + center.y}px`;
      } else if (pts.size === 1) {
        const now = Date.now();
        if (now - lastTap < 300) {
          const r = stage.getBoundingClientRect();
          applyZoom(zoomRef.current > 1 ? 1 : 2, e.clientX - r.left, e.clientY - r.top);
          lastTap = 0;
        } else lastTap = now;
      }
    };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && startDist > 0) {
        e.preventDefault();
        const target = Math.min(4, Math.max(1, zoomRef.current * (dist() / startDist)));
        scale = target / zoomRef.current;
        content.style.transform = `scale(${scale})`;
      }
    };
    const up = (e: PointerEvent) => {
      if (!pts.delete(e.pointerId)) return;
      if (pts.size < 2 && startDist > 0) {
        startDist = 0;
        content.style.transform = '';
        if (Math.abs(scale - 1) > 0.02) applyZoom(zoomRef.current * scale, center.x, center.y);
        scale = 1;
      }
    };
    // touch-action: con due dita il browser non deve zoomare la pagina intera
    const touchMove = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault(); };
    stage.addEventListener('pointerdown', down);
    stage.addEventListener('pointermove', move, { passive: false });
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('touchmove', touchMove, { passive: false });
    return () => {
      stage.removeEventListener('pointerdown', down);
      stage.removeEventListener('pointermove', move);
      stage.removeEventListener('pointerup', up);
      stage.removeEventListener('pointercancel', up);
      stage.removeEventListener('touchmove', touchMove);
    };
  }, [kind]);

  const share = async () => {
    if (!file) return;
    const r = await shareOrDownload(file.buf, file.name || doc.title, file.type, doc.title);
    if (r === 'downloaded') toast('File salvato nei download');
  };

  const stepZoom = (dir: 1 | -1) => {
    const z = zoomRef.current;
    const next = dir > 0 ? ZOOMS.find((v) => v > z + 0.01) ?? 4 : [...ZOOMS].reverse().find((v) => v < z - 0.01) ?? 1;
    applyZoom(next);
  };

  return (
    <div class="viewer">
      <div class="viewer-bar">
        <button type="button" class="icon-btn" aria-label="Chiudi" onClick={close}><Icon name="back" size={24} stroke={2} /></button>
        <p class="viewer-title">{doc.title}</p>
        {onEdit && <button type="button" class="icon-btn" aria-label="Modifica il documento" onClick={() => { close(); onEdit(); }}><Icon name="edit" /></button>}
        <button type="button" class="icon-btn" aria-label="Condividi o salva" onClick={share} disabled={!file}><Icon name="share" /></button>
      </div>
      <div class="viewer-stage" ref={stageRef}>
        <div class="viewer-content" ref={contentRef}>
          {file === undefined && <p class="viewer-msg">Apro il documentoâ€¦</p>}
          {file === null && (
            <div class="viewer-msg">
              <p>Il file non Ã¨ su questo telefono. Se l'hai ricevuto con un backup, ripristinalo da Altro, Backup.</p>
            </div>
          )}
          {error && <div class="viewer-msg"><p>{error}</p><button type="button" class="btn btn-taxi" onClick={share}>Condividi o salva</button></div>}
          {file && kind === 'pdf' && !error && <PdfPages file={file} zoom={zoom} stageRef={stageRef} onError={setError} />}
          {file && kind === 'image' && <ImageView file={file} zoom={zoom} stageRef={stageRef} alt={doc.title} />}
          {file && kind === 'other' && (
            <div class="viewer-msg">
              <Icon name="file" size={40} />
              <p>Questo tipo di file non si apre nell'app. Condividilo con un'app che sa aprirlo, oppure salvalo.</p>
              <button type="button" class="btn btn-taxi" onClick={share}><Icon name="share" />Condividi o salva</button>
            </div>
          )}
        </div>
      </div>
      {(kind === 'pdf' || kind === 'image') && !error && (
        <div class="viewer-foot">
          <button type="button" class="icon-btn" aria-label="Riduci" onClick={() => stepZoom(-1)} disabled={zoom <= 1}><Icon name="zoomOut" /></button>
          <span class="zoom-level" aria-live="polite">{Math.round(zoom * 100)}%</span>
          <button type="button" class="icon-btn" aria-label="Ingrandisci" onClick={() => stepZoom(1)} disabled={zoom >= 4}><Icon name="zoomIn" /></button>
        </div>
      )}
    </div>
  );
}

function useStageWidth(stageRef: { current: HTMLDivElement | null }) {
  const [w, setW] = useState(() => (stageRef.current?.clientWidth || window.innerWidth) - 24);
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth - 24));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return Math.max(200, w);
}

function ImageView({ file, zoom, stageRef, alt }: { file: StoredFile; zoom: number; stageRef: { current: HTMLDivElement | null }; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const width = useStageWidth(stageRef);
  useEffect(() => {
    const u = URL.createObjectURL(new Blob([file.buf], { type: file.type || 'image/jpeg' }));
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  if (!url) return null;
  return <img src={url} alt={alt} style={{ width: `${Math.round(width * zoom)}px`, height: 'auto' }} draggable={false} />;
}

function PdfPages({ file, zoom, stageRef, onError }: { file: StoredFile; zoom: number; stageRef: { current: HTMLDivElement | null }; onError: (m: string) => void }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [sizes, setSizes] = useState<Array<{ w: number; h: number }>>([]);
  const width = useStageWidth(stageRef);

  useEffect(() => {
    let cancelled = false;
    let doc: PDFDocumentProxy | null = null;
    let loading: { destroy(): Promise<void> } | null = null;
    (async () => {
      try {
        const lib = await loadPdfjs();
        const base = import.meta.env.BASE_URL;
        const task = lib.getDocument({
          data: new Uint8Array(file.buf.slice(0)),
          isEvalSupported: false,
          enableXfa: false,
          standardFontDataUrl: `${base}pdfjs/standard_fonts/`,
          wasmUrl: `${base}pdfjs/wasm/`
        } as Parameters<PdfLib['getDocument']>[0]);
        loading = task;
        doc = await task.promise;
        if (cancelled) { task.destroy(); return; }
        const s: Array<{ w: number; h: number }> = [];
        for (let i = 1; i <= doc.numPages; i++) {
          const v = (await doc.getPage(i)).getViewport({ scale: 1 });
          s.push({ w: v.width, h: v.height });
        }
        setSizes(s);
        setPdf(doc);
      } catch (e) {
        const msg = (e as Error)?.name === 'PasswordException'
          ? 'Il PDF Ã¨ protetto da password e non si apre qui. Condividilo con un\'app che chiede la password.'
          : 'Non riesco ad aprire questo PDF. Prova a condividerlo con un\'altra app.';
        if (!cancelled) onError(msg);
      }
    })();
    return () => { cancelled = true; void doc; loading?.destroy(); };
  }, [file]);

  if (!pdf) return <p class="viewer-msg">Apro il PDFâ€¦</p>;
  return (
    <>
      {sizes.map((s, i) => <PdfPage key={i} pdf={pdf} n={i + 1} cssWidth={Math.round(width * zoom)} ratio={s.h / s.w} baseWidth={s.w} />)}
    </>
  );
}

function PdfPage({ pdf, n, cssWidth, ratio, baseWidth }: { pdf: PDFDocumentProxy; n: number; cssWidth: number; ratio: number; baseWidth: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cssHeight = Math.round(cssWidth * ratio);
  useEffect(() => {
    let task: RenderTask | null = null;
    let cancelled = false;
    const t = setTimeout(async () => {
      const canvas = ref.current;
      if (!canvas) return;
      const page = await pdf.getPage(n);
      if (cancelled) return;
      let dpr = Math.min(window.devicePixelRatio || 1, 3);
      while (cssWidth * cssHeight * dpr * dpr > MAX_PIXELS && dpr > 1) dpr -= 0.25;
      const viewport = page.getViewport({ scale: (cssWidth / baseWidth) * dpr });
      const off = document.createElement('canvas');
      off.width = Math.floor(viewport.width);
      off.height = Math.floor(viewport.height);
      const ctx = off.getContext('2d');
      if (!ctx) return;
      task = page.render({ canvasContext: ctx, canvas: off, viewport } as Parameters<typeof page.render>[0]);
      try {
        await task.promise;
        if (cancelled) return;
        // Si copia sul canvas visibile solo a disegno finito: niente pagine bianche durante lo zoom.
        canvas.width = off.width;
        canvas.height = off.height;
        canvas.getContext('2d')?.drawImage(off, 0, 0);
      } catch { /* render annullato */ }
    }, n > 2 ? 60 * Math.min(n, 10) : 0);
    return () => { cancelled = true; clearTimeout(t); task?.cancel(); };
  }, [pdf, n, cssWidth]);
  return <canvas ref={ref} aria-label={`Pagina ${n}`} role="img" style={{ width: `${cssWidth}px`, height: `${cssHeight}px` }} />;
}

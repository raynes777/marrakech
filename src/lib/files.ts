// File: lettura come ArrayBuffer (più affidabile dei Blob su iOS), condivisione e download.
// Mai aprire un URL blob in navigazione: su iOS la PWA resta bloccata senza un pulsante per tornare.

export async function readAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === 'function') return file.arrayBuffer();
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as ArrayBuffer);
    r.onerror = () => rej(r.error);
    r.readAsArrayBuffer(file);
  });
}

export type ShareResult = 'shared' | 'downloaded' | 'cancelled';

/** Condivide un file con il menu del telefono; se non si può, lo scarica. */
export async function shareOrDownload(buf: ArrayBuffer | string, name: string, type: string, title?: string): Promise<ShareResult> {
  const file = new File([buf], name, { type: type || 'application/octet-stream' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: title || name });
      return 'shared';
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return 'cancelled';
    // altri errori: si prova col download
  }
  download(file, name);
  return 'downloaded';
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export const isPdf = (type?: string, name?: string) => type === 'application/pdf' || /\.pdf$/i.test(name || '');
export const isImage = (type?: string, name?: string) => /^image\//.test(type || '') || /\.(jpe?g|png|gif|webp|heic|heif)$/i.test(name || '');

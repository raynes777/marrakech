// Copia in public/pdfjs i file di pdf.js che servono offline:
// font standard (PDF senza font incorporati) e decoder wasm (immagini JPEG 2000, JBIG2, colori).
import { cpSync, mkdirSync, existsSync } from 'node:fs';

const src = 'node_modules/pdfjs-dist';
const out = 'public/pdfjs';
mkdirSync(`${out}/wasm`, { recursive: true });
cpSync(`${src}/standard_fonts`, `${out}/standard_fonts`, { recursive: true });
for (const f of ['openjpeg.wasm', 'jbig2.wasm', 'qcms_bg.wasm']) {
  if (existsSync(`${src}/wasm/${f}`)) cpSync(`${src}/wasm/${f}`, `${out}/wasm/${f}`);
}
console.log('pdf.js: font standard e wasm copiati in public/pdfjs');

// Genera le icone dell'app in public/icons a partire da un SVG.
// Il segno: un rombo zafferano (il "timbro" delle categorie) su fondo inchiostro.
import sharp from 'sharp';
import { writeFileSync, mkdirSync } from 'node:fs';

const INK = '#16211E';
const SAFFRON = '#F2B230';
const out = 'public/icons';
mkdirSync(out, { recursive: true });

const mark = (s, k = 1) => {
  const c = s / 2, d = s * 0.29 * k, i = s * 0.09 * k;
  return `<path d="M${c} ${c - d}L${c + d} ${c}L${c} ${c + d}L${c - d} ${c}Z" fill="${SAFFRON}"/>` +
    `<path d="M${c} ${c - i}L${c + i} ${c}L${c} ${c + i}L${c - i} ${c}Z" fill="${INK}"/>`;
};
const svg = (s, { radius = 0, k = 1 } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">` +
  `<rect width="${s}" height="${s}" rx="${radius}" fill="${INK}"/>${mark(s, k)}</svg>`;

const png = (s, opts, name) => sharp(Buffer.from(svg(s, opts))).png().toFile(`${out}/${name}`);

await png(192, { radius: 42 }, 'icon-192.png');
await png(512, { radius: 112 }, 'icon-512.png');
await png(512, { k: 0.82 }, 'maskable-512.png');
await png(180, {}, 'apple-touch-icon.png');
await png(64, { radius: 14 }, 'favicon-64.png');
writeFileSync(`${out}/favicon.svg`, svg(64, { radius: 14 }));
console.log('Icone generate in public/icons');

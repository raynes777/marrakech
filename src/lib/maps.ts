// Lettura dei link e dei testi condivisi da Google Maps.

export interface Coords { lat: number; lng: number }
export interface ParsedMaps { name?: string; address?: string; link?: string; coords?: Coords; shortLink?: boolean }

const valid = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);

const N = '(-?\\d{1,2}(?:\\.\\d+)?)';
const M = '(-?\\d{1,3}(?:\\.\\d+)?)';

/** Trova le coordinate in un testo, nell'ordine di affidabilità: !3d!4d (il punto esatto), @lat,lng, q= / query= / ll= / destination=, poi "lat, lng" libero. */
export function parseCoords(text: string): Coords | null {
  if (!text) return null;
  let t = text;
  try { t = decodeURIComponent(text); } catch { /* testo non codificato */ }
  const tries: RegExp[] = [
    new RegExp(`!3d${N}!4d${M}`),
    new RegExp(`@${N},${M}`),
    new RegExp(`[?&](?:q|query|ll|destination|center|sll)=${N},\\s*${M}`),
    new RegExp(`(?:^|[^\\d.-])${N}\\s*,\\s*${M}(?![\\d.])`)
  ];
  for (const re of tries) {
    const m = t.match(re);
    if (m) {
      const lat = parseFloat(m[1]), lng = parseFloat(m[2]);
      if (valid(lat, lng)) return { lat: round(lat), lng: round(lng) };
    }
  }
  return null;
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;

/** Ricava nome, link e coordinate dal testo incollato (link da solo o messaggio condiviso). */
export function parseMapsText(text: string): ParsedMaps {
  const out: ParsedMaps = {};
  const raw = String(text || '').trim();
  if (!raw) return out;
  const urlMatch = raw.match(/https?:\/\/[^\s<>"]+/);
  if (urlMatch) out.link = urlMatch[0].replace(/[),.;]+$/, '');
  out.coords = parseCoords(raw) || undefined;

  // Nome: prima riga che non è un link, altrimenti /place/Nome+Del+Posto/ nel link.
  const lines = raw.split(/\r?\n|\\n/).map((l) => l.replace(/\s*https?:\/\/\S+/, '').trim()).filter((l) => l && !parseOnlyCoords(l));
  if (lines[0]) out.name = lines[0];
  // Il testo condiviso da Maps a volte ha l'indirizzo sulla seconda riga: senza il paese, che è sempre lo stesso.
  if (lines[1] && lines[1].length < 140) out.address = lines[1].replace(/,\s*(Maroc|Marocco|Morocco|Marruecos|المغرب)\s*$/i, '').trim();
  if (!out.name && out.link) {
    const m = out.link.match(/\/place\/([^/@?]+)/);
    if (m) {
      try { out.name = decodeURIComponent(m[1].replace(/\+/g, ' ')).trim(); } catch { out.name = m[1].replace(/\+/g, ' '); }
    }
  }
  if (out.link && !out.coords && /(maps\.app\.goo\.gl|goo\.gl\/maps)/.test(out.link)) out.shortLink = true;
  return out;
}

const parseOnlyCoords = (l: string) => /^-?\d{1,2}(\.\d+)?\s*,\s*-?\d{1,3}(\.\d+)?$/.test(l);

export const mapsSearchUrl = (c: Coords) => `https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lng}`;
export const mapsQueryUrl = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

/** Link web sicuro: solo http e https; "instagram.com/x" diventa "https://instagram.com/x". Vuoto se non è un link. */
export function webUrl(raw?: string) {
  const s = (raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s.replace(/^\/+/, '')}`);
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.') ? u.href : '';
  } catch { return ''; }
}

const SITES: Record<string, string> = {
  'instagram.com': 'Instagram', 'instagr.am': 'Instagram', 'tiktok.com': 'TikTok', 'facebook.com': 'Facebook', 'fb.com': 'Facebook',
  'youtube.com': 'YouTube', 'youtu.be': 'YouTube', 'tripadvisor.com': 'Tripadvisor', 'tripadvisor.it': 'Tripadvisor', 'booking.com': 'Booking'
};
/** Etichetta corta per un link: "Instagram · @cafeclock", "TikTok", oppure il dominio senza www. */
export function webLabel(href: string) {
  const u = new URL(href);
  const host = u.hostname.replace(/^(www|m)\./, '');
  const site = SITES[host];
  if (!site) return host;
  const parts = u.pathname.split('/').filter(Boolean);
  if (site === 'Instagram' && parts.length === 1) return `Instagram · @${parts[0]}`;
  if (site === 'TikTok' && parts.length === 1 && parts[0].startsWith('@')) return `TikTok · ${parts[0]}`;
  return site;
}

export function placeMapsUrl(p: { link?: string; lat?: number | null; lng?: number | null; name?: string; address?: string }) {
  const link = webUrl(p.link);
  if (link) return link;
  if (p.lat != null && p.lng != null) return mapsSearchUrl({ lat: p.lat, lng: p.lng });
  const q = [p.name, p.address, 'Marrakech'].filter(Boolean).join(', ');
  return mapsQueryUrl(q);
}

export function walkUrl(p: { link?: string; lat?: number | null; lng?: number | null; name?: string; address?: string }) {
  // Un link di ricerca per nome è più preciso delle coordinate indicative.
  const byName = p.link?.match(/\/maps\/search\/\?api=1&query=([^&#]+)/)?.[1];
  const dest = byName ? byName : p.lat != null && p.lng != null ? `${p.lat},${p.lng}` : encodeURIComponent([p.name, p.address, 'Marrakech'].filter(Boolean).join(', '));
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=walking`;
}

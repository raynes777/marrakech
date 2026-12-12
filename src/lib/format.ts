export const pad = (n: number) => String(n).padStart(2, '0');
export const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => isoOf(new Date());
const at = (iso: string) => new Date(iso + 'T12:00:00');
export const addDays = (iso: string, n: number) => { const d = at(iso); d.setDate(d.getDate() + n); return isoOf(d); };
export const dayDiff = (a: string, b: string) => Math.round((at(a).getTime() - at(b).getTime()) / 864e5);

export const fmtDayLong = (iso: string) => {
  const s = at(iso).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
export const fmtWeekdayShort = (iso: string) => at(iso).toLocaleDateString('it-IT', { weekday: 'short' }).replace('.', '');
export const fmtDayNum = (iso: string) => String(at(iso).getDate());
export const fmtRange = (a: string, b: string, short = false) => {
  if (!a || !b) return '';
  const da = at(a), db = at(b);
  const m = (d: Date) => d.toLocaleDateString('it-IT', { month: short ? 'short' : 'long' }).replace('.', '');
  return da.getMonth() === db.getMonth() ? `${da.getDate()}–${db.getDate()} ${m(db)}` : `${da.getDate()} ${m(da)} – ${db.getDate()} ${m(db)}`;
};

/** Giorni del viaggio dalle date di partenza e ritorno (massimo 60). */
export function tripDays(start: string, end: string): string[] {
  if (!start || !end) return [];
  const n = dayDiff(end, start);
  if (n < 0 || n > 60) return [];
  return Array.from({ length: n + 1 }, (_, i) => addDays(start, i));
}

export const num = (v: unknown): number | null => {
  const n = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
export const fmtNum = (n: number | null | undefined, digits = 0) =>
  n == null ? '' : n.toLocaleString('it-IT', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
export const fmtSize = (b: number) =>
  b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toLocaleString('it-IT', { maximumFractionDigits: 1 })} MB`;

export function fmtDistance(m: number): { value: string; unit: string } {
  if (m < 15) return { value: 'qui', unit: '' };
  if (m < 1000) return { value: String(Math.round(m / 10) * 10), unit: 'm' };
  return { value: (m / 1000).toLocaleString('it-IT', { maximumFractionDigits: m < 10000 ? 1 : 0 }), unit: 'km' };
}

export const telHref = (n: string) => 'tel:' + String(n || '').replace(/[^\d+]/g, '');

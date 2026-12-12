import { signal, effect } from '@preact/signals';

export type Tab = 'places' | 'plan' | 'gifts' | 'docs' | 'more';
export type Sub = null | 'taxi' | 'sos' | 'pack' | 'trip' | 'data' | 'install';

const read = (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } };
const TABS: Tab[] = ['places', 'plan', 'gifts', 'docs', 'more'];

export const tab = signal<Tab>((TABS as string[]).includes(read('tab') || '') ? (read('tab') as Tab) : 'places');
export const sub = signal<Sub>((read('sub') as Sub) || null);

effect(() => {
  try { sessionStorage.setItem('tab', tab.value); sessionStorage.setItem('sub', sub.value || ''); } catch { /* ok */ }
});

export function go(t: Tab, s: Sub = null) {
  tab.value = t;
  sub.value = s;
  window.scrollTo({ top: 0 });
}

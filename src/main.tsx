import { render } from 'preact';
import './styles/fonts.css';
import './styles/app.css';
import { App } from './app';
import { load, ready } from './db/store';
import { registerSW } from './lib/pwa';
import { openImport } from './features/places';
import { go } from './state';
import { effect } from '@preact/signals';

registerSW();
render(<App />, document.getElementById('app')!);
load();

// Link di condivisione "#import=…": si apre l'importazione appena i dati sono pronti.
function handleImportHash() {
  const m = location.hash.match(/^#import=([A-Za-z0-9_-]+)/);
  if (!m) return;
  const code = m[1];
  history.replaceState(null, '', location.pathname + location.search);
  go('places');
  openImport(`MRK1.${code}`, true);
}
const stop = effect(() => {
  if (ready.value) {
    queueMicrotask(() => stop());
    handleImportHash();
  }
});
addEventListener('hashchange', () => { if (ready.value) handleImportHash(); });

import { useState } from 'preact/hooks';
import { loadError, ready, settings } from './db/store';
import { isIOS, isStandalone, online } from './lib/device';
import { fmtRange } from './lib/format';
import { applyUpdate, installEvent, promptInstall, updateAvailable, updating } from './lib/pwa';
import { go, sub, tab, type Tab } from './state';
import { Icon } from './ui/Icon';
import { SheetHost, ToastHost } from './ui/overlay';
import { DocsView } from './features/docs';
import { GiftsView } from './features/gifts';
import { MoreView } from './features/more';
import { PlacesView } from './features/places';
import { PlanView } from './features/plan';
import { openTaxiFromHeader } from './features/taxi';

const TABS: Array<{ id: Tab; label: string; icon: string }> = [
  { id: 'places', label: 'Posti', icon: 'pin' },
  { id: 'plan', label: 'Programma', icon: 'cal' },
  { id: 'gifts', label: 'Regali', icon: 'gift' },
  { id: 'docs', label: 'Documenti', icon: 'doc' },
  { id: 'more', label: 'Altro', icon: 'more' }
];

export function App() {
  if (loadError.value) {
    return (
      <main class="page" style={{ paddingTop: 'calc(var(--safe-t) + 40px)' }}>
        <div class="empty">
          <h3>I dati non si aprono</h3>
          <p>{loadError.value} Se sei in navigazione privata, aprila in una finestra normale e riprova.</p>
          <button type="button" class="btn btn-primary" onClick={() => location.reload()}>Riprova</button>
        </div>
      </main>
    );
  }
  if (!ready.value) return null;

  const s = settings.value;
  const dates = fmtRange(s.start, s.end);
  return (
    <>
      <div class="app">
        <header class="appbar">
          <p class="appbar-trip"><strong>{s.title || 'Marrakech'}</strong>{dates && <><span class="d-long"> · {dates}</span><span class="d-short"> · {fmtRange(s.start, s.end, true)}</span></>}</p>
          <button type="button" class="taxi-pill" onClick={openTaxiFromHeader}><Icon name="car" stroke={1.9} />Tassista</button>
        </header>
        {!online.value && (
          <p class="offline-pill" role="status"><Icon name="offline" size={18} />Sei offline: tutto funziona lo stesso</p>
        )}
        <main class="page" id="main">
          <UpdateBanner />
          <InstallBanner />
          {tab.value === 'places' && <PlacesView />}
          {tab.value === 'plan' && <PlanView />}
          {tab.value === 'gifts' && <GiftsView />}
          {tab.value === 'docs' && <DocsView />}
          {tab.value === 'more' && <MoreView />}
        </main>
      </div>
      <nav class="tabs" aria-label="Sezioni">
        <div class="tabs-inner">
          {TABS.map((t) => (
            <button key={t.id} type="button" class="tab" aria-current={tab.value === t.id ? 'page' : undefined}
              onClick={() => (tab.value === t.id && t.id === 'more' && sub.value ? go('more') : go(t.id))}>
              <Icon name={t.icon} size={24} />
              {t.label}
            </button>
          ))}
        </div>
      </nav>
      <SheetHost />
      <ToastHost />
    </>
  );
}

/** Resta finché non si aggiorna: chiudere e riaprire l'app su Android spesso non basta. */
function UpdateBanner() {
  if (!updateAvailable.value) return null;
  return (
    <div class="notice is-saffron update-banner" role="status">
      <Icon name="download" />
      <div class="grow">
        <strong>C'è una versione nuova dell'app</strong>
        <p>Aggiorna adesso: i tuoi dati restano dove sono.</p>
        <div class="notice-actions">
          <button type="button" class="btn btn-primary btn-small" disabled={updating.value} onClick={applyUpdate}>
            {updating.value ? 'Aggiorno…' : 'Aggiorna'}
          </button>
        </div>
      </div>
    </div>
  );
}

const DISMISS_KEY = 'install-dismissed';

function InstallBanner() {
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(DISMISS_KEY) === '1'; } catch { return false; } });
  if (hidden || isStandalone() || tab.value !== 'places') return null;
  const android = !!installEvent.value;
  if (!android && !isIOS) return null;
  const dismiss = () => { setHidden(true); try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* ok */ } };
  return (
    <div class="notice is-saffron">
      <Icon name="import" />
      <div class="grow">
        <strong>Installa l'app sul telefono</strong>
        {android ? (
          <p>Si apre dalla schermata Home e funziona anche in modalità aereo.</p>
        ) : (
          <p>In Safari tocca Condividi, poi “Aggiungi alla schermata Home”. I dati di Safari e quelli dell'app sono separati: inserisci i dati dopo l'installazione.</p>
        )}
        {android && (
          <div class="notice-actions">
            <button type="button" class="btn btn-primary btn-small" onClick={async () => { if (await promptInstall()) dismiss(); }}>Installa</button>
          </div>
        )}
      </div>
      <button type="button" class="icon-btn" aria-label="Chiudi l'avviso" onClick={dismiss}><Icon name="close" size={20} /></button>
    </div>
  );
}

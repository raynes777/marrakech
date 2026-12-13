// Aiuto quando la posizione è bloccata. Le app installate dal browser non compaiono
// nell'elenco delle app del telefono: il permesso sta nelle impostazioni del browser.
import { GeoError } from '../lib/geo';
import { isIOS } from '../lib/device';
import { openSheet } from '../ui/overlay';

const IPHONE = (
  <ol class="help-steps">
    <li>Apri <b>Impostazioni → Privacy e sicurezza → Localizzazione</b> e controlla che sia attiva.</li>
    <li>Nella stessa pagina scorri fino a <b>Siti web di Safari</b>, scegli <b>Mentre usi l’app</b> e attiva <b>Posizione esatta</b>.</li>
    <li>Torna in <b>Impostazioni</b>, apri <b>Safari</b> (su iOS 18 è dentro <b>App</b>) → <b>Posizione</b> e scegli <b>Chiedi</b> o <b>Consenti</b>.</li>
    <li>Chiudi l’app (scorri via dal multitasking), riaprila e riprova. Se il telefono chiede il permesso, tocca <b>Consenti</b>.</li>
  </ol>
);

const ANDROID = (
  <ol class="help-steps">
    <li>Apri la tendina in alto e controlla che <b>Posizione</b> sia attiva.</li>
    <li><b>Impostazioni → App → Chrome → Autorizzazioni → Posizione</b>: scegli <b>Consenti solo mentre l’app è in uso</b> e attiva <b>Usa posizione esatta</b>.</li>
    <li>Apri <b>Chrome</b> → <b>⋮ → Impostazioni → Impostazioni sito → Posizione</b>. Se <b>raynes777.github.io</b> è tra i bloccati, toccalo e scegli <b>Consenti</b>.</li>
    <li>Riapri l’app e riprova.</li>
  </ol>
);

export function openLocationHelp() {
  openSheet({
    title: 'Attiva la posizione',
    render: (close) => (
      <div class="sheet-body help">
        <p class="prose">Le app installate dal browser non compaiono nell’elenco delle app: il permesso si dà al browser.</p>
        <h3 class="help-h">{isIOS ? 'Su iPhone' : 'Su Android'}</h3>
        {isIOS ? IPHONE : ANDROID}
        <details class="help-other">
          <summary>{isIOS ? 'Su Android' : 'Su iPhone'}</summary>
          {isIOS ? ANDROID : IPHONE}
        </details>
        <button type="button" class="btn btn-primary btn-block" style={{ marginTop: '16px' }} onClick={close}>Ho capito</button>
      </div>
    )
  });
}

/** Per i chiamanti: apre l'aiuto se la posizione è bloccata. Dice se l'ha aperto. */
export function helpIfDenied(e: unknown) {
  if (e instanceof GeoError && e.denied) { openLocationHelp(); return true; }
  return false;
}

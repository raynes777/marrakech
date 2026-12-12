# Marrakech, l'app del viaggio

App web installabile (PWA) che funziona offline. Tutti i dati restano nel telefono: nessun server, nessun account.

## Cosa contiene

- **Posti**: incolla un link di Google Maps o salva la posizione in cui ti trovi. Per ogni posto ci sono i pulsanti Maps, Percorso e Tassista, il filtro per categoria e l'ordine per distanza. Puoi condividere i posti con un link o un codice.
- **Programma**: le giornate del viaggio con orari e posti collegati.
- **Regali**: per chi, cosa, budget, prezzo chiesto e pagato in dirham, totali.
- **Documenti**: PDF e foto salvati sul telefono, consultabili anche offline.
- **Altro**: schermata per il tassista (in arabo e francese), emergenze, bagagli, backup.

## Pubblicarla (gratis)

Serve un hosting HTTPS statico. Carica il **contenuto** della cartella, non la cartella stessa: `index.html` deve stare nella radice.

**Netlify Drop**: vai su app.netlify.com/drop e trascina la cartella. Ti dà subito un indirizzo `https://…netlify.app`. Crea un account gratuito, così il sito non scade.

**GitHub Pages**:
1. Crea un repository pubblico, ad esempio `marrakech`.
2. Carica tutti i file con "Add file", poi "Upload files".
3. Vai in Settings, Pages, scegli Source "Deploy from a branch", branch `main` e cartella `/ (root)`.
4. Dopo un minuto l'app è su `https://TUONOME.github.io/marrakech/`.

Lascia il sito online anche durante il viaggio.

## Installarla

- **iPhone**: apri l'indirizzo in Safari, tocca Condividi e poi "Aggiungi alla schermata Home". Inserisci i dati **dall'app installata**: su iPhone i dati di Safari e quelli dell'app sono separati.
- **Android**: apri l'indirizzo in Chrome e tocca "Installa" (oppure usa il menu e scegli "Installa app").

Aprila una volta con la connessione: da quel momento funziona anche offline. Prima di partire fai un backup da Altro.

## Condividere i posti

In Posti tocca Condividi (tutti i posti) o l'icona di condivisione su un singolo posto. L'altra persona deve avere installato la stessa app, dallo stesso indirizzo.
- Su Android basta aprire il link.
- Su iPhone deve copiare il codice `MRK1…` e incollarlo in Posti, Importa.

Se un posto c'è già, viene aggiornato invece che duplicato.

## Aggiornare l'app

Se modifichi i file, cambia `VERSION` in `sw.js` e ricaricali. All'apertura successiva l'app mostrerà "Aggiorna".

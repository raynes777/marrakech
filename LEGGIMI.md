# Marrakech: il nostro viaggio

App per il viaggio a Marrakech. Funziona senza rete, non ha account e i dati restano sul telefono. L'unica eccezione è "Sono qui": per proporre i posti dei dintorni manda la posizione a OpenStreetMap (vedi sotto).

Indirizzo: https://raynes777.github.io/marrakech/

## Installare l'app

**iPhone.** Apri l'indirizzo in Safari, tocca Condividi, poi "Aggiungi alla schermata Home". Safari e l'app installata hanno dati separati: installa subito e usa solo l'app.

**Android.** Apri l'indirizzo in Chrome e tocca Installa (oppure menu ⋮, "Installa app").

Apri l'app una volta con la rete: da quel momento funziona anche in modalità aereo.

## Passarsi i posti

1. In Posti tocca ⋯, poi "Condividi tutti".
2. Manda il link o il codice (inizia con `MRK1.`) su WhatsApp o per messaggio.
3. Chi lo riceve apre il link. Se ha l'app installata su iPhone, copia il codice e in Posti tocca ⋯, poi Importa.

I posti già presenti non si duplicano: vince la versione modificata più di recente.

## Sono qui

In Programma tocca "Sono qui": l'app trova la posizione e propone le attività di oggi, i tuoi posti vicini e, con la rete, i posti dei dintorni da OpenStreetMap. Scegline uno o scrivi a mano dove sei. Le tappe compaiono nel giorno, sotto "Dove siamo stati"; toccane una per correggere nome e ora o per eliminarla.

L'app non registra la posizione da sola durante il giorno: salva solo quando tocchi il pulsante. Per i dintorni manda la posizione a Photon (Komoot) e, se non risponde, a Overpass: sono servizi pubblici di OpenStreetMap, senza account.

## Backup

In Altro, Backup e dati, tocca "Salva un backup". Il file contiene tutto, documenti compresi: salvalo su Drive o iCloud. Per recuperare i dati tocca "Ripristina da un backup" e scegli il file.

## Pubblicare un aggiornamento

1. Lavora su un ramo, poi unisci in `main`.
2. L'azione "Pubblica su GitHub Pages" compila e pubblica da sola.
3. Alla prossima apertura l'app mostra "Nuova versione pronta": tocca Aggiorna.

Per provare in locale servono Node 22 o più recente:

```
npm install
npm run dev       # sviluppo
npm run build     # versione da pubblicare, in dist/
npm run preview   # prova la versione compilata
```

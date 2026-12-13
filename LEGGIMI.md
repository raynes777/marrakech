# Marrakech: il nostro viaggio

App per il viaggio a Marrakech. Funziona senza rete, non ha account e i dati restano sul telefono. L'unica eccezione è "Sono qui" fuori da Marrakech e Agafay: per proporre i posti dei dintorni manda la posizione a OpenStreetMap (vedi sotto).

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

## Posizione e indirizzi in automatico

Incolla in "Nuovo posto" quello che condivide Google Maps: l'app prende il nome e trova da sola la posizione (prima nella copia OpenStreetMap sul telefono, anche senza rete, poi online), la categoria e gli indirizzi in francese e in arabo. Il link breve di Maps (maps.app.goo.gl) non contiene la posizione e un'app senza server non può aprirlo: se incolli solo quello, scrivi il nome e tocca "Trova posizione e indirizzi". Riempie solo i campi vuoti; controlla sempre che il posto trovato sia quello giusto.

Se il posto non è su OpenStreetMap (succede con i posti nuovi o da Instagram), l'app lo dice e offre "Cerca in Google Maps": lì, nella scheda del posto, c'è il Plus Code (tipo "CVR2+J9 Agafay"). Copialo e incollalo nel riquadro in alto, o nel campo Coordinate: contiene la posizione esatta, si legge anche senza rete.

Per i posti già salvati: Posti → ⋯ → Completa posizioni e indirizzi. Per cercarli, il nome del posto e le coordinate vanno a Photon e Nominatim, servizi pubblici di OpenStreetMap senza account.

## Sono qui

In Posti tocca "Sono qui": l'app trova la posizione e propone i posti qui intorno, con la categoria già scelta. Tocca quello giusto, o scrivi il nome, e salva: il posto finisce tra i tuoi, con le coordinate. Quelli che hai già salvati lì vicino non vengono riproposti.

L'app non registra la posizione da sola: la legge solo quando tocchi il pulsante.

I posti di Marrakech con Palmeraie, Agafay e Lalla Takerkoust, e di Essaouira con la costa fino a Sidi Kaouki, sono già salvati nell'app (circa 4.150, copia di OpenStreetMap del 13 dicembre 2026): lì la ricerca è immediata e funziona senza rete, e la posizione non esce dal telefono. Fuori da quella zona, con la rete, l'app chiede i posti a Photon (Komoot) o a Overpass, servizi pubblici di OpenStreetMap senza account. Per rifare la copia: `npm run pois`, poi pubblica.

## Mappa

In Posti, il pulsante Mappa mostra tutti i posti salvati su una mappa di Marrakech, Agafay ed Essaouira, con la strada in mezzo meno dettagliata. La prima volta si scarica una volta sola (circa 11 MB, meglio col Wi-Fi); poi funziona senza rete. I pulsanti Marrakech ed Essaouira in alto portano subito alla città. Le linee tratteggiate collegano i posti vicini con il tempo a piedi stimato (linea d'aria più un terzo, a passo tranquillo): è un'indicazione, non il percorso. Il pulsante con l'omino le nasconde. Tocca un punto per aprire la scheda del posto. I posti senza coordinate non compaiono: basta aggiungerle dal posto.

La mappa viene da OpenStreetMap tramite Protomaps (copia del 13 dicembre 2026). Per rifarla: `npm run map`, poi pubblica. Per toglierla dal telefono: Altro → Backup e dati → Togli la mappa.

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

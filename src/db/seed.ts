// Dati iniziali. I numeri di emergenza sono stati verificati il 12 dicembre 2026 su:
// - viaggiaresicuri.it, scheda Marocco (numeri locali, Ambasciata, Unità di Crisi)
// - conscasablanca.esteri.it, pagine Contatti e Numeri di emergenza
// - ambrabat.esteri.it, pagina Numeri di emergenza
export const SOS_VERIFIED_ON = '12 dicembre 2026';

export const SEED_SOS: Array<{ label: string; number: string; notes: string }> = [
  { label: 'Emergenze', number: '112', notes: 'Da cellulare. Risponde la polizia.' },
  { label: 'Polizia', number: '19', notes: 'Da telefono fisso. Da cellulare usa il 112.' },
  { label: 'Ambulanza e vigili del fuoco', number: '15', notes: '' },
  { label: 'Gendarmeria reale', number: '177', notes: 'Fuori dalle città e sulle strade.' },
  { label: 'Soccorso stradale in autostrada', number: '5050', notes: '' },
  { label: 'Consolato Generale d’Italia a Casablanca', number: '+212 522 437070', notes: 'Competente anche per Marrakech. 21 Avenue Hassan Souktani, Casablanca. Riceve su appuntamento, lun–gio 9–13.' },
  { label: 'Consolato a Casablanca: emergenze', number: '+212 661 217332', notes: 'Fuori dall’orario d’ufficio, solo per cittadini italiani. Vale per tutto il Marocco tranne l’area di Rabat.' },
  { label: 'Ambasciata d’Italia a Rabat', number: '+212 537 219730', notes: '2 Zankat Idriss Al Azhar, Rabat. Reperibilità solo per l’area di Rabat: +212 661 221324.' },
  { label: 'Unità di Crisi della Farnesina', number: '+39 06 36225', notes: 'Attiva 24 ore su 24.' },
  { label: 'Assicurazione di viaggio', number: '', notes: 'Aggiungi il numero di assistenza e il numero di polizza.' },
  { label: 'Blocco carte', number: '', notes: 'Trovi il numero sul retro della carta o nell’app della banca.' }
];

export const SEED_PACK: string[] = [
  'Passaporto valido',
  'Carte di pagamento e un po’ di contanti in euro',
  'Giacca o piumino leggero per la sera',
  'Maglione o pile',
  'Scarpe comode e chiuse per la medina',
  'Sciarpa o foulard',
  'Occhiali da sole e crema solare',
  'Farmaci personali e fermenti lattici',
  'Salviette e gel igienizzante',
  'Power bank e cavi',
  'Adattatore se hai spine italiane a tre poli in linea (le prese sono di tipo C ed E)',
  'Borsa ripiegabile per gli acquisti',
  'Spazio libero in valigia per i souvenir'
];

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

// Posti noti della medina e dintorni. Le coordinate sono indicative (servono per "Vicino a me");
// il tasto Maps cerca il posto per nome, quindi porta sempre al punto giusto.
// Il nome in arabo va nel campo per il tassista.
export const SEED_PLACES: Array<{ slug: string; name: string; cat: 'vedere' | 'mangiare' | 'shopping'; lat: number; lng: number; address?: string; addressAr: string; notes?: string }> = [
  { slug: 'jemaa-el-fna', name: 'Piazza Jemaa el-Fna', cat: 'vedere', lat: 31.62584, lng: -7.98916, address: 'Médina', addressAr: 'ساحة جامع الفنا', notes: 'Dal tramonto si riempie di bancarelle di cibo e musicisti.' },
  { slug: 'koutoubia', name: 'Moschea Koutoubia', cat: 'vedere', lat: 31.62376, lng: -7.99355, address: 'Médina', addressAr: 'جامع الكتبية', notes: 'I non musulmani non possono entrare: si vede da fuori e dai giardini accanto.' },
  { slug: 'majorelle', name: 'Jardin Majorelle', cat: 'vedere', lat: 31.64147, lng: -8.00291, address: 'Rue Yves Saint Laurent, Guéliz', addressAr: 'حديقة ماجوريل', notes: 'Compra il biglietto online prima di andare.' },
  { slug: 'museo-ysl', name: 'Museo Yves Saint Laurent', cat: 'vedere', lat: 31.64166, lng: -8.00365, address: 'Rue Yves Saint Laurent, Guéliz', addressAr: 'متحف إيف سان لوران', notes: 'Accanto al Jardin Majorelle.' },
  { slug: 'bahia', name: 'Palazzo della Bahia', cat: 'vedere', lat: 31.62165, lng: -7.98307, address: 'Rue Riad Zitoun el Jdid, Médina', addressAr: 'قصر الباهية' },
  { slug: 'el-badi', name: 'Palazzo El Badi', cat: 'vedere', lat: 31.61847, lng: -7.98587, address: 'Kasbah', addressAr: 'قصر البديع' },
  { slug: 'tombe-saadiane', name: 'Tombe saadiane', cat: 'vedere', lat: 31.61716, lng: -7.98868, address: 'Kasbah', addressAr: 'قبور السعديين', notes: 'Vai presto: per la sala principale si fa la fila.' },
  { slug: 'ben-youssef', name: 'Medersa Ben Youssef', cat: 'vedere', lat: 31.63176, lng: -7.98626, address: 'Médina', addressAr: 'مدرسة ابن يوسف' },
  { slug: 'jardin-secret', name: 'Le Jardin Secret', cat: 'vedere', lat: 31.63047, lng: -7.98938, address: 'Rue Mouassine, Médina', addressAr: 'الحديقة السرية' },
  { slug: 'menara', name: 'Giardini della Menara', cat: 'vedere', lat: 31.61365, lng: -8.02152, addressAr: 'حدائق المنارة', notes: 'Fuori dalla medina: serve un taxi.' },
  { slug: 'souk-semmarine', name: 'Souk Semmarine', cat: 'shopping', lat: 31.62855, lng: -7.98778, address: 'Médina, a nord di Jemaa el-Fna', addressAr: 'سوق السمارين', notes: 'La via principale dei souk.' },
  { slug: 'souk-tintori', name: 'Souk dei tintori', cat: 'shopping', lat: 31.6302, lng: -7.9894, address: 'Médina', addressAr: 'سوق الصباغين' },
  { slug: 'ensemble-artisanal', name: 'Ensemble Artisanal', cat: 'shopping', lat: 31.6265, lng: -7.9978, address: 'Avenue Mohammed V', addressAr: 'المجمع الحرفي', notes: 'Prezzi fissi: utile per capire quanto vale un oggetto prima di contrattare nei souk.' },
  { slug: 'cafe-des-epices', name: 'Café des Épices', cat: 'mangiare', lat: 31.62964, lng: -7.98667, address: 'Rahba Lakdima, Médina', addressAr: 'الرحبة القديمة', notes: 'Terrazza sulla piazza delle spezie.' }
];

// Il nostro riad. Dati da Instagram del riad e fonti locali in arabo (12 dicembre 2026):
// civico, via e telefono vanno confermati con il riad. Nessun punto di riferimento: il Café Clock
// (224 Derb Chtouka) è nella parte ovest della Kasbah, circa 500 m dalle coordinate del riad.
export const SEED_RIAD = {
  name: 'Riad Alice Terrace & Spa',
  address: '34 Derb Chtouka, Berrima, Kasbah, Marrakech',
  addressAr: 'رياض أليس، 34 درب شتوكة، بريمة، القصبة، مراكش',
  phone: '+212 6 10 14 03 13',
  lat: 31.617335,
  lng: -7.982847,
  link: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Riad Alice Terrace & Spa, Rue de Berrima, Marrakech'),
  placeNotes: 'Indirizzo e telefono da confermare con il riad: chiedi anche dove farvi lasciare dal taxi. Check-in 14:00–23:30, reception 24 ore.',
  taxiNotes: 'Appelez le riad, s\'il vous plaît : ils vous indiqueront où nous déposer.'
};

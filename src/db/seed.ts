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

// Lista bagagli per uno zaino da 40×28×20 cm a testa (circa 22 litri), dicembre.
// `from`: indice della voce nella prima lista (seed-pack-N), che viene convertita mantenendo la spunta.
export const PACK_GROUPS: Array<{ id: string; label: string; note?: string }> = [
  { id: 'addosso', label: 'Addosso in aereo', note: 'Le cose più ingombranti: nello zaino non entrano.' },
  { id: 'zaino', label: 'Nello zaino' },
  { id: 'liquidi', label: 'Liquidi', note: 'Massimo 100 ml a flacone, tutti in una busta trasparente da 1 litro.' },
  { id: 'salute', label: 'Salute', note: 'Compresse e bustine occupano meno dei flaconi. Sui farmaci chiedi al medico o al farmacista.' },
  { id: 'documenti', label: 'Documenti, soldi e telefono' },
  { id: 'sapere', label: 'Da sapere' }
];

export const SEED_PACK: Array<{ slug: string; group: string; text: string; from?: number }> = [
  { slug: 'piumino', group: 'addosso', text: 'Piumino o giacca calda per la sera', from: 2 },
  { slug: 'pile', group: 'addosso', text: 'Maglione o pile', from: 3 },
  { slug: 'scarpe', group: 'addosso', text: 'Scarpe comode e chiuse per la medina', from: 4 },
  { slug: 'sciarpa', group: 'addosso', text: 'Sciarpa o foulard', from: 5 },

  { slug: 'cambi', group: 'zaino', text: '3–4 cambi: il resto si lava al riad' },
  { slug: 'termico', group: 'zaino', text: 'Strato termico (maglia e leggings) e calze pesanti per la notte' },
  { slug: 'berretto', group: 'zaino', text: 'Berretto e guanti leggeri per la notte ad Agafay' },
  { slug: 'costume', group: 'zaino', text: 'Costume e infradito per hammam e spa' },
  { slug: 'occhiali', group: 'zaino', text: 'Occhiali da sole', from: 6 },
  { slug: 'powerbank', group: 'zaino', text: 'Power bank e cavi', from: 9 },
  { slug: 'adattatore', group: 'zaino', text: 'Adattatore se hai spine italiane a tre poli in linea (le prese sono di tipo C ed E)', from: 10 },
  { slug: 'tappi', group: 'zaino', text: 'Tappi per le orecchie: la preghiera dell’alba si sente bene' },
  { slug: 'fazzoletti', group: 'zaino', text: 'Fazzoletti di carta: nei bagni spesso la carta manca' },
  { slug: 'borsa', group: 'zaino', text: 'Borsa ripiegabile per acquisti e souvenir', from: 11 },

  { slug: 'busta', group: 'liquidi', text: 'Busta trasparente da 1 litro' },
  { slug: 'crema', group: 'liquidi', text: 'Crema solare da viaggio' },
  { slug: 'idratante', group: 'liquidi', text: 'Burrocacao e crema idratante: l’aria è secca' },
  { slug: 'gel', group: 'liquidi', text: 'Salviette e gel igienizzante', from: 8 },

  { slug: 'farmaci', group: 'salute', text: 'Farmaci personali, con la ricetta', from: 7 },
  { slug: 'fermenti', group: 'salute', text: 'Fermenti lattici' },
  { slug: 'antidiarroico', group: 'salute', text: 'Antidiarroico e sali reidratanti in bustine' },
  { slug: 'antidolorifico', group: 'salute', text: 'Antidolorifico e antifebbre' },
  { slug: 'antistaminico', group: 'salute', text: 'Antistaminico' },
  { slug: 'cerotti', group: 'salute', text: 'Cerotti, disinfettante e cerotti per vesciche' },
  { slug: 'malauto', group: 'salute', text: 'Contro il mal d’auto, per le strade verso Agafay' },

  { slug: 'passaporto', group: 'documenti', text: 'Passaporto valido almeno 6 mesi dall’arrivo, con una pagina libera', from: 0 },
  { slug: 'carte', group: 'documenti', text: 'Carte di pagamento e contanti in euro, banconote integre', from: 1 },
  { slug: 'assicurazione', group: 'documenti', text: 'Assicurazione sanitaria di viaggio: la tessera sanitaria europea qui non vale' },
  { slug: 'esim', group: 'documenti', text: 'eSIM o SIM marocchina: il Marocco è fuori dal roaming UE' },
  { slug: 'mappe', group: 'documenti', text: 'Mappe offline di Marrakech scaricate in Google Maps' },

  { slug: 'dirham', group: 'sapere', text: 'I dirham si cambiano o si prelevano all’arrivo, non in Italia' },
  { slug: 'ritorno', group: 'sapere', text: 'Souvenir ingombranti: prenota online un bagaglio per il ritorno' },
  { slug: 'drone', group: 'sapere', text: 'Niente drone: senza autorizzazione la dogana lo trattiene fino alla partenza' }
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
  placeNotes: 'Check-in 14:00–23:30, reception 24 ore.',
  taxiNotes: ''
};

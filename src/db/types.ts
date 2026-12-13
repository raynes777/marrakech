// Modello dati. Compatibile con la v1: stesso database e stessi campi.
export type Kind = 'place' | 'plan' | 'gift' | 'doc' | 'taxi' | 'sos' | 'pack' | 'visit';

export interface Base {
  id: string;
  kind: Kind;
  createdAt: number;
  updatedAt: number;
}

export type CatId = 'vedere' | 'mangiare' | 'shopping' | 'dormire' | 'altro';
export const CATS: Record<CatId, { label: string; color: string }> = {
  vedere: { label: 'Da vedere', color: 'var(--majorelle)' },
  mangiare: { label: 'Mangiare e bere', color: 'var(--senape)' },
  shopping: { label: 'Shopping', color: 'var(--melograno)' },
  dormire: { label: 'Dormire', color: 'var(--zellige)' },
  altro: { label: 'Altro', color: 'var(--grigio)' }
};
export const CAT_IDS = Object.keys(CATS) as CatId[];

export interface Place extends Base {
  kind: 'place';
  name: string;
  cat: CatId;
  link?: string;
  /** Sito del posto, profilo o post Instagram in cui l'avete trovato. */
  web?: string;
  lat?: number | null;
  lng?: number | null;
  address?: string;
  addressAr?: string;
  notes?: string;
  visited?: boolean;
  fav?: boolean; // preferito (cuore); resta solo su questo telefono, non si condivide
}

export interface Plan extends Base {
  kind: 'plan';
  title: string;
  date?: string; // YYYY-MM-DD, vuota = da organizzare
  time?: string; // HH:MM
  end?: string; // HH:MM, facoltativa; prima dell'inizio = finisce dopo mezzanotte
  placeId?: string;
  docIds?: string[]; // documenti collegati (biglietti, prenotazioni)
  web?: string; // link facoltativo: biglietti online, sito, post Instagram
  phone?: string; // telefono facoltativo: chiamata e chat WhatsApp
  notes?: string;
  done?: boolean;
}

export interface Gift extends Base {
  kind: 'gift';
  person: string;
  item: string; // cosa (nel form il campo si chiama "what")
  budget?: string;
  asked?: string;
  paid?: string;
  notes?: string;
  done?: boolean;
}

export type DocCat = 'volo' | 'hotel' | 'identita' | 'assicurazione' | 'attivita' | 'altro';
export const DOC_CATS: Record<DocCat, string> = {
  volo: 'Voli',
  hotel: 'Hotel e riad',
  identita: 'Documenti personali',
  assicurazione: 'Assicurazione',
  attivita: 'Attività',
  altro: 'Altro'
};

export interface Doc extends Base {
  kind: 'doc';
  title: string;
  cat: DocCat;
  notes?: string;
  fileName?: string;
  fileType?: string;
  size?: number;
}

export interface Taxi extends Base {
  kind: 'taxi';
  label: string;
  name: string;
  address?: string;
  addressAr?: string;
  phone?: string;
  notes?: string; // indicazioni
  link?: string;
  primary?: boolean;
}

export interface Sos extends Base {
  kind: 'sos';
  label: string;
  number: string;
  notes?: string;
  order?: number;
}

export interface Pack extends Base {
  kind: 'pack';
  text: string;
  done?: boolean;
  order?: number;
  group?: string; // sezione della lista (PACK_GROUPS); vuota = voce aggiunta a mano
}

/** Diario: dove siamo stati e quando, salvato col pulsante "Sono qui". */
export interface Visit extends Base {
  kind: 'visit';
  at: number; // quando (ms)
  name: string;
  lat?: number | null;
  lng?: number | null;
  acc?: number; // precisione del GPS in metri
  source?: 'plan' | 'place' | 'osm' | 'manual';
  refId?: string; // attività, posto o elemento OpenStreetMap (es. osm:node/123)
  what?: string; // tipo di posto (Caffè, Museo…)
  notes?: string;
}

export type AnyRecord = Place | Plan | Gift | Doc | Taxi | Sos | Pack | Visit;

export interface StoredFile {
  name: string;
  type: string;
  buf: ArrayBuffer;
}

export interface Settings {
  title: string;
  start: string;
  end: string;
  rate: string; // dirham per 1 euro
  seeded?: boolean;
  seedV?: number; // versione dei dati iniziali già aggiunti
  persisted?: boolean;
}

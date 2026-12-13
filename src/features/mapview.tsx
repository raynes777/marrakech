// Vista mappa dei posti. Si carica solo quando l'utente la apre (MapLibre pesa), e disegna
// la mappa offline di public/map/ con i posti salvati sopra, colorati per categoria.
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { layers, namedFlavor } from '@protomaps/basemaps';
import { useEffect, useRef, useState } from 'preact/hooks';
import { CATS, type Place } from '../db/types';
import { downloadMap, loadMap, mapProtocol, mapReady, type MapPlace } from '../lib/mapdata';
import { online } from '../lib/device';
import { distance } from '../lib/geo';
import { requestPersist } from '../lib/pwa';
import { Icon } from '../ui/Icon';
import { toast } from '../ui/overlay';
import { FavButton, PlaceDetail } from './places';

maplibregl.setWorkerUrl(workerUrl);
maplibregl.addProtocol('mrkmap', mapProtocol);

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const cssColor = (v: string) => {
  const m = v.match(/var\((--[^)]+)\)/);
  return m ? getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() || '#5C6662' : v;
};
const hasCoords = (p: Place) => p.lat != null && p.lng != null && Number.isFinite(p.lat) && Number.isFinite(p.lng);

export function PlacesMap({ list }: { list: Place[] }) {
  const [state, setState] = useState<'checking' | 'missing' | 'old' | 'ready'>('checking');
  useEffect(() => { mapReady().then(setState); }, []);
  if (state === 'checking') return <p class="map-status" role="status">Apro la mappa…</p>;
  if (state !== 'ready') return <MapDownload again={state === 'old'} onDone={() => setState('ready')} />;
  return <MapCanvas list={list} />;
}

function MapDownload({ again, onDone }: { again: boolean; onDone: () => void }) {
  const [progress, setProgress] = useState<number | null>(null);
  const start = async () => {
    setProgress(0);
    try {
      await downloadMap(setProgress);
      requestPersist();
      toast('Mappa scaricata: ora funziona anche senza rete');
      onDone();
    } catch {
      setProgress(null);
      toast(online.value ? 'Download non riuscito. Riprova.' : 'Serve la rete per scaricare la mappa.');
    }
  };
  return (
    <div class="empty map-get">
      <h2>{again ? 'Scarica la mappa nuova' : 'Scarica la mappa'}</h2>
      <p>{again ? 'Ora c’è anche Essaouira. ' : ''}Marrakech, Agafay ed Essaouira, con la strada in mezzo, da OpenStreetMap. Si scarica una volta, circa 11 MB, poi funziona anche in modalità aereo.</p>
      {progress == null ? (
        <button type="button" class="btn btn-primary" disabled={!online.value} onClick={start}><Icon name="download" />Scarica la mappa</button>
      ) : (
        <div class="map-progress" role="progressbar" aria-label="Download della mappa" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <span style={{ transform: `scaleX(${progress})` }} />
          <p>Scarico… {Math.round(progress * 100)}%</p>
        </div>
      )}
      {!online.value && progress == null && <p class="muted">Sei offline: collegati per scaricarla.</p>}
    </div>
  );
}

function MapCanvas({ list }: { list: Place[] }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [jumps, setJumps] = useState<MapPlace[]>([]);
  const [walk, setWalk] = useState(() => { try { return localStorage.getItem('map-walk') !== '0'; } catch { return true; } });
  const walkRef = useRef(walk);
  walkRef.current = walk;
  const shown = list.filter(hasCoords);
  const fitKey = shown.map((p) => p.id).sort().join(',');
  const listRef = useRef(shown);
  listRef.current = shown;

  // Altezza: dalla posizione della mappa fino alla barra delle sezioni.
  useEffect(() => {
    const fit = () => {
      const el = wrapRef.current;
      if (!el) return;
      const tabs = document.querySelector<HTMLElement>('.tabs')?.offsetHeight || 0;
      const top = el.getBoundingClientRect().top + scrollY;
      el.style.height = `${Math.max(320, innerHeight - top - tabs - 12)}px`;
      mapRef.current?.resize();
    };
    fit();
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, []);

  useEffect(() => {
    let map: maplibregl.Map | null = null;
    let cancelled = false;
    loadMap().then(({ index }) => {
      if (cancelled || !boxRef.current) return;
      const [s, w, n, e] = index.bbox;
      map = new maplibregl.Map({
        container: boxRef.current,
        style: {
          version: 8,
          glyphs: 'mrkmap://fonts/{fontstack}/{range}.pbf',
          sprite: 'mrkmap://sprites/light',
          sources: {
            protomaps: {
              type: 'vector', tiles: ['mrkmap://tiles/{z}/{x}/{y}'], minzoom: index.minzoom, maxzoom: index.maxzoom,
              attribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · <a href="https://protomaps.com" target="_blank" rel="noopener">Protomaps</a>'
            }
          },
          layers: layers('protomaps', namedFlavor('light'), { lang: 'fr' })
        },
        center: [-7.9891, 31.6295], zoom: 14,
        minZoom: index.minzoom + 0.5, maxZoom: 18.5,
        maxBounds: [[w - 0.05, s - 0.05], [e + 0.05, n + 0.05]],
        attributionControl: { compact: true },
        dragRotate: false, pitchWithRotate: false, touchPitch: false
      });
      map.touchZoomRotate.disableRotation();
      map.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }), 'top-right');
      mapRef.current = map;
      map.on('load', () => {
        if (!map) return;
        map.addSource('walk', { type: 'geojson', data: walkGeo(listRef.current) });
        const vis = walkRef.current ? 'visible' : 'none';
        map.addLayer({ id: 'walk-line', type: 'line', source: 'walk', layout: { visibility: vis, 'line-cap': 'round' },
          paint: { 'line-color': '#16211E', 'line-opacity': 0.38, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 1, 16, 2], 'line-dasharray': [1.5, 2] } });
        map.addLayer({ id: 'walk-label', type: 'symbol', source: 'walk', minzoom: 13.5,
          layout: { visibility: vis, 'symbol-placement': 'line-center', 'text-field': ['get', 'label'], 'text-font': ['Noto Sans Medium'], 'text-size': 12, 'text-optional': true, 'text-padding': 4 },
          paint: { 'text-color': '#16211E', 'text-halo-color': '#FFFFFF', 'text-halo-width': 2 } });
        map.addSource('places', { type: 'geojson', data: toGeo(listRef.current) });
        map.addLayer({ id: 'places-sel', type: 'circle', source: 'places', filter: ['==', ['get', 'id'], ''],
          paint: { 'circle-radius': 16, 'circle-color': ['get', 'color'], 'circle-opacity': 0.22 } });
        map.addLayer({ id: 'places-dot', type: 'circle', source: 'places',
          paint: {
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 5, 16, 8],
            'circle-color': ['case', ['get', 'visited'], '#FFFFFF', ['get', 'color']],
            'circle-stroke-color': ['case', ['get', 'visited'], ['get', 'color'], '#FFFFFF'],
            'circle-stroke-width': 2.5
          } });
        map.addLayer({ id: 'places-label', type: 'symbol', source: 'places', minzoom: 12.5,
          layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Medium'], 'text-size': 12.5, 'text-offset': [0, 1], 'text-anchor': 'top', 'text-max-width': 9, 'text-optional': true },
          paint: { 'text-color': '#16211E', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.6 } });
        // Tocco largo: il segnaposto è piccolo, il dito no.
        map.on('click', (ev: maplibregl.MapMouseEvent) => {
          const { x, y } = ev.point;
          const hit = map!.queryRenderedFeatures([[x - 16, y - 16], [x + 16, y + 16]], { layers: ['places-dot', 'places-label'] });
          setSel((hit[0]?.properties?.id as string) || null);
        });
        map.on('mousemove', 'places-dot', () => { map!.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', 'places-dot', () => { map!.getCanvas().style.cursor = ''; });
        fitTo(map, listRef.current, false);
        setJumps(index.places || []);
        setLoaded(true);
      });
    }).catch(() => toast('La mappa non si apre. Prova a scaricarla di nuovo da Altro, Backup e dati.'));
    return () => { cancelled = true; map?.remove(); mapRef.current = null; };
  }, []);

  // Posti modificati o filtrati: aggiorno i segnaposto; se cambia l'insieme, reinquadro.
  useEffect(() => {
    const map = mapRef.current;
    if (!loaded || !map) return;
    (map.getSource('places') as maplibregl.GeoJSONSource | undefined)?.setData(toGeo(shown));
    (map.getSource('walk') as maplibregl.GeoJSONSource | undefined)?.setData(walkGeo(shown));
  }, [loaded, shown.map((p) => `${p.id}:${p.updatedAt}`).join(',')]);
  const firstFit = useRef(true);
  useEffect(() => {
    if (!loaded || !mapRef.current) return;
    if (firstFit.current) { firstFit.current = false; return; }
    fitTo(mapRef.current, shown, true);
    setSel(null);
  }, [loaded, fitKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (loaded && map) map.setFilter('places-sel', ['==', ['get', 'id'], sel || '']);
  }, [loaded, sel]);

  useEffect(() => {
    const map = mapRef.current;
    try { localStorage.setItem('map-walk', walk ? '1' : '0'); } catch { /* ok */ }
    if (!loaded || !map) return;
    for (const id of ['walk-line', 'walk-label']) map.setLayoutProperty(id, 'visibility', walk ? 'visible' : 'none');
  }, [loaded, walk]);

  const p = sel ? shown.find((x) => x.id === sel) : undefined;
  const missing = list.length - shown.length;
  return (
    <>
      <div class="map-wrap" ref={wrapRef}>
        <div class="map-box" ref={boxRef} role="region" aria-label="Mappa dei posti" />
        {loaded && (
          <button type="button" class="map-walk-btn" aria-pressed={walk} aria-label={walk ? 'Nascondi i tempi a piedi' : 'Mostra i tempi a piedi tra i posti'} onClick={() => setWalk(!walk)}>
            <Icon name="walk" size={22} stroke={2} />
          </button>
        )}
        {jumps.length > 1 && (
          <div class="map-jump">
            {jumps.map((j) => (
              <button key={j.name} type="button" class="chip" onClick={() => {
                setSel(null);
                mapRef.current?.flyTo({ center: [j.at[0], j.at[1]], zoom: j.at[2], animate: !reduced(), duration: 900 });
              }}>{j.name}</button>
            ))}
          </div>
        )}
        {p && (
          <div class="map-card" role="dialog" aria-label={p.name}>
            <div class="map-card-head">
              <span class={`stamp${p.visited ? ' is-hollow' : ''}`} style={{ '--c': CATS[p.cat]?.color }} />
              <div class="grow">
                <p class="row-title">{p.name}</p>
                <p class="row-meta">{p.visited ? 'Visto' : CATS[p.cat]?.label}</p>
                {p.address && <p class="row-meta row-addr">{p.address}</p>}
              </div>
              <FavButton p={p} />
              <button type="button" class="icon-btn" aria-label="Chiudi la scheda" onClick={() => setSel(null)}><Icon name="close" size={20} /></button>
            </div>
            <PlaceDetail p={p} />
          </div>
        )}
      </div>
      {missing > 0 && <p class="map-note">{missing === 1 ? '1 posto non ha la posizione e non compare sulla mappa.' : `${missing} posti non hanno la posizione e non compaiono sulla mappa.`}</p>}
    </>
  );
}

function toGeo(list: Place[]) {
  return {
    type: 'FeatureCollection' as const,
    features: list.map((p) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [p.lng!, p.lat!] },
      properties: { id: p.id, name: p.name, color: cssColor(CATS[p.cat]?.color || 'var(--grigio)'), visited: !!p.visited }
    }))
  };
}

// Rete a piedi: ogni posto si collega ai vicini "diretti" (grafo dei vicini relativi: a e b
// si collegano se nessun altro posto è più vicino a entrambi). Niente ragnatele, niente incroci
// lunghi. Tempo stimato: linea d'aria × 1,35 (le strade girano, nella medina ancora di più),
// a 75 m al minuto, passo da turista.
const WALK_MAX = 2500, DETOUR = 1.35, M_PER_MIN = 75;
function walkGeo(list: Place[]) {
  const pts = list.map((p) => ({ lat: p.lat!, lng: p.lng! }));
  const n = pts.length;
  const d: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) d[i][j] = d[j][i] = distance(pts[i], pts[j]);
  const features = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const dij = d[i][j];
    if (dij > WALK_MAX || dij < 15) continue; // troppo lontani, o praticamente lo stesso punto
    let blocked = false;
    for (let k = 0; k < n && !blocked; k++) if (k !== i && k !== j && Math.max(d[i][k], d[j][k]) < dij) blocked = true;
    if (blocked) continue;
    const min = Math.max(1, Math.round((dij * DETOUR) / M_PER_MIN));
    features.push({
      type: 'Feature' as const,
      geometry: { type: 'LineString' as const, coordinates: [[pts[i].lng, pts[i].lat], [pts[j].lng, pts[j].lat]] },
      properties: { min, label: `~${min} min` }
    });
  }
  return { type: 'FeatureCollection' as const, features };
}

function fitTo(map: maplibregl.Map, list: Place[], animate: boolean) {
  if (!list.length) return;
  const opts = { animate: animate && !reduced(), duration: 500 };
  if (list.length === 1) { map.jumpTo({ center: [list[0].lng!, list[0].lat!], zoom: 15.5 }); return; }
  const b = new maplibregl.LngLatBounds();
  list.forEach((p) => b.extend([p.lng!, p.lat!]));
  map.fitBounds(b, { padding: 48, maxZoom: 15.5, ...opts });
}

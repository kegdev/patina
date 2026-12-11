import { useEffect, useRef, useState } from 'react';
import { loadMapsLibraries, type MapsLibraries } from '../../google/loader';
import type { LatLng, MapViewProps } from '../types';
import type { ColorScheme } from '../../theme/useColorScheme';

const DEFAULT_CENTER = { lat: 39.5, lng: -98.35 }; // continental US
const DEFAULT_ZOOM = 4;
const SPOT_ZOOM = 16;

// Pin colors match the app theme in styles.css.
const PIN_COLORS = {
  light: { spot: '#2f6f6a', selected: '#c0702a', draft: '#a3361f', edge: '#ffffff' },
  dark: { spot: '#5fb3a9', selected: '#e09a4f', draft: '#e0785e', edge: '#1c1a17' },
} as const;

type PinKind = 'spot' | 'selected' | 'draft';

type Status = 'loading' | 'ready' | 'failed';
type Marker = google.maps.marker.AdvancedMarkerElement;

function toLatLng(p: google.maps.LatLng | google.maps.LatLngLiteral | google.maps.LatLngAltitudeLiteral | null | undefined): LatLng | null {
  if (!p) return null;
  return typeof (p as google.maps.LatLng).lat === 'function'
    ? { lat: (p as google.maps.LatLng).lat(), lng: (p as google.maps.LatLng).lng() }
    : { lat: (p as google.maps.LatLngLiteral).lat, lng: (p as google.maps.LatLngLiteral).lng };
}

function pin(libs: MapsLibraries, kind: PinKind, scheme: ColorScheme): HTMLElement {
  const c = PIN_COLORS[scheme];
  return new libs.PinElement({ background: c[kind], borderColor: c.edge, glyphColor: c.edge }).element;
}

function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

export default function GoogleMap(props: MapViewProps & { colorScheme?: ColorScheme }) {
  const scheme = props.colorScheme ?? 'light';
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const libsRef = useRef<MapsLibraries | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const draftRef = useRef<Marker | null>(null);
  const userRef = useRef<Marker | null>(null);
  const fittedRef = useRef(false);
  const [status, setStatus] = useState<Status>('loading');
  const online = useOnline();
  // Latest props for Google event handlers, which are bound once.
  const latest = useRef(props);
  latest.current = props;

  useEffect(() => {
    let cancelled = false;
    loadMapsLibraries()
      .then((libs) => {
        if (cancelled || !el.current) return;
        const start = latest.current.focus;
        const map = new libs.Map(el.current, {
          center: start ?? DEFAULT_CENTER,
          zoom: start?.zoom ?? (start ? SPOT_ZOOM : DEFAULT_ZOOM),
          mapId: libs.mapId,
          disableDefaultUI: true,
          zoomControl: true,
          clickableIcons: true,
          gestureHandling: latest.current.fullscreen ? 'greedy' : 'cooperative',
          // Read only at creation. MapView remounts the map when the system setting changes.
          colorScheme: scheme === 'dark' ? 'DARK' : 'LIGHT',
        });
        map.addListener('click', (e: google.maps.MapMouseEvent | google.maps.IconMouseEvent) => {
          const point = toLatLng(e.latLng);
          if (!point) return;
          const placeId = 'placeId' in e && e.placeId ? e.placeId : undefined;
          // Tapping a business icon opens Google's info window by default. Use our own sheet instead.
          if (placeId) e.stop();
          latest.current.onMapClick?.(point, placeId);
        });
        libsRef.current = libs;
        mapRef.current = map;
        setStatus('ready');
      })
      .catch((err) => {
        console.error('[patina] Google Maps failed to load', err);
        if (!cancelled) setStatus('failed');
      });

    return () => {
      cancelled = true;
      markersRef.current.forEach((m) => (m.map = null));
      markersRef.current = [];
      if (draftRef.current) draftRef.current.map = null;
      if (userRef.current) userRef.current.map = null;
      draftRef.current = null;
      userRef.current = null;
      mapRef.current = null;
      fittedRef.current = false;
    };
  }, []);

  const { markers, selectedId, fitMarkers } = props;
  useEffect(() => {
    const map = mapRef.current;
    const libs = libsRef.current;
    if (status !== 'ready' || !map || !libs) return;
    markersRef.current.forEach((m) => (m.map = null));
    markersRef.current = (markers ?? []).map((m) => {
      const marker = new libs.AdvancedMarkerElement({
        map,
        position: m.position,
        title: m.label,
        content: pin(libs, m.id === selectedId ? 'selected' : 'spot', scheme),
        zIndex: m.id === selectedId ? 500 : 0,
        gmpClickable: true,
      });
      marker.addListener('click', () => latest.current.onMarkerClick?.(m.id));
      return marker;
    });
    if (fitMarkers && !fittedRef.current && markers && markers.length > 0) {
      fittedRef.current = true;
      if (markers.length === 1) {
        map.setCenter(markers[0].position);
        map.setZoom(SPOT_ZOOM);
      } else {
        const bounds = new libs.LatLngBounds();
        markers.forEach((m) => bounds.extend(m.position));
        map.fitBounds(bounds, 48);
      }
    }
  }, [status, markers, selectedId, fitMarkers, scheme]);

  const draftLat = props.draft?.lat;
  const draftLng = props.draft?.lng;
  const draggable = Boolean(props.onDraftChange);
  useEffect(() => {
    const map = mapRef.current;
    const libs = libsRef.current;
    if (status !== 'ready' || !map || !libs) return;
    if (draftLat === undefined || draftLng === undefined) {
      if (draftRef.current) draftRef.current.map = null;
      draftRef.current = null;
      return;
    }
    if (!draftRef.current) {
      const marker = new libs.AdvancedMarkerElement({
        map,
        position: { lat: draftLat, lng: draftLng },
        content: pin(libs, 'draft', scheme),
        gmpDraggable: draggable,
        zIndex: 1000,
        title: 'New spot',
      });
      marker.addListener('dragend', () => {
        const p = toLatLng(marker.position);
        if (p) latest.current.onDraftChange?.(p);
      });
      draftRef.current = marker;
    } else {
      draftRef.current.position = { lat: draftLat, lng: draftLng };
    }
  }, [status, draftLat, draftLng, draggable]);

  const userLat = props.userLocation?.lat;
  const userLng = props.userLocation?.lng;
  useEffect(() => {
    const map = mapRef.current;
    const libs = libsRef.current;
    if (status !== 'ready' || !map || !libs) return;
    if (userLat === undefined || userLng === undefined) {
      if (userRef.current) userRef.current.map = null;
      userRef.current = null;
    } else if (!userRef.current) {
      const dot = document.createElement('div');
      dot.className = 'user-dot';
      userRef.current = new libs.AdvancedMarkerElement({ map, position: { lat: userLat, lng: userLng }, content: dot, title: 'You are here' });
    } else {
      userRef.current.position = { lat: userLat, lng: userLng };
    }
  }, [status, userLat, userLng]);

  const { focus } = props;
  useEffect(() => {
    const map = mapRef.current;
    if (status !== 'ready' || !map || !focus) return;
    map.setCenter(focus);
    map.setZoom(focus.zoom ?? Math.max(map.getZoom() ?? SPOT_ZOOM, SPOT_ZOOM));
  }, [status, focus]);

  const unavailable = status === 'failed' || !online;
  return (
    <>
      <div ref={el} className="map-canvas" hidden={unavailable} />
      {unavailable && (
        <div className="map-fallback">
          <p className="muted">
            {online ? 'The map could not load. Reload the page to try again.' : 'The map needs a connection.'}
          </p>
          {props.fallback}
        </div>
      )}
    </>
  );
}

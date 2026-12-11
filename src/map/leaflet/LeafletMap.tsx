import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { configResult } from '../../config/env';
import type { MapViewProps } from '../types';

const DEFAULT_CENTER = { lat: 39.5, lng: -98.35 }; // continental US
const DEFAULT_ZOOM = 4;
const SPOT_ZOOM = 16;

function pinIcon(kind: 'spot' | 'selected' | 'draft'): L.DivIcon {
  return L.divIcon({
    className: `pin pin-${kind}`,
    html: '<span></span>',
    iconSize: [30, 30],
    iconAnchor: [15, 30],
  });
}

export default function LeafletMap(props: MapViewProps) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const draftRef = useRef<L.Marker | null>(null);
  const userRef = useRef<L.CircleMarker | null>(null);
  const fittedRef = useRef(false);
  // Latest props for Leaflet event handlers, which are bound once.
  const latest = useRef(props);
  latest.current = props;

  useEffect(() => {
    const config = configResult.ok ? configResult.config : null;
    const start = latest.current.focus;
    const map = L.map(el.current!, { zoomControl: true }).setView(
      start ?? DEFAULT_CENTER,
      start?.zoom ?? (start ? SPOT_ZOOM : DEFAULT_ZOOM),
    );
    if (config) {
      L.tileLayer(config.tileUrl, { attribution: config.tileAttribution, maxZoom: 19 }).addTo(map);
    }
    layerRef.current = L.layerGroup().addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => latest.current.onMapClick?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
    mapRef.current = map;

    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(el.current!);

    return () => {
      resize.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      draftRef.current = null;
      userRef.current = null;
      fittedRef.current = false;
    };
  }, []);

  const { markers, selectedId, fitMarkers } = props;
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    for (const m of markers ?? []) {
      L.marker([m.position.lat, m.position.lng], {
        icon: pinIcon(m.id === selectedId ? 'selected' : 'spot'),
        title: m.label,
        alt: m.label,
        zIndexOffset: m.id === selectedId ? 500 : 0,
      })
        .on('click', () => latest.current.onMarkerClick?.(m.id))
        .addTo(layer);
    }
    if (fitMarkers && !fittedRef.current && markers && markers.length > 0) {
      fittedRef.current = true;
      if (markers.length === 1) map.setView(markers[0].position, SPOT_ZOOM);
      else map.fitBounds(L.latLngBounds(markers.map((m) => [m.position.lat, m.position.lng])), { padding: [40, 40], maxZoom: SPOT_ZOOM });
    }
  }, [markers, selectedId, fitMarkers]);

  const draftLat = props.draft?.lat;
  const draftLng = props.draft?.lng;
  const draggable = Boolean(props.onDraftChange);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (draftLat === undefined || draftLng === undefined) {
      draftRef.current?.remove();
      draftRef.current = null;
      return;
    }
    if (!draftRef.current) {
      const marker = L.marker([draftLat, draftLng], { icon: pinIcon('draft'), draggable, zIndexOffset: 1000 });
      marker.on('dragend', () => {
        const p = marker.getLatLng();
        latest.current.onDraftChange?.({ lat: p.lat, lng: p.lng });
      });
      draftRef.current = marker.addTo(map);
    } else {
      draftRef.current.setLatLng([draftLat, draftLng]);
    }
  }, [draftLat, draftLng, draggable]);

  const userLat = props.userLocation?.lat;
  const userLng = props.userLocation?.lng;
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (userLat === undefined || userLng === undefined) {
      userRef.current?.remove();
      userRef.current = null;
    } else if (!userRef.current) {
      userRef.current = L.circleMarker([userLat, userLng], { radius: 8, className: 'user-dot' }).addTo(map);
    } else {
      userRef.current.setLatLng([userLat, userLng]);
    }
  }, [userLat, userLng]);

  const { focus } = props;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focus) return;
    map.setView(focus, focus.zoom ?? Math.max(map.getZoom(), SPOT_ZOOM));
  }, [focus]);

  return <div ref={el} className="map-canvas" />;
}

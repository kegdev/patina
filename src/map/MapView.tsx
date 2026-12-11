import { lazy, Suspense } from 'react';
import type { MapViewProps } from './types';

// Loaded on demand so Leaflet is not in the initial bundle.
const LeafletMap = lazy(() => import('./leaflet/LeafletMap'));

export function MapView(props: MapViewProps) {
  return (
    <div className={`map ${props.className ?? ''}`}>
      <Suspense fallback={<div className="map-loading">Loading map...</div>}>
        <LeafletMap {...props} />
      </Suspense>
    </div>
  );
}

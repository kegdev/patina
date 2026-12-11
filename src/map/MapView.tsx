import { lazy, Suspense } from 'react';
import type { MapViewProps } from './types';

// Loaded on demand. The Google Maps script itself loads from Google at runtime.
const GoogleMap = lazy(() => import('./google/GoogleMap'));

export function MapView(props: MapViewProps) {
  return (
    <div className={`map ${props.className ?? ''}`}>
      <Suspense fallback={<div className="map-loading">Loading map...</div>}>
        <GoogleMap {...props} />
      </Suspense>
    </div>
  );
}

import { lazy, Suspense } from 'react';
import { ErrorBoundary } from '../components/ErrorBoundary';
import type { MapViewProps } from './types';

// Loaded on demand. The Google Maps script itself loads from Google at runtime.
const GoogleMap = lazy(() => import('./google/GoogleMap'));

export function MapView(props: MapViewProps) {
  return (
    <div className={`map ${props.className ?? ''}`}>
      {/* If the map code fails to load (offline, or a stale file after a deploy), keep the page. */}
      <ErrorBoundary
        fallback={() => (
          <div className="map-fallback">
            <p className="muted">
              The map could not load.{' '}
              <button className="link" onClick={() => location.reload()}>
                Reload
              </button>
            </p>
            {props.fallback}
          </div>
        )}
      >
        <Suspense fallback={<div className="map-loading">Loading map...</div>}>
          <GoogleMap {...props} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}

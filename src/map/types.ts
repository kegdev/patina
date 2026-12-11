import type { ReactNode } from 'react';

// Provider-neutral map types. The rest of the app uses these and <MapView>, never the map
// provider's SDK directly (see docs/decisions.md).

export interface LatLng {
  lat: number;
  lng: number;
}

/** Move the map to this point. Pass a new object each time to re-center on the same point. */
export interface MapFocus extends LatLng {
  zoom?: number;
}

export interface MapMarker {
  id: string;
  position: LatLng;
  label: string;
}

export interface MapViewProps {
  markers?: MapMarker[];
  selectedId?: string | null;
  /** A highlighted pin that is not a saved spot yet. Draggable when onDraftChange is set. */
  draft?: LatLng | null;
  userLocation?: LatLng | null;
  focus?: MapFocus | null;
  /** Fit the view to the markers the first time they load. */
  fitMarkers?: boolean;
  /** Full-screen maps pan with one finger. Embedded maps need two, so the page can scroll. */
  fullscreen?: boolean;
  /** Shown instead of the map when it cannot load, for example offline. */
  fallback?: ReactNode;
  /** placeId is set when the user tapped a business or landmark on the map. */
  onMapClick?: (point: LatLng, placeId?: string) => void;
  onMarkerClick?: (id: string) => void;
  onDraftChange?: (point: LatLng) => void;
  className?: string;
}

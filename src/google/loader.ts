import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { configResult } from '../config/env';

let configured = false;

function config() {
  if (!configResult.ok) throw new Error('Google Maps is not configured.');
  const { googleMapsApiKey, googleMapsMapId } = configResult.config;
  if (!configured) {
    setOptions({ key: googleMapsApiKey, v: 'weekly' });
    configured = true;
  }
  return { mapId: googleMapsMapId };
}

export interface MapsLibraries {
  Map: typeof google.maps.Map;
  LatLngBounds: typeof google.maps.LatLngBounds;
  AdvancedMarkerElement: typeof google.maps.marker.AdvancedMarkerElement;
  PinElement: typeof google.maps.marker.PinElement;
  mapId: string;
}

/** Loads the Maps JavaScript API from Google at runtime. Fails offline. */
export async function loadMapsLibraries(): Promise<MapsLibraries> {
  const { mapId } = config();
  const [maps, core, marker] = await Promise.all([
    importLibrary('maps'),
    importLibrary('core'),
    importLibrary('marker'),
  ]);
  return {
    Map: maps.Map,
    LatLngBounds: core.LatLngBounds,
    AdvancedMarkerElement: marker.AdvancedMarkerElement,
    PinElement: marker.PinElement,
    mapId,
  };
}

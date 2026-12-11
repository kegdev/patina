export type HomeView = 'map' | 'list';

const KEY = 'patina.lastView';

/** The view (map or list) used most recently on this device. Defaults to the map. */
export function getLastView(): HomeView {
  try {
    return localStorage.getItem(KEY) === 'list' ? 'list' : 'map';
  } catch {
    return 'map'; // storage blocked, for example in some private modes
  }
}

export function setLastView(view: HomeView): void {
  try {
    localStorage.setItem(KEY, view);
  } catch {
    // Not remembering is fine.
  }
}

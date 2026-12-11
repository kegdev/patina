# Architecture

## Stack

Modeled on Hearth (`e:\repos\hearth`), trimmed for size.

| Concern | Choice | Notes |
|---|---|---|
| Build | Vite | Same as Hearth |
| UI | React and TypeScript | Same as Hearth |
| Styling | Plain CSS (CSS modules or a single stylesheet) | Hearth uses Bootstrap. Patina skips it to keep the bundle small and the layout mobile-first |
| Routing | React Router | Few routes: map, list, spot, settings |
| State | Firestore live listeners plus small React state. Add Zustand only if needed | Firestore's local cache is the offline store |
| Map | Leaflet and react-leaflet, OpenStreetMap tiles | No API key |
| Backend | Firebase Auth (Google) and Firestore | Modular SDK imports only, to keep the bundle small |
| PWA | vite-plugin-pwa (Workbox) | Same approach as Hearth |
| Images | browser-image-compression | Same as Hearth |
| Tests | Vitest and React Testing Library | Hearth uses Jest. Vitest fits Vite with less config, which avoids the `import.meta` problems Hearth hit |
| Deploy | GitHub Actions to GitHub Pages | Same as Hearth |

Target: initial JS under about 250 KB gzipped. Lazy-load the photo viewer and settings screens.

## Proposed layout

```
patina/
  docs/
  public/
  src/
    components/     UI pieces (MapView, SpotCard, TagInput, PhotoGrid, ...)
    pages/          Route components
    services/       firebase.ts, spaceService, spotService, photoService, mapLinks
    map/            MapProvider interface and the Leaflet implementation
    types/
    utils/
  .github/workflows/deploy.yml
  .env.example
  vite.config.ts
```

## Configuration

All Firebase settings come from `VITE_FIREBASE_*` env vars. Nothing project-specific is committed. If the vars are missing, the app shows a clear "not configured" screen that links to `docs/setup.md`. (Hearth falls back to a local demo mode. Patina may add one later, but it is not in v1.)

Other env vars:
- `VITE_BASE_PATH` sets the Vite `base`. It defaults to `/`. Set it to `/<repo>/` for a project Pages site.
- `VITE_TILE_URL` and `VITE_TILE_ATTRIBUTION` let a fork swap tile providers.

## Offline strategy

**App shell:** Workbox precaches the built assets. `navigateFallback` points to `index.html`, as in Hearth.

**Data:** Firestore with `persistentLocalCache` and `persistentMultipleTabManager`. Reads come from the local cache when offline. Writes are queued and sent on reconnect. Snapshot metadata (`hasPendingWrites`, `fromCache`) drives a small sync indicator in the UI.

**Photos:** They are Firestore documents, so they follow the same cache and queue.

**Map tiles:** Workbox runtime caching with a CacheFirst strategy and an expiration cap on entry count. Only tiles the user has viewed are cached. The OSM tile usage policy forbids bulk prefetching, so Patina will not offer "download this region". If that is wanted later, it needs a provider that allows it.

**Conflicts:** Last write wins per document. Two people editing the same spot's notes offline at the same time is rare for this use. If it becomes a problem, split notes into per-user entries.

## Map layer

A small `MapProvider` interface (render map, render markers, handle tap, fit bounds). v1 implements it with Leaflet. A Google Maps display provider could be added later. The rest of the app never imports Leaflet directly.

## Search

Place and address search uses Photon (OpenStreetMap data) through the `PlaceSearch` interface in `src/search/`. It runs only when the user presses Search, as the public server asks. The search is biased toward the current pin. Search needs a connection. GPS, map taps and typed coordinates work offline. Switching to Google later means adding a provider in `src/search/` and a map in `src/map/` (see [decisions.md](decisions.md) #7).

## Map handoff

Both buttons are always visible, because the user chooses. The order can be adjusted by device (Apple first on iOS), but neither is hidden.

- Google Maps: `https://www.google.com/maps/search/?api=1&query=<lat>,<lng>`
- Apple Maps: `https://maps.apple.com/?ll=<lat>,<lng>&q=<name>`

These are plain HTTPS links, so they need no API key and work from a PWA. On iOS, the Apple link opens Apple Maps. On Android, the Google link opens the Google Maps app.

## Auth

Firebase Auth with the Google provider. Sign-in is `signInWithPopup`, with `signInWithRedirect` as a fallback if popups are blocked. Persistence is local, so the user stays signed in offline. Firebase's authorized-domains list must include the deployed domain (see `docs/setup.md`).

## Routing on GitHub Pages

GitHub Pages has no SPA fallback. The deploy workflow copies `index.html` to `404.html`, so deep links to client routes still load the app. Patina uses `BrowserRouter` with that copy.

## Deployment

Same shape as Hearth's `deploy.yml`:
- Manual trigger (`workflow_dispatch`) only until v1 launch. At launch it triggers on push to `main`, ignoring doc-only changes (`docs/**`, `*.md`).
- Builds with Firebase config from GitHub repo secrets or variables.
- Publishes to GitHub Pages.
- Firebase web config values are not secret (access is controlled by security rules), but keeping them out of git lets forks use their own.

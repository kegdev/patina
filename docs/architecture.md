# Architecture

## Stack

| Concern | Choice | Notes |
|---|---|---|
| Build | Vite | |
| UI | React 19 and TypeScript | |
| Styling | One plain CSS file with theme variables | No CSS framework, to keep the bundle small. Light and dark themes follow the system setting |
| Routing | React Router (`BrowserRouter`) | Routes: `/map`, `/list`, spot details, spot editor, space settings, and the read-only `/shared/<space-id>` view |
| State | Firestore live listeners and React state | Firestore's local cache is the offline store |
| Map | Google Maps JavaScript API, loaded at runtime with `@googlemaps/js-api-loader` | Needs a browser key and a billing account. See [decisions.md](decisions.md) #6 and #7 |
| Search | Places API (New) over REST | |
| Backend | Firebase Authentication (Google) and Cloud Firestore | Modular SDK imports |
| PWA | vite-plugin-pwa (Workbox) | |
| Photos | The browser's canvas | Resizes and re-encodes to JPEG. See [decisions.md](decisions.md) #27 |
| Tests | Vitest, Testing Library, and `@firebase/rules-unit-testing` against the Firestore emulator | |
| Hosting | Firebase Hosting | See [decisions.md](decisions.md) #36 |

The first download is about 272 KB of JavaScript, gzipped. Every page loads on demand. The target is about 275 KB (see [decisions.md](decisions.md) #35).

## Code layout

```text
src/
  auth/        Google sign-in and the auth context
  config/      Reads and checks the VITE_* environment variables
  spaces/      The list of spaces you belong to, and the active one
  spots/       Spot listeners, filters, tags, the last-used view, coordinate refresh
  pages/       Route components
  components/  Shared UI
  map/         MapView and its Google Maps implementation
  google/      Loads the Maps JavaScript API
  search/      PlaceSearch and its Google Places implementation
  photos/      Compression, the photo grid and the viewer
  sync/        Save tracking, the sync badge and error messages
  pwa/         Install banner and update notice
  theme/       The system light or dark setting
  services/    Firestore reads and writes, map links
firestore.rules
tests/rules/
```

## Configuration

Every project-specific value comes from `VITE_*` environment variables, so nothing tied to one Firebase project is committed. When a required value is missing, the app shows a "not configured" screen that lists it and links to [setup.md](setup.md).

- `VITE_FIREBASE_*` (required): the Firebase web app config.
- `VITE_GOOGLE_MAPS_API_KEY` (required): the browser key for Maps JavaScript API and Places API (New).
- `VITE_GOOGLE_MAPS_MAP_ID` (optional): the map ID for vector maps and Advanced Markers. It defaults to `DEMO_MAP_ID`, which Google provides for development.
- `VITE_BASE_PATH` (optional): the Vite `base`. It defaults to `/`.

## Offline behavior

The service worker precaches the built app, so it loads with no connection. Firebase Hosting and the service worker both send unknown paths to `index.html`, so deep links work too. A new version takes over as soon as it installs, and the page then offers a Refresh rather than reloading itself.

Firestore runs with `persistentLocalCache` and `persistentMultipleTabManager`. Reads come from the local cache when offline. Writes go into a queue on the device and are sent when the connection returns.

Every write goes through `record()` in `src/sync/syncStore.ts`, which counts writes still waiting for the server and keeps the reason for any the server rejects. The header badge shows Saving or Offline with the number waiting. It also counts spots Firestore still has queued from an earlier session, using snapshot metadata. Rejected saves appear as messages that stay until dismissed.

Photos are Firestore documents, so they follow the same cache and queue. Only the photos of spots you've opened are cached.

Google's terms don't allow caching map tiles, so the map needs a connection. When it can't load, the map screen shows the spot list in its place. Spot details, notes, photos and the open-in-maps buttons all work offline.

Conflicts resolve as last write wins, per document. Two people editing the same spot's notes offline at the same moment is rare for this kind of app.

## Map

`MapView` in `src/map/` takes markers, a draggable draft pin, the user's location and a point to focus on, and reports taps. The Google implementation loads on demand, and the Maps script comes from Google at runtime. Tapping a business icon on the map passes its place ID, so a shop can be saved straight from the map. The map uses Google's `DARK` or `LIGHT` color scheme to match the app, and it is rebuilt when the system setting changes, because Google reads the scheme only when a map is created. Code outside `src/map/` and `src/google/` never calls the Maps SDK.

## Search

Search calls Places API (New) over REST through `PlaceSearch` in `src/search/`. It runs when the user presses Search and is biased toward the current pin. Each search uses a session token. Choosing a result ends the session with a Place Details call for the name, address, location and business status (the Pro SKU, 5,000 free a month), so the autocomplete requests in that session are free.

That call fills in the spot's name and address (see [decisions.md](decisions.md) #20). The place ID is stored, and coordinates that came from Google are refreshed from it within 30 days, whenever the map screen opens online (see [data-model.md](data-model.md#provider-data)). Search needs a connection. GPS, map taps and typed coordinates work offline.

## Map handoff

Both buttons are always shown. Apple Maps comes first on iPhone and iPad, and Google Maps first everywhere else.

- Google Maps: `https://www.google.com/maps/search/?api=1&query=<lat>,<lng>`, plus `&query_place_id=<id>` for spots linked to a Google place, which opens the business listing.
- Apple Maps: `https://maps.apple.com/?ll=<lat>,<lng>&q=<name>`.

These are plain links, so they need no key and work from an installed app.

## Shared view

`/shared/<space-id>` is routed outside the sign-in gate, so it opens without an account. It reads `publicSpaces/<space-id>` for the name, then the space's spots, and shows a read-only map, list and spot pages under `/shared/<space-id>`, `/shared/<space-id>/list` and `/shared/<space-id>/spots/<spot-id>`. It reuses the member components (`SpotDetailView`, `SpotListView`, `SpotSheet`, `PhotoSection`) with their editing controls switched off. The Firestore rules, not the hidden buttons, are what stop viewers from writing.

## Sign-in

Firebase Authentication with the Google provider. Sign-in opens a popup, with a full-page redirect as the fallback when popups are blocked. The session is kept on the device, so you stay signed in offline. Firebase's authorized domains list must include each domain the app is served from (see [setup.md](setup.md)).

## Hosting

The app is a static build served by Firebase Hosting (`firebase.json`). Every path rewrites to `index.html`. Hashed files in `/assets` are cached for a year, and everything else is sent with `no-cache` so a deploy shows up on the next load.

`npm run deploy` builds and deploys from your machine. The GitHub Actions workflow (`.github/workflows/deploy.yml`) runs the tests on every push and pull request, and deploys when `main` changes (see [setup.md](setup.md), step 6). Firestore rules are deployed by hand with `npm run rules:deploy`.

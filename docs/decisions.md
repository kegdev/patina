# Decisions

| # | Decision | Reason |
|---|---|---|
| 1 | Name: **Patina** | Evokes vintage and aged finds. One word, like Hearth |
| 2 | React, TypeScript and Vite, deployed to GitHub Pages with a PWA | Matches Hearth. Known to work |
| 3 | Firebase Auth (Google) and Firestore | Needed for Google sign-in and cross-device sync. Offline persistence is built in |
| 4 | Config only through env vars, no hardcoded project | The repo is public. Forks bring their own Firebase project |
| 5 | Shared **spaces** with member emails, not per-user data | Two people with separate accounts share one set of spots. A solo user just has a space of one |
| 6 | Google Maps JavaScript API for the map, behind a `MapView` interface. (Leaflet and OpenStreetMap were used during the phase 2 trial, then removed) | Google's terms forbid using Places content on a non-Google map (section 3.2.3(e)), so the map and search come from the same provider |
| 7 | Place search uses **Google Places API (New)**, triggered by a Search button. A phase 2 trial with Photon (OpenStreetMap) was dropped after OSM missed most small shops, for example The Olde Marketplace in Sylacauga, AL, which Google found at once | Finding small shops is the main reason for search. Google's terms limit storage: place IDs may be kept forever, Places coordinates for 30 days, names and addresses not at all. So spots store the place ID and refreshed coordinates, and fetch names live (see [data-model.md](data-model.md#provider-data)). Trade-offs: the map needs a connection, and forks need a billing account and key. Search stays button-triggered for now. Google allows search-as-you-type if wanted later |
| 8 | Open in Google Maps and Apple Maps through plain links, both always shown | No API key needed. User chooses |
| 9 | Photos are compressed on the device and stored in Firestore subcollection documents | Firebase Storage requires the paid Blaze plan. Compressed photos fit the free tier and the offline cache |
| 10 | No map tile caching. The home screen falls back to a spot list offline | Google's terms do not allow caching map tiles |
| 11 | No Bootstrap. Plain CSS | Smaller bundle, mobile-first layout |
| 12 | Vitest instead of Jest | Simpler with Vite. Avoids the `import.meta` issues noted in Hearth's CI |
| 13 | Docs only in `/docs`. No `.ai` or similar folders | User preference |
| 14 | License: MIT | Matches Hearth |
| 15 | Custom domain `patina.keg.dev`, base path `/` | DNS CNAME is in place. GitHub Pages, the CNAME file and the Firebase authorized domain stay off until v1 is done. See the launch checklist in [setup.md](setup.md) |
| 16 | `BrowserRouter` with a `404.html` copy of `index.html` | Clean URLs. The deploy workflow makes the copy |
| 17 | Firestore rules and indexes deployed with the Firebase CLI, tested with the emulator | Rules change often in early phases. Tests catch access mistakes before deploy |
| 18 | Firebase JS SDK 12 | Firebase 13 requires Node 24.12 or newer |
| 19 | Spot type `antique-shop` added, and it is the default | Many antique stores are small single shops, not malls |
| 20 | Choosing a Google place fills in the spot's name and address from Google. Fields the user already typed are kept, and everything stays editable | Owner decision, for fast entry. This goes against a strict reading of Google's terms, which say not to "copy and save business names, addresses". The owner accepted that risk for a personal app. The place ID is still stored, and Google-sourced coordinates are still refreshed within 30 days |
| 21 | No hours field | Owner decision. Hours change often, and the Google Maps link shows current hours |
| 22 | Search text, tag filters and sort live in the URL (`?q=&tags=&sort=`) and apply to both the map and the list | Filters survive switching views, reloads and the back button, and a filtered view can be bookmarked |
| 23 | Selected tags combine with AND. Each search word must match the name, address, notes, tags or type | Filters narrow the results as you add them, which suits a few hundred spots |
| 24 | Distances are shown in miles and feet | The owner is in the US |
| 25 | Photos show only on the spot page. No cover photo or thumbnails on the map or list | Owner decision. Keeps the map and list light, and photos are read only when a spot is opened |
| 26 | At most 12 photos per spot, with optional captions of up to 200 characters | Owner decision. Keeps reads and storage modest on the free plan (about 4,000 to 6,000 photos fit in 1 GiB) |
| 27 | Photos are compressed with the browser's canvas, not a library | About 50 lines and no dependency. `createImageBitmap` applies the camera's rotation. Re-encoding drops EXIF data, including GPS. HEIC files cannot be read on desktop browsers, and iOS Safari converts them when picking |
| 28 | Light and dark themes follow the system setting, with no in-app switch. Colors are CSS variables in `styles.css`. The Google map uses its own `DARK` or `LIGHT` color scheme, with matching pin colors | Owner request. Google reads the map color scheme only when a map is created, so the map remounts when the system setting changes. The photo viewer stays dark in both themes |
| 29 | The map is at `/map` and the list at `/list`. `/` opens the view used last on this device, stored in `localStorage` (`patina.lastView`) | Owner request. Moving the map off `/` lets the Map button and the app's start page behave differently. Filters in the URL carry through the redirect |
| 30 | The list view has a single-select type filter (`?type=`). The map ignores it | Owner request for the list. The map has no type control, so applying it there would hide pins with no visible way to undo it. Clear resets the type with the other filters |
| 31 | Every write goes through `record()` in `src/sync/syncStore.ts`. A header badge shows Saving or Offline with the number waiting, and rejected saves show as dismissible messages with the Firestore reason | Writes are queued and not awaited (offline-first), so errors used to reach only the console. The badge also counts spots Firestore still has queued from an earlier session, through snapshot metadata |
| 32 | New versions take over at once (`skipWaiting`, `clientsClaim`). The page shows "A new version is ready, Refresh" instead of reloading itself. The app checks for updates when it returns to the foreground | No unexpected reloads that lose typing. Installed apps can stay open for days |
| 33 | An install banner (dismissible, remembered) on the map and list, and Install in Space settings. iPhone gets Share, then Add to Home Screen instructions | Chrome's `beforeinstallprompt`. iOS has no install API |
| 34 | Pages load on demand. If a page's code is missing after a deploy, the app reloads once | The initial download went from 283 to 272.5 KB gzipped |
| 35 | The 250 KB initial-bundle target is relaxed to about 275 KB | Firestore 4.16+ (Firebase 12.x) depends on `re2js`, about 35 KB gzipped, which the app cannot drop. The service worker caches the bundle after the first visit. Pinning an older SDK or stubbing `re2js` was rejected as riskier |

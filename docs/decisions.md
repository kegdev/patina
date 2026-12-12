# Decisions

Numbers are stable, so other docs can refer to them.

| # | Decision | Reason |
|---|---|---|
| 1 | Name: Patina | It suggests old, worn finds, in one short word |
| 2 | React, TypeScript and Vite, built as an installable web app (PWA) | The same stack as [Hearth](https://github.com/kegdev/hearth), which is known to work. Hosting is #36 |
| 3 | Firebase Authentication (Google) and Firestore | Google sign-in and sync across devices, with offline persistence built in |
| 4 | All configuration through environment variables, with no project hardcoded | The repo is public, and each copy brings its own Firebase project |
| 5 | Shared spaces with member emails, not per-user data | Two people with separate accounts can share one set of spots. Someone using it alone has a space of one |
| 6 | Google Maps JavaScript API for the map, behind a `MapView` interface. Leaflet and OpenStreetMap were used during the phase 2 trial, then removed | Google's terms forbid showing Places content on a non-Google map (section 3.2.3(e)), so the map and search come from the same provider |
| 7 | Place search uses Google Places API (New) and runs when the user presses Search. A phase 2 trial with Photon over OpenStreetMap was dropped after it missed most small shops (see [research.md](research.md)) | Finding small shops is the main reason for search. The trade-offs: the map needs a connection, and each copy needs a billing account and key. Google allows search as you type, if that's wanted later |
| 8 | Open in Google Maps and Apple Maps through plain links, with both always shown | No key needed, and the user picks their app |
| 9 | Photos are compressed on the device and stored as Firestore documents | Cloud Storage requires the paid Blaze plan. Compressed photos fit the free plan and the offline cache |
| 10 | No map tile caching. The map screen falls back to a spot list offline | Google's terms don't allow caching map tiles |
| 11 | No CSS framework. One plain stylesheet | A smaller bundle and a layout built for phones first |
| 12 | Vitest instead of Jest | It reads Vite's config and `import.meta.env` without extra setup |
| 13 | Docs live only in `/docs` | One place to look |
| 14 | License: MIT | Permissive, and the same as Hearth |
| 15 | The maintainer's copy will be served at `patina.keg.dev`, with base path `/` | The custom domain is added at launch, once v1 is done. Until then the app runs at the Firebase Hosting default domain |
| 16 | `BrowserRouter`, with every path rewritten to `index.html` by Firebase Hosting and the service worker | Clean URLs that still work as deep links |
| 17 | Firestore rules and indexes are deployed with the Firebase CLI and tested with the emulator | Tests catch access mistakes before a deploy |
| 18 | Firebase JS SDK 12 | Firebase 13 requires Node 24.12 or newer |
| 19 | An `antique-shop` spot type, used as the default | Many antique stores are small single shops, not malls |
| 20 | Choosing a Google place fills in the spot's name and address. Anything the user already typed is kept, and every field stays editable | Fast entry. This goes against a strict reading of Google's Places policies, which say not to copy and save business names or addresses. The maintainer accepted that risk for a personal app. The place ID is stored, and coordinates from Google are refreshed within 30 days, as the policies require |
| 21 | No opening-hours field | Hours change often, and the Google Maps link shows the current ones |
| 22 | Search text, tag filters, type and sort live in the URL (`?q=&tags=&type=&sort=`) | Filters survive switching views, reloads and the back button, and a filtered view can be bookmarked |
| 23 | Selected tags combine with AND. Each search word must match the name, address, notes, tags or type | Each filter narrows the results, which suits a few hundred spots |
| 24 | Distances show in miles and feet | The first users are in the US |
| 25 | Photos show only on the spot page, with no cover photo on the map or list | The map and list stay light, and photos are read only when a spot is opened |
| 26 | At most 12 photos per spot, with optional captions of up to 200 characters | Keeps reads and storage modest on the free plan. About 4,000 to 6,000 photos fit in 1 GiB |
| 27 | Photos are compressed with the browser's canvas, not a library | About 50 lines with no dependency. `createImageBitmap` applies the camera's rotation, and re-encoding drops EXIF data, including GPS. Desktop browsers can't read HEIC files. iOS Safari converts them when picking |
| 28 | Light and dark themes follow the system setting, with no switch in the app. The Google map uses its matching `DARK` or `LIGHT` scheme and pin colors | Google reads the map's color scheme only when a map is created, so the map is rebuilt when the setting changes. The photo viewer stays dark in both themes |
| 29 | The map is at `/map` and the list at `/list`. `/` opens whichever was used last on that device, stored in `localStorage` | The Map button and the app's start page can then behave differently. Filters in the URL carry through the redirect |
| 30 | The list has a single-choice type filter. The map ignores it | The map has no type control, so applying the filter there would hide pins with no visible way to undo it. Clear resets the type along with the other filters |
| 31 | Every write goes through `record()` in `src/sync/syncStore.ts`, which drives the sync badge and the save-error messages | Writes are queued and not awaited, so they work offline. Without this, errors reached only the browser console |
| 32 | A new version takes over as soon as it installs (`skipWaiting`, `clientsClaim`), and the page offers Refresh instead of reloading itself. The app checks for updates whenever it returns to the foreground | No surprise reloads that lose half-typed text. An installed app can stay open for days |
| 33 | A dismissible install banner on the map and list, and an install option in space settings. On iPhone and iPad it explains Share, then Add to Home Screen | Chrome, Edge and Samsung Internet fire `beforeinstallprompt`. iOS has no install API |
| 34 | Pages load on demand. If a page's code is missing after a deploy, the app reloads once | The first download went from 283 to 272.5 KB gzipped |
| 35 | The first-download target is about 275 KB gzipped, up from 250 KB | Firestore 4.16 and later (in Firebase 12) depends on `re2js`, about 35 KB gzipped, and the app can't drop it. The service worker caches the bundle after the first visit. Pinning an older SDK or stubbing out `re2js` would be riskier |
| 36 | Firebase Hosting instead of GitHub Pages | It comes with the Firebase project and serves the app over HTTPS with rewrites and cache headers (`firebase.json`). It can also host Firebase's sign-in helper on the app's own domain, which avoids the cross-site sign-in problems Safari can cause |
| 37 | A GitHub Actions workflow tests every push and pull request, and deploys `main` to Firebase Hosting. It uses a service account limited to Hosting. Rules are still deployed by hand, and pull requests get no preview sites | Every deploy is tested and comes from committed code. A Hosting-only credential can't change who can read data. Preview sites get a new random domain each time, which the Google key's website restriction would block |
| 38 | An allowlist of emails (`allowed/<email>` documents, edited only in the Firebase console) gates every read and write in the rules | Firebase Authentication can't restrict Google sign-in to chosen emails without Identity Platform blocking functions and the Blaze plan. Without a gate, any Google account could create a space and store data in the project. The allowlist is in Firestore so no email addresses are committed to a public repo |
| 39 | Optional read-only link sharing per space, off by default. Anyone with `/shared/<space-id>` can view the map, list and details, including notes and photos, without signing in. The space's name is published in `publicSpaces`, and the space document stays private | Lets the owner show a set of spots to anyone without adding them as members. Enforced by the rules. The link is the space ID, so it can't be replaced with a new one. Turning sharing off is how to revoke it |

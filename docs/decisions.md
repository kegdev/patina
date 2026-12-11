# Decisions

| # | Decision | Reason |
|---|---|---|
| 1 | Name: **Patina** | Evokes vintage and aged finds. One word, like Hearth |
| 2 | React, TypeScript and Vite, deployed to GitHub Pages with a PWA | Matches Hearth. Known to work |
| 3 | Firebase Auth (Google) and Firestore | Needed for Google sign-in and cross-device sync. Offline persistence is built in |
| 4 | Config only through env vars, no hardcoded project | The repo is public. Forks bring their own Firebase project |
| 5 | Shared **spaces** with member emails, not per-user data | Two people with separate accounts share one set of spots. A solo user just has a space of one |
| 6 | Leaflet and OpenStreetMap, behind a `MapProvider` interface | No API key or billing account needed, so forks work out of the box. Google Maps can be added later |
| 7 | Google Places API (New) and Geocoding API for address and place search. The map itself stays on Leaflet | Business-name search ("Rusty Barn Antiques") with autocomplete. Nominatim forbids autocomplete and is weak on business names. Usage stays inside the free monthly caps. Google's terms do not allow its tiles in Leaflet, and the OSM map can show cached tiles offline. Forks need a Google Cloud billing account and a browser key (`VITE_GOOGLE_MAPS_API_KEY`) |
| 8 | Open in Google Maps and Apple Maps through plain links, both always shown | No API key needed. User chooses |
| 9 | Photos are compressed on the device and stored in Firestore subcollection documents | Firebase Storage requires the paid Blaze plan. Compressed photos fit the free tier and the offline cache |
| 10 | No bulk map tile prefetching | OSM's tile policy forbids it. Only viewed tiles are cached |
| 11 | No Bootstrap. Plain CSS | Smaller bundle, mobile-first layout |
| 12 | Vitest instead of Jest | Simpler with Vite. Avoids the `import.meta` issues noted in Hearth's CI |
| 13 | Docs only in `/docs`. No `.ai` or similar folders | User preference |
| 14 | License: MIT | Matches Hearth |
| 15 | Custom domain `patina.keg.dev`, base path `/` | DNS CNAME is in place. GitHub Pages, the CNAME file and the Firebase authorized domain stay off until v1 is done. See the launch checklist in [setup.md](setup.md) |
| 16 | `BrowserRouter` with a `404.html` copy of `index.html` | Clean URLs. The deploy workflow makes the copy |
| 17 | Firestore rules and indexes deployed with the Firebase CLI, tested with the emulator | Rules change often in early phases. Tests catch access mistakes before deploy |
| 18 | Firebase JS SDK 12 | Firebase 13 requires Node 24.12 or newer |

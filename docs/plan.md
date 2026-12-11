# Plan

## Goals

1. Save a place in a few taps from a phone, even with no signal.
2. Find it again by map, tag or text search.
3. Hand it off to Google Maps or Apple Maps for navigation.
4. Share a set of spots between a few people with separate Google accounts.
5. Stay small and fast. Anyone can fork it and run it on their own free Firebase project.

## Non-goals (v1)

- Route planning or multi-stop trips. Navigation is handed to the user's maps app.
- Public sharing or social features.
- A paid Google Maps dependency. Google Maps is an optional provider later.
- Firebase Storage. It needs the paid Blaze plan, so photos go in Firestore (see [decisions.md](decisions.md)).

## Core features (v1)

- **Map view:** Leaflet with OpenStreetMap tiles. Pins for every spot. Tap a pin to see a summary card.
- **Add spot:** Pin from current GPS location, by tapping the map, or by entering coordinates or an address. Fields: name, type, notes, tags, optional rating, optional hours.
- **Tags:** Free-form, with suggestions from existing tags. Filter the map and list by tag.
- **Photos:** Take or choose photos. Compress on the device, then attach them to a spot with an optional caption.
- **Open in maps:** "Google Maps" and "Apple Maps" buttons on every spot. See [architecture.md](architecture.md#map-handoff).
- **List view:** Searchable and filterable list, sorted by distance or recently updated.
- **Spaces:** A space is a shared set of spots. Members are added by Google email.
- **Auth:** Google sign-in through Firebase Auth.
- **Offline:** Reads and writes work offline, and sync later. The app shell is installable as a PWA.

## Phases

| Phase | Outcome |
|---|---|
| 0. Scaffold | Vite, React and TypeScript app with PWA config, env handling, CI deploy to GitHub Pages, and a placeholder page live |
| 1. Auth and spaces | Google sign-in, create a space, add members by email, Firestore rules |
| 2. Map and spots | Leaflet map, add, edit and delete spots, geolocation, open-in-maps buttons |
| 3. Tags and search | Tag input, filters, list view, text search |
| 4. Photos | Capture, compress, store, view and delete photos on a spot |
| 5. Offline polish | Verify offline reads and writes, tile caching, install prompt, update prompt, sync status indicator |
| 6. Open-source readiness | Setup guide tested from a clean fork, `.env.example`, LICENSE, screenshots |

## Open questions

- **Mobile sign-in flow:** Popup vs redirect sign-in on iOS Safari and installed PWAs. Test early in phase 1.
- **Address search:** Nominatim (OSM geocoder) has strict usage limits. Decide whether v1 uses it for occasional lookups only, or skips address search and relies on pin drop and GPS.
- **License:** Pick one for the public repo (MIT is the likely choice).
- **Domain:** A custom domain like `patina.keg.dev`, or the default `github.io` path. The build supports both.
- **Git setup:** The repo name and GitHub remote are not created yet.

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
- Working without a Google key. Forks need a Google Cloud billing account (see [decisions.md](decisions.md), #7).
- Firebase Storage. It needs the paid Blaze plan, so photos go in Firestore (see [decisions.md](decisions.md)).

## Core features (v1)

- **Map view:** Google Maps. Pins for every spot. Tap a pin to see a summary card. Tap a business on the map to save it.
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
| 0. Scaffold | Vite, React and TypeScript app with PWA config, env handling, and a manual-only GitHub Pages workflow. Nothing goes live until v1 is done |
| 1. Auth and spaces | Google sign-in, create a space, add members by email, Firestore rules |
| 2. Map and spots | Google map, add, edit and delete spots, geolocation, Google place search, open-in-maps buttons, delete space |
| 3. Tags and search | Tag input with suggestions, a list view (sorted by recently updated, nearest or name), text search, and tag filters shared by the map and the list |
| 4. Photos | Take or choose up to 12 photos per spot, compressed on the device. View them in a full-screen viewer (swipe or arrow keys), add or edit captions, and delete |
| 5. Offline polish | Sync status badge and save-error messages, update notice, install banner, pages loaded on demand, offline app shell verified |
| 6. Open-source readiness | Setup guide tested from a clean fork, `.env.example`, LICENSE, screenshots |

## Open questions

- **Mobile sign-in flow:** Popup vs redirect sign-in on iOS Safari and installed PWAs. Test early in phase 1.
- **Initial bundle size:** 272.5 KB gzipped after phase 5. The target is relaxed to about 275 KB (see [decisions.md](decisions.md) #35).

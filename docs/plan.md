# Plan

## Goals

1. Save a place in a few taps from a phone, even with no signal.
2. Find it again by map, tag, type or text search.
3. Hand it off to Google Maps or Apple Maps for directions.
4. Share a set of spots between a few people with separate Google accounts.
5. Stay small enough to run on Firebase's free plan, so anyone can run their own copy.

## Out of scope for v1

- Route planning or trips with several stops. Directions are handed to the phone's maps app.
- Public sharing or social features.
- Running without a Google Maps key. Each copy needs a Google Cloud billing account (see [decisions.md](decisions.md) #7).
- Cloud Storage, which needs the paid Blaze plan. Photos go in Firestore instead (see [decisions.md](decisions.md) #9).

## Features in v1

- Map view with a pin for every spot. Tap a pin for a summary card, or tap a business on the map to save it.
- Add a spot from your GPS position, a map tap, typed coordinates or a Google Places search. Each spot has a name, type, address, notes, tags, an optional rating and an optional sale date.
- Free-form tags, with suggestions from tags already in use.
- Up to 12 photos per spot, compressed on the device, with optional captions.
- Google Maps and Apple Maps buttons on every spot (see [architecture.md](architecture.md#map-handoff)).
- A list view with text search, tag and type filters, and sorting by recent, nearest, rating or name.
- Spaces: a shared set of spots, with members added by Google email.
- Google sign-in.
- Offline reads and writes that sync later, and an app that installs to the home screen.

## Phases

| Phase | Outcome | Status |
|---|---|---|
| 0. Scaffold | Vite, React and TypeScript app with PWA config and environment handling | Done |
| 1. Auth and spaces | Google sign-in, spaces, members by email, Firestore rules with emulator tests | Done |
| 2. Map and spots | Google map, add, edit and delete spots, GPS, Google place search, map links, deleting a space | Done |
| 3. Tags and search | Tag input with suggestions, the list view, text search, tag and type filters, sorting | Done |
| 4. Photos | Up to 12 compressed photos per spot, a full-screen viewer, captions, delete | Done |
| 5. Offline polish | Sync badge and save errors, update notice, install banner, pages loaded on demand | Done |
| 6. Open-source readiness | Public README and docs, setup tested from a fresh clone, screenshots | In progress |

## Open questions

- Google sign-in with a popup on iOS Safari, and in an app installed to the iOS home screen, hasn't been tested yet.

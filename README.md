# Patina

A lightweight, mobile-first app for noting antiquing and vintage sale locations on a map, with notes, tags and photos. It works online and offline, installs as a PWA, and is hosted on GitHub Pages.

**Status:** planning. No code yet. See [docs/](docs/README.md).

## What it does

- Drop a pin for an antique mall, estate sale, thrift store, flea market or yard sale.
- Add notes, tags and photos (good booths, finds, prices, hours).
- Open any spot in Google Maps or Apple Maps. Both buttons are always shown.
- Share one set of spots with other people (for example, a spouse), each signed in with their own Google account.
- Works offline. Changes sync when the connection returns.

## Bring your own backend

Patina is built to be forked. Nothing is tied to one Firebase project. You create your own Firebase project (free Spark plan), put its config in env vars, and deploy. See [docs/setup.md](docs/setup.md).

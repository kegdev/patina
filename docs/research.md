# Research notes

Background gathered while planning. Nothing here is a requirement. See [decisions.md](decisions.md) for what was decided.

## Requirements from the owner

- Note antiquing and vintage sale locations on a map, with notes and tags.
- Works online and offline.
- Send a location to Google Maps or Apple Maps. Show both so the user chooses.
- Google authentication.
- Lightweight and easy to use on mobile.
- Hosted on GitHub Pages, following the Hearth setup.
- Used by two people (owner and spouse) with separate accounts.
- Public repo, so it must not be hardcoded to the owner's backend. Forks bring their own database.
- Photos supported, for finds and interesting booths.
- Docs go in `/docs` only. No `.ai` folders.

## What Hearth does (`e:\repos\hearth`)

- Vite, React 19 and TypeScript, with Bootstrap and React Bootstrap, React Router and Zustand.
- Firebase Auth (Google) and Firestore. With no Firebase env vars it runs in a local demo mode.
- `vite-plugin-pwa` with Workbox for offline use. The app shell is precached, with a `navigateFallback` to `index.html`.
- GitHub Actions workflow deploys to GitHub Pages on push to `main`. It serves from a custom domain (`hearth.keg.dev`), so the base path is `/`.
- Images are compressed in the browser (`browser-image-compression`). The `base64OptimizationService` file suggests photos are stored as base64 in Firestore. I did not confirm this by reading the upload code.
- Has an admin approval flow for new users and keeps its docs in `.ai/`. Patina uses neither.
- Its Jest CI job is commented out with a note about `import.meta` issues.

## Names considered

Patina (chosen), Rummage, Pickpin, Dibs, Curio, Stoop. Rummage was the runner-up.

## Google Maps API

- Needs a billing account on the Google Cloud project. The old $200 monthly credit was replaced by free usage caps per SKU. The pricing page's example tiers show the first 10,000 events at $0. I did not confirm the exact cap for map loads.
- Sources: [pricing list](https://developers.google.com/maps/billing-and-pricing/pricing?hl=en), [billing FAQ](https://developers.google.com/maps/billing-and-pricing/faq).
- Not used in v1 because every fork would need its own billing account.

## Firebase Storage

- Since the September 2024 change, Cloud Storage for Firebase requires the Blaze (pay as you go) plan. On Spark, bucket calls return errors. Free usage still exists on Blaze.
- Source: [Firebase Storage FAQ](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024).
- This is why photos are stored in Firestore.

## Not verified yet

Checked from memory, not from a source, so confirm before relying on them:
- Firestore Spark-plan free quotas: about 1 GiB stored, 50k reads and 20k writes per day (quoted in [data-model.md](data-model.md)).
- OSM tile usage policy forbidding bulk prefetching, and its attribution requirements.
- Nominatim usage limits.
- Whether `signInWithPopup` works reliably in installed iOS PWAs.
- Compression target of 100 to 200 KB per photo at 1024 px.

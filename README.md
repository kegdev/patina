<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
    <img src="docs/logo.svg" alt="Patina" width="280">
  </picture>
</h1>

Patina is a small web app for keeping track of antique shops, antique malls, flea markets, thrift stores, estate sales and yard sales. You save spots on a map, add notes, tags, a rating and photos, and share them with the people you go antiquing with. It runs in the browser, installs to a phone's home screen, and keeps working when you lose signal in the back of a barn.

<p align="center">
  <img src="docs/screenshots/map.png" alt="Map of saved antique spots across Alabama" width="250">
  <img src="docs/screenshots/list.png" alt="List of spots sorted by rating, with type and sort filters" width="250">
  <img src="docs/screenshots/spot.png" alt="A spot's page with Google and Apple Maps buttons, a map, notes and a photo" width="250">
</p>

## Features

- Save a spot from your GPS position, by tapping the map, by tapping a business on the Google map, or by searching Google Places. Picking a place fills in its name and address.
- Add notes, tags, a 1 to 5 rating, a sale date for estate and yard sales, and up to 12 photos. Photos are compressed on the phone, and their GPS metadata is removed.
- Browse on a map or in a list. Search by name, address, notes or tag, filter by tag or type, and sort by recent, nearest, rating or name.
- Open any spot in Google Maps or Apple Maps for directions.
- Share a space with other people by adding their Google email. Each person signs in with their own account, and only members can read a space.
- Optionally share a space read-only with a link. Anyone with the link can browse the map, list and spot details without signing in, but can't change anything. It's off by default.
- Use it offline. Your spots, and the photos of spots you've opened, stay on the device. New spots and edits sync when you're back online, and a badge in the header shows anything still waiting to upload.
- Light and dark themes follow your system setting.

## Built with

- React 19, TypeScript and Vite
- Firebase Authentication (Google sign-in) and Cloud Firestore with its offline cache
- Google Maps JavaScript API and Places API (New)
- vite-plugin-pwa (Workbox) for installing and offline use
- Vitest and Testing Library, plus Firestore security rules tests that run against the Firebase emulator

Photos are stored in Firestore rather than Cloud Storage, so the app runs on Firebase's free Spark plan. Cloud Storage now requires the paid Blaze plan.

## Run your own copy

Patina isn't tied to one backend. Each copy brings its own Firebase project and Google Maps key, and nothing project-specific is committed. You'll need:

- A Firebase project on the free Spark plan, with Google sign-in and Firestore turned on.
- A Google Maps Platform API key, in a separate Google Cloud project with billing enabled. Personal use normally stays inside Google's free monthly usage.
- Node.js 22 or newer. Java 21 or newer is needed only to run the rules tests.

```sh
git clone https://github.com/kegdev/patina.git
cd patina
npm install
cp .env.example .env   # fill in your Firebase and Google Maps values
npm run dev
```

[docs/setup.md](docs/setup.md) walks through creating the Firebase project and the Maps key, deploying the security rules, and hosting the app on Firebase Hosting.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server at http://localhost:5173 |
| `npm run build` | Typecheck and build to `dist/` |
| `npm test` | Run the unit and component tests |
| `npm run test:rules` | Run the Firestore rules tests in the emulator (needs Java) |
| `npm run rules:deploy` | Deploy `firestore.rules` to your Firebase project |
| `npm run deploy` | Build and deploy to your Firebase Hosting site |

Pushes to `main` also run the tests and deploy through GitHub Actions, once the repository is set up for it ([setup.md](docs/setup.md), step 6). In GitHub, each `.env` value goes in its own secret or variable, not the whole file in one.

## Project layout

```text
src/
  pages/       Screens: map, list, spot details, spot editor, space settings
  components/  Shared UI such as the filter bar, tag input and spot list
  map/         Map component, with the Google Maps implementation behind it
  search/      Place search, with the Google Places implementation behind it
  photos/      Photo compression, grid and viewer
  sync/        Save tracking, the sync badge and error messages
  pwa/         Install banner and update notice
  services/    Firestore reads and writes for spaces, spots and photos
firestore.rules   Who can read and write what, with field validation
tests/rules/      Tests for those rules
docs/             Plan, architecture, data model, security, setup and decisions
```

## Documentation

- [Setup](docs/setup.md): create the backend and deploy your own copy
- [Architecture](docs/architecture.md): how the app is put together and how offline works
- [Data model](docs/data-model.md): Firestore collections and fields
- [Security](docs/security.md): the sharing model and the security rules
- [Decisions](docs/decisions.md): what was decided and why

Patina follows the setup of [Hearth](https://github.com/kegdev/hearth), a home inventory app by the same author.

## License

[MIT](LICENSE)

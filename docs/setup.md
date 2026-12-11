# Setup (for forks)

Status: outline. Fill in exact commands and screenshots during phase 6, after testing from a clean clone.

## Prerequisites

- Node.js 22 or newer
- A Google account
- A GitHub account (for Pages hosting)
- Java 21 or newer, only to run the Firestore rules tests (`npm run test:rules`)

## 1. Create a Firebase project

1. In the [Firebase console](https://console.firebase.google.com), create a project. Stay on the free **Spark** plan.
2. Add a **Web app** and copy its config values.
3. **Authentication:** open Authentication (direct link: `https://console.firebase.google.com/project/<project-id>/authentication`) and click **Get started**. Then, on **Sign-in method**, enable **Google**. Until you click Get started, the sign-in popup opens and closes at once, and the auth config API returns `CONFIGURATION_NOT_FOUND`.
4. **Firestore:** create a database in production mode. You deploy the rules from the CLI in step 3 of the local setup.
5. **Authorized domains:** under Authentication settings, add your deployed domain (for example `youruser.github.io` or your custom domain). `localhost` is there by default. You can wait until you deploy.

Do not enable Cloud Storage. Patina does not use it.

## 2. Create a Google Maps Platform key

Patina uses Google Maps for the map and Google Places for search, so a key is required.

1. In the [Google Cloud console](https://console.cloud.google.com), create a **separate project** (for example `patina-maps`). Do not use the Firebase project. Linking billing to it can move Firebase off the Spark plan.
2. Under **Billing**, link a billing account. Light personal use stays inside the free monthly caps.
3. Under **APIs & Services > Library**, enable **Maps JavaScript API** and **Places API (New)**.
4. Under **APIs & Services > Credentials**, create an **API key**.
5. Restrict the key:
   - **Application restrictions:** Websites. Add `http://localhost:5173/*` now, and your deployed origin (for example `https://patina.example.com/*`) at launch.
   - **API restrictions:** only Maps JavaScript API and Places API (New).
6. Under **Billing > Budgets & alerts**, add a small budget with email alerts. On each API's **Quotas** page, lower the daily request limit (for example 500).

## 3. Configure locally

```
git clone <your fork>
cd patina
npm install
cp .env.example .env
```

Fill in `.env` with the Firebase values:

```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_GOOGLE_MAPS_API_KEY=
```

Optional:

```
VITE_BASE_PATH=/            # use /<repo>/ for a project Pages site
VITE_GOOGLE_MAPS_MAP_ID=    # map ID from Google Maps Platform > Map Management. Defaults to DEMO_MAP_ID
```

Deploy the Firestore rules with the Firebase CLI (installed as a dev dependency):

```
npx firebase login
npx firebase use --add          # pick your Firebase project, alias "default"
npm run rules:deploy
```

`firebase use --add` writes `.firebaserc`, which is git-ignored so each fork keeps its own project.

Run `npm run dev`.

To run the rules tests against the local emulator (needs Java 21+): `npm run test:rules`.

## 4. Test on a phone (Firebase Hosting)

Phones can't open `localhost`, and GPS needs HTTPS. Deploy a test copy to your project's free Firebase Hosting site:

1. Add `https://<project-id>.web.app/*` to the Google key's website restrictions. Firebase Auth already authorizes that domain.
2. Run `npm run deploy:preview`. It builds with your `.env` and deploys `dist/` to `https://<project-id>.web.app`.

Anyone with the URL can load the app shell. Data is still limited to signed-in members by the Firestore rules.

## 5. Deploy to GitHub Pages

1. In the repo settings, set Pages source to **GitHub Actions**.
2. Add the `VITE_FIREBASE_*` and `VITE_GOOGLE_MAPS_API_KEY` values as repository **variables** (Settings > Secrets and variables > Actions > Variables).
3. Run the **Deploy to GitHub Pages** workflow from the Actions tab. It is manual-only by default.
4. If you use a custom domain, configure DNS, add the domain under Settings > Pages, and add a `CNAME` step or file (see the launch checklist).

## Launch checklist (patina.keg.dev)

Held until v1 is done. The DNS CNAME `patina` → `kegdev.github.io` is already in place.

1. Enable Pages with the **GitHub Actions** source and set the custom domain to `patina.keg.dev`. Turn on **Enforce HTTPS** once the certificate is issued.
2. Add `patina.keg.dev` to Firebase **Authentication > Settings > Authorized domains**.
3. Add `https://patina.keg.dev/*` to the Google key's website restrictions.
4. Add the env values as repository variables.
5. In `.github/workflows/deploy.yml`, add a push trigger on `main` (ignoring `docs/**` and `*.md`) and a step that writes `patina.keg.dev` to `dist/CNAME`.

## 6. First use

1. Sign in with Google.
2. Create a space.
3. Add other people's Google emails as members. They sign in with their own accounts and see the space.

# Setup

These steps create your own Firebase project and Google Maps key, then run and deploy your own copy of Patina. Nothing in the repo points at anyone else's backend.

## Prerequisites

- Node.js 22 or newer
- A Google account
- Java 21 or newer, only for the Firestore rules tests (`npm run test:rules`)

## 1. Create a Firebase project

1. In the [Firebase console](https://console.firebase.google.com), create a project. Stay on the free Spark plan.
2. Add a Web app and copy its config values. You'll put them in `.env` in step 3.
3. Open Authentication (`https://console.firebase.google.com/project/<project-id>/authentication`) and click Get started. Then, under Sign-in method, enable Google. Until you click Get started, the sign-in popup opens and closes at once, and the app shows `auth/configuration-not-found`.
4. Create a Firestore database in production mode. You'll deploy the rules in step 3.

Don't enable Cloud Storage. Patina doesn't use it.

## 2. Create a Google Maps Platform key

Patina uses Google Maps for the map and Google Places for search, so it needs a key.

1. In the [Google Cloud console](https://console.cloud.google.com), create a separate project, for example `patina-maps`. Don't use the Firebase project: linking a billing account to it can move Firebase off the Spark plan.
2. Under Billing, link a billing account. Personal use normally stays inside the free monthly usage.
3. Under APIs & Services > Library, enable Maps JavaScript API and Places API (New).
4. Under APIs & Services > Credentials, create an API key.
5. Restrict the key:
   - Application restrictions: Websites. Add `http://localhost:5173/*`. Add your hosting domains when you deploy (step 4).
   - API restrictions: only Maps JavaScript API and Places API (New).
6. Under Billing > Budgets & alerts, add a small budget with email alerts. On each API's Quotas page, lower the daily request limit, for example to 500.

Optionally, create a map ID under Google Maps Platform > Map Management and set it as `VITE_GOOGLE_MAPS_MAP_ID`. Without one, the app uses `DEMO_MAP_ID`, which Google provides for development.

## 3. Run it locally

```sh
git clone https://github.com/kegdev/patina.git
cd patina
npm install
cp .env.example .env
```

Fill in `.env`:

```sh
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_GOOGLE_MAPS_API_KEY=
VITE_GOOGLE_MAPS_MAP_ID=    # optional
```

`.env` is ignored by git, so your values stay on your machine.

Deploy the Firestore rules with the Firebase CLI, which is installed as a dev dependency:

```sh
npx firebase login
npx firebase use --add      # pick your Firebase project and name it "default"
npm run rules:deploy
```

`firebase use --add` writes `.firebaserc`, which is also ignored by git.

Then run `npm run dev` and open http://localhost:5173.

To test the rules against the local emulator, run `npm run test:rules`. It needs Java 21 or newer.

## 4. Deploy to Firebase Hosting

Firebase Hosting is free on the Spark plan and serves the app over HTTPS. A phone needs HTTPS for GPS.

1. Add `https://<project-id>.web.app/*` to the Google key's website restrictions. Firebase Authentication already authorizes that domain.
2. Run `npm run deploy`. It builds with your `.env` and deploys `dist/` to `https://<project-id>.web.app`.

Anyone with the URL can load the app itself, but the Firestore rules limit every space's data to its members.

## 5. Use your own domain (optional)

1. In the Firebase console, open Hosting and click Add custom domain. Follow its steps to add the DNS records it gives you at your domain's DNS provider.
2. Add the domain under Authentication > Settings > Authorized domains.
3. Add `https://<your-domain>/*` to the Google key's website restrictions.

## 6. Deploy from GitHub (optional)

`.github/workflows/deploy.yml` runs the typecheck, unit tests and rules tests on every push and pull request. On a push to `main` it then builds and deploys to Firebase Hosting. It needs a deploy credential and your config values.

Create a service account that can deploy Hosting and nothing else:

1. In the [Google Cloud console](https://console.cloud.google.com), select your Firebase project and open IAM & Admin > Service Accounts.
2. Click Create service account and name it, for example `github-deploy`.
3. Grant it the Firebase Hosting Admin and API Keys Viewer roles, then click Done. If a deploy later fails with a permission error, the workflow log names the missing permission.
4. Open the new account, go to Keys, and click Add key > Create new key > JSON. A key file downloads.

In your GitHub repository, open Settings > Secrets and variables > Actions.

Add the deploy key:

1. Under Secrets, click New repository secret. Name it `FIREBASE_SERVICE_ACCOUNT` and paste the whole contents of the key file, starting with `{`.
2. Delete the key file from your computer. GitHub keeps the only copy you need.

Then add your config values. GitHub stores one value per entry, so each line of your `.env` becomes its own secret or variable. Pasting the whole `.env` into one entry doesn't work, and the deploy stops with "Deploy settings missing".

For each line of `.env`, click New repository secret (or New repository variable on the Variables tab) and enter:

- Name: the part before `=`, for example `VITE_FIREBASE_PROJECT_ID`.
- Secret or Value: only the part after `=`, for example `my-project-1234`. Leave out the name, the `=` and any quotes.

| Name | Required |
|---|---|
| `VITE_FIREBASE_API_KEY` | Yes |
| `VITE_FIREBASE_AUTH_DOMAIN` | Yes |
| `VITE_FIREBASE_PROJECT_ID` | Yes |
| `VITE_FIREBASE_STORAGE_BUCKET` | Yes |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Yes |
| `VITE_FIREBASE_APP_ID` | Yes |
| `VITE_GOOGLE_MAPS_API_KEY` | Yes |
| `VITE_GOOGLE_MAPS_MAP_ID` | No |

When you're done, the list has one row per name, plus `FIREBASE_SERVICE_ACCOUNT`:

![GitHub's Repository secrets list with one entry per VITE_ name](screenshots/github-secrets.png)

Extra entries, such as a `VITE_FIREBASE_MEASUREMENT_ID` copied from the Firebase console, do no harm. Patina doesn't use them.

Secrets and Variables both work for the config values. The workflow reads a variable first and falls back to a secret with the same name. These values end up visible in the built app anyway. Your data is protected by the Firestore rules and the Google key's restrictions.

Before building, the deploy job checks its settings and names any problem: a missing value, a value pasted as a whole `NAME=value` line, or a `FIREBASE_SERVICE_ACCOUNT` that isn't a JSON key. GitHub masks secret values in the log, so the check never prints them.

The workflow doesn't deploy Firestore rules. Run `npm run rules:deploy` yourself when they change.

Pushes that change only `docs/` or Markdown files skip the deploy.

## 7. First use

1. Sign in with Google.
2. Create a space.
3. Add other people's Google emails as members. They sign in with their own accounts and see the space.

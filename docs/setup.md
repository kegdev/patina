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

Choose who can use the app before you deploy the rules. The rules only let people on an allowlist read or write anything, and with an empty allowlist nobody can. In the Firebase console, open Firestore Database, then Start collection:
1. Collection ID: `allowed`.
2. Document ID: your Google email in lowercase, for example `you@gmail.com`. Leave the fields empty, or add a throwaway one if the console insists on one.
3. Add a document the same way for each other person.
The app can't create or change these documents, so the allowlist can only be edited in the console.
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

1. Add `https://<project-id>.web.app/*` to the Google key's website restrictions, using the steps in [Adding a domain to the Maps key](#adding-a-domain-to-the-maps-key). Firebase Authentication already authorizes that domain.
2. Run `npm run deploy`. It builds with your `.env` and deploys `dist/` to `https://<project-id>.web.app`.

Anyone with the URL can load the app itself, but the Firestore rules limit every space's data to its members.

## 5. Use your own domain (optional)

1. In the Firebase console, open Hosting and click Add custom domain. Follow its steps to add the DNS records it gives you at your domain's DNS provider.
2. Add the domain under Authentication > Settings > Authorized domains.
3. Add `https://<your-domain>/*` to the Google key's website restrictions, using the steps below.

### Adding a domain to the Maps key

The Maps key only works on the websites listed in its restrictions. Each address you open the app from needs its own entry, or the map fails with `RefererNotAllowedMapError`. The key lives in your Maps project from step 2, not in the Firebase project.

1. Open [Credentials](https://console.cloud.google.com/apis/credentials) in the Google Cloud console.
2. Check the project name at the top of the page. It must be your Maps project. If it isn't, click it and switch.
3. Under API keys, click the name of your Maps key. It's the key whose value is `VITE_GOOGLE_MAPS_API_KEY` in your `.env`.
4. Under Application restrictions, Websites is selected, and Website restrictions lists the addresses already allowed, such as `http://localhost:5173/*`.
5. Click Add, enter the new address with `/*` at the end, for example `https://patina.example.com/*`, and click Done.
6. Click Save at the bottom of the page. The change can take up to 5 minutes to apply.

Leave the existing entries in place. Removing `http://localhost:5173/*` breaks the map on your own computer.

## 6. Deploy from GitHub (optional)

With this set up, every push to `main` tests the app and deploys it to Firebase Hosting, so you no longer run `npm run deploy` yourself. The workflow is in `.github/workflows/deploy.yml`. It runs the typecheck, unit tests and rules tests on every push and pull request. When a push to `main` passes, it builds the app and uploads it.

GitHub needs two kinds of settings for this, and they come from different places:

| Setting | What it's for | Where it comes from |
|---|---|---|
| Your config values (`VITE_...`) | Tell the app which Firebase project and Maps key to use. They are built into the app | Your `.env` file, one line at a time |
| `FIREBASE_SERVICE_ACCOUNT` | Lets GitHub sign in to Firebase and upload the built app. Think of it as GitHub's own login | A key file you create in the Google Cloud console (6.1 below) |

On your computer, `npx firebase login` signs you in with your Google account. GitHub's servers can't use your account, so they get their own: a service account, which is a Google account for a program instead of a person. You give it permission to deploy Hosting and nothing else, then hand GitHub its key.

### 6.1 Create the service account and its key

1. Open the [Firebase console](https://console.firebase.google.com) and select your project.
2. Click the gear icon next to Project Overview, then Project settings.
3. Open the Service accounts tab. Near the bottom, click Manage service account permissions. This opens the Google Cloud console at your Firebase project's Service Accounts page.

   You can also go straight to [Service Accounts](https://console.cloud.google.com/iam-admin/serviceaccounts) in the Google Cloud console.
4. Before going on, look at the project name at the top of the Google Cloud console. It must be your Firebase project, not the separate Maps project from step 2. The console remembers the last project you used, so it often opens on the Maps project. A service account made in the wrong project can't deploy, and the deploy fails with `Firebase Management API has not been used in project <number>`.

   To be sure, compare project numbers. Your Firebase project's number is the `VITE_FIREBASE_MESSAGING_SENDER_ID` value in your `.env`, and the Cloud console shows the current project's number on its Dashboard, under Project info.
5. Click Create service account at the top of the page.
6. Under Service account details, enter a name such as `github-deploy`. The ID fills itself in. Click Create and continue.
7. Under Grant this service account access to project, open the Select a role list, type `Firebase Hosting Admin` and choose it.
8. Click Add another role, type `API Keys Viewer` and choose it. Click Continue. These two roles are all the deploy needs.
9. Skip the last section (Grant users access to this service account) and click Done.
10. You're back on the list of service accounts. Click the email address of the one you just made, which looks like `github-deploy@<project-id>.iam.gserviceaccount.com`.
11. Open the Keys tab, click Add key, then Create new key.
12. Choose JSON and click Create. Your browser downloads a file with a name like `<project-id>-a1b2c3d4e5f6.json`.

The file is a password for deploying to your site, so keep it out of the repo and don't share it. Patina's `.gitignore` already blocks common key file names, but the safest place for it is outside the project folder.

If Create new key is greyed out or shows an error about an organization policy, your Google account belongs to an organization that blocks service account keys. Personal Google accounts don't have this restriction.

### 6.2 Add the key to GitHub

1. Open the downloaded `.json` file in a text editor such as Notepad. It starts with `{` and contains `"type": "service_account"`.
2. Select everything in the file and copy it.
3. In your GitHub repository, click Settings (the tab at the top, not your account settings).
4. In the left sidebar, open Secrets and variables, then click Actions.
5. On the Secrets tab, click New repository secret.
6. In Name, enter `FIREBASE_SERVICE_ACCOUNT`, exactly as written.
7. In Secret, paste the whole file, from the first `{` to the last `}`.
8. Click Add secret.
9. Delete the `.json` file from your computer, and empty the Recycle Bin or Trash. GitHub now holds the only copy you need. If you lose it, create a new key in 6.1 and delete the old one from the Keys tab.

### 6.3 Add your config values to GitHub

GitHub stores one value per entry, so each line of your `.env` becomes its own secret. Pasting the whole `.env` into one entry doesn't work, and the deploy stops with "Deploy settings missing".

On the same Secrets tab, repeat this for each name in the table below:

1. Click New repository secret.
2. In Name, enter the part of the line before `=`, for example `VITE_FIREBASE_PROJECT_ID`.
3. In Secret, enter only the part after `=`, for example `my-project-1234`. Leave out the name, the `=` and any quotes.
4. Click Add secret.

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

The config values can go on the Variables tab instead, using New repository variable. The workflow checks Variables first, then Secrets. `FIREBASE_SERVICE_ACCOUNT` must be a secret, because anyone with access to the repository can read variables.

When you're done, the Secrets tab looks like this, with `FIREBASE_SERVICE_ACCOUNT` and one row for each config value:

![GitHub's Repository secrets list with FIREBASE_SERVICE_ACCOUNT and one entry per VITE_ name](screenshots/github-secrets.png)

Extra entries, such as `VITE_FIREBASE_MEASUREMENT_ID` copied from the Firebase console, do no harm. Patina doesn't use them.

### 6.4 Run it

1. In your repository, open the Actions tab and click Test and deploy in the left sidebar.
2. Click Run workflow, keep the `main` branch selected, and click the green Run workflow button.
3. Click the new run to follow it. The test job runs first, then deploy. When both show a green check, open `https://<project-id>.web.app` to see the new version.

After this, pushes to `main` deploy on their own. Pushes that change only `docs/` or Markdown files run no deploy.

The workflow never deploys Firestore rules. When you change `firestore.rules`, run `npm run rules:deploy` yourself.

### 6.5 If the deploy fails

Before building, the deploy job checks its settings and names the problem. GitHub masks secret values in the log, so the check never prints them.

| Message in the log | Cause | Fix |
|---|---|---|
| Deploy settings missing: `FIREBASE_SERVICE_ACCOUNT(secret)` | The key isn't on the Secrets tab, or the name is different, or it was added as a variable | Add it as a repository secret named exactly `FIREBASE_SERVICE_ACCOUNT` (6.2) |
| Deploy settings missing: `VITE_FIREBASE_PROJECT_ID` (or another `VITE_` name) | That value has no entry, often because the whole `.env` went into one entry | Add each name as its own entry (6.3), and delete any entry that holds the whole file |
| FIREBASE_SERVICE_ACCOUNT is set but is not a service account JSON key | The secret holds something else, such as the `.env` text | Edit the secret and paste the whole key file from 6.1 |
| VITE_FIREBASE_PROJECT_ID looks like a whole line or file | The value includes `VITE_FIREBASE_PROJECT_ID=` | Edit the entry so it holds only the project ID |
| `Firebase Management API has not been used in project <number>`, in the Deploy to Firebase Hosting step | The service account was created in a different Google Cloud project, usually the Maps project from step 2. The number is that project's number | Create the service account again in your Firebase project (6.1, step 4), replace the `FIREBASE_SERVICE_ACCOUNT` secret with the new key, and delete the old service account from the other project |
| An error that mentions permission, 403 or a role, in the Deploy to Firebase Hosting step | The service account is missing a role | In the Google Cloud console, open IAM, edit the `github-deploy` account and add the role or permission the log names |
| A failure in the test job | A test or the typecheck failed, so nothing was deployed | Run `npm run typecheck`, `npm test` and `npm run test:rules` locally to see the same failure |

## 7. First use

1. Sign in with Google.
2. Create a space.
3. Add other people's Google emails as members. They sign in with their own accounts and see the space.

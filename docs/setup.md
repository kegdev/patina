# Setup (for forks)

Status: outline. Fill in exact commands and screenshots during phase 6, after testing from a clean clone.

## Prerequisites

- Node.js 18 or newer
- A Google account
- A GitHub account (for Pages hosting)

## 1. Create a Firebase project

1. In the [Firebase console](https://console.firebase.google.com), create a project. Stay on the free **Spark** plan.
2. Add a **Web app** and copy its config values.
3. **Authentication:** enable the **Google** sign-in provider.
4. **Firestore:** create a database in production mode, then publish the rules from [security.md](security.md).
5. **Authorized domains:** under Authentication settings, add your deployed domain (for example `youruser.github.io` or your custom domain). `localhost` is there by default.

Do not enable Cloud Storage. Patina does not use it.

## 2. Configure locally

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
```

Optional:

```
VITE_BASE_PATH=/            # use /<repo>/ for a project Pages site
VITE_TILE_URL=              # custom tile server
VITE_TILE_ATTRIBUTION=
```

Run `npm run dev`.

## 3. Deploy to GitHub Pages

1. In the repo settings, set Pages source to **GitHub Actions**.
2. Add the `VITE_FIREBASE_*` values as repository secrets or variables.
3. Push to `main`. The workflow builds and publishes.
4. If you use a custom domain, add a `CNAME` file in `public/` and configure DNS.

## 4. First use

1. Sign in with Google.
2. Create a space.
3. Add other people's Google emails as members. They sign in with their own accounts and see the space.

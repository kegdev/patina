# Security

## Sharing model

- People sign in with Google through Firebase Authentication.
- Only emails on the allowlist can use the app. The allowlist is a set of documents at `allowed/<lowercase email>` in Firestore. You add them by hand in the Firebase console, and the rules don't let any client read or write them.
- All data belongs to a space. A space has an owner and a list of member emails.
- A signed-in user whose verified email is on that list can read and write the space's spots and photos.
- Only the owner can rename the space, change its members or delete it.
- To add someone, the owner adds their Google email. There are no invite codes, and no email is sent.

Anyone can sign in with Google, but a person who isn't on the allowlist can't read or write anything, and a person who isn't a member of a space can't read anything in it.

## Firestore rules

The rules are in [`firestore.rules`](../firestore.rules). The tests in `tests/rules/` run them against the Firestore emulator (`npm run test:rules`). They cover each allowed case and a long list of rejected ones.

Spaces:

- Only the listed fields are allowed. The name is 1 to 80 characters, and there are 1 to 20 members.
- The creator must be the owner and must be on the member list.
- The owner can't hand the space to someone else or remove their own email.
- Timestamps must come from the server.

Spots:

- Only members can read or write them. A spot records who created it, and that can't change.
- The fields are validated: the name is 1 to 120 characters, the type comes from a fixed list, the coordinates are in range, and the rating is a whole number from 1 to 5.
- Address and notes have length limits, and the place link has its own schema.
- A spot can have at most 30 tags, with no duplicates.

Photos:

- Each photo must be a JPEG data URL under 400,000 characters, with whole-number dimensions and an optional caption of up to 200 characters.
- Only the caption can change after upload.
- Every add or delete must change the spot's `photoCount` by exactly one in the same batch. That keeps the count accurate and caps each spot at 12 photos, even when two people add photos at once. Deleting a whole spot along with its photos is the one exception.

The rules read the space document to check membership, which costs one extra read per request. That is fine at this scale.

## Keys and secrets

- The Firebase web config, including its API key, identifies the project. It isn't a secret, because the rules decide who can read and write. Keep it in `.env` so each copy of the app uses its own project.
- The Google Maps key ships inside the app, so anyone can read it. Restrict it to your domains and to Maps JavaScript API and Places API (New), and set daily quotas and a budget alert (see [setup.md](setup.md)).
- `.env`, `.firebaserc` and service account key files are ignored by git. `.env.example` holds placeholders only.

## Photos and location

Phone photos usually carry GPS coordinates in their EXIF data. Patina re-encodes every photo through a canvas before upload, which drops that metadata.

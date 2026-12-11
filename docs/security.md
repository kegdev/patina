# Security

## Model

- Users sign in with Google through Firebase Auth.
- Data belongs to a **space**. A space has a list of member emails.
- A signed-in user with a verified email in `memberEmails` can read and write the space's spots and photos.
- Only the space owner can change `memberEmails`, rename or delete the space.
- Adding someone is just adding their Google email. No invite codes, no approval queue. Hearth's admin approval flow is not carried over.

Anyone can sign in with Google, but without membership in a space they can read nothing.

## Firestore rules

The live rules are in [`firestore.rules`](../firestore.rules) and tested in `tests/rules/` (`npm run test:rules`). Phase 1 added validation for spaces: allowed keys only, a name of 1 to 80 characters, at most 20 members, and server timestamps. It also stops the owner from transferring ownership or removing their own email.

The original draft follows for reference.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function signedIn() {
      return request.auth != null && request.auth.token.email_verified == true;
    }
    function email() {
      return request.auth.token.email.lower();
    }
    function spacePath(spaceId) {
      return /databases/$(database)/documents/spaces/$(spaceId);
    }
    function isMember(spaceId) {
      return signedIn() && email() in get(spacePath(spaceId)).data.memberEmails;
    }

    match /spaces/{spaceId} {
      // Lets a member list their spaces (query by memberEmails array-contains).
      allow read: if signedIn() && email() in resource.data.memberEmails;
      allow create: if signedIn()
        && request.resource.data.ownerUid == request.auth.uid
        && email() in request.resource.data.memberEmails;
      allow update, delete: if signedIn()
        && resource.data.ownerUid == request.auth.uid
        && request.resource.data.ownerUid == resource.data.ownerUid;

      match /spots/{spotId} {
        allow read: if isMember(spaceId);
        allow create: if isMember(spaceId)
          && request.resource.data.createdBy == request.auth.uid;
        allow update, delete: if isMember(spaceId);

        match /photos/{photoId} {
          allow read: if isMember(spaceId);
          allow create: if isMember(spaceId)
            && request.resource.data.createdBy == request.auth.uid
            && request.resource.data.dataUrl.size() < 400000;
          allow update, delete: if isMember(spaceId);
        }
      }
    }
  }
}
```

Notes:
- `isMember` reads the space document, which counts as one extra read per rule evaluation. That is acceptable for this scale.
- The `update, delete` rule on spaces lets the owner change `memberEmails`. A member who is not the owner cannot.
- Spot and photo field validation (types, lengths, tag count) is added in phases 2 and 4.

## Other points

- Firebase web config values (API key, project id) are identifiers, not secrets. The rules are what protect data. Restrict the API key to the deployed domain in Google Cloud Console.
- The Google Maps key ships in the browser bundle. Restrict it by HTTP referrer and to Maps JavaScript API and Places API (New), and set daily quotas and a budget alert.
- Add the deployed domain to Firebase Auth's authorized domains.
- No secrets are committed. `.env` is git-ignored. `.env.example` lists the variable names only.
- Photos may contain location metadata. The compression step re-encodes images and drops EXIF data.

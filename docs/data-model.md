# Data model

Firestore collections. All timestamps are Firestore `Timestamp`. Emails are stored lowercase.

```
spaces/{spaceId}
spaces/{spaceId}/spots/{spotId}
spaces/{spaceId}/spots/{spotId}/photos/{photoId}
```

## `spaces/{spaceId}`

A shared set of spots.

| Field | Type | Notes |
|---|---|---|
| `name` | string | For example "Kevin and Sam's finds" |
| `ownerUid` | string | Creator. Only the owner can edit members or delete the space |
| `memberEmails` | string[] | Lowercase Google emails allowed in. Includes the owner |
| `createdAt` | timestamp | |

A user finds their spaces with `where('memberEmails', 'array-contains', email)`.

## `spaces/{spaceId}/spots/{spotId}`

| Field | Type | Notes |
|---|---|---|
| `name` | string | Required, 1 to 120 characters. Filled in from Google when a place is chosen, then editable |
| `type` | string | `antique-shop`, `antique-mall`, `estate-sale`, `thrift`, `flea-market`, `yard-sale`, `other` |
| `lat`, `lng` | number | Required. The pin position |
| `locationSource` | string | `gps`, `tap` (map tap or pin drag), `search`, or `manual` (typed coordinates). Says whether the coordinates came from a provider |
| `place` | map or null | The search result the spot came from: `{ provider, id, name?, address?, fetchedAt }`. See [Provider data](#provider-data) |
| `address` | string | The user's own address text, separate from `place.address`. Up to 300 characters |
| `notes` | string | Free text, up to 5,000 characters |
| `tags` | string[] | Lowercase, trimmed, single-spaced, deduplicated, no leading `#`. At most 30 tags of up to 30 characters each. The rules check the count and duplicates. The client enforces the rest |
| `rating` | number or null | Integer 1 to 5 |
| `hours` | string | Legacy. Removed from the app. Older spots may still have it, and the rules still accept it |
| `saleDate` | timestamp | Optional, for dated sales such as estate and yard sales |
| `photoCount` | number | 0 to 12. Changed with `increment(±1)` in the same batch as each photo add or delete. The rules require that, so the count stays true and enforces the cap |
| `coverThumb` | null | Unused. Photos show only on the spot page (see [decisions.md](decisions.md) #25) |
| `createdBy` | string | uid |
| `createdAt`, `updatedAt` | timestamp | |

Indexes: tag filtering uses `array-contains` on `tags`, which needs no composite index. Distance sorting happens on the client.

### Provider data

`place` keeps spot data portable between search providers, so switching providers needs no migration.

- **OSM (Photon), phase 2 trial only:** `provider: 'osm'`, `id` is the OSM type and number (for example `N123456`), with `name` and `address` stored. OSM data may be stored under the ODbL with attribution. Spots saved during the trial keep working.
- **Google, current:** `place` holds only `provider: 'google'`, `id` (the place ID, which Google allows storing indefinitely) and `fetchedAt`. Google's name and address are copied into the spot's own `name` and `address` fields when the place is chosen (see [decisions.md](decisions.md) #20). Coordinates from Google may be cached for 30 days, so refresh `lat` and `lng` from the place ID when `locationSource` is `search` and `fetchedAt` is older than that. Coordinates from GPS, a map tap or typed input are the user's own and need no refresh. See [decisions.md](decisions.md) #7.

## `spaces/{spaceId}/spots/{spotId}/photos/{photoId}`

| Field | Type | Notes |
|---|---|---|
| `dataUrl` | string | `data:image/jpeg;base64,...`. 1280 px on the long edge. Quality, then size, is stepped down until it is under 380,000 characters (about 280 KB). A 12 MP test image came out at 313,000 characters. The rules allow under 400,000 |
| `caption` | string | Optional, up to 200 characters. The only field that can change after upload |
| `width`, `height` | integer | 1 to 4096 |
| `createdBy` | string | uid |
| `createdAt` | timestamp | |

A Firestore document is limited to 1 MiB, so one photo per document keeps well under it. At most 12 photos per spot. Deleting a spot deletes its photos in the same batch, which the rules allow without a count change.

## Limits to keep in mind

- Spark plan: about 1 GiB stored, 50k reads and 20k writes per day. Photos in a subcollection are only read when a spot is opened.
- The `spots` listener loads every spot in a space. That is fine for hundreds or thousands of spots because photos are not in the spot document.

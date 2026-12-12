# Data model

Patina stores spaces, spots and photos in three nested Firestore collections, plus the `publicSpaces` records for shared links and the `allowed` allowlist (see [security.md](security.md)). Timestamps are Firestore `Timestamp` values, and emails are stored lowercase.

```
spaces/{spaceId}
spaces/{spaceId}/spots/{spotId}
spaces/{spaceId}/spots/{spotId}/photos/{photoId}
publicSpaces/{spaceId}
allowed/{email}
```

## `spaces/{spaceId}`

A shared set of spots.

| Field | Type | Notes |
|---|---|---|
| `name` | string | 1 to 80 characters, for example "Saturday finds" |
| `ownerUid` | string | The creator. Only the owner can change members, rename or delete the space |
| `memberEmails` | string[] | Lowercase Google emails allowed in, including the owner. 1 to 20 |
| `shared` | boolean | Optional. `true` when link sharing is on. Missing means off |
| `createdAt`, `updatedAt` | timestamp | Set by the server |

A user finds their spaces with `where('memberEmails', 'array-contains', email)`.

## `spaces/{spaceId}/spots/{spotId}`

| Field | Type | Notes |
|---|---|---|
| `name` | string | Required, 1 to 120 characters. Filled in from Google when a place is chosen, then editable |
| `type` | string | `antique-shop`, `antique-mall`, `estate-sale`, `thrift`, `flea-market`, `yard-sale`, `other` |
| `lat`, `lng` | number | Required. The pin position |
| `locationSource` | string | `gps`, `tap` (map tap or pin drag), `search`, or `manual` (typed coordinates). Says whether the coordinates came from a provider |
| `place` | map or null | The place the spot is linked to: `{ provider, id, name?, address?, fetchedAt }`. See [Provider data](#provider-data) |
| `address` | string | Up to 300 characters. Filled in from Google when a place is chosen, then editable |
| `notes` | string | Free text, up to 5,000 characters |
| `tags` | string[] | Lowercase, trimmed, single-spaced, with no leading `#` and no duplicates. At most 30 tags of up to 30 characters each. The rules check the count and duplicates, and the app enforces the rest |
| `rating` | number or null | Integer 1 to 5 |
| `hours` | string | No longer used. Older spots may still have it, so the rules still accept it |
| `saleDate` | timestamp | Optional, for dated sales such as estate and yard sales |
| `photoCount` | number | 0 to 12. Changed with `increment(±1)` in the same batch as each photo add or delete. The rules require that, so the count stays true and enforces the cap |
| `coverThumb` | null | Not used. Always null (see [decisions.md](decisions.md) #25) |
| `createdBy` | string | The creator's uid. Can't change |
| `createdAt`, `updatedAt` | timestamp | Set by the server |

Indexes: tag filtering uses `array-contains` on `tags`, which needs no composite index. Distance sorting happens on the client.

### Provider data

`place` records which provider a spot came from, so a change of provider needs no migration.

- Google: `place` holds only `provider: 'google'`, `id` (the place ID, which Google allows storing indefinitely) and `fetchedAt`. Google's name and address are copied into the spot's own `name` and `address` fields when the place is chosen (see [decisions.md](decisions.md) #20). Coordinates from Google may be cached for 30 days, so refresh `lat` and `lng` from the place ID when `locationSource` is `search` and `fetchedAt` is older than that. Coordinates from GPS, a map tap or typed input are the user's own and need no refresh. See [decisions.md](decisions.md) #7.
- OpenStreetMap, from the phase 2 trial only: `provider: 'osm'`, and `id` is the OSM type and number, for example `N123456`. These spots also store `name` and `address` in `place`, which the OpenStreetMap license (ODbL) allows with attribution. Spots saved during the trial keep working.

## `spaces/{spaceId}/spots/{spotId}/photos/{photoId}`

| Field | Type | Notes |
|---|---|---|
| `dataUrl` | string | `data:image/jpeg;base64,...`. 1280 px on the long edge. Quality, then size, is stepped down until it is under 380,000 characters (about 280 KB). A 12 MP test image came out at 313,000 characters. The rules allow under 400,000 |
| `caption` | string | Optional, up to 200 characters. The only field that can change after upload |
| `width`, `height` | integer | 1 to 4096 |
| `createdBy` | string | The uploader's uid |
| `createdAt` | timestamp | Set by the server |

A Firestore document is limited to 1 MiB, so one photo per document keeps well under it. At most 12 photos per spot. Deleting a spot deletes its photos in the same batch, which the rules allow without a count change.

## `publicSpaces/{spaceId}`

Exists only while a space is shared by link. It's what a viewer of the link can read about the space, so it holds the name and nothing else. The owner writes it in the same batch that turns sharing on or renames the space, and deletes it when sharing is turned off or the space is deleted.

| Field | Type | Notes |
|---|---|---|
| `name` | string | The space's name, kept equal to `spaces/{spaceId}.name` |
| `updatedAt` | timestamp | Set by the server |

## Limits

- Spark plan: about 1 GiB stored, 50k reads and 20k writes per day. Photos in a subcollection are only read when a spot is opened.
- The `spots` listener loads every spot in a space. That is fine for hundreds or thousands of spots because photos are not in the spot document.

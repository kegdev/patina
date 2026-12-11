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
| `name` | string | Required |
| `type` | string | `antique-mall`, `estate-sale`, `thrift`, `flea-market`, `yard-sale`, `other` |
| `lat`, `lng` | number | Required |
| `address` | string | Optional, free text |
| `notes` | string | Free text |
| `tags` | string[] | Lowercase, trimmed, deduplicated |
| `rating` | number | Optional, 1 to 5 |
| `hours` | string | Optional, free text (sales are often one-off, so no structure) |
| `saleDate` | timestamp | Optional, for dated sales such as estate and yard sales |
| `photoCount` | number | Maintained when photos are added or removed |
| `coverThumb` | string | Optional tiny data URL (about 5 to 10 KB) for list and map cards, so lists do not load full photos |
| `createdBy` | string | uid |
| `createdAt`, `updatedAt` | timestamp | |

Indexes: tag filtering uses `array-contains` on `tags`, which needs no composite index. Distance sorting happens on the client.

## `spaces/{spaceId}/spots/{spotId}/photos/{photoId}`

| Field | Type | Notes |
|---|---|---|
| `dataUrl` | string | Compressed JPEG, about 1024 px on the long edge, target 100 to 200 KB |
| `caption` | string | Optional |
| `width`, `height` | number | |
| `createdBy` | string | uid |
| `createdAt` | timestamp | |

A Firestore document is limited to 1 MiB, so one photo per document keeps well under it. The security rules cap `dataUrl` size.

## Limits to keep in mind

- Spark plan: about 1 GiB stored, 50k reads and 20k writes per day. Photos in a subcollection are only read when a spot is opened.
- The `spots` listener loads every spot in a space. That is fine for hundreds or thousands of spots because photos are not in the spot document.

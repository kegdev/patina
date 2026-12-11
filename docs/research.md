# Research notes

Background checked while planning. [decisions.md](decisions.md) records what was decided.

## Requirements

- Note antiquing and vintage sale locations on a map, with notes, tags and photos.
- Work online and offline, and be easy to use on a phone.
- Send a location to Google Maps or Apple Maps, with both offered.
- Sign in with Google.
- Let two people with separate accounts share one set of spots.
- Keep the repo public and free of any one person's backend, so each copy brings its own database.

## Firebase Storage

Since September 2024, Cloud Storage for Firebase requires the Blaze (pay as you go) plan. On the free Spark plan, storage calls return errors. Patina stores compressed photos in Firestore instead. Source: [Firebase Storage FAQ](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024).

## Google Maps Platform

Google Maps Platform needs a billing account on the Google Cloud project. Each SKU has a free monthly usage cap, for example 10,000 Dynamic Maps loads and 10,000 Places autocomplete requests. Sources: [pricing list](https://developers.google.com/maps/billing-and-pricing/pricing), [billing FAQ](https://developers.google.com/maps/billing-and-pricing/faq).

The terms of service matter for how Patina uses the data:

- Section 3.2.3(e) of the [terms](https://cloud.google.com/maps-platform/terms) forbids showing Places content on a non-Google map. That is why the map and the search both come from Google.
- The [Places policies](https://developers.google.com/maps/documentation/places/web-service/policies) allow storing place IDs indefinitely and caching Places coordinates for up to 30 days, and say not to copy and save business names or addresses. [decisions.md](decisions.md) #20 records how Patina handles this.

## OpenStreetMap search trial

During phase 2, place search used Photon over OpenStreetMap data, with a Leaflet map. OpenStreetMap found well-known antique malls but missed most small shops. "The Olde Marketplace" in Sylacauga, AL, for example, was not in OpenStreetMap at all, while Google found it on the first try. Patina switched to Google for the map and search.

## Not verified

These came from general knowledge, not from a source. Confirm them before relying on them:

- Firestore Spark-plan quotas of about 1 GiB stored, 50,000 reads and 20,000 writes per day.
- Whether Google sign-in with a popup works reliably in an app installed to the iOS home screen.

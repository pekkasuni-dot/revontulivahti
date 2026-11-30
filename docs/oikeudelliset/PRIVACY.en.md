# Privacy Policy – Aurora Atlas

Effective 2026-12-01

This policy applies to the Aurora Atlas app for iPhone and Android (App Store and Google Play,
app identifier `fi.suni.auroraweather`). Development and test versions of the app are not covered
by this policy.

## 1. Controller and contact details

Pekka Suni (sole trader), Business ID 3560478-7
Siipipeilintie 9 B 11, 90420 Oulu, Finland

Contact and privacy matters: support@suniapps.com

## 2. General

Aurora Atlas is an aurora and weather map. The app has no user accounts, no sign-in, no
advertising and no analytics. Most data (settings, saved places, location) is processed only on
the user's device.

The app does, however, have server-side parts: weather data is published on GitHub Pages and,
as a fallback address, in Cloudflare R2 storage (`data.suniapps.com`), the satellite image and
camera status are delivered through a Cloudflare Worker, error reports are
received by a Cloudflare Worker, aurora alerts (Pro) are sent through Google Firebase Cloud
Messaging (FCM), and Pro entitlements are managed with RevenueCat. These are described below.

## 3. Data processed and purposes

| Data | Purpose | Where it goes | Retention | Legal basis |
|---|---|---|---|---|
| Precise location (only with permission, one-off positioning while the app is open) | Your location on the map, forecast for your location | Nowhere; processed only on the device | Not stored precisely; see next row | Consent (operating system location permission) |
| Approximate alert area: cell number (about 0.5° × 1°, in Finland about 55 × 45 km), language and alert sensitivity level, as the name of a notification topic | Aurora alerts for the area of your own location and/or selected saved places | Google (FCM); the device subscribes to the topic itself | As long as the alert is on; turning the alert off cancels the subscription, and it lapses when the app is deleted | Service requested by the user (alerts are turned on by the user) |
| FCM registration token (a random identifier for the app installation, created by Firebase when the app starts, for all installations) and Apple APNs device token | Delivering notifications to the device | Google (FCM), Apple (APNs) | According to Google's and Apple's practices; expires when the app is deleted | Legitimate interest (technical delivery of notifications) |
| Notification permission | Showing alerts | Nowhere (operating system setting) | On the device | Consent |
| Saved places (name, coordinates, timestamps) | Saving places on the map | Nowhere; only in the app's own storage on the device | Until the user deletes the place or the app | Service requested by the user |
| Last known alert cell (cell and its centre point) | Keeps the alert for your location active until a new position replaces it | Nowhere (device) | Until the alert is turned off or the app is deleted | Service requested by the user |
| Place names per alert cell | Place name in the notification title; added on the device | Nowhere; on iPhone also in the app's own shared storage, from which the notification extension reads it | Until the app is deleted | Service requested by the user |
| Settings (language, units, weather model, layers, haptics, alert sensitivity, navigation app, etc.) | App functionality | Nowhere | On the device | Service requested by the user |
| Cache (weather data, map tiles) | Faster start-up and fallback during outages | Nowhere | On the device, replaced by newer data | Legitimate interest |
| IP address and technical request data (device type, requested address) | Fetching data and maps | Every service the app fetches data from (section 4) | According to each service's own practices (typically short-lived server logs); the controller does not collect them | Legitimate interest (technical delivery of the service) |
| Error report: error message, program stack (code file names and line numbers), app version and platform (iOS / Android). Before sending, URL query parts, decimal numbers (e.g. coordinates) and long digit sequences are removed from the text. **No** device identifier, location, places or other user data | Finding and fixing errors in the app | Cloudflare (the controller's own Worker), only when a program error occurs; at most 3 reports per launch and 10 per day from a device | 30 days; similar errors are aggregated daily into one row (count). The IP address is not stored; its hash is used only in the rate-limit counter for 2 days | Legitimate interest (app functionality) |
| Purchase data: RevenueCat's random user identifier (created at the app's first launch; no sign-in and no name), the store receipt and purchase history (product, purchase time, price and currency, store transaction ID, subscription status and expiry), store country, app and operating system version, device language. **No** advertising identifier, location, places, name or email address | Checking Pro entitlement, restoring purchases ("Restore purchases") and subscription status | Apple / Google (payment, the store's own terms) and RevenueCat, Inc. (entitlement management on behalf of the controller). The entitlement is checked from all users' devices at launch; purchase data is sent only when purchasing | As long as the controller's agreement with RevenueCat is in force or until the data is deleted on request (section 8); store payouts according to the Finnish Accounting Act | Contract (purchases) / legitimate interest (entitlement check) |
| Contact by email: sender's address and message content | Answering questions and requests | Messages are forwarded by Cloudflare's email routing to the controller's Gmail mailbox (Google) | As long as handling the matter requires | Legitimate interest / user's request |

The app does **not** send precise location, saved places, place names or coordinates to any
server. Fetching map tiles tells the map service (section 4) which area of the map is being viewed,
but not the user's location and no user or device identifier (the IP address is visible as in all
requests). The server that sends alerts only knows which notification topics exist; it does not know
who subscribes to them.

## 4. Third-party services

Each service below sees the device's IP address and ordinary technical information with each
request, according to its own practices. No location or other personal data is sent unless the
table says otherwise.

| Service | What is fetched / sent | Notes |
|---|---|---|
| Google Firebase Cloud Messaging (Google) | Alert topic subscriptions (approximate cell, language and sensitivity level), FCM token; notification delivery | Topics are subscribed only when Pro alerts are on. No Firebase Analytics or Crashlytics |
| Apple Push Notification service (Apple) | Notification delivery to iPhone | Part of notification delivery on iOS |
| GitHub Pages (GitHub / Microsoft) | Pre-fetched weather data (clouds, wind, cameras, municipal boundaries) | The app's own files are in the app package |
| Cloudflare (Workers, R2) | Satellite image and camera status; the same weather data as on GitHub Pages from the fallback address `data.suniapps.com` (R2); error reports (section 3) | Satellite image only when the layer is selected; error report only when an error occurs |
| OpenFreeMap | Base map vector tiles and map fonts | Place name suggestions and nearest-road lookup are done on the device from these tiles |
| AWS Terrain Tiles (Amazon) | Terrain shading (elevation tiles) | |
| NOAA SWPC (United States) | Aurora forecast (OVATION), Kp index, solar wind | |
| YouTube (Google) | Camera card video in YouTube's official embedded player (`www.youtube-nocookie.com`, YouTube IFrame Player API `www.youtube.com`); camera names from YouTube's oEmbed API; thumbnails from `i.ytimg.com`. **When the camera layer is on, the app opens connections to these YouTube servers in advance (connection only, no video), so Google sees the device's IP address even if no camera card is opened** | The video starts muted when a camera card is opened; the grid shows thumbnails only. The camera layer can be turned off in the layer menu, in which case no connections are opened. Google's privacy policy: https://policies.google.com/privacy |
| Camera owners | Still images directly from the owner's server | Only when a camera card or the camera grid is opened |
| Map apps (Apple Maps, Google Maps, Waze, Android's own chooser) | Coordinates of the navigation destination (on Android also the place name) | Only when the user taps the directions button; the data goes to the app the user chooses, whose own terms apply |
| Apple App Store / Google Play | Purchases and subscriptions (payment, receipt) | The stores' own terms; the controller does not see payment details |
| RevenueCat (RevenueCat, Inc., United States) | Random user identifier, receipts and purchase history, store country, app version (section 3) | The entitlement is checked at every launch. No analytics and no advertising identifiers. Privacy policy: https://www.revenuecat.com/privacy |

The app does not use a YouTube account, does not ask you to sign in and does not process your
YouTube data. The "Watch on YouTube" link opens YouTube.

### Transfers outside the EU/EEA

Data is transferred outside the EU, mainly to the United States. The services processing personal
data and their transfer mechanisms:

- **Google (Firebase Cloud Messaging; receiving email in Gmail).** Google LLC is an active
  participant in the EU–U.S. Data Privacy Framework. Firebase's data processing terms also include
  the European Commission's Standard Contractual Clauses as safeguards under Article 46 GDPR.
  Sources: [Firebase Data Processing and Security Terms](https://firebase.google.com/terms/data-processing-terms),
  [Google: Legal frameworks for data transfers](https://policies.google.com/privacy/frameworks).
- **Cloudflare (Workers, R2 storage and email routing).** Cloudflare, Inc. is an active participant in the
  EU–U.S. Data Privacy Framework. Under Cloudflare's Data Processing Addendum, transfers to the
  United States are based on the framework; if the certification lapses, the Commission's Standard
  Contractual Clauses (Decision 2021/914) apply.
  Sources: [Cloudflare Data Processing Addendum](https://www.cloudflare.com/cloudflare-customer-dpa/),
  [Cloudflare Customer SCC](https://www.cloudflare.com/cloudflare-customer-scc).
- **RevenueCat (purchase entitlement management).** RevenueCat, Inc. acts as the controller's
  processor. The data processing agreement is part of RevenueCat's standard terms. Transfers are
  based on the European Commission's Standard Contractual Clauses (Decision 2021/914, Module 2:
  controller to processor). Sources: [RevenueCat DPA](https://www.revenuecat.com/dpa),
  [RevenueCat Privacy Policy](https://www.revenuecat.com/privacy).
- **Other services** (Apple, GitHub Pages, OpenFreeMap, Amazon Web Services, NOAA, YouTube, camera
  owners) see the IP address in ordinary network traffic and process it according to their own
  privacy policies.

## 5. Data stored on the device

- Saved places, the last known alert cell and place names for notifications in the app's own
  storage. On iPhone, the names are also in the app's shared storage so the notification extension
  can add the name to the notification.
- Settings in the app's internal storage.
- Cache: weather data and map tiles.

## 6. Backups

The device's own backups may contain the data above: on iPhone, iCloud or computer backups; on
Android, Google's automatic backup. Backups are in the user's own account; the controller cannot
see them.

## 7. No tracking

No analytics, no advertising, no advertising identifiers, no tracking across apps or websites and
no tracking cookies. Error reports (section 3) contain no identifier and cannot be linked to a
device or user.

## 8. Your rights

Since the data is mostly only on the device, you control it yourself:

- Saved places can be deleted one by one in the app.
- Turning alerts off cancels the notification topic subscriptions.
- Deleting the app removes all data stored on the device and invalidates the FCM token.
- Location and notification permissions can be withdrawn in the device settings.
- Purchases and subscriptions are managed and cancelled in your Apple or Google account.
- Deleting purchase data stored in RevenueCat: send the order number from your receipt (Apple's
  Order ID or Google's order number starting with GPA) to support@suniapps.com. The controller
  deletes the customer's data from RevenueCat. The stores' own receipts remain in your Apple or
  Google account according to the store's practices.

You have the right to be informed about the data processed about you, to request rectification or
erasure, to object to processing and to lodge a complaint with a supervisory authority (in Finland
the Office of the Data Protection Ombudsman, tietosuoja.fi). Requests: support@suniapps.com. The
controller cannot link notification topics or IP addresses to an individual user.

## 9. Children

The app is not directed at children under 13, and no data about children is knowingly collected.

## 10. Changes

This policy is updated when the app's data processing changes. The current version is at
https://suniapps.com/aurora/privacy/ (in Finnish https://suniapps.com/fi/aurora/privacy/).
Material changes are announced in the app's release notes.

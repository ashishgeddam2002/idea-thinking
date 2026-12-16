# What this app stores (Stage A)

Status: describes the code in this folder as written. Not legal advice. It does not claim DPDP Act compliance; see [../docs/privacy_design.md](../docs/privacy_design.md) for the design intent and the open legal questions.

**Principle:** vehicle code and position only. No patient, caller, crew-name, phone-number or hospital-admission data is requested, stored or shown anywhere. Vehicle codes should be the operator's own short code (for example `AMB-017`), not a registration number.

## On the server (in `var/`, created at first start, git-ignored)

| File | Field | Why | Kept for |
|---|---|---|---|
| `store.json` → **runs** | `id` (random 96-bit, also the ETA link id), `operatorId`, `vehicle`, destination (hospital list id, name, lat, lon), `siren` flag, `status`, `startedAt`, `updatedAt`, `endedAt`, `endReason`, last position, last 20 positions, point count | Run state, live board, ETA link | Until 30 days after the run ended (`RETENTION_DAYS`), then deleted |
| `store.json` → **positions** | per fix: time, latitude, longitude, speed (if the phone reports one) | Replay of the run, speed and ETA, aggregates | Same as above |
| `store.json` → **summaries** (aggregates) | `id`, `operatorId`, `vehicle`, `startedAt`, `endedAt`, duration, seconds below 10 km/h, tracked seconds, distance in metres, `endReason` | Response-time report. **No coordinates, no destination.** | Until you delete them by hand, or `AGGREGATE_RETENTION_DAYS` if set |
| `operators.json` | operator `id`, display `name`, crew `code`, dispatcher `key` (plain text) | Access control. Random codes are generated at first start. File mode 0600. | Until you edit or delete it |
| `secret.key` | 32 random bytes that sign run tokens (HMAC-SHA256). Mode 0600. | Only the crew device that started a run can post positions | Until deleted (deleting it invalidates all running runs) |

Not stored: device identifiers, IP addresses, user agents, GPS accuracy, heading, altitude, crew names, phone numbers, patient or caller details, hospital admission data. The server writes no request log; it prints only start-up lines. (A hosting provider or reverse proxy in front of it may log IP addresses; check theirs.)

Retention is enforced by `src/retention.js`: at start-up and then at most once an hour, ended runs older than `RETENTION_DAYS` are removed together with their positions. Active runs are never purged. A run that goes silent for 5 minutes (`STALE_RUN_MIN`) is ended by the server. The end-to-end test checks that coordinates are gone from the store after 31 days and from the file after a flush. **Not covered:** copies in backups, disk snapshots or hosting-provider logs that you make or that your host makes.

## Who can see what

| Who | Sees | How access works |
|---|---|---|
| Crew phone | Own run only | Run token (HMAC-signed, expires after 8 h or run end). Stored in the phone browser's `localStorage` (`crewRun`) until the run ends. |
| Dispatcher | Active runs and reports of **their operator only** | Dispatcher key in the URL (`?key=`). Keys can appear in browser history and in any proxy logs; use https and do not paste the URL into chats. |
| Anyone with an ETA link | Vehicle code, destination point, current position, ETA estimate, status, expiry time | The link id is random and unguessable but **is not a password**: anyone you send it to can forward it. It stops working 30 minutes after the run ends (HTTP 410). The page has `noindex`. |
| Hospital/family | Same as above | Same link |

## Third parties

No analytics, tracking pixels, fonts or ad scripts. Exactly two outside hosts are contacted by browsers, only on the **dispatcher board and ETA link pages** (not the crew page):

1. `unpkg.com`: serves the Leaflet 1.9.4 map library (pinned version, subresource-integrity hash). It sees the viewer's IP address and user agent.
2. `tile.openstreetmap.org`: serves map tiles. It sees the viewer's IP address, user agent, the `Referer` (set to the site origin only, never the `/track/<id>` path) and which map tiles are requested, which reveals the area being viewed. See the [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/) and [OSMF privacy policy](https://osmfoundation.org/wiki/Privacy_Policy). Tile use here is light; for heavier use switch to a tile provider under its own terms.

A Content-Security-Policy header limits scripts to this site and `unpkg.com`, and images to this site and OSM tiles.

## Known gaps (not fixed in Stage A)

1. The server speaks plain http. Put it behind https (needed anyway: phone browsers block geolocation on plain http except `localhost`).
2. Operator codes and dispatcher keys are stored in plain text and are shared secrets; there are no personal logins and no audit log.
3. Summaries (vehicle, times, distance) are kept indefinitely by default. They contain no coordinates, but a vehicle code with times of day is still operational data of the operator.
4. Crew location is personal data of the crew. The operator should tell crews that location is collected during runs only, and get consent (see privacy_design.md section 2).
5. No data-subject request tooling (access, correction, erasure). To erase a vehicle's history today: delete the matching entries from `store.json` while the server is stopped.

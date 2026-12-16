# Corridor backend and partner API

Backend for the ambulance-alert pilot: route prediction, corridor builder, Ed25519 signing, area pub/sub and a server-to-server partner API.
Design sources: [mvp_architecture.md](../docs/mvp_architecture.md), [privacy_design.md](../docs/privacy_design.md), [alert_message_spec.md](../docs/alert_message_spec.md).
Status: **prototype, runs and is tested on this machine only. Nothing here has been tried on a phone, a road or with a real operator.**
Labels: **FACT** (observed in this build, or linked), **ESTIMATE**, **OPINION**, **UNVERIFIED**. Cost to run: ₹0 (all open-source; no paid service, no public API called by the code).

```
crew device --signed report--> POST /v1/crew/report --verify, replay check--> Engine
                                                                               |  OSRM (local) route, cached while on route
                                                                               |  corridor builder: next 300-800 m, way ids, layers, ETA
                                                                               |  Ed25519 sign
                                                       MQTT topic corridor/v1/<geohash5>  <--- phones subscribe to own cell + 8 neighbours
                                                       GET /v1/corridors?cell=...         <--- partner servers (read-only token)
```

## Run it

Needs Node 20+ (tested on 22.23). No database.

```bash
cd backend && npm install
npm test                      # 47 tests; output saved in results/test_output.txt
npm start                     # synthetic map unless a real index + OSRM are present; the banner says which
```

**Real Hyderabad roads** (needs Docker and `osmium-tool`; downloads ~100 MB; runs OSRM locally, never the public demo server):

```bash
scripts/osrm_setup.sh         # download Telangana extract, cut Hyderabad bbox, osrm-extract/partition/customize, build way index, start OSRM on 127.0.0.1:5000
npm start                     # now: MAP: OpenStreetMap index ..., router: OSRM
```

Register a crew device and a partner (files go to `data/*.local.json`, git-ignored):

```bash
npm run keygen                                  # DEV: prints a key pair. Real devices keep the private key on the device.
npm run keys -- register AMB-017 <public_key_b64u> "Operator name"
npm run keys -- partner-add acme corridors:read,outcomes:write,outcomes:read   # token shown once
```

Ports (env): `HTTP_PORT` 8080, `MQTT_PORT` 1883, `MQTT_WS_PORT` 8083 (MQTT over WebSocket), `OSRM_URL`, `ADMIN_TOKEN` (enables `/v1/admin/metrics`), `CORRIDOR_TTL_S` (10). The default bind is 127.0.0.1; **there is no TLS** in this build.

Replay / load test (starts its own server process, replays signed tracks, prints latency):

```bash
node scripts/loadtest.js --vehicles 100 --phones 20 --duration 30 --period-ms 2000
```

## What it does, per requirement

| # | Requirement | Where | Notes |
|---|---|---|---|
| 1 | Route prediction on OSM | `src/router/osrm.js`, `scripts/osrm_setup.sh`, `scripts/build_way_index.js` | OSRM v5.27.1 (image `ghcr.io/project-osrm/osrm-backend`) on the Telangana extract cut to a Hyderabad bbox. The client **refuses** `router.project-osrm.org`. |
| 2 | Corridor builder | `src/corridor.js` | Lookahead = speed × 60 s clamped to 300-800 m; segments ≤ 120 m and ≤ 30° turn; each has `way_id`, `layer` (+ source), `bridge`, `tunnel`, `oneway`, `dir`, `s0_m/s1_m`, `eta_s/eta_end_s`, geometry. Rebuilt on every crew report (crew sends every 2-3 s). TTL 10 s. |
| 3 | Signing | `src/sign.js`, `src/registry.js` | Ed25519 (Node `crypto`). Crew device keys registered by the operator; sequence numbers + timestamps; replay rejected. |
| 4 | Pub/sub by area | `src/broker.js` | Aedes MQTT, topic `corridor/v1/<geohash5>`. |
| 5 | Partner API | `src/http.js`, `openapi.yaml` | `GET /v1/corridors?cell=`, read-only tokens, `GET /v1/keys`, optional `POST/GET /v1/outcomes` (counts only). |
| 6 | Replay + load test | `scripts/loadtest.js`, `results/` | See measurements below. |
| 7 | Tests | `test/` | 47 tests, output in `results/test_output.txt`. |

### Message format (compatible with the draft in mvp_architecture.md, with additions)

Corridor fields in the draft are kept (`v, vehicle, seq, t, ttl_s, state, segments[{way_id, layer, dir, s0_m, s1_m, eta_s}], pos, sig`). **Differences the driver-app and crew-app work should know:**

* `dir` is the segment's direction of travel in **degrees clockwise from north** (the alert spec tests "heading within 45° of the segment direction").
* Added: `kid` (which server key), `t_ms`, `siren`, `map` (`osm`|`synthetic`), `lookahead_m`; per segment `layer_src`, `bridge`, `tunnel`, `oneway`, `eta_end_s`, `geom` (polyline, 5 decimals). `geom` lets a phone without a tile index test position and time-to-arrival; drop it later if message size matters.
* `seq` is strictly increasing per vehicle and seeded from the server's millisecond clock, so a server restart never goes backwards. The example `1042` in the draft is not what you will see.
* `layer: null` or `way_id: 0` means "unknown": the phone must not alert on that segment (spec: layer unknown means no alert).
* When the siren flag is off, `segments` is empty. `ENDED` / `CANCELLED` are published as corridors with no segments so phones cancel at once.
* No hospital, patient, caller or crew field exists. The destination point is used on the server to route and is not republished. Crew reports are checked against an **allow-list** of fields; any other field (for example `patient_name`) is rejected (tested).
* Not built: the optional webhook `POST /v1/corridors/events` from the architecture draft (only the outcomes endpoint was asked for).

**Crew report** (crew device → `POST /v1/crew/report`): `{"v":1,"vehicle":"AMB-017","seq":<int>,"t_ms":<unix ms>,"state":"EMERGENCY_RUN|ENDED|CANCELLED","siren":true,"pos":{"lat","lon","speed_mps","heading_deg"},"dest":{"lat","lon"},"sig":"..."}`. `dest` is required on the first report of a run. A millisecond clock is a valid `seq`. Positions older than 10 s or more than 5 s ahead, and any non-increasing `seq`, are rejected. For the stage-A web crew app the signature may be produced by the app's own server holding the operator key (as the architecture draft says); browser Ed25519 support was not checked here (**UNVERIFIED**).

### Signature format and the public key the driver app needs

* The wire message is a JSON text whose **last member** is `"sig":"<base64url, 86 chars>"`. The signed bytes are the exact received text with that member removed and the closing `}` restored. **Verifiers slice the text; they never re-serialise JSON**, so there is no canonical-JSON or float-formatting mismatch between Node, Kotlin and a browser. Code: `splitMessage` / `verifyMessage` in `src/sign.js`; phone-side reference in `src/matcher.js` (`CorridorVerifier`, `matchPointInCorridor`).
* `GET /v1/keys` returns RFC 8037 OKP JWKs: `{kid, kty:"OKP", crv:"Ed25519", x:<raw 32-byte public key, base64url>, spki_b64}` ([RFC 8037](https://www.rfc-editor.org/rfc/rfc8037), [RFC 8410](https://www.rfc-editor.org/rfc/rfc8410) for the SPKI layout; the SPKI prefix is checked in a test). Bundle the keys in the app, select by `kid`. Rotation: add a new key to `server_key.local.json` (last entry signs); there is no rotation CLI yet.
* Phone checks (all in `CorridorVerifier.verify`): signature, `ttl_s` in (0, 60], not expired (`t_ms + ttl_s·1000`), not more than 5 s in the future, `seq` greater than the last seen for that vehicle.
* Whether Android's platform crypto offers Ed25519 on the target API levels, or the app needs libsodium, BouncyCastle or Tink, was **not checked** (**UNVERIFIED**).
* The Ed25519 primitive is checked against RFC 8032 test vector 1 ([RFC 8032 §7.1](https://www.rfc-editor.org/rfc/rfc8032#section-7.1)).

### Pub/sub: why MQTT on Aedes (and what that costs)

* **Choice: MQTT over a held connection (3.1.1 is what the tests use; Aedes 2.x also advertises MQTT 5, untested here), embedded broker [Aedes](https://github.com/moscajs/aedes) (MIT as installed: v2.1.0), plus MQTT-over-WebSocket on the same broker.** Reasons: (1) topic-per-cell fan-out needs no per-driver state on the server; (2) the architecture draft already prefers a held MQTT connection over FCM for the alert path; (3) Aedes is one `npm install` in the same process, which suits ₹0 and a solo founder, and its authorisation hooks let the rules below be enforced in about 40 lines (`src/broker.js`); (4) plain WebSocket would mean inventing our own subscribe protocol and reconnect semantics.
* **Cost / OPINION:** a single-threaded Node broker will not be the final answer. Mosquitto or EMQX should be lighter at scale (**OPINION**, not benchmarked here: Mosquitto was not installed or run). The topic scheme and authorisation rules carry over; swapping it is a next step.
* **Rules enforced** (all tested over a real socket): clients can never publish (corridors are published only by the backend); subscriptions only to exact `corridor/v1/<5-char geohash>` topics, so `#`, `+` and `$SYS` are refused; at most 9 cells per anonymous client (own cell + 8 neighbours), 100 for a partner; QoS 0 and never retained, so a phone that was offline gets nothing stale.
* **Privacy, honestly stated:** no driver position is ever sent to or accepted by this server; the only thing a subscription reveals is a coarse cell. A geohash-5 cell is about 4.89 × 4.67 km at Hyderabad's latitude (computed from the cell bounds), and subscribing to the 3 × 3 neighbourhood hides which cell the phone is in, as the privacy doc proposes. This code does not log connections, client ids or topics, and stores no tracks (the engine keeps only the latest corridor per vehicle, in memory, for the TTL). The TCP peer address and anything a reverse proxy or the host logs are outside this code. The privacy doc's open problem (a coarse area is still revealed) is unchanged.

### Partner API

See [`openapi.yaml`](openapi.yaml) (validated with `openapi-spec-validator`). Read-only tokens (`x-api-key` or `Authorization: Bearer`), stored as SHA-256 hashes, with scopes (`corridors:read`, `outcomes:write`, `outcomes:read`) and a per-token rate limit (token bucket, default 120 requests/min, `429` + `Retry-After`). `GET /v1/corridors` returns the signed messages as strings, byte-identical to the MQTT payloads, so the same verifier works. Outcomes accept exactly `{cell, window_start, alerts_shown, slowed_or_moved}`; any other field (device id, coordinates, rider id) returns 400 (tested), and rows with fewer than 5 alerts are returned as `suppressed` (a design choice, not a legal threshold). **No rider data goes in or out.** No uptime or rate promise (as the architecture draft says).

## What is synthetic

* **`data/synthetic_graph.json`**: an invented road layout (divided main road, flyover over a signalised cross road, parallel service road), way ids from 9,000,001 upward are fake. It is generated by `scripts/gen_synthetic_graph.js`, labelled `meta.source: "SYNTHETIC"`, and corridors from it carry `map: "synthetic"`. It is used by the unit and end-to-end tests so they are hermetic, and as the automatic fallback if OSRM or the real index is missing. It has its own small Dijkstra router (`src/router/synthetic.js`), which is not a substitute for OSRM.
* **Ambulance tracks** in the replay and load test are ideal polylines at constant speed along routes between 12 approximate landmark coordinates in Hyderabad (not hospitals, coordinates not verified). **No GPS noise, no stops, no lane changes.**
* **Mock phones** are MQTT clients on the same machine. **Crew and server keys** are generated locally.
* **Real, not synthetic:** the road data. Telangana extract downloaded from the [openstreetmap.fr extracts](https://download.openstreetmap.fr/extracts/asia/india/telangana.osm.pbf) (state file timestamp 2026-12-09, 104 MB), cut to lon 78.20-78.70, lat 17.20-17.65 with osmium, routed by OSRM v5.27.1. The index built from it has 199,332 drivable ways, 1,917 of them tagged layer, bridge or tunnel. Contains OpenStreetMap data © OpenStreetMap contributors, ODbL.
* **Geofabrik (the preferred host) and the Overpass API were unreachable** from the build environment (egress proxy closed the tunnel; observed on `download.geofabrik.de` and `overpass-api.de`). The openstreetmap.fr mirror and GitHub Container Registry worked. If you can reach Geofabrik, set `OSM_URL=https://download.geofabrik.de/asia/india/telangana-latest.osm.pbf` ([Geofabrik India page](https://download.geofabrik.de/asia/india.html)); not tested from here.

## Measurements (LOCAL TEST MACHINE, not field)

Environment: cloud container, 4 vCPU Intel Xeon @ 2.30 GHz, 15.7 GB RAM, Node 22.23.5, loopback network. **The load generator, the 20 mock phones, OSRM (Docker) and the server all share these 4 cores.** Real Hyderabad map and OSRM. One run per configuration (raw results in `results/loadtest_*.json`); run-to-run spread was not measured, so treat the figures as indicative. "Server-side" = a signed report has arrived and is verified → the corridor has been handed to the broker for all its cells (includes verify, corridor build, signing and broker publish; excludes HTTP parsing and the network). Times in ms.

| Load (reports/s) | Steady-state refresh, route cached: p50 / p95 / p99 / max | First report of a run (calls OSRM): p50 / p99 / max | OSRM call alone: p50 / max | HTTP round trip at client: p50 / p99 / max | Errors |
|---|---|---|---|---|---|
| 10 vehicles @ 2 s (5/s) | 0.61 / 1.24 / 1.92 / 7.2 | 7.1 / 19 / 19 (n=10) | 4.6 / 6.0 | 1.9 / 11 / 23 | 0 of 150 |
| 100 vehicles @ 2 s (50/s) | 0.40 / 0.90 / 1.66 / 5.4 | 5.7 / 21 / 43 (n=100) | 3.6 / 42 | 1.2 / 9.1 / 44 | 0 of 1,500 |
| 500 vehicles @ 2 s (250/s) | 0.41 / 1.00 / 2.54 / 6.6 | 8.7 / 151 / 157 (n=513) | 5.9 / 124 | 0.9 / 82 / 296 | 0 of 7,500 |
| 100 vehicles @ 0.2 s, 10× faster (500/s) | 0.28 / 1.06 / 3.23 / 33 | 208 / 304 / 307 (n=100) | 188 / 235 | 0.7 / 123 / 542 | 0 of 10,000 |

Reading it: with a cached route plan the server-side step took about 0.3-0.6 ms at the median and about 2-3 ms at p99 on this machine. Route computation (first report, or after leaving the route) dominates the tail: about 4-6 ms per OSRM call when idle, and 100-300 ms when hundreds of first reports arrive in the same second (the 500-vehicle start-up burst and the 500 reports/s stress run). In the 500-vehicle run 13 vehicles were re-routed beyond their first report (513 route calls for 500 vehicles); **the cause was not investigated**. The server process used 23-45% of one core (all CPU of its process, from `/proc`) and 0.5-0.8 GB RSS, most of it the in-memory Hyderabad index.

Mock-phone delivery (POST start → corridor received by an MQTT subscriber, ms-resolution `Date.now`, one measured phone among 20 with 9 subscribed cells; the 5/s run had 2 phones): p50 1-2 ms up to 250 reports/s and 15 ms at 500/s; p99 22 ms (5/s), 14 ms (50/s), 80 ms (250/s), 315 ms (500/s). Only reports whose corridor touches the phones' 3 × 3 cell block are counted (`n` differs between runs), so these are subsets. At 500 reports/s × 20 phones the Node broker had to send about 10,000 messages/s on a shared CPU, which is where the tail grows.

**What these numbers do not say:** nothing here includes a mobile network, a phone's radio wake-up, an Android foreground service, TLS, a real GPS fix, or any production-sized fan-out. The gate in the architecture draft (median delivery under 5 s, p95 under 15 s) is about the field path; this test only shows that the server-side part is small on a laptop-class machine.

## Tests (47; `npm test`, full output in `results/test_output.txt`)

* **Geometry** (`test/corridor.test.js`): 300-800 m clamp; contiguous, ≤120 m segments with monotone ETA; direction; **flyover**: bridge way with `layer 1` in the corridor and the at-grade way under it never listed; a phone under the flyover (same lat/lon, layer 0) not matched, on it matched, layer unknown never matched; **divided carriageways**: the opposite carriageway 18 m away and a service road 21 m away are different ways and do not match, and a wrong-way driver on the same one-way carriageway gets no alert; TTA window; off-route; unmapped edges give `way_id 0`.
* **Signing** (`test/sign.test.js`): round trip, tampering with body or signature, wrong/unknown/revoked key, signature moved onto another body, key formats, RFC 8032 vector.
* **Replay and TTL** (`test/replay_ttl.test.js`): duplicate and lower `seq`, stale and future timestamps, replay after a server restart blocked by the timestamp, allow-list schema, phone-side replay, TTL boundaries at 9,999 / 10,000 ms, `ttl_s` above 60 rejected, siren-off and `ENDED` corridors.
* **End to end** (`test/e2e.test.js`): real HTTP + real MQTT broker; mock phone subscribes to its 3×3 cells, verifies signatures and does point-in-corridor matching for 10 phone positions; far-away phone gets nothing; broker refuses publishes, wildcards and a 10th cell; MQTT over WebSocket delivers a verified corridor; partner auth, scopes, rate limit, TTL expiry via REST; outcomes counts-only and suppression.
* **Real OSM** (`test/osrm.integration.test.js`): runs only if local OSRM and the real index exist, otherwise reports each test as skipped with the reason. On this machine: every routed edge mapped to an OSM way (0 of 1,637 edges lacked one across 3 routes in an ad-hoc probe run during development, not a committed test; the committed test checks the Hitec City → Secunderabad route), the route Hitec City → Secunderabad includes OSM way 852586032 (Durgam Cheruvu Bridge, `layer=1`, `bridge=yes`) and a corridor cut 300 m before it carries that way on layer 1.
* **Mutation check (manual, once):** disabling the replay guard, or both layer checks, made tests fail; disabling either layer check alone did not, so a test now proves each works on its own (defence in depth).

## Limits (read before relying on any of this)

1. **Divided roads depend on OSM mapping.** Where OSM maps a dual carriageway as one two-way way, both directions share a `way_id` and only the 45° heading test separates them. Flyover handling needs `layer`/`bridge`/`tunnel` tags to be right; untagged ones default to layer 0 (flagged `layer_src: default`). Not audited against Hyderabad ground truth.
2. **The phone still has to know its own layer.** The spec says "layer unknown means no alert"; GPS gives no reliable layer, so on flyovers the alert may stay silent. This backend can only supply correct layers; estimating the phone's layer is open (next steps).
3. **ETA is a constant-speed estimate** from the current speed (OSRM edge speeds only when nearly stopped). Not validated against real ambulance runs.
4. **OSRM car profile only**: no emergency-vehicle behaviour (contra-flow, red lights), no live traffic. Contra-flow is out of the alert's scope in the pilot anyway (alert spec case 7).
5. **Single process, in-memory state, no TLS, no persistent log store, no retention jobs.** Restart drops active runs (the crew app's next report restarts the corridor). The build stores no tracks at all, so the privacy doc's 30-day track retention is not exercised.
6. **Key handling is dev-grade**: private server key in a local file (mode 600), no HSM, no rotation tooling, no operator onboarding flow. Crew device attestation does not exist: a registered key signs whatever its holder sends, which matches the privacy doc's own caveat (a crew member can still falsely set "emergency").
7. **No GPS noise, no multi-lane model, no real phones** in any test. Outcomes aggregation is in memory.
8. Rate limits and SLOs are not promised.

## Next steps

1. Wire the driver-app prototype to this: bundle `GET /v1/keys`, subscribe to the 3×3 cells, port `CorridorVerifier` + `matchPointInCorridor`; then measure phone-side delivery on borrowed phones (the real latency gate). Settle Ed25519 support on the target Android versions first.
2. Add GPS noise, stops and wrong-snap cases to the replay, and compare corridor `way_id`/`layer` against a few real Hyderabad flyovers and dual carriageways walked or driven by the founder; decide how a phone estimates its layer.
3. Move to a hosted free-tier server (India region, TLS, a real broker such as Mosquitto behind the same topics), and connect the crew/dispatch web app's report calls to `POST /v1/crew/report`.

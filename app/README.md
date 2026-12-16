# Stage A: ambulance crew page, dispatcher board, ETA link, response-time report

Pilot software for private ambulance operators. It runs on a laptop at zero cost: Node.js only, **no npm dependencies**, no database server, no API keys. Plan and context: [execution plan](../docs/execution_plan.md), [architecture §6.1](../docs/mvp_architecture.md), [privacy design](../docs/privacy_design.md). What is stored, exactly: [PRIVACY.md](PRIVACY.md).

Status: built and tested on one machine with synthetic data. **No real ambulance, operator or crew has used it.** There are no customers and no field results. Not legal advice. No novelty or patent claim.

## Run locally in 5 commands

Needs Node.js 22 or newer ([nodejs.org](https://nodejs.org/)).

```bash
git clone https://github.com/ashishgeddam2002/idea-thinking.git && cd idea-thinking/app   # 1
git checkout claude/app-stage-a                                                            # 2 (until merged)
npm start                                                                                  # 3 prints the crew code and the dispatcher URL
# open the printed  http://127.0.0.1:3000/dispatch?key=...  in a browser, then in a second terminal:
npm run demo                                                                               # 4 replays 3 SYNTHETIC routes (about 14 min, real time)
npm run test:all                                                                           # 5 unit + end-to-end tests
```

`npm start` creates `var/operators.json` with random codes the first time. Open the printed `/crew` page on the same laptop, type the operator code, pick a destination and press Start; Chrome's DevTools → Sensors can fake a location. For a **real phone** you need https (see [deployment](#free-deployment-options-all-unverified)); phone browsers block geolocation on plain `http://` addresses other than `localhost`.

`node scripts/replay.js --route syn-hitec-nims --speed 1` plays one route; `--speed 5` plays faster, but then the server's own speed and ETA numbers look 5 times too fast (the timestamps are compressed). Use `--speed 1` for honest demos.

## How the pieces fit

```
 Crew phone (/crew)  --POST /api/runs/:id/positions (Bearer run token)-->  server.js
   GPS every 2.5 s, queue, drop >10 s                                      src/http.js    routes, headers, rate limits
                                                                           src/service.js runs, validation, SSE hub, sweep
 Dispatcher (/dispatch?key=)  <--SSE /api/dispatch/stream-----------------  src/store.js   JSON file (swap for Postgres)
 Hospital/family (/track/:id) <--SSE /api/track/:id/stream----------------  src/eta.js     estimate
 Operator (/report?key=, /report.csv?key=) <-- summaries -----------------  src/report.js, src/summary.js, src/retention.js
 scripts/replay.js  --same API as a crew phone-->                           src/token.js   HMAC run tokens
```

| Piece | What it does | Notes |
|---|---|---|
| Crew page `/crew` | Start run (operator code, vehicle code, destination from `data/hospitals.json`), siren toggle, end run. Samples the browser GPS every 2.5 s, queues while offline, **drops anything older than 10 s**, requests a screen wake lock, warns when the page was hidden. | Resumes after a page reload (token kept in `localStorage`). |
| Dispatcher `/dispatch?key=` | Live list and Leaflet/OpenStreetMap map of **active** runs of one operator; copy-ETA-link button; STALE flag after 15 s. | If tiles or the map library fail, the coordinate list remains. |
| ETA link `/track/:id` | Read-only: vehicle code, destination, position, status, ETA. Valid while the run is active and **30 minutes after it ends**, then HTTP 410. | ETA = straight-line distance ÷ average speed of the last 30 s. **Estimate only**, labelled on screen. Ignores roads, so it is usually too optimistic. |
| Report `/report?key=` | Per operator, per vehicle, per IST day: runs, median and p90 duration, time below 10 km/h. CSV at `/report.csv?key=`; the HTML page prints cleanly. | Duration = Start tap to End tap. p90 is nearest-rank, so with 3 runs it is the longest run. See the notes on the page. |
| Replay `scripts/replay.js` | Plays JSON routes through the real API. Three **synthetic** Hyderabad routes in `scripts/routes/` (straight lines between approximate landmark coordinates, invented speeds, vehicles `SYN-01..03`). | Not real roads, not recorded data. |
| Privacy | Vehicle code and position only; random run ids; HMAC-SHA256 run tokens (a token only works for its own run, expires after 8 h); raw tracks deleted after `RETENTION_DAYS` (default 30), aggregates kept; no analytics; only Leaflet (pinned, SRI) and OSM tiles from outside; strict CSP. | Details and gaps: [PRIVACY.md](PRIVACY.md). |

### Configuration (environment variables)

| Variable | Default | Meaning |
|---|---|---|
| `PORT`, `HOST` | `3000`, `127.0.0.1` | Set `HOST=0.0.0.0` to accept connections from the network |
| `DATA_DIR` | `app/var` | Where `store.json`, `operators.json`, `secret.key` live |
| `RETENTION_DAYS` | `30` | Raw tracks and run records deleted this long after a run ends |
| `AGGREGATE_RETENTION_DAYS` | keep | Optional limit for report aggregates |
| `TRACK_LINK_TTL_MIN` | `30` | ETA link life after the run ends |
| `STALE_RUN_MIN` | `5` | Silent runs are ended by the server (end time = last position received) |
| `TOKEN_SECRET`, `OPERATORS_FILE`, `HOSPITALS_FILE` | file / file / `data/hospitals.json` | Use `TOKEN_SECRET` on hosts with no persistent disk |

`data/hospitals.json` is an **illustrative** list: public hospital names with **approximate coordinates typed from memory, not verified**. Replace it with a surveyed list before real use.

### Moving to Postgres or Supabase later
All storage calls go through the small interface at the top of `src/store.js` (runs, positions, summaries; no table for people). Implement the same methods with a SQL client (they are synchronous now; make them `async` and add `await` in `src/service.js` and `src/retention.js`). Row-level security per operator is the next thing to add there, as [execution_plan §5.1](../docs/execution_plan.md) says.

## Tests

`npm test` runs 38 unit tests (ETA, retention, tokens, stats and report, summary, service rules, store). `npm run test:e2e` starts the real server, replays a short synthetic track in real time, checks tokens, CSP, ETA link, CSV and HTML report, then repeats three full synthetic routes in-process on a virtual clock to check the report numbers against values computed independently from the route definitions, link expiry at 30 minutes, and that raw tracks are deleted after 31 days while report numbers survive. Re-run everything with `npm run test:all`; it exits non-zero on any failure.

Also checked by hand in headless Chromium with a mocked GPS: crew start, send, siren, end; dispatcher board with the map and attribution; ETA page; report page; no console errors. **Not tested:** any real phone, real GPS, real mobile network, iOS Safari, or Android battery-saver behaviour.

## What it cannot do

1. **No background tracking.** A web page cannot reliably read GPS with the screen off or while another app is in front. The crew page asks for a wake lock and shows a warning, but if the phone locks, Android may stop the page and the dispatcher sees the run go STALE (and the server ends it after 5 minutes of silence). This is the stage A limit in [architecture §6.1](../docs/mvp_architecture.md) (**OPINION**, not tested on real phones yet; the execution plan schedules that test).
2. **No alerts when the screen is off**, and no driver or rider alerts at all. The give-way alert is separate work and needs a native Android foreground service. This app must not be used as the crew source for any public-road alert test.
3. **Not a live-safety system.** It shows where a phone says it is. GPS can be wrong near flyovers and tall buildings; positions can be seconds old.
4. **ETA is crude** (see above). No routing, no traffic.
5. Plain http only; no HTTPS, no personal logins, no audit log, no password reset. Operator codes and dispatcher keys are shared secrets.
6. **One server process, one JSON file.** A measurement on this container: 1,500 runs of 400 points each is a 32 MB file and a 210 ms synchronous write (re-written at most every 3 s while data changes). Fine for a trial with a few ambulances; **not measured on a phone or a real host**, and not for many operators.
7. No dispatcher-assigned runs, run stages (called, at scene, left scene), shift roster or Telugu/Hindi labels yet; those are V1/V2 in [execution_plan §1.2](../docs/execution_plan.md).
8. Raw tracks are deleted from the store; copies in backups or host snapshots are not.

## Free deployment options (all UNVERIFIED)

I did **not** open any link below, read any provider's current pricing or limits page, or deploy or try anything in this session. Check each yourself. What the app needs: a long-running Node 22 process (it holds SSE connections and timers, so a serverless function platform is a poor fit), https in front, and ideally a persistent disk (or use `TOKEN_SECRET` plus accept that free hosts with ephemeral disks lose `store.json` on restart). Hosting in India is simpler for data-protection reasons (**OPINION**, [privacy_design §4](../docs/privacy_design.md)); I have not checked which free options have an India region.

| Option | Idea | Unverified points |
|---|---|---|
| Your laptop + a free tunnel, for example [Cloudflare quick tunnels](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/do-more-with-tunnels/trycloudflare/), ngrok free, or localhost.run | Gives an https URL to your laptop so a phone can use geolocation. Good for demos and a first walk-in test. | Current free terms, URL stability, rate limits; the laptop must stay on. A tunnel provider sees the traffic. |
| A free-tier web-service host such as [Render](https://render.com/pricing), [Fly.io](https://fly.io/docs/about/pricing/) or [Railway](https://railway.com/pricing) | `npm start` from this folder, set `HOST=0.0.0.0`, `PORT` from the platform, `TOKEN_SECRET`, `DATA_DIR` on a volume if offered | Whether a free tier exists today, sleep-when-idle (a sleeping server cannot receive positions), disk persistence, regions |
| An always-free cloud VM such as [Oracle Cloud Always Free](https://www.oracle.com/cloud/free/) | Run under `systemd` or `pm2`, with Caddy or nginx for https | Availability, sign-up needs a payment card (**UNVERIFIED**), India region |
| A spare PC or Raspberry Pi at the operator's office + tunnel | Data stays on site | Power cuts, security of the device |

## Next steps

1. **Test on real phones in a moving vehicle** (your plan's week-2 test, [execution_plan §3](../docs/execution_plan.md)): https tunnel, two Android phones, a 20-minute drive. Measure how long GPS keeps flowing with the screen locked, with and without the wake lock, and record the loss rate. Fix what breaks before showing any operator.
2. **Add run stages and a verified hospital list (A-V1):** one-tap called / dispatched / at scene / left scene / at hospital, surveyed destination coordinates, a road-based ETA (OSRM on your laptop or OpenRouteService; check its terms), and Telugu/Hindi/English labels.
3. **Harden for a trial:** https-only deployment on a host with a persistent disk, move storage to Postgres/Supabase with row-level security per operator, per-person dispatcher logins, and a short written data note for the operator and crews.

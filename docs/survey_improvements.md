# Survey: what can improve the product

Written 16 Dec 2026. Scope: ambulance operations software for private operators in India (dispatch, live ETA, response-time reports) with an opt-in give-way alert. Solo founder, ₹0 budget. Builds on [execution_plan.md](execution_plan.md), [business_plan.md](business_plan.md), [mvp_architecture.md](mvp_architecture.md), [alert_message_spec.md](alert_message_spec.md), [privacy_design.md](privacy_design.md), [research_gaps.md](research_gaps.md).

**Labels.** **FACT** = stated by a source I link. **ESTIMATE** = my arithmetic, assumptions shown. **OPINION** = my judgement. **UNVERIFIED** = not checked or only seen in a search summary.
**Source tags.** `[read]` = I opened the page in this session. `[snippet]` = I saw only a search-result summary; treat as a lead, not a fact. `[failed]` = fetch failed.
**Not legal advice. No novelty or patent claim.** Nobody was contacted, nothing was signed up for, nothing was spent. No customers, traction or quotes are claimed anywhere. Company figures (fleet size, revenue, response times) are the companies' own claims unless stated.

---

## 0. Summary

1. **Crew-phone tracking is the weakest technical link of the plan.** Crews will run a navigation app on the same phone, which puts a browser tab in the background, where tracking is not dependable. A native foreground service is the documented route ([Android docs](https://developer.android.com/develop/background-work/services/fgs/service-types) `[read]`). Test this in week 1 of the 8 (section 5). **OPINION** on how likely, **FACT** on the platform rules.
2. **In the one comparable alert business (HAAS Alert, US), the payer is the responder fleet and the drivers get alerts through navigation apps and dashboards, not their own app** ([HAAS pricing](https://haasalert.com/pricing-public-safety) `[read]`). Waze's version is free to drivers but runs only in four countries and depends on partner reports ([Waze blog, Mar 2024](https://blog.google/waze/6-updates-to-waze-to-help-you-get-around-safely-and-conveniently/) `[read]`). The plan's alert has no distribution path yet.
3. **Regulators are moving towards what the product already does.** Hyderabad Traffic Police told private ambulance agencies to keep movement logs and warned about siren misuse ([Telangana Today, 15 Mar 2025](https://telanganatoday.com/hyderabad-traffic-police-hosts-session-on-ambulance-misuse-safety-rules) `[read]`). The National Ambulance Services Guidelines 2026 recommend GPS-enabled tracking and phased 112 integration ([Outlook](https://www.outlookindia.com/amp/story/healthcare-spotlight/centre-rolls-out-first-national-framework-to-standardise-ambulance-services) `[read]`, press write-up). A **compliance log** (movement and siren flag) is a cheap addition that is not in the plan.
4. **Big players already offer tracking and hospital hand-off in India, with patient data** (RED.Health, Medulance). The room for a small product is price, simplicity and "no patient data", not features. **OPINION.**
5. **Free-tier hosting works for a pilot only with care.** Supabase free projects pause after one week idle and hold 500 MB ([Supabase pricing](https://supabase.com/pricing) `[read]`); a Mumbai region exists but cannot be changed later ([regions](https://supabase.com/docs/guides/platform/regions) `[read]`). Raw 5-second pings can fill 500 MB within months (section 3.5).

---

## 1. Competitor and adjacent feature survey

### 1.1 India

| Name | What it does | Who pays, price if public | Source | Learn / avoid |
|---|---|---|---|---|
| **RED.Health** (formerly StanPlus), Hyderabad | Consumer booking, dispatch, "real-time tracking", closest-ER mapping, "direct ER doctor connectivity" for critical cases; says it is backed by 5,000+ ambulances and 250+ hospital partnerships (self-reported; availability listed only for Bengaluru and Hyderabad) | Patient pays per trip. The blog says charges depend on base fee, ambulance type, distance, equipment and patient condition; no figures given, a fare estimator is offered. A subscription model was reported as planned in 2024 (`[snippet]`) | [Hyderabad blog, updated 24 Dec 2025](https://www.red.health/blogs/ambulance-service-in-hyderabad) `[read]`, [Flash page](https://www.red.health/products/flash) `[read]`, [YourStory 2024](https://yourstory.com/2024/05/redhealth-raises-usd-20m-in-series-b-funding-led-by-jungle-ventures) `[snippet]` | Learn: it markets speed ("dispatched in under 5 minutes", "8 min" average arrival) and upfront cost. Avoid: head-on competition; it builds its own tech, so treat it as a reference, not a buyer. **OPINION.** |
| **Medulance**, Delhi | Call-centre plus app platform; separate apps for drivers, control centres and paramedics; shares patient information with hospital ERs before arrival (company statements) | Mixed: B2B hospital and corporate contracts, commission from ambulance providers on app bookings (`[snippet]`). Company claims Rs 24 crore revenue and profitability as of April 2023, with a Rs 40 crore FY23 target (self-reported; the financial year of the 24 crore was not clear in my notes). No prices | [CXOToday, 1 Aug 2022](https://cxotoday.com/corner-office/medulance-leveraging-technology-to-take-a-big-leap-in-ems-sector/) `[read]`, [Business Today, 6 Apr 2023](https://www.businesstoday.in/entrepreneurship/news/story/app-for-ambulances-how-medulance-assisted-15-lakh-patients-through-its-7500-strong-fleet-376417-2023-04-06) `[read]` | Learn: hospital hand-off and corporate contracts are where it earns. Its model (commission on a marketplace) is not ours. Avoid patient-data flows. Figures are old and self-reported. |
| **Dial4242**, Mumbai | Booking app, website form, toll-free line; help page quotes turnaround of 15-20 min (basic) and 25-30 min (ICU) | Patient pays. Free cancellation within 5 minutes, 50% after dispatch. A 20% commission on bookings was reported in 2017 (`[snippet]`; not confirmed). No fares | [Help page, "last update 5 years ago"](https://dial4242.tawk.help/article/mobile-app-and-the-technology) `[read]`, [YourStory 2017](https://yourstory.com/2017/06/dial4242-startup/) `[snippet]` | Learn: published turnaround targets and cancellation terms are trust devices. Mumbai-focused, status today unknown. |
| **StanPlus** | Same company as RED.Health (rebrand per [business_plan.md](business_plan.md)) | see RED.Health | [Quartz](https://qz.com/india/1113437/stanplus-with-new-tech-and-an-old-school-helpline-a-hyderabad-startup-is-out-to-fix-indias-ambulance-services) | — |
| **108 / EMRI Green Health Services** | State free ambulance service; operator in each state differs. Which body runs Telangana's 108 now is **not stated** in anything I read | State-funded (public-private contracts) | [EMRI](https://www.emri.in/108-emergency/) `[snippet]` | Stay out for now ([research_gaps.md §2](research_gaps.md)). |
| **Telangana 112 / TG-ERSS** | Police-run single emergency number; AI-assisted dispatch, call prioritisation; platform "integrates" police, fire and ambulance services. The DGP claimed average emergency response of about 6 min urban, 15 min rural, 10.5 min state-wide, against a national average of about 18 min (no data source given; police patrol cars, not ambulances) | Government | [IANS, 5 Aug 2026](https://ianslive.in/telangana-police-launches-ai-enabled-emergency-response-support-system--20260805164251) `[read]` | Learn: "response time" is now a public headline metric, which supports the report feature. No public interface for private operators found. |
| **Karnataka 108 on 112 software** | State health department moved 108 command and control from EMRI GHS to the 112 NG-ERSS software | Government | [Deccan Herald](https://www.deccanherald.com/india/karnataka/now-health-dept-to-operate-108-ambulance-service-3585408) `[snippet]` (fetch returned 403) | Shows state control rooms are consolidating; small vendors sit outside that. **OPINION.** |
| **Ziqitza (ZHL)** | Large operator; sells fleet tracking per [business_plan.md](business_plan.md) | unknown | [ZHL fleet page](https://zhl.org.in/fleet-management-system) `[failed]` (DNS error from this container) | Unverified here; re-check. |
| **eSahai, Drlogy, Mappls** | Fleet cloud for hospitals (2017 report); hospital software with ambulance module; control-room dispatch | see [business_plan.md §8](business_plan.md) | `[not re-opened this session]` | Already in the plan; not re-checked. |

### 1.2 Global and adjacent

| Name | What it does | Who pays, price if public | Source | Learn / avoid |
|---|---|---|---|---|
| **HAAS Alert (Safety Cloud)**, US | Alerts drivers that an emergency vehicle is approaching, via Waze and some in-dash systems; "drivers do not need to download a specific HAAS Alert app" | **The responder fleet.** "Responder Pro" listed at $399 per year per vehicle, with an HA-7 device ($399, sold separately) or a "HA-Direct" integration with existing telematics (one-time activation fee, amount not listed) | [HAAS public-safety pricing](https://haasalert.com/pricing-public-safety) `[read]`, [HAAS cost FAQ](https://support.haasalert.com/help/how-much-does-safety-cloud-cost) `[read]` | Learn: sell to the responder, not the driver; reach drivers through apps they already have; telematics integration avoids hardware. Avoid: assuming a standalone driver app will get installs. |
| **Waze emergency-vehicle alerts** | Alerts drivers to emergency vehicles on route; vehicles are added from "partners and map editors"; not on Android Auto, AAOS or CarPlay | Free to drivers | [Waze Help](https://support.google.com/waze/answer/14716475?hl=en) `[read]`; [Google, Mar 2024](https://blog.google/waze/6-updates-to-waze-to-help-you-get-around-safely-and-conveniently/) `[read]`: US, Canada, Mexico, France, and about emergency vehicles that are *stopped* along the route | Learn: data comes from the responders, so an operator feed is the asset. Re-check India status before any pitch. |
| **RapidSOS**, US | Connects 911 centres, Fire/EMS, law enforcement and enterprises with device data | Not stated; "book a demo" only | [RapidSOS](https://www.rapidsos.com/) `[read]` | Shows the payer is the public-safety agency or enterprise. No price to learn from. |
| **Pulsara**, US | EMS-to-hospital notification and coordination | Pricing "based on your facility's ED volume" (2022 FAQ), split into EMS, hospital and emergency-management quotes. A free pre-hospital tier is mentioned in search summaries but the page I opened showed no prices | [FAQ, 18 Oct 2022](https://www.pulsara.com/faqs/how-much-does-pulsara-cost) `[read]`; free tier `[snippet]`, **UNVERIFIED** | Learn: pre-arrival notification can be a free "wedge" that the hospital side monetises later. Avoid: clinical features (patient data). |
| **Traffic-signal preemption (Opticom and similar)** | Gives priority to approaching emergency vehicles at signals | Road authority | [Wikipedia](https://www.wikipedia.org/wiki/Opticom_System) `[snippet]` | Needs city infrastructure; out of reach for a solo startup. |
| **Flitsmeister / Talking Traffic**, Netherlands | Partnership of apps and road authorities; smart signals prioritise "priority vehicles" and apps alert other road users. Over 700 smart lights reported by 2020 | Public partnership | [IO+](https://ioplus.nl/archive/en/smart-traffic-lights/) `[snippet]`, [KPN](https://www.overons.kpn/nieuws/en/smart-innovation-always-gives-emergency-service-vehicles-the-green-light/) `[snippet]`; Belgian microsimulation of preemption: up to 37% shorter emergency travel time, up to 47.6 s more delay for cross traffic ([Hasselt](https://documentserver.uhasselt.be/bitstream/1942/47277/1/d9dab0bc-5b59-4126-acea-0c8bdbe1eefc.pdf) `[snippet]`, simulation) | Government-led and years of work; not a solo path. Note the cost to cross traffic. |

**What the table says (OPINION):** (a) Everyone abroad sells to the responder or agency. (b) In India the big operators already combine tracking and hospital hand-off, with patient data. (c) Nobody I found sells a cheap, no-hardware operator tool with response-time reports to small fleets, but I only searched the web and did not talk to operators, so "nobody" means "not found".

---

## 2. Feature backlog, ranked

Impact and effort are **OPINION** for a solo founder using AI help. "Evidence" says what supports it; weak evidence is stated.

| Rank | Idea | Impact | Effort | Evidence and gaps | Verdict |
|---|---|---|---|---|---|
| 1 | **Response-time analytics** (stage timestamps, monthly report) | High if H2 holds | Low-medium (C-V0 1-2 days; V1 3-5) | **FACT:** TG-ERSS leads with response-time claims ([IANS](https://ianslive.in/telangana-police-launches-ai-enabled-emergency-response-support-system--20260805164251)); NAS 2026 stresses performance monitoring (press). **Gap:** no operator has said they would pay for it (H2 untested). | Build first. |
| 2 | **Shareable ETA link by WhatsApp** | High (demo power, hospital value) | Low (B-V0 2 days) | Competitors show tracking to patients ([RED](https://www.red.health/products/flash)). **Gap:** no evidence a hospital asked for it. A plain share of a link costs nothing; Meta bills business-API messages per message since 1 Jul 2025, with Indian rates differing across sources ([Meta](https://developers.facebook.com/docs/whatsapp/pricing) `[snippet]`), so avoid the API. | Build; use manual share only. |
| 3 | **Compliance log** (movement log with siren flag, exportable) | Medium-high | Low | **FACT:** Traffic police urged agencies to "maintain logs for ambulance movements" and warned about siren misuse ([Telangana Today](https://telanganatoday.com/hyderabad-traffic-police-hosts-session-on-ambulance-misuse-safety-rules)). NAS 2026 requires AIS-125 compliance (press). **Gap:** whether any operator is asked to produce such logs. | Add; new idea. |
| 4 | **Hospital pre-arrival notification** (no patient data) | High | Medium | Medulance and RED claim hospital hand-off with patient data. Pulsara shows a US market ([FAQ](https://www.pulsara.com/faqs/how-much-does-pulsara-cost)). **Gap:** the plan's version (vehicle code, destination, ETA) is much thinner than what an ED wants. | The ETA link (rank 2) is the first step. Hospital board later. |
| 5 | **Offline-first crew app** | Medium | Medium | Android guidance supports batching updates ([Android](https://developer.android.com/develop/sensors-and-location/location/battery) `[read]`). **Gap:** no measurement of dead zones in Hyderabad. Plan V1 already queues points. | Keep in V1; do not expand. |
| 6 | **Telugu / Hindi crew UI and big buttons** | Medium | Low | Founder speaks all three; docs plan it. **Gap:** untested with crews. | Do alongside V1. |
| 7 | **Multilingual voice for the alert** | Medium (alert only) | Low (recorded clips) | Plan already uses recordings. Quality of Telugu text-to-speech on cheap phones **UNVERIFIED**; recordings avoid the question. | Keep recordings. |
| 8 | **Accessibility** (colour-blind safe, haptics, low literacy) | Medium | Low | Covered in [alert_message_spec.md §5](alert_message_spec.md). | Nothing new to add. |
| 9 | **Quick-create a run from a phone call** (3 fields) | Medium | Low | **OPINION only.** H1 says dispatch is by phone and WhatsApp; no evidence yet. | Test in interviews. |
| 10 | **Corridor requests to traffic police** | Medium | High (relationship, approvals) | **FACT:** Hyderabad police arrange "green channels", reported mostly for live-organ transport and often at a hospital's request, sometimes across commissionerates ([Yahoo/ANI](https://ca.news.yahoo.com/hyderabad-traffic-police-green-channel-120746957.html) `[snippet]`). I found no public process for ordinary ambulances. | Not in 8 weeks. |
| 11 | **112 / ERSS integration** | Unknown | High | TG-ERSS is police-run and described as integrating ambulance services ([IANS](https://ianslive.in/telangana-police-launches-ai-enabled-emergency-response-support-system--20260805164251)); NAS 2026 proposes phased 112 integration (press). I found no public interface for private operators. MHA guidelines PDF exists (`[snippet]`, not opened). | Not now. |
| 12 | **Crash detection for riders** | Unclear | High | Only a small study: 21 trials, 92.3% recall, 14.8% false-positive rate ([IJRASET](https://www.ijraset.com/research-paper/trial-efficient-crash-and-fall-detection-for-two-wheeler-delivery-riders) `[snippet]`); a thesis stresses that false alarms destroy trust ([Chalmers](https://odr.chalmers.se/bitstream/20.500.12380/304193/1/Saud%20Ahmad%20Mian.pdf) `[snippet]`). No buyer identified. Needs a rider app and consent. | Drop from the roadmap. |
| 13 | **Driver incentives (legal, cheap)** | Unclear | Medium | **No evidence found** that incentives for giving way work or are lawful. The plan already says no rating, reward or penalty from alert behaviour ([privacy_design.md §6](privacy_design.md)). The only low-risk variant is operator-run recognition for *crews* (on-time runs), which touches DPDP consent for crew tracking. **OPINION.** | Park. |

---

## 3. Technical improvements

### 3.1 Reliable background operation on Indian Android phones
1. **FACT** (docs, `[read]`): a location foreground service needs the manifest type `location`, the `FOREGROUND_SERVICE_LOCATION` permission and a location runtime permission, and "you cannot create a location foreground service while your app is in the background, unless you've been granted the ACCESS_BACKGROUND_LOCATION runtime permission." No time limit is listed for the location type ([Android service types](https://developer.android.com/develop/background-work/services/fgs/service-types)).
2. **FACT** (docs, `[read]`): background-only location is throttled and delivered "only a few times an hour" on Android 8+; keep short intervals for foreground use ([Android battery guide](https://developer.android.com/develop/sensors-and-location/location/battery)). **OPINION:** this is why a plain web tab is not enough once it leaves the screen.
3. **FACT** (`[read]`): [dontkillmyapp.com](https://dontkillmyapp.com/) ranks Huawei, Xiaomi, OnePlus and Samsung as the worst (score 5 for Xiaomi, Samsung, OnePlus, Huawei; Oppo 4; Vivo 3). The vendor pages tell users to enable autostart, set battery to unrestricted and lock the app in recents; for Oppo, Vivo and Samsung the site lists "no known solution on dev end" ([Xiaomi](https://dontkillmyapp.com/xiaomi), [Oppo](https://dontkillmyapp.com/oppo), [Vivo](https://dontkillmyapp.com/vivo), [Samsung](https://dontkillmyapp.com/samsung)). Samsung's page notes a 07/2024 update that Samsung promised to drop non-standard optimisations; it also warns that firmware updates may re-add apps to sleep lists.
4. **FACT** (`[snippet]`): Play Store policy treats background location as needing a Console declaration, and says foreground-service location access must be user-initiated and temporary ([Play policy](https://support.google.com/googleplay/android-developer/answer/9799150)). **OPINION:** side-loaded APKs for the pilot avoid the Play review but not the OS rules.
5. **Cheap options, ranked (OPINION):**
   1. **Pilot phones are controlled by the operator**: pick crew phones from a safe brand group, pin the setup steps on one laminated card, and recheck after each phone update.
   2. **Try an existing open-source tracker app that already runs as a foreground service** (for example Traccar Client or OwnTracks) pointed at your own endpoint. **UNVERIFIED:** I did not open either project this session; confirm licence, protocol and Android 14 behaviour before relying on this. If it works, it replaces weeks of Android work for stage A.
   3. A minimal wrapper app (Kotlin or Capacitor) only for location, with the web page doing everything else.
6. **Test to run in week 1 (section 5):** three phones, navigation app open for 30 minutes, screen on and screen off, count the gaps in the position log.

### 3.2 GPS on flyovers and service roads
1. **FACT** (`[snippet]`): dual-frequency (L1/L5) phones exist since 2018 and L5 helps, but urban multipath still limits accuracy; reported errors are "a few meters" in kinematic use ([PMC review](https://pmc.ncbi.nlm.nih.gov/articles/PMC9788430/)). Whether cheap Indian phones have L5 or NavIC is **UNVERIFIED**; check each pilot phone.
2. **OPINION:** for operator reports, do not chase lane-level accuracy. Use stage taps for times; use GPS only for the map and the ETA, and show the ETA as a range (the plan already says this).
3. **Map matching** for cleaning tracks after the fact: OSRM, Valhalla and GraphHopper all offer it ([GraphHopper map-matching](https://github.com/graphhopper/map-matching) `[snippet]`, which says the code moved into the main repository). A study chose Valhalla for lower memory use ([Springer](https://link.springer.com/article/10.1007/s42979-022-01340-5) `[snippet]`). Do this offline on a laptop; it is not needed for the live board.
4. Keep speed and heading in each ping so a flyover can be separated from the road below by continuity. **OPINION.**

### 3.3 Open map and routing data
| Need | Option | Facts | Caveat |
|---|---|---|---|
| Tiles for the live board | OSM public tiles | Allowed with attribution, a unique User-Agent, caching of at least 7 days; **no** bulk download, prefetch or offline use; "best-effort, no SLA, may be blocked" ([OSMF policy](https://operations.osmfoundation.org/policies/tiles/) `[read]`) | Fine for a demo; not for the product |
| Tiles, free | OpenFreeMap | Free, no key, no request limit stated, commercial use allowed, attribution required, no SLA; offline allowed within small limits ([OpenFreeMap](https://openfreemap.org/) `[read]`) | One volunteer-run service; keep a fallback |
| Tiles, self-hosted | Protomaps PMTiles | One static file on cloud storage, extract any region with the CLI ([Protomaps](https://protomaps.com/) `[read]`) | Storage and egress costs not checked |
| Routing and ETA | OSRM, Valhalla or GraphHopper on your own server, or the OpenRouteService free key | The OSRM demo server is not for production (already in [execution_plan.md](execution_plan.md)) | Hosting costs a server; for ETA only a few calls a minute are needed, so a free hosted key may do for the pilot. Free-key limits **UNVERIFIED**. |
| Data extract | OpenStreetMap India or Telangana extract | I did not open a download page this session | **UNVERIFIED**; also not checked: any Indian rules on publishing map data |

### 3.4 Privacy-preserving designs (new points only; on-device matching is already in [privacy_design.md](privacy_design.md))
1. **FACT** (`[snippet]`, secondary): DPDP Rule 6 lists reasonable security measures (encryption, masking, access control, logging and monitoring, backup and recovery), and the final phase including Rule 6 applies about 13 May 2027 ([Mondaq](https://www.mondaq.com/india/data-protection/1706890/a-closer-look-at-the-dpdp-rules-2025)). Sources disagree on the notification date (13 vs 14 Nov 2025, already noted in [research_gaps.md §6](research_gaps.md)). Build the controls now: encrypted storage, access log, tested backup.
2. **OPINION:** ETA links should use unguessable tokens, expire when the run ends, show only vehicle code and destination, and send `noindex` and no-referrer headers so a shared link is not scraped or leaked.
3. **OPINION:** keep crew location only during a run (the plan says so). Auto-downsample stored tracks (for example one point per 10 s outside the run stage that needs detail) and drop the first and last 200 m of any retained track, the same trimming the plan uses for riders.
4. **OPINION:** put the processor terms (what you hold, how long, how to delete) in the trial letter and as a one-page page in the app, because the operator is the data fiduciary and will be asked.

### 3.5 Cheaper hosting
1. **FACT** (`[read]`): Supabase free = 500 MB database, 2 active projects, 5 GB egress, 1 GB files, **paused after 1 week of inactivity**; Pro from $25 a month, not paused ([pricing](https://supabase.com/pricing)). A Mumbai region (`ap-south-1`) is listed only under "specific regions", and the region cannot be changed after creation ([regions](https://supabase.com/docs/guides/platform/regions)). This resolves the "India region" question left open in [execution_plan.md §1.1](execution_plan.md): create the project in Mumbai from the start.
2. **ESTIMATE:** one ambulance pinging every 5 s for 24 h makes 17,280 rows. At an assumed 100-300 bytes a row including indexes (not measured), that is 1.7-5 MB per ambulance-day, so 500 MB lasts roughly 100-290 ambulance-days (about 20-60 days for 5 ambulances running 24 h). Fixes: store pings only while a run is active; ping every 30-60 s when idle; downsample after the run; delete raw tracks at 30 days.
3. **FACT** (`[read]`): Cloudflare Workers free allows 100,000 requests a day and 10 ms CPU per request ([limits](https://developers.cloudflare.com/workers/platform/limits/)). **ESTIMATE:** 5 ambulances at a 5 s ping for 24 h is about 86,400 requests, near that cap, so the same ping-rate rule applies if Workers sit in front. This is only relevant if you add Workers.
4. A trial will not be idle for a week, but a demo environment will. Keep a weekly cron or a manual check; do not demo from a paused project. **OPINION.**

---

## 4. Safety and legal risks that should shape the roadmap

Already covered in `docs/` (not repeated): MV Act s.194E and reg. 27 wording, "left, if safe", no "move right", L1 phone-use check, DPDP duty map, gig-worker Act, liability and Budaun, lawyer questions. New points:

| # | Risk | Fact or opinion | Consequence for the roadmap |
|---|---|---|---|
| 1 | **Siren misuse is being policed.** Hyderabad Traffic Police warned against sirens used for "non-emergency purposes like transportation of staff, diagnostic services", noted ambulances operating without fitness certificates or tax, and stressed movement logs ([Telangana Today, 15 Mar 2025](https://telanganatoday.com/hyderabad-traffic-police-hosts-session-on-ambulance-misuse-safety-rules) `[read]`) | FACT | The alert is triggered by a crew-set "siren on" flag, so a crew could trigger alerts falsely. Log every flag change, show it in the operator's audit view, and say so in the trial letter. Also an opening for the compliance log (section 2, rank 3). |
| 2 | **National Ambulance Services Guidelines 2026**: recommends dispatch centres with GPS-enabled tracking, phased 112 integration, AIS-125 compliance for ambulances in the framework; no numeric response targets in the press write-ups ([Policy Edge, 29 Jun 2026](https://www.policyedge.in/p/health-ministry-releases-national-ambulance-services-guidelines-2026) `[read]`, [Outlook](https://www.outlookindia.com/amp/story/healthcare-spotlight/centre-rolls-out-first-national-framework-to-standardise-ambulance-services) `[read]`) | FACT (press); full text **not read**, PIB release PRID 2279073 | Read the PIB text before the next pitch: it may name private operators, data and tracking duties. It supports "tracking and reports" and also means states may standardise on their own systems. |
| 3 | **Draft rules for two-wheeled ambulances** (MoRTH, 3 Aug 2026; AIS-209 Part 1 for L2-category vehicles from 1 Oct 2027) ([Telangana Today](https://telanganatoday.com/centre-proposes-rules-for-two-wheeled-ambulances-to-boost-emergency-healthcare-access) `[read]`) | FACT | Not a roadmap item, but crew-app and alert text should not assume four-wheel ambulances only. Draft, may change. |
| 4 | **Play Store rules for location**: background location and foreground-service location need declarations and must be user-initiated (`[snippet]`, [Play policy](https://support.google.com/googleplay/android-developer/answer/9799150)) | FACT (snippet) | A public rider app for the alert would face review; a side-loaded operator app for crews does not. Keep the alert app a research build until distribution is solved. |
| 5 | **Ambulance fares are regulated at state level**; an official warned private operators against overcharging in Nizamabad (2021 item, `[snippet]`: [Telangana Today](https://telanganatoday.com/nizamabad-collector-warns-ambulance-drivers-against-collecting-high-fares)). I found no current Telangana fare schedule | FACT (old, snippet) | Do not add fare calculation or billing features until a current schedule is checked; the plan's "no billing" stance is right. |
| 6 | **ETA links can identify a patient indirectly** if an operator pastes a link with a name in the message | OPINION | Show only vehicle code and destination; add a warning line beside the share button: "do not add patient details to the message". |
| 7 | **Public "response time" numbers can be quoted against the operator** if the app records late runs | OPINION | State in the trial letter that reports belong to the operator and are never shared; the plan's data clause covers this, make it explicit. |
| 8 | **Data of crews**: monitoring crew location creates grievances and labour friction (the founder's plan: during runs only) | OPINION | Show crews what is recorded; let them see their own run history. |

---

## 5. What to build in the next 8 weeks (21 Dec 2026 to 12 Feb 2027)

This overlaps weeks 4-11 of [execution_plan.md](execution_plan.md). It changes the order inside that plan, not the gates.

### 5.1 Prioritised list
| # | Item | Week | Why (evidence) |
|---|---|---|---|
| 1 | **Tracking survival test** on 3 phones of different brands: web page vs open-source tracker app vs minimal native service, with a navigation app in front for 30 minutes. Record gaps. | 1 | Decides the crew-app architecture; Android docs say background location is throttled (`[read]`); dontkillmyapp lists no developer fix for several brands (`[read]`). **OPINION:** the biggest single technical risk. |
| 2 | **Keep outreach and interviews running at the plan's pace** (40 contacts per fortnight); add three questions: "Show me how you log a run today", "Has Traffic Police or a hospital asked you for movement logs or response times?", "What do you pay for GPS?" | 1-8 | No demand evidence exists yet; every other item here depends on it. |
| 3 | **Run stages, CSV and one-page report** (C-V0 then C-V1) before polishing the map | 2-4 | Likeliest paid item; supported by the public attention on response times and logs (section 2, ranks 1 and 3). |
| 4 | **ETA link by manual WhatsApp share**, with link preview text ("AMB-017, about 8 min") and expiry | 3-5 | Cheap, demo-ready, no API cost. |
| 5 | **Compliance log export** (positions, siren flag changes, run stages) | 4-5 | Traffic police asked agencies for movement logs; low effort. |
| 6 | **Hosting hardening**: Mumbai region, ping-rate rules, 30-day purge, tested backup and restore, weekly keep-alive | 3-4 | Free-tier pause and 500 MB cap (section 3.5). |
| 7 | **Legal check L1 and read NAS 2026 text from PIB** | 4 | Both are free and decide what you may claim. |
| 8 | **Trial 1 running**, daily data check, fix top 3 bugs | 5-8 | Gate G2 in the plan. |
| 9 | **Alert simulator**: cap at 3 days, demo only | 6-7 | Feeds the paper and the story; no buyer evidence for the alert. |

### 5.2 Not in these 8 weeks, and why
Native rider alert app, crash detection, corridor requests, 112 integration, driver incentives, hospital multi-operator board. Reasons are in section 2.

### 5.3 What would change my mind
1. If three or more operators say their crews navigate with a separate device, or the survival test shows the web page holds a position for the whole run, drop the native or tracker-app work and spend those days on reports.
2. If no operator will name a price for reports after five interviews, move effort to the hospital side (ETA board) or a custom build, as the plan's gates already allow.
3. If a hospital asks for patient-level hand-off, decide on purpose whether to accept patient data (large DPDP and liability change) or decline.
4. If the NAS 2026 text mandates specific tracking or data formats for private ambulances, build to that format first.
5. If L1 or a lawyer says the alert is not workable, remove the alert from the product and keep it as research only (already in [business_plan.md §14](business_plan.md)).
6. If a navigation or gig platform offers a way to publish operator feeds (the HAAS pattern), revisit the alert as a feed to partners instead of an app.

---

## 6. What I did not verify

1. Full text of NAS 2026, the MHA ERSS guidelines, the 2020 reg. 37(1) proviso, any Telangana 108 contract: not opened.
2. Pulsara's free tier, Dial4242's 20% commission, Medulance's commission model, RED's subscription plan: search-summary only.
3. Traccar, OwnTracks, Geofabrik or OpenRouteService limits: not opened.
4. ZHL page and Deccan Herald (Karnataka) could not be fetched.
5. Competitors' fleet and revenue figures are self-reported and often years old.
6. Search results were US-only summaries, so Indian coverage may be thin; absence of a feature here is not proof it does not exist.

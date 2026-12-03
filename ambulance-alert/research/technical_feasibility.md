# Smartphone "ambulance approaching — keep left, clear right" alert for drivers in Indian cities: technical feasibility, failure modes and evidence

*Research notes, 21 November 2026. Scope: (a) ambulance location sources, (b) finding drivers ahead within about 1 km, (c) delivery and failure modes, (d) evidence of effect, (e) limits of Indian traffic, distraction and interface, (f) MVP, cost and measurement.*

> **How to read these notes.** Every finding comes from a search-engine extract of the linked page. I could not open any page myself. Fetches were refused for every host I tried (firebase.google.com, developers.google.com, dontkillmyapp.com, itskrs.its.dot.gov, swov.nl, tisa.org, haasalert.com, maps.olakrutrim.com, telanganatoday.com: "outside the session's allowed network domains"). The shared web-search budget then ran out after 17 searches. Check figures against the linked page before quoting them. **Headline only** means only the page title was visible.
>
> Evidence tags:
> - **[Measured]**: field data or survey data
> - **[Simulated]**: result from a driving simulator, traffic simulation or lab test
> - **[Claimed]**: vendor, press or official statement with no published method
> - **[Reported]**: news report of an order, programme or event
> - **[Rule/Doc]**: law, standard, official documentation or price list
> - **[Computed]**: my own arithmetic
>
> Items under *Inferences* are my reasoning, not findings.

## (a) Where can live ambulance location, route and emergency status come from in India?

### Takeaway
I found no open, national, real-time feed of ambulance positions with emergency status. The 108 operators track their fleets inside their own Emergency Response Centres (ERCs), and Tamil Nadu has piloted live-tracking links for callers. What I found does not document their vendors, ping intervals or interfaces. The AIS-140 tracking mandate (CMVR Rule 125H) covers "public service vehicles". Vendor blogs say ambulances are included, but the 2016 rule text exempts vehicles that need no permit, which may exclude ambulances (not verified). The siren is a weak signal of a real emergency in India, and no smartphone siren detector has published field accuracy. For an MVP, the practical source is an app on the ambulance crew's phone, linked to the dispatch trip state.

### Cited Findings
**AIS-140 / vehicle location tracking device (VLTD) mandate**
- [Rule/Doc] AIS-140 applies from 1 April 2018. It requires a vehicle tracking device and one or more emergency buttons in all existing and new public service vehicles — [Autocar Pro](https://www.autocarpro.in/news-national/ais-140-norm-public-transport-vehicles-mean-28696)
- [Rule/Doc] Rule 125H was inserted into the Central Motor Vehicles Rules, 1989 by a 2016 MoRTH notification. That notification exempts two-wheelers, e-rickshaws, three-wheelers and transport vehicles that need no permit under the Act — [MoRTH notification (PDF)](https://xn--m1bdba5a7gresc7dsa.xn--11b7cb3a6a.xn--h2brj9c/writereaddata/files/MORTH%20Notification%20for%20Vehicle%20Location%20Tracking%20Device%20for%20Public%20Sevrice%20vehicles.pdf); [Tripura Transport, Rule 125H](https://transport.tripura.gov.in/pdf/CMVR125H.pdf)
- [Rule/Doc] An SOP for VLT registration and activation in VAHAN says the device and emergency button are mandatory for new public service vehicles registered after 1 January 2019. It says the rule does not apply to two-wheelers, e-rickshaws, three-wheelers or "transport vehicles for which permit is not required under the Motor Vehicle Act, 1988". Note that this start date differs from the 1 April 2018 date above — [SOP hosted by ACMA (PDF)](https://www.acma.in/uploads/docmanager/SOP-VLT%20Registration%20and%20Activation%20in%20Vahan.pdf)
- [Rule/Doc] A later consolidated CMVR text (a publisher's e-book) gives the scope as all public service vehicles as defined in Section 2(35) of the Act. I could not see whether the "no permit" exemption is still in the text — [Commercial Law Publishers, CMVR p. 333](https://ebook.commerciallawpublishers.com/fa/cmvr/files/basic-html/page333.html)
- [Claimed] Two vendor guides say ambulances count as public service vehicles and are covered. Neither cites the notification — [Fleetx AIS-140 guide (May 2026 update)](https://blog.fleetx.io/blog-ais140-guide/); [Differ blog](https://differ.blog/p/ais-140-gps-tracking-device-5ffb48). Another blog says tracking is mandatory only for some categories (public transport, school buses, some goods vehicles), not for all commercial vehicles — [TrucksBuses](https://www.trucksbuses.com/blog/what-is-vehicle-tracking-system-and-is-it-mandatory)
- [Rule/Doc, headline only] MoRTH extended VLT devices to vehicles carrying dangerous or hazardous goods by GSR 617(E), 3 August 2022 — [MoRTH (PDF)](https://morth.gov.in/sites/default/files/notifications_document/6GSR%20617%28E%29%203rd%20august%202022%20VLT%20for%20dangerous%20hazardous%20goods%20vehicle.pdf)
- [Reported] Tamil Nadu ordered tracking devices on all public service vehicles under CMVR 1989 — [DT Next](https://www.dtnext.in/amp/story/news/tamilnadu/tn-govt-mandates-tracking-devices-for-all-public-service-vehicles-845157); [New Kerala](https://www.newkerala.com/news/o/tn-govt-makes-gps-tracking-mandatory-public-service-vehicles-761). Karnataka mandated AIS-140 devices with panic buttons on more than 6.5 lakh public vehicles. Its command centres pass alerts to police, ambulance services and fire stations — [Tribune India](https://www.tribuneindia.com/news/business/karnataka-govt-mandates-intelligent-transportation-system-ais-140-guidelines-on-public-vehicles-over-6-5-lakh-vehicles-to-be-fitted-with-panic-button)
- [Reported, unverified] A search extract attributes a report to Autocar Pro: the Supreme Court ordered all states and Union Territories to enforce the VLTD mandate, and noted that fewer than 1% of transport vehicles had a working device. I could not confirm which article says this — [Autocar Pro (AIS-140 devices article)](https://www.autocarpro.in/news/intangles-launches-ais-140-devices-with-analytics-for-fleet-operators-135743)
- [Rule/Doc, headline only] State backends exist:
  - Goa runs a "VLT & EAS" portal under IS 16833 — [Goa VLTS](https://gavlts.goa.gov.in/IS16833/Aboutus.aspx)
  - DIMTS has a page on "AIS-140 based tracking of Public Service Vehicles" — [DIMTS](https://dimts.in/ais-based-tracking.aspx)
  - MoRTH sent states a letter on VTS guidelines — [MoRTH (PDF)](https://morth.nic.in/sites/default/files/circulars_document/Letter%20VTS%20Guidelines-compressed.pdf)
  - Manipur ordered compulsory enforcement of Rule 125H — [Sangai Express, Nov 2021](https://thesangaiexpress.com/Encyc/2021/11/27/IMPHAL-Nov-26Directorate-of-Transport-Department-has-notified-to-all-concerned-that-there-shall-b.html)
  - Tripura told registering authorities to check fitment at registration, permit renewal, fitness and tax stages — [Tripura Transport](https://transport.tripura.gov.in/pdf/CMVR125H.pdf)

**108 ambulance tracking and dispatch**
- [Reported] EMRI Green Health Services, Tamil Nadu's 108 operator, piloted an app. Once an ambulance is assigned, the caller gets an SMS with the driver's number, a live-tracking link and an ETA. The ERC monitors assignments, tracks vehicle movement and spots idle vehicles — [DT Next](https://www.dtnext.in/amp/story/news/tamilnadu/108-ambulance-to-soon-have-live-tracking-direct-contact-with-driver); [Digital Health News](https://www.digitalhealthnews.com/tamil-nadu-to-introduce-real-time-ambulance-tracking-app)
- [Measured, as reported] Average 108 response time is 13.22 min across Tamil Nadu and 7.54 min in Chennai — [DT Next](https://www.dtnext.in/amp/story/news/tamilnadu/108-ambulance-to-soon-have-live-tracking-direct-contact-with-driver)
- [Reported, attribution uncertain] In Gujarat, the caller's phone location is sent to the ERC and shown on Google Maps, and the nearest ambulance is dispatched. The extract came from EMRI or Elets results, and I could not tell which page — [EMRI](https://www.emri.in/?p=18920); [Elets eHealth](https://ehealth.eletsonline.com/?p=83659)
- [Reported] Comparison from the USA: Georgia chose a state-wide GPS-based automatic vehicle location system (AVLS) for ambulances through a competitive procurement — [Georgia Trauma Commission](https://trauma.georgia.gov/node/2841); [Sierra Wireless case study](https://www.sierrawireless.com/resources/customer-stories/georgia-trauma-care-network-commission/). Mobile data terminals are usually paired with a "black box" that holds a GPS receiver and a cellular radio — [Wikipedia](https://en.wikipedia.org/wiki/Mobile_data_terminal)

**Model from abroad: ambulance positions sent to navigation apps**
- [Rule/Doc] Netherlands, Safety Priority Services (SPS): navigation services warn drivers of an approaching emergency vehicle, starting with ambulances. The warning shows the vehicle type and the direction it is coming from. The named providers are ANWB, Flitsmeister (Be-Mobile), Hyundai, Inrix, Kia and TomTom. The programme is presented as preparation for EU rules in force from 2025 — [Government of the Netherlands, 4 July 2022](https://www.government.nl/latest/news/2022/07/04/your-car-or-navigation-system-will-increase-road-safety); [TISA](https://tisa.org/something-new-in-your-car-in-the-netherlands-emergency-vehicle-warnings/)
- [Claimed] Ambulancezorg Nederland works with Be-Mobile so that ambulances get green lights and other road users are warned in time — [Dutch IT Channel, March 2021](https://www.dutchitchannel.nl/news/166534/ambulances-veiliger-onderweg-door-slimme-verkeerslichten); [IO+](https://ioplus.nl/archive/en/always-a-green-light-for-ambulances-thanks-to-smart-traffic-light-system/)

**Emergency status: is the siren a usable signal?**
- [Claimed, headline only] "Hyderabad: 51 percent of ambulances use sirens to avoid traffic, says city traffic police study". The page was blocked, so the date, sample and method are unknown — [Telangana Today](https://telanganatoday.com/hyderabad-51-percent-of-ambulances-use-sirens-to-avoid-traffic-says-city-traffic-police-study)
- [Claimed] Bengaluru ambulance crews say people accuse them of speeding and of using the siren only to get through traffic — [Deccan Herald](https://www.deccanherald.com/amp/story/india%2Fkarnataka%2Fbengaluru%2Fshanthinagar-crash-ambulance-crews-insist-we-save-not-risk-lives-3784199)

**Detecting sirens with a microphone**
- [Simulated/lab] A TU Delft MSc thesis (2024) reports 96.19% test accuracy and says the system works at a signal-to-noise ratio as low as −30 dB. The test data came from the same distribution as the training data — [TU Delft repository](https://repository.tudelft.nl/record/uuid:12bab0bc-4cf7-44fc-8863-64b26a9c3661)
- [Rule/Doc] Frontiers in Signal Processing (2024): testing on the training dataset can overstate accuracy, and performance on other datasets is largely unexplored — [Frontiers](https://frontiersin.org/journals/signal-processing/articles/10.3389/frsip.2024.1358532/epub)
- [Simulated/lab] arXiv 2507.01563 (2025): a small CNN on a Raspberry Pi 5 uses probability smoothing and a decision state machine to suppress false detections. The authors say suppressing false positives and coping with noise remain underexplored — [arXiv](https://arxiv.org/abs/2507.01563)
- [Simulated/lab] MDPI Sensors (2022): ambulance-siren detection with few-shot learning, using recordings made inside and outside a vehicle — [PMC](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9227471/)

### Inferences
- **Use the dispatch trip state, not the siren, as the "emergency" flag.** The states would be assigned → to scene → patient on board → to hospital, supplied by the 108 or private operator. If half of ambulance siren use in one city is to beat traffic (the Hyderabad headline), siren-on is a poor proxy. A phone microphone would also trigger on empty ambulances, police vehicles and VIP convoys. A verified "on a call" status is also the only direct answer to drivers' distrust (section e).
- **Ambulances may fall outside the central mandate.** If ambulances need no permit under the Motor Vehicles Act, the original Rule 125H exemption would leave them out of the central VLTD mandate. I could not check Section 66(3) of the Act in this session. This would explain why vendor blogs and the rule text disagree. Even where ambulances carry AIS-140 units, the data goes to state transport backends built for panic-button safety. I found no public or partner API.
- **The 108 centres already have live positions, so there are two routes for an MVP.** Tamil Nadu's live-tracking link shows the ERC holds live ambulance positions.
  1. Take a feed from a 108 or private operator under an MoU.
  2. Put our own app on the crew's phone. This is faster to pilot and does not depend on state backends, but it adds a task for a busy crew. The app should start the trip from the dispatch message, not from a button the crew must press.
- **BLE beacons are unsupported.** I found no evidence. A short radio range would give seconds of warning, not the minutes that a 1 km look-ahead implies (see section c).

### Gaps
- Vendors, hardware and ping intervals of the GPS or MDT units in 108 fleets, by state and operator. Whether the ERC software has an API.
- AIS-140 position-reporting rate in normal and emergency mode. Whether ambulances are actually fitted with the devices.
- The permit exemption for ambulances in Section 66(3) of the Motor Vehicles Act, the current text of Rule 125H, and the reported Supreme Court order.
- How ERSS-112 (C-DAC) links with 108 dispatch. Not searched; the budget ran out.
- Smartphone siren detection in Indian traffic noise (accuracy, false positives), and built-in phone features such as Android Sound Notifications and iOS Sound Recognition. Not searched.
- Detection range of BLE beacons between moving vehicles. Not searched.

## (b) Predicting the ambulance's route and finding drivers ahead of it within about 1 km

### Takeaway
I found no measured data on:
- smartphone GPS accuracy in Indian cities;
- map-matching errors at flyovers, service roads or divided carriageways;
- whether 108 software stores the destination hospital before departure.

Systems in use warn at a few hundred metres or about 30 seconds ahead, not 1 km, because early warnings cause false alarms. The design will have to rely on the destination known at dispatch, a routing engine and cautious "same road, same direction, ahead" matching. All of this needs to be tested in a pilot.

### Cited Findings
- [Reported] Dispatch knows the pickup point. The Gujarat ERC sees the caller's location and sends the nearest ambulance (attribution uncertain) — [EMRI](https://www.emri.in/?p=18920). Tamil Nadu sends the caller an ETA, so the ERC calculates a route to the scene — [DT Next](https://www.dtnext.in/amp/story/news/tamilnadu/108-ambulance-to-soon-have-live-tracking-direct-contact-with-driver)
- [Rule/Doc] A VTI and Linköping paper on warning timing finds that Emergency Vehicle Approaching (EVA) warnings sent too early increase the risk of false alarms — [Acta Polytechnica CTU Proceedings](https://ojs.cvut.cz/ojs/index.php/APP/article/view/10448)
- [Rule/Doc] The best time to send an EVA message before the emergency vehicle catches up "has not yet been determined" — [Acta Polytechnica CTU Proceedings (AEL paper)](https://ojs.cvut.cz/ojs/index.php/APP/article/download/10438/7340/43526)
- [Claimed] Warning ranges in systems already in use:
  - Flitsmeister and Sireneradar warn when an ambulance is a few hundred metres away, and earlier for faster cars — [Telecompaper, 2014](https://www.telecompaper.com/nieuws/ambulances-gaan-waarschuwen-via-flitsmeister-app--1004933)
  - HAAS Alert says it warns drivers up to 30 seconds ahead. This is from HAAS marketing, and I could not confirm the exact page — [HAAS Alert Safety Cloud](https://haasalert.com/safety-cloud); [What is HAAS Alert](https://haasalert.com/news/what-is-haas-alert)
- [Simulated] In the SWOV simulator study, the in-vehicle device warned when the emergency vehicle was within 300–400 m — [SWOV](https://swov.nl/en/publicatie/detection-emergency-vehicles-driver-responses-advance-warning-driving-simulator)
- [Rule/Doc] Dutch SPS warnings tell the driver which direction the emergency vehicle is coming from — [Government of the Netherlands](https://www.government.nl/latest/news/2022/07/04/your-car-or-navigation-system-will-increase-road-safety)
- [Rule/Doc] Routing APIs available in India:
  - Google's Routes API puts basic Compute Routes in Essentials, advanced in Pro and "preferred" in Enterprise — [Google Maps Platform India pricing](https://developers.google.com/maps/billing-and-pricing/india)
  - Ola Maps charges for its Directions API per request — [Ola Maps pricing](https://maps.olakrutrim.com/pricing)
- [Simulated] Indian routing studies:
  - A green-corridor algorithm from Maharshi Dayanand University (Rohtak) uses SUMO, Dijkstra's algorithm and the Krauss car-following model — [Logi 2022, via IDEAS/RePEc](https://ideas.repec.org/a/vrs/logitl/v13y2022i1p84-95n2.html)
  - A GIS study estimates ambulance travel times on routable road segments in Bengaluru and Pune — [ISPRS Archives 2026](https://isprs-archives.copernicus.org/articles/L-4-W1-2026/243/2026/isprs-archives-L-4-W1-2026-243-2026.pdf)

### Inferences
- **Path prediction differs by leg.**
  - To the scene: the destination is known at dispatch, so a routing engine can predict the likely path.
  - To the hospital: the crew chooses the hospital, and I found nothing showing it is entered before departure. Without it, prediction past the next junction is guesswork. Two options: ask the crew to pick the hospital in the app (one tap), or alert only along the current road up to the next major junction.
- **Matching rule.** Alert a driver only if all of these hold:
  - several consecutive GPS fixes match the same directed road segment as the predicted path;
  - the driver's heading agrees;
  - the driver is ahead of the ambulance, inside an ETA window.

  A single GPS fix cannot tell a flyover from the road below, or a service road from the main carriageway. Approach history, OSM bridge and layer tags, and road class can help. On divided roads, skip oncoming traffic.
- **Look-ahead.** Use a time window (for example 30–90 s of ambulance travel) rather than a fixed 1 km. It adapts to speed. It is consistent with the VTI false-alarm finding and with the ranges used in the Netherlands and by HAAS.
- **Let the gig platforms do the matching.** They already match their own drivers to roads in real time. We would send each platform a corridor (route line, direction, ETA) and let it pick its own drivers. This avoids running map matching on another company's location data and avoids per-ping map API fees (section f).

### Gaps
- Measured smartphone GPS error in Indian cities (dense areas, flyovers, metro viaducts), and whether dual-frequency or NavIC phones do better. Not searched.
- Map-matching error rates on roads at different levels. How well Google Roads API, Mappls and Ola snap-to-road work in Indian cities.
- Whether 108 dispatch software records the destination hospital and planned route.
- Whether Indian ambulances often use the oncoming side of undivided roads. If they do, oncoming drivers would also need alerts. Not verified.
- Quality of OSRM or Valhalla routing on Indian OpenStreetMap data.

## (c) Delivery and failure modes: push delays, apps killed in the background, battery, network, false alarms

### Takeaway
FCM high-priority messages are designed to wake a phone from Doze, but:
- Google gives no latency guarantee;
- FCM downgrades high-priority messages that do not produce a visible notification;
- FCM cannot override phone makers' (OEMs') battery managers. Samsung and Xiaomi have topped the worst list for killing background apps, and Oppo and Vivo need special settings.

Reports give 5G availability in cities, but I found no latency figures. The geometry is the bigger issue. In congested traffic, an ambulance gains on the cars ahead slowly, so a 1 km look-ahead means minutes of lead time and many false alarms.

### Cited Findings
**Push delivery (Firebase Cloud Messaging)**
- [Rule/Doc] FCM tries to deliver high-priority messages immediately and can wake a sleeping device. Normal-priority messages may be held back during Doze. Google recommends high priority for time-sensitive notifications that the user sees — [Firebase docs, message priority](https://firebase.google.com/docs/cloud-messaging/android/message-priority)
- [Rule/Doc] Apps that send high-priority messages without a visible result can use up their quota, and later urgent messages are then downgraded. Apps whose high-priority messages show visible notifications are not affected — [Firebase docs](https://firebase.google.com/docs/cloud-messaging/android/message-priority)
- [Rule/Doc] Developers can compare the delivered priority with the original priority. The FCM Aggregate Delivery Data API reports the share of Android messages that were downgraded — [Firebase docs](https://firebase.google.com/docs/cloud-messaging/android/message-priority); [Firebase blog, April 2025](https://firebase.blog/posts/2025/04/fcm-on-android)
- [Rule/Doc] Google Play services can relay some high-priority notifications on the app's behalf. These relayed notifications are not counted in FCM delivery metrics, so reported delivery can drop by up to 15% — [Firebase blog, April 2025](https://firebase.blog/posts/2025/04/fcm-on-android)
- [Rule/Doc] FCM payloads are limited to 4 KB. Twitter's engineers found that fetching extra data before showing a notification increases power use and notification delay — [Android Developers Blog, Dec 2018](https://android-developers.googleblog.com/2018/12/notifications-from-twitter-app.html)

**Background restrictions by phone makers (dontkillmyapp.com, via press coverage)**
- [Claimed] Samsung rose to the top (worst) of dontkillmyapp's ranking after Android 11, in February 2021. By default it stops apps from running in the background unless they are excluded from battery optimisation — [9to5Google](https://9to5google.com/2021/02/18/samsung-background-apps-android-11/); [Android Authority](https://androidauthority.com/samsung-dontkillmyapp-battery-management-1201603); [ScreenRant](https://screenrant.com/samsung-rated-worst-killing-android-11-background-apps-dontkillmyapp-how-to-fix/); [Android Central](https://www.androidcentral.com/samsung-aggressively-killing-background-apps-android-11-theres-easy-fix)
- [Claimed] In 2019, OnePlus ranked worst and Xiaomi second. Xiaomi's changes are described as among the most problematic for background processes — [Android Police, 2019](https://www.androidpolice.com/2019/01/13/dontkillmyapp-com-shames-oems-that-needlessly-kill-useful-background-processes-to-save-battery-life/); [Dice, 2019](https://insights.dice.com/2019/01/15/android-devs-shame-oems/)
- [Claimed] Oppo (data mainly from the F1s): background apps are closed every time the screen turns off. Vivo: apps need a special auto-launch permission — [Gigazine, Dec 2023](https://gigazine.net/gsc_news/en/20231210-dont-kill-my-app)
- [Claimed, headline only] Related items:
  - Google set up a form for developers to report background-app problems (June 2021) — [9to5Google](https://9to5google.com/2021/06/14/google-android-background-apps-developer-form/)
  - "Phone makers are still killing your apps and Google isn't doing anything to fix it" — [Android Central](https://www.androidcentral.com/phone-makers-are-still-killing-your-apps-and-google-isnt-doing-anything-fix-it)
  - Field-survey apps publish brand-by-brand instructions for keeping background services alive — [Biolovision help](https://help.biolovision.net/Keep_Background_Services_Alive_on_Android_%28by_Brand%29)

**Network**
- [Measured] Opensignal data from 1 February to 1 May 2025: 5G availability was 71.8% for Jio users with 5G phones and 29.9% for Airtel — [FoneArena](https://www.fonearena.com/blog/455440/jio-leads-5g-availability-airtel-tops-5g-speeds-opensignal.html/amp)
- [Rule/Doc] Opensignal changed how it measures 5G availability in October 2025, so later figures may not be comparable — [IEEE ComSoc Technology Blog](https://techblog.comsoc.org/2025/12/30/opensignal-real-world-5g-deployment-in-india-market-status-what-happened-to-5gi/)
- [Measured] A report on October–December 2025 data named Jio the best network, with nine awards. Its headline gives a download speed of 107.3 Mbps — [TelecomLead](https://telecomlead.com/5g/india-5g-network-report-jio-named-best-network-with-download-speed-of-107-3-mbps-124405); [Opensignal](https://insights.opensignal.com/2025/12/5g-experience-in-india-from-rollout-to-real-world-impact/dt)

**Ambulance speed in Indian cities (inputs for warning time)**
- [Claimed] Bengaluru: an ambulance takes 14 minutes to cover a 6.6 km stretch between two hospitals. This is the starting figure in a student simulation paper, and its method is not given — [IRJET 2017](https://issuu.com/irjet/docs/irjet-v4i944)
- [Claimed] Esri India: ambulance trips through congested corridors have taken 45–90 minutes for 15–25 km — [Esri India](https://www.esri.in/en-in/newsroom/blog/green-corridor-for-ambulances)

### Inferences
- **[Computed] Time for an ambulance to cover 1 km at a given speed:**

  | Ambulance speed | Time to cover 1 km |
  |---|---|
  | 10 km/h | 360 s |
  | 15 km/h | 240 s |
  | 20 km/h | 180 s |
  | 28 km/h (the Bengaluru figure above) | about 127 s |
  | 40 km/h | 90 s |
  | 60 km/h | 60 s |

  The Indian figures above imply 10–33 km/h, so 1 km is about 2–6 minutes of travel.
- **[Computed] Closing speed matters more than ambulance speed.** At 25 km/h behind traffic moving at 15 km/h, the ambulance gains 1 km in 6 minutes. Behind a stopped queue, it gains at its full speed. Over several minutes, the ambulance will often turn off and the driver ahead will often turn or stop, so a 1 km alert will often be wrong. This supports a time window of about 30–90 s.
- **Deliver through the gig apps, not a new app.** A standalone app installed by gig drivers will be killed by phone makers and have messages downgraded by FCM. The gig platforms' driver apps already run in the foreground with location on, because drivers keep them alive to receive orders. Sending the alert through the platform's own app or SDK avoids most of these failures.
- **If a standalone app is used anyway:** every high-priority message must end in a visible notification with sound. Do not send silent "wake up and check location" pushes, or later alerts may be downgraded (see the Firebase docs above).
- **Give every alert an expiry time**, so a late alert (after the ambulance has passed) is dropped rather than shown.
- **Causes of false alarms:**
  1. The ambulance is not on an urgent trip.
  2. The predicted route is wrong.
  3. Map matching is wrong (flyover, service road, opposite carriageway).
  4. Positions are out of date (ambulance or driver).
  5. The driver has already turned off.
- **Causes of missed alerts:** apps killed in the background, no network, out-of-date locations, and ambulances not using the app.
- **Battery:** gig drivers already run GPS and maps all day, so adding a channel to an existing app should cost little. A new app running its own continuous GPS would cost more. I found no measured figure.
- **Offline:** an alert pushed from a server cannot work without data. Only detection on the phone itself (siren audio, BLE) could work offline, and neither has evidence (section a).

### Gaps
- Measured FCM delivery delays (median, 95th percentile) in India, by phone maker and network.
- The current dontkillmyapp ranking (site blocked). No source I found covers Realme.
- Battery cost of continuous location tracking on Android. Not searched.
- Mobile latency (ms) and coverage in Indian cities from Opensignal or Ookla, including coverage under flyovers, underpasses and metro viaducts. Not found.
- Battery cost and reliability of MQTT or WebSocket keep-alive connections compared with FCM. Android 14+ rules for location in foreground services. Not searched.

## (d) Do in-vehicle alerts change driver behaviour and shorten emergency-vehicle travel time?

### Takeaway
Driving-simulator studies from Sweden, the Netherlands and the USA show that in-vehicle warnings make drivers slow down and give way earlier. I found no field study measuring shorter emergency-vehicle travel times from driver alerts. Vendor data (HAAS Alert) report how many alerts were sent, not their outcomes. The best measured travel-time evidence is for traffic-signal pre-emption: US field studies found 14–23% faster trips and about 5–7 s saved per junction. For India there are only simulations and claims.

### Cited Findings
**Measured (field)**
- [Measured] Signal pre-emption, two US cities. The search listing did not show which of the two database entries holds which city — [USDOT ITS benefits database 2001-B00226](https://www.itskrs.its.dot.gov/2001-b00226); [2002-B00227](https://www.itskrs.its.dot.gov/2002-b00227)
  - Houston, early 1990s: emergency vehicles were timed with sirens off at 22 junctions in two fire districts. Travel time fell 16% and 23% after one year.
  - Denver, 1978: response time fell 14–23% across three stations and 75 signalised junctions.
- [Measured] A San José fire department data analysis (2019) found that pre-emption saves about 5–7 seconds per junction on average — [City of San José](https://sanjoseca.gov/home/showpublisheddocument/50299/637146099708000000)
- [Claimed] HAAS Alert says it had delivered more than 2 billion digital alerts by October 2022 — [HAAS Alert](https://haasalert.com/news/2-billion-digital-alerts); [Firehouse](https://www.firehouse.com/home/press-release/21286165/haas-alert-inc-haas-alert-delivers-2-billion-digital-alerts-on-safety-cloud). Nearly 800 public-safety agencies were using it in 2021 — [PFM magazine, Fall 2021](https://issuu.com/pfmmag/docs/pfm_fall_21_issue_all_pages/s/13706786). These are counts, not crash or travel-time outcomes.
- [Claimed, results not seen] HAAS Alert wrote a report with the D.C. Department of Transportation and D.C. Fire & EMS, "Preventing First Responder Collisions with Digital Alerting". I could not read its results — [HAAS Alert](https://haasalert.com/report/first-responder-collisions-digital-alerting)
- Related, headline only:
  - A Waze partner story on alerts from first responders — [Waze](https://www.waze.com/partners/partnerstories/keeping-streets-safer-one-alert-at-a-time)
  - A Purdue interview, "Digital alerting is the next frontier for vehicle safety" — [Purdue](https://engineering.purdue.edu/CCE/AboutUs/News/Transportation_Features/digital-alerting-is-the-next-frontier-for-vehicle-safety-a-conversation-with-darcy-bullock)
  - Fire-truck maker Pierce lists HAAS Alert among its features — [Pierce](https://www.piercemfg.com/innovations/haas-alert)

**Simulated (driving simulator)**
- [Simulated] Sweden, 90 participants. Drivers who received EVA messages were driving 56.6% slower when the emergency vehicle overtook them, and gave way at 2.64 times the distance of drivers without the message — [USDOT ITS KRS 2025-B01963](https://www.itskrs.its.dot.gov/2025-b01963)
- [Simulated] Sweden, University of Gothenburg thesis (2023): 38 participants in four groups, each meeting an emergency vehicle twice. EVA warnings reduced speed and the time taken to give way in the second encounter, with no effect on brake pressure or lane position — [GUPEA](https://gupea.ub.gu.se/handle/2077/77614)
- [Simulated] VTI, 61 participants: compared "Augmented Emergency Lighting" (the car's interior lights flash like blue lights) with spoken and text EVA alerts — [Acta Polytechnica CTU Proceedings](https://ojs.cvut.cz/ojs/index.php/APP/article/view/10438)
- [Simulated] Washington, D.C. connected-vehicle study, 96 drivers, half of whom got an in-vehicle message. It measured response time, vehicle movement and eye movements. The summary reports that, when most vehicles are connected, alerts cut the distance needed to slow down by more than 60%. As far as the extract shows, this combines a simulator with modelling of how many vehicles are connected. I matched the study to this entry from the search listing — [USDOT ITS KRS 2025-B01946](https://www.itskrs.its.dot.gov/2025-b01946)
- [Simulated] SWOV: visual and audio warnings in the vehicle at 300–400 m improved responses. The authors name "response priming" as the likely reason — [SWOV](https://swov.nl/en/publicatie/detection-emergency-vehicles-driver-responses-advance-warning-driving-simulator)
- [Rule/Doc] A 2020 review of C-ITS warning studies: more road users reacted to emergency vehicles, and reacted faster on average — [Frontiers in Sustainable Cities](https://www.frontiersin.org/journals/sustainable-cities/articles/10.3389/frsc.2020.00019/epub)

**Simulated (signal pre-emption, traffic models)**
- [Simulated] Pre-emption studies. The search listing did not tie each figure to one document — [USDOT ITS KRS 2025-B01968](https://www.itskrs.its.dot.gov/2025-b01968); [2025-B01973](https://www.itskrs.its.dot.gov/2025-b01973); [ROSAP 32548](https://rosap.ntl.bts.gov/view/dot/32548/dot_32548_DS1.pdf); [ROSAP 35851](https://rosap.ntl.bts.gov/view/dot/35851/dot_35851_DS1.pdf); [ROSAP 25651](https://rosap.ntl.bts.gov/view/dot/25651/dot_25651_DS1.pdf)
  - Route-based dynamic pre-emption (Virginia thesis, 2010): 31% less travel time than no pre-emption, and 13% less than pre-emption one junction at a time.
  - "Informed" pre-emption using the predicted path (2025): 39 s saved on average over five simulated maps, and 66 s on one of them.
  - Adaptive on-demand signal control (2025): travel time up to 62.85% shorter on a 25-junction network.
  - Cost to other traffic: average travel time rose 1.6% on Virginia Route 7 (hardware-in-the-loop test) and 2.4% in a model of Leesburg, Virginia.

**India**
- [Simulated] Bengaluru: a student paper models signal timing on a 6.6 km ambulance route that takes 14 minutes — [IRJET 2017](https://issuu.com/irjet/docs/irjet-v4i944)
- [Simulated] A SUMO-based green-corridor algorithm from Maharshi Dayanand University — [Logi 2022](https://ideas.repec.org/a/vrs/logitl/v13y2022i1p84-95n2.html). A SUMO and iFogSim co-simulation of adaptive signals reports ambulance waiting time and time lost; the location of its road network is not stated — [iJOE 2026](https://online-journals.org/index.php/i-joe/article/download/58823/16985/191051)
- [Claimed] Green corridors with signal operators and police escorts move ambulances "in minutes", compared with 45–90 min for 15–25 km before — [Esri India](https://www.esri.in/en-in/newsroom/blog/green-corridor-for-ambulances)

**Other claims**
- [Claimed] Sweden: a system built by KTH students breaks into car radios (FM) with a spoken warning. The press says it is "expected to reduce ambulance response times" — [Auto Express](https://autoexpress.co.uk/car-news/consumer-news/98314/ambulances-to-jam-car-radios-with-new-tech-on-trial-in-sweden); [EMS1](https://www.ems1.com/ambulances-emergency-vehicles/articles/swedish-alert-system-to-warn-drivers-of-ambulances-fire-trucks-1jVDJUTVCtAqSUeG); [Digital Trends](https://digitaltrends.com/cars/ambulance-driver-alert)
- [Claimed] The NordicWay 3 evaluation (Finland, Norway, Sweden) includes a socio-economic assessment of a warning service for approaching emergency vehicles. I did not see the results — [Traficom 2024 (PDF)](https://traficom.fi/sites/default/files/media/publication/NordicWay3_Evaluation_Results_TraficomSeries_26_2024.pdf)
- [Claimed] The Dutch government says in-car warnings about emergency vehicles will improve road safety. I saw no outcome data — [Government of the Netherlands](https://www.government.nl/latest/news/2022/07/04/your-car-or-navigation-system-will-increase-road-safety). Flitsmeister has offered ambulance warnings since at least 2014 — [Telecompaper](https://www.telecompaper.com/nieuws/ambulances-gaan-waarschuwen-via-flitsmeister-app--1004933); [Android World](https://androidworld.nl/nieuws/ambulance-flitsmeister-brengt-je-nu-nog-beter-op-de-hoogte/)

### Inferences
- **Behaviour change is plausible, but the travel-time effect is unproven.** The simulator studies agree with each other. But simulators leave out the Indian constraint that matters most: whether there is room to move. I found no measurement of travel-time savings from driver alerts anywhere, and none at all in India.
- **Signal pre-emption has the strongest measured evidence.** In Indian cities many junctions are controlled by police, so the equivalent tools are police clearance and green corridors. A driver-alert app could add to these, not replace them.
- **The effect will be diluted.** Gig drivers are only part of the traffic around an ambulance. Even if every alerted gig driver gives way, vehicles that got no alert still hold the ambulance up. The effect on travel time will be smaller, and may be hard to detect without many trips.

### Gaps
- Results of the HAAS Alert / D.C. report, and Purdue's analyses of HAAS data (pages blocked).
- Any outcome data from Flitsmeister or Dutch SPS, such as how often drivers gave way or ambulance travel time.
- Results for emergency-vehicle alerts from the USDOT connected-vehicle pilots, C-Roads and ETSI C-ITS EVA evaluations, and the NordicWay 3 figures. Not opened or not searched.
- Any field measurement in India of ambulance travel time saved by clearing traffic.

## (e) Physical and behavioural limits in Indian traffic

### Takeaway
Indian surveys show that many drivers do not give way to ambulances. 53% admit they do not always do so, and a Mumbai–Thane study found about 65% of private vehicles did not let ambulances pass. The reasons reported are lack of awareness, refusal even with the siren on, traffic, wrongly parked vehicles, and distrust caused by siren misuse. An alert can fix "I didn't notice in time". It cannot create space in gridlock. In this session I found no data on the share of two-wheelers, lane discipline or medians.

### Cited Findings
- [Measured, survey] Ford "Cartesy" survey (2021) across six cities (Delhi, Mumbai, Bengaluru, Kolkata, Chennai, Hyderabad): 53% of respondents admit they do not always give way to ambulances or fire engines — [Ford India](https://www.india.ford.com/about-ford/media/newsroom/2021/ford-cartesy-survey-highlights-greater-need-for-traffic-rules-awareness-to-make-roads-safer/); [CarDekho](https://www.cardekho.com/india-car-news/ford-cartesy-survey-reminds-us-what-makes-indian-roads-unsafe-26751.htm?amp=1)
- [Measured, survey] Radhee Foundation study, Mumbai and Thane (2018):
  - About 65% of private vehicles do not let ambulances pass.
  - Motorcyclists, private cars and autorickshaws are the worst offenders.
  - Ambulance drivers blame traffic and wrongly parked vehicles.
  - Drivers' cooperation matters most where no traffic police are present.

  Source: [DNA India](https://www.dnaindia.com/mumbai/report-motorists-on-mumbai-s-roads-are-insensitive-ambulance-drivers-2614716)
- [Claimed] Bengaluru (November 2025): an ambulance operator says many motorists don't know they should give way. They often refuse to move even when the siren is on and the police have been told. Crews say they are accused of misusing sirens — [Deccan Herald](https://www.deccanherald.com/amp/story/india%2Fkarnataka%2Fbengaluru%2Fshanthinagar-crash-ambulance-crews-insist-we-save-not-risk-lives-3784199)
- [Claimed, headline only] Hyderabad traffic police study: 51% of ambulances use sirens to avoid traffic — [Telangana Today](https://telanganatoday.com/hyderabad-51-percent-of-ambulances-use-sirens-to-avoid-traffic-says-city-traffic-police-study)
- [Claimed] Delhi police say enforcement is hard without cameras recording number plates. The article gives the penalty as up to ₹2,000. Its date is unknown, and it may predate the 2019 amendment of the Motor Vehicles Act — [Millennium Post](https://www.millenniumpost.in/delhi-drivers-still-insensitive-to-making-way-for-ambulances-fire-tenders-94972)
- [Claimed, headline only] Mumbai traffic police: "Skip red to let ambulance pass" — [Free Press Journal](https://www.freepressjournal.in/mumbai/skip-red-to-let-ambulance-pass-say-traffic-police)
- [Claimed] Ambulance trips through congested Indian corridors have taken 45–90 minutes for 15–25 km — [Esri India](https://www.esri.in/en-in/newsroom/blog/green-corridor-for-ambulances)

### Inferences
- **The reasons fall into three groups:**
  1. Did not notice: an alert can help.
  2. Noticed but cannot move (gridlock, parked vehicles, medians, no shoulder): an alert cannot help.
  3. Noticed but will not move (distrust, apathy): a verified "patient on board" or "on a call" label might help. This is untested.
- **"Keep left, clear right" assumes there is a lane to move into.** In a queue with no gap, the useful message may be "don't block the junction", "hold your position" or "let the ambulance through on the right", rather than a manoeuvre. Two-wheelers can squeeze aside, but they also fill the gaps an ambulance needs. The Mumbai–Thane study names motorcyclists among the worst offenders.
- **Drivers at a red light may fear a fine** for crossing the stop line to make room. The Mumbai police headline suggests police are telling drivers they may do so. An alert could carry that message, but only with police backing.
- **Gig drivers and riders work against delivery timers.** Slowing down or pulling over costs them time. Platform incentives or recognition may matter more than the alert itself (untested).

### Gaps
- Share of two-wheelers in Indian city traffic and among gig workers. Data on lane discipline, and on medians and barricades that stop drivers giving way. Not searched.
- Any figures that split "no space" from "not aware" from "unwilling".
- The current penalty under the Motor Vehicles Act for not giving way to emergency vehicles, after the 2019 amendment. Not verified.
- Indian studies on whether drivers in closed cars, or riders wearing helmets, hear sirens.

## Distraction and interface

### Takeaway
The search budget ran out before I could retrieve:
- NHTSA's distraction guidelines;
- research on audio-only alerts;
- research on whether two-wheeler riders notice phone alerts;
- research on alert fatigue.

What I did find: warnings in use and in trials combine screen and sound (Flitsmeister, SWOV), or use spoken, text or interior-light cues (VTI), and they state the direction of approach (Dutch SPS). Early warnings increase false alarms, and in one study the effect appeared only on the second encounter.

### Cited Findings
- [Claimed] Flitsmeister and Sireneradar announce an approaching ambulance on screen and with sound — [Telecompaper, 2014](https://www.telecompaper.com/nieuws/ambulances-gaan-waarschuwen-via-flitsmeister-app--1004933)
- [Simulated] The SWOV device gave visual and audio warnings at 300–400 m — [SWOV](https://swov.nl/en/publicatie/detection-emergency-vehicles-driver-responses-advance-warning-driving-simulator)
- [Simulated] VTI compared spoken EVA alerts, text EVA alerts and flashing interior lights — [Acta Polytechnica CTU Proceedings](https://ojs.cvut.cz/ojs/index.php/APP/article/view/10438)
- [Rule/Doc] Dutch SPS warnings give the vehicle type and its direction — [Government of the Netherlands](https://www.government.nl/latest/news/2022/07/04/your-car-or-navigation-system-will-increase-road-safety)
- [Rule/Doc] Warnings sent too early raise the risk of false alarms — [Acta Polytechnica CTU Proceedings](https://ojs.cvut.cz/ojs/index.php/APP/article/view/10448)
- [Simulated] In the Gothenburg thesis, the warning had an effect in the second encounter, not the first — [GUPEA](https://gupea.ub.gu.se/handle/2077/77614)

### Inferences
- **Make the alert audio-first and hands-free.** One short tone, then a short spoken phrase in the local language ("Ambulance behind you — move left"), with a simple full-screen visual and no buttons to press.
- **Two-wheeler riders may need a different channel.** A phone in a mount on a motorbike may not be seen or heard. Speech through earphones or a helmet speaker, or a strong vibration pattern, may be the only option. I found no evidence on this.
- **Drivers may need to learn the alert.** The Gothenburg result (an effect only on the second encounter) suggests drivers must learn what the alert means. Onboarding and a few practice drills may matter.
- **Control false alarms before scaling.** False alarms will teach drivers to ignore the alert. Set a target false-alarm rate and measure it in the pilot.

### Gaps
- NHTSA Visual-Manual Driver Distraction Guidelines (2013). I could not check the brief's figures (glances of 2 seconds or less, 12 seconds in total) against the source.
- Research on in-vehicle alerts that use audio only; on whether two-wheeler riders notice phone alerts (earphones, helmets, mounts); and on alert fatigue and the "cry wolf" effect in driver warnings. Not searched.
- Indian law on using phones and earphones while driving or riding, and whether a phone alert app for drivers is lawful. Not searched.

## (f) Minimum viable product, rough cost and how to measure the effect

### Takeaway
The simplest MVP has three parts:
1. An Android app for the ambulance crew that starts with the dispatch and sends the ambulance's location every few seconds.
2. A backend that predicts the route and marks a short stretch ahead of the ambulance.
3. Delivery to gig drivers through the gig platforms' own driver apps (server to server). Failing that, a standalone app using FCM high-priority visible notifications with voice.

Map API costs are small at pilot scale. Google cut India prices by up to 70%, and Ola Maps has free tiers, but current rates need checking. Measure the effect as ambulance travel time on matched routes and time slots, with alerts switched on and off.

### Cited Findings
- [Rule/Doc] Google Maps Platform: customers based in India pay up to 70% less for Core Services, billed in rupees (price cut of August 2024) — [Google Maps Platform India pricing](https://developers.google.com/maps/billing-and-pricing/india)
- [Rule/Doc] From 1 March 2025, Google replaced the US$200 monthly credit with free monthly usage caps for each SKU, by tier (Essentials, Pro, Enterprise). Accounts eligible for India pricing get larger volume discounts; the extract gives 5,000,000+ monthly billable events, up from 100,000+, but its wording is unclear. Legacy services do not get the larger discounts — [Google, March 2025 changes](https://developers.google.com/maps/billing-and-pricing/march-2025)
- [Claimed] Google says Indian developers can get free usage worth up to US$6,800 a month across products (an estimate that depends on exchange rates), and up to 90% off some APIs through ONDC — [Google India blog](https://blog.google/intl/en-in/products/explore-communicate/helping-developers-in-india-build-more-with-google-maps-platform/); [Inc42](https://inc42.com/buzz/map-wars-google-offers-free-access-of-up-to-6800-to-indian-developers)
- [Claimed] Ola Maps at launch (July 2024) offered:
  - a free tier of 5 million calls a month for each API;
  - a year of free access on Krutrim Cloud;
  - more than ₹100 crore in free credits;
  - two years free for developers who commit to more than three years;
  - three years free for startups and small businesses building on ONDC.

  Sources: [Inc42](https://inc42.com/buzz/after-google-maps-cuts-prices-ola-maps-announces-new-pricing-structure-to-woo-developers); [YourStory](https://yourstory.com/2024/07/bhavish-aggarwal-responds-google-launches-free-ola-maps-apis-developers-startups); [BusinessWorld](https://businessworld.in/article/ola-maps-vs-google-maps-ola-krutrim-offers-3-year-free-ola-maps-to-startups-smbs-on-ondc-526548); [Krutrim blog](https://tech.olakrutrim.com/ola-maps-made-for-india-priced-for-india/)
- [Rule/Doc] Ola Maps pricing page (undated extract):
  - Place Details: free up to 100,000 requests, then ₹0.056 per request from 100,000 to 5 million, and ₹0.013 above 5 million.
  - Directions: ₹0.199 per request in tier 2.

  Source: [Ola Maps pricing](https://maps.olakrutrim.com/pricing)
- [Rule/Doc] Ola Maps notice (August 2026):
  - Usage was free in the first year after the August 2024 launch.
  - Revised tiers and prices apply from 1 September 2026.
  - Billing moves to prepaid Ola Maps credits, separate from Krutrim credits. Credits are not needed while usage stays within the free tier, and should be added before 8 September 2026.

  Source: [Ola Maps pricing update](https://maps.olakrutrim.com/pricing/update-2026)
- [Claimed] Conflict: a third-party listing gives Ola's free tier as 500,000 calls a month, raised to 5 million by a 2025 promotion — [apis.io](https://apis.io/plans/ola/ola-plans-pricing/)
- [Measured, as reported] Baseline for measurement: the average 108 response time in Tamil Nadu is 13.22 min across the state and 7.54 min in Chennai — [DT Next](https://www.dtnext.in/amp/story/news/tamilnadu/108-ambulance-to-soon-have-live-tracking-direct-contact-with-driver)
- [Measured] Earlier measurement methods:
  - Houston and Denver compared emergency-vehicle travel or response times on the same routes before and after pre-emption — [USDOT ITS KRS 2001-B00226](https://www.itskrs.its.dot.gov/2001-b00226); [2002-B00227](https://www.itskrs.its.dot.gov/2002-b00227)
  - San José estimated the seconds saved per junction from fire department data — [City of San José](https://sanjoseca.gov/home/showpublisheddocument/50299/637146099708000000)

### Inferences
- **Architecture.**
  1. *Ambulance side:* an Android app on the crew's phone or a dashboard tablet. The trip starts from the dispatch message. The app sends its location every 2–5 s over a persistent connection (MQTT or WebSocket), with FCM as a backup, and shows the trip state.
  2. *Backend:* self-hosted OSRM or Valhalla on OpenStreetMap to predict the path, with no per-call fee. It also holds a spatial index of the stretch ahead, the alert rules (same directed road segment, heading, ETA window, expiry) and a log of every alert.
  3. *Driver side:* preferably a server-to-server API to each gig platform, which picks its own drivers and shows the alert in its app. Fallback: a standalone app or SDK with FCM high-priority visible notifications and text-to-speech.
- **What can be faked first ("Wizard of Oz").** Two options:
  - A control-room operator watches an ambulance's live link (Tamil Nadu's 108 already generates these) and sends a voice note or broadcast to a closed group of drivers known to be on the route.
  - Run drills with a test ambulance on fixed routes and a small group of volunteer gig drivers.

  Either way, this tests whether drivers act on the message before any targeting software is built.
- **[Computed] Rough cost, illustrative only, from unverified prices.**
  - Assume a pilot with 20 ambulances, 8 urgent trips a day each, 2 legs per trip, and one re-route a minute over 15 minutes per leg. That is about 4,800 route requests a day, or about 144,000 a month.
  - Assume Ola's Directions API follows the same tiers as Place Details, with the first 100,000 free (not confirmed). The paid part would be about 44,000 × ₹0.199 ≈ ₹8,800 a month.
  - Self-hosted routing avoids this fee.
  - Never call a paid API for each driver location ping. 5,000 drivers pinging every 5 s for 12 hours is 43.2 million pings a day. The matching must be done in-house or by the gig platform.
- **Measurement.**
  - *Main outcome:* travel time from ERC trip timestamps (dispatch to arrival at the scene; departure from the scene to arrival at hospital) and the ambulance's GPS trace.
  - *Design:* compare matched route segments and time slots with alerts on and off. Switch alerts on and off at random by day or by trip, so that seasonal and traffic trends do not distort the result.
  - *Secondary outcomes:* the share of alerted drivers whose trace shows them slowing as the ambulance passes (lane changes may be too small for phone GPS to see); the false-alarm rate (alerts where the ambulance never passed); and delivery delay.
  - Gig drivers are only a fraction of traffic, so expect a small effect and plan for many trips.

### Gaps
- Mappls API pricing and free tier. Not searched.
- Google's exact rupee prices and free caps in India for Compute Routes, Route Matrix, Roads (Snap to Roads) and the Navigation SDK (page blocked).
- Cloud hosting cost for a city pilot, and whether FCM is free at this scale. Not searched.
- Whether Rapido, Uber, Ola, Blinkit, Zomato or Swiggy have partner APIs or would accept emergency alerts in their apps, and how many active drivers each has per city.
- Rules under the Digital Personal Data Protection Act 2023 for sharing ambulance and driver locations. Not searched.

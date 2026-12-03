# India ambulance alert evaluation

Nov 21, 2026 · @Ashish

## Executive summary

**Verdict: pivot.** Do not build a driver-alert network as the business. Build software that private ambulance operators pay for (dispatch, live ETA to hospitals, response-time reports), and ship the "keep left" alert inside it as a feature and pilot.

**The case against comes first.** Nobody anywhere pays drivers to give way. The closest company, HAAS Alert (US), charges emergency agencies $399 per vehicle per year and took about ten years to reach a third-party-estimated $9.8M in annual revenue. In India, traffic is not shown to be the main cause of ambulance delay: only 3-5% of heart-attack patients even arrive by ambulance. Gig platforms publish no partner SDK. They are under union and Labour Ministry pressure over rider safety, and an alert to a moving rider adds distraction and liability.

**The case for.** Congestion is real (Hyderabad: 32 min 37 s per 10 km, 39 min 28 s in the evening peak). 53% of surveyed drivers admit they do not always give way. Nobody in India pushes phone alerts ahead of ambulances. Hyderabad hosts both EMRI (108) and RED.Health.

**Best first customer:** RED.Health, a Hyderabad-based private ambulance network. **Estimated odds (opinion):** the original idea reaches ₹1 crore a year in revenue within 3 years: about 3-5%. The pivot: about 15-20%.

## 1. Problem validation

Ambulance delay in Indian cities is real, but traffic is not proven to be its main cause, and the cost falls on families who are not buyers.

**Strongest argument against (fact):**

- No Indian dataset measures how much ambulance time is lost to congestion or to drivers not yielding.
- Most delay is upstream of the road:
  - India's heart-attack delay is measured in *hours* (patient decision, visits to other facilities, arranging money).
  - Only 3-5% of heart-attack patients and 10-30% of trauma patients arrive by ambulance (Indian studies; [research notes](https://github.com/ashishgeddam2002/BLATTA/tree/claude/ambulance-alert-india-analysis-b8uz09/research_notes)).
- The "50% of road deaths preventable" line traces to the Law Commission's 201st report via secondary sources and is not an empirical estimate. US cohort studies found no link between EMS time and mortality.
- Most well-known "stuck ambulance" deaths happened in gridlock: post-IPL traffic at Uppal on 5 April 2026 ([Siasat](https://www.siasat.com/hyderabad-woman-in-ambulance-dies-amid-ipl-match-traffic-3447904/)), rain, processions, VIP convoys. In gridlock, warned drivers still have nowhere to move.

**Argument for (fact):**

- Congestion in TomTom's 2025 index:
  - Bengaluru is 2nd in the world at 36 min 9 s per 10 km ([Deccan Herald](https://www.deccanherald.com/india/karnataka/bengaluru/bengaluru-worlds-2nd-most-congested-city-commuters-lose-seven-days-a-year-on-roads-traffic-tom-tom-traffic-index-2025-3870635)).
  - Hyderabad is 47th: 32 min 37 s per 10 km, 39 min 28 s in the evening peak ([TomTom](https://www.tomtom.com/traffic-index/hyderabad-traffic/)).
- Drivers do not yield:
  - Ford's 2021 six-city survey: 53% admit they do not always give way ([Ford India](https://www.india.ford.com/about-ford/media/newsroom/2021/ford-cartesy-survey-highlights-greater-need-for-traffic-rules-awareness-to-make-roads-safer/)).
  - A 2018 Mumbai-Thane study: about 65% of private cars did not let ambulances pass.
- Scale:
  - India: about 22,000 NHM-supported ambulances (June 2024) ([PIB](https://pib.gov.in/PressReleasePage.aspx?PRID=2110385)).
  - Road deaths: 1,72,890 in 2023 (MoRTH).
  - Telangana: 455 "108" ambulances after the Aug 2023 renewal.
- Hyderabad's 108 average response is reported at about 15 minutes against a 10-minute goal (April 2026). The June 2026 [National Ambulance Services guideline](https://nhm.gov.in/New-Update-2025-26/NAS-Guidline/NAS-guidline-June-2026.pdf) reportedly sets a 20-minute average.

**Who feels the pain:**

| Stakeholder | How the pain shows up | Pays to fix it? |
| --- | --- | --- |
| Families, especially poor households | Poor households lose over 7 months of income after a crash (World Bank 2021) | No: not organised buyers |
| 108/102 operators | Contracts carry response-time targets and penalties (Odisha, Delhi, Karnataka); Karnataka ended GVK's contract in 2017 partly over delays | Weakly: penalties exist, but no per-minute amount was found |
| Highway ambulances (NHAI) | Penalty of ₹10,000 plus ₹5,000 per extra minute ([Construction World](https://www.constructionworld.in/policy-updates-and-economic-news/nhai-penalises-delays-in-ambulance-response-with-rs-10000-fine/96096)) | Possibly: the clearest money-for-minutes link found |
| Private fleets and aggregators | They sell "8-15 minute" response as their brand | Yes, for tools that cut their own response times |
| Hospitals, insurers | No evidence that late arrival raises their costs | No |
| Cities and traffic police | Public anger after incidents | Through large signal-system tenders, not apps |

**Estimate:** road crashes cost India about 0.55-7% of GDP, depending on method. No study isolates the cost of ambulance *delay*.

## 2. Existing solutions and prior art

The core idea (an ambulance feed turned into phone or car alerts) has been live in the Netherlands since 2014 and in the US since 2022. None of it operates in India. No one gives a left/right instruction tied to a live ambulance route or pays drivers.

| Solution | What it does | What it lacks for this idea | Could copy it easily? |
| --- | --- | --- | --- |
| [HAAS Alert Safety Cloud](https://haasalert.com/safety-cloud-digital-alerting-waze-maps) (US, Europe since Nov 2023) | Responder vehicles report while lights are on. Alerts go to Waze, Apple Maps (Mar 2022), Stellantis Uconnect (1.8M vehicles), VW, Mercedes beta, and truck apps ([PrePass](https://www.prepassalliance.org/prepass-safety-alliance-and-haas-alert-join-forces-to-bring-work-zone-and-emergency-vehicle-warnings-to-truck-drivers-nationwide/)). Claims more than 5,000 agencies (company claim). | No India presence; no lane instruction; no independent outcome study | Yes: fastest, if India pays |
| Waze native emergency-vehicle alert (announced Mar 2024) | Shows responders ahead on route | US, Canada, Mexico and France only as of Jan 2026 ([Android Authority](https://www.androidauthority.com/five-new-waze-features-3634645/)) | Yes: Google owns the map most Indian drivers use |
| Google Maps, Apple Maps | Google: an Illinois-only police "move over" alert. Apple: the HAAS feed in the US | Nothing in India | Yes, within months, if a feed exists |
| Netherlands: Flitsmeister and Talking Traffic | Ambulances warn app users since 2014; national government feed to ANWB, TomTom, Hyundai and Kia since 2022 ([Traffic Technology Today](https://www.traffictechnologytoday.com/?p=10803)) | Needs a government-run ambulance feed | Model to copy, not a rival in India |
| Sygic rescue-lane alert | Tells drivers how to position the car | Triggered by slowing traffic, not a real ambulance | Yes |
| OEM and V2X | Car-to-car emergency-vehicle warnings in Europe. India: DoT agreed to C-V2X at 5875-5905 MHz, TRAI consultation 2026 ([S&P Global](https://autotechinsight.spglobal.com/news/5288906/india-ends-license-obligations-for-77-ghz-to-81-ghz-and-59-ghz-vehicle-safety-spectrum)) | Needs hardware in cars; years away in India | Slow |
| Signal preemption: Opticom (Miovision bought GTT for US$107M, Apr 2023) | Gives green lights to ambulances; vendor claims up to 25% faster response. US field studies measured 14-23% faster trips | Does not move cars between junctions | Already sold to cities |
| Indian signal priority: Raipur via IUDX ([Construction World](https://www.constructionworld.in/policy-updates-and-economic-news/raipur-becomes-second-city-to-use-automated-green-corridor-in-india/52662)), Rajkot, Bengaluru, Delhi ITMS (₹1,789.52 crore, approved 30 Sep 2026) | 108 GPS feeds the city signal system | Infrastructure only, bundled in big tenders | Integrators could add phone alerts |
| Chennai mSiren (28 Jun 2023) | LED board and loudspeaker at 16 junctions warn traffic about 200 m ahead of 25 hospital ambulances ([DT Next](https://www.dtnext.in/news/city/chennai-traffic-police-rolls-out-msiren-smart-ambulance-system-720995)) | Fixed junctions only | Police could extend it |
| Bengaluru manual corridors | 108 phones the police, who clear the path by hand | Labour-heavy | Not a product |
| Student and hackathon projects | "Make Way" ([Devpost](https://devpost.com/software/make-way)), AmbuAlert, GITAM's signal system (2023) | No deployment found | Shows the idea is common |
| Siren detection (in-car, phone) | Not researched (search budget ran out) | Unknown accuracy; Indian sirens are often misused | Unknown |

**Patents (description only, no legal opinion):**

- [US8483651B1](https://patents.google.com/patent/US8483651B1/en) (Sprint, now T-Mobile; priority Jan 2009; estimated expiry Apr 2030) alerts phones within a set distance of an emergency vehicle. It is the closest found to the phone-alert core.
- [US10832579B2](https://patents.google.com/patent/US20170344707A1/en) (Accenture; Indian priority IN 201641018607, May 2016) covers dispatch, route data to police and signal control.
- Dutch NL2002201C2 covers an emergency-service warning system.
- A systematic Indian patent search failed: databases blocked automated queries.

**Opinion:** public deployments since 2014 make broad novelty unlikely. Treat the idea as execution, not IP.

## 3. Customer and buyer map

The payer in every working analogue is whoever owns the ambulance or receives the patient, never the driver who gets the alert. Prices below are estimates unless sourced.

| Buyer | Buying process | Budget evidence | Sales cycle (estimate) | Likely price (estimate) |
| --- | --- | --- | --- | --- |
| **Private ambulance operators and aggregators** (RED.Health, Medulance, Dial4242, hospital fleets) | Founder or CTO decision; pilot then contract | City trips cost ₹1,000-2,500 basic, ₹2,500-6,000 advanced. RED.Health revenue ₹67 crore FY23 (Apr 2022-Mar 2023). Indian fleet software sells at ₹300-2,500 per vehicle per month | 1-4 months | ₹1,000-2,000 per ambulance per month |
| 108/102 PPP operators (EMRI GHS, ZHL, BVG) | Operator buys within a state contract; data likely owned by the state (unverified) | States pay about ₹1.2-1.84 lakh per ambulance per month (Sikkim 2021-24); Maharashtra's 10-year deal for 1,756 vehicles is over ₹10,000 crore ([The Machine Maker](https://themachinemaker.com/news/sumeet-ssg-bvg-maharashtra-ems-pvt-ltd-signs-10-year-agreement-with-maharashtra-government-to-launch-statewide-emergency-medical-services/)) | 6-18 months, plus state approval | ₹1,000-2,000 per ambulance per month (0.5-1.7% of the state's payment) |
| State government, traffic police, smart-city SPVs | Tender, GeM, or startup routes: GFR Rule 173(i) relaxes turnover and experience; Telangana [G.O. Ms. No. 8](https://startup.telangana.gov.in/wp-content/uploads/2021/07/Annexure-1_GO.Ms_.No_.8-pdf.pdf) allows buying from startups without tender | Ambulance priority sits inside large ITMS contracts (Delhi ₹1,789.52 crore), never priced separately | 12-24+ months; slow payment (PSUs owed small firms ₹2,406 crore in Feb 2026) | Pilot ₹5-25 lakh (Karnataka pilot cap ₹25 lakh, [YourStory](https://yourstory.com/2026/09/karnataka-government-first-startup-initiative)) |
| Hospitals | Mostly outsource ambulances to aggregators (Fortis and Sterling use RED.Health) | No arrival-time incentive found | 3-9 months | Via the aggregator, not directly |
| Insurers, PM-JAY, cashless road-accident scheme | Product or claims team; IRDAI wellness rules are health-focused | The cashless scheme pays hospitals up to ₹1.5 lakh per victim for 7 days ([MoRTH guidelines](https://cdnbbsr.s3waas.gov.in/s3250413d2982f1f83aa62a3a323cd2a87/uploads/2025/05/202505151230594664.pdf)); nothing funds pre-hospital technology | 12+ months | None found |
| Ride-hailing and delivery platforms | Partnerships team; deals with funded firms | They buy rider insurance (Eternal over ₹100 crore in 2025, [Business Today](https://www.businesstoday.in/latest/corporate/story/rs100-crore-on-insurance-flexible-hours-deepinder-goyal-makes-case-for-zomatos-gig-economy-model-509255-2026-01-02)) and Dial4242 ambulance cover for their own riders ([Swiggy](https://blog.swiggy.com/news/free-and-fast-on-demand-ambulance-service-for-swiggy-delivery-executives-and-their-dependents/)) | 6-12 months | Zero; they would want it free |
| Navigation apps (Google, Mappls, Ola Maps) | Data partnerships | Police share data with Mappls and Google through MoUs, with no payments visible. MapmyIndia FY25 revenue ₹463.3 crore ([Autocar Pro](https://www.autocarpro.in/news/mapmyindia-reports-strong-q4-and-fy25-results-declares-final-dividend-126349)) | 6-12 months | Zero: a distribution partner, not a buyer |
| Car makers (connected cars) | OEM feature roadmap | Kia Connect ₹1,890-4,690 a year, about 30% renew | 18-36 months | Licence fee per car; not reachable for a solo founder |
| CSR budgets | Only via government-funded incubators since Aug 2020 | ₹34,908.75 crore total CSR in FY24 (Apr 2023-Mar 2024), about 20% to health ([India CSR](https://indiacsr.in/csr-spend-jumps-from-rs-10065-cr-to-rs-34908-cr-2024/)) | 6-12 months | Grant, not revenue |

**Single best first customer: RED.Health.**

- It is headquartered in Madhapur, Hyderabad.
- It claims more than 6,000 ambulances and sells an "8-15 minute" response promise to hospitals and corporates.
- It has a direct commercial reason to shave minutes, and one decision-maker.
- Risk: it may build in-house. Backup: one Hyderabad corporate hospital's fleet, or Medulance.

## 4. Business models

Only one model can produce real revenue in the first 12 months: software sold per ambulance to private operators. Grants can fund the runway. All figures here are estimates.

| Model | Who pays | Evidence | Year-1 revenue (estimate) | Rank |
| --- | --- | --- | --- | --- |
| B2B SaaS to private ambulance fleets and hospital fleets (dispatch, ETA, response-time reports, plus the alert) | Operator | HAAS charges $399 per vehicle per year; Indian fleet software sells at ₹300-2,500 per vehicle per month | ₹2-8 lakh | 1 |
| Grants and CSR through an incubator | Government, CSR | Startup India Seed Fund up to ₹20 lakh; NIDHI-PRAYAS up to ₹10 lakh; NIDHI-EIR ₹10,000-30,000 per month | ₹5-30 lakh (non-dilutive, not revenue) | 2 |
| B2G pilot (Cyberabad or Hyderabad police, Telangana Health) | State | Telangana G.O. Ms. No. 8 allows buying without tender; Karnataka pilots up to ₹25 lakh | ₹0-10 lakh (most likely ₹0 in year 1) | 3 |
| Platform API licensing to gig fleets | Platforms | No platform pays for third-party traffic-safety technology; they pay for rider insurance | ₹0 | 4 |
| Data licensing (ambulance traces, congestion maps) | Cities, map firms | Police give data to Mappls and Google free | ₹0 | 5 |
| Insurance partnership | Insurers | Only link found: ACKO books RED.Health ambulances in-app | ₹0 | 6 |
| Consumer app (drivers or the public) | Users | Flitsmeister's alert is a free feature inside a paid app | ₹0 | 7 |

**Unit economics for the top three (estimate):**

1. **B2B SaaS.**
   - Price ₹1,500 per ambulance per month. Cloud, maps API and SMS cost about ₹100-200 per ambulance per month, so gross margin is about 85-90%.
   - Customer acquisition is founder time: about 2-3 months per operator.
   - Month-12 base case: 1 operator with 40 ambulances, live from month 7, gives about ₹3.6 lakh of revenue in year 1 and an annual run rate of about ₹7.2 lakh.
   - Upside case: 2 operators with 100 ambulances gives about ₹8 lakh in year 1.
2. **Grants.**
   - Seed Fund (₹20 lakh) needs a company registered with DPIIT and under 2 years old, applied through an incubator such as CIE at IIIT Hyderabad, i-TIC at IIT Hyderabad, or ASPIRE at the University of Hyderabad.
   - Probability-weighted value: about ₹8-10 lakh in year 1.
   - Cost: 4-6 weeks of applications.
3. **B2G pilot.**
   - A ₹5-15 lakh paid pilot is plausible but usually lands in month 12-24.
   - Treat it as a reference win, not cash.

**Year-1 total (estimate):** ₹3-8 lakh revenue plus ₹5-30 lakh grants. That is enough to keep one founder working, not a company.

## 5. Distribution through gig fleets

For a solo founder, "no" or "not now" is the realistic default from Rapido, Uber, Ola, Blinkit, Zomato and Swiggy. Plan the pilot so it does not depend on them.

**Scale (company claims and filings):**

- Rapido claims 3.8-5.4 lakh captains in Hyderabad ([NewsMeter](https://newsmeter.in/data-stories/50-of-rapido-drivers-in-hyderabad-rely-on-platform-for-primary-income-rapido-763214)).
- Swiggy reported about 5.4 lakh monthly transacting delivery partners in Q4 FY25 (Jan-Mar 2025).
- Telangana has about 4-4.5 lakh gig workers, about 85% in Hyderabad (union claim).

**What platforms could gain:**

- A safety and ESG story at no cost.
- Precedent: Rapido already runs a road-safety campaign with MoRTH on the Rah-Veer Good Samaritan scheme ([Autocar Pro](https://www.autocarpro.in/news/rapido-and-road-transport-ministry-partner-to-launch-nationwide-rahveer-road-safety-campaign-132993)).
- They already contract ambulance services, but only for their own people: Swiggy and Uber use Dial4242, and Blinkit runs 12 ambulances in Gurugram.

**What they fear (fact plus inference):**

- **Distraction.** Phone use is a dominant risky behaviour among delivery riders. Indian rules allow a phone only for navigation, fixed to the dashboard, which two-wheelers do not have (see section 7).
- **Liability.** A swerve after the platform's alert puts the platform in the FIR. The Budaun 2024 case named a Google Maps manager.
- **Labour politics.**
  - Unions struck from December 2025 to February 2026 against algorithmic control and "ID blocking".
  - The Labour Ministry pushed quick-commerce firms to drop "10-minute" branding in January 2026 ([ThePrint](https://theprint.in/economy/blinkit-drops-10-minute-delivery-claim-after-labour-min-intervenes-swiggy-zepto-may-follow-suit/2826091)).
  - Telangana's gig-worker Act 21 of 2026 is now in force. Its rules (14 Nov 2026) charge aggregators a welfare fee of up to 2% of payouts.
- **Data.** Sharing live rider positions with a startup is a DPDP liability for them.
- **Focus.** They will not integrate a startup with no traction. No platform publishes a partner SDK for its driver app.

**SDK vs API vs standalone app:**

| Route | How it works | Verdict |
| --- | --- | --- |
| SDK inside the driver app | Your code runs in their app | Worst: they must ship your code and own its crashes |
| Server-to-server API | You send "ambulance on road X, direction Y, ETA 60 s"; the platform matches its own riders and sends its own voice prompt | Best if they ever say yes: no rider data leaves the platform |
| Standalone driver app | Riders install your app, which needs location always on | Only route under your control: hard to scale, but enough for a pilot of 100-300 recruited riders |

**If platforms refuse (likely):**

- Recruit riders directly through the Telangana Gig and Platform Workers Union or rider hubs.
- Use the alert as a feature of the ambulance-operator product, not as a network.
- Make the API ready for Ola Maps and Mappls, which are Indian map firms wanting differentiation.

**Caution:** Rapido's engineers report that captains switch GPS off mid-trip. That undercuts the assumption that "their maps run all day".

## 6. Driver incentive

Paying drivers to give way looks legal, but nobody was found who would fund it. It cannot be made fraud-proof cheaply, and it rewards what the law already requires. Drop cash payments from the core plan.

- **Legal (fact plus inference):**
  - No law found forbids rewarding lawful behaviour.
  - The government already pays Good Samaritans: Rah-Veer pays ₹25,000 per case, up to 5 times a year (MoRTH, 21 Apr 2025). It needs police acknowledgement and a committee chaired by the District Magistrate. An RTI found only 217 people were rewarded in four years under the earlier scheme.
  - Not verified: tax/TDS, RBI payout and GST treatment of micro-payouts.
  - Risk: a reward for "moving fast" could be argued to induce unsafe swerving.
- **Sustainable?**
  - Estimate: ₹20 per driver per event × 15 drivers per run × 10 runs a day for one fleet comes to about ₹90,000 a month.
  - No platform, insurer, hospital or CSR fund was found paying anything like this.
- **Fraud-proof?**
  - Fake-location fraud is documented: Ola drivers used a mock-location app, and Porter partners siphoned about ₹90 lakh by exploiting app loopholes.
  - A "made way" reward becomes a new target.
- **How it could be verified, and why each fails cheaply:**
  - Phone sensors (a lateral move or slowdown inside the ambulance's pass window) can be spoofed.
  - Matching the ambulance's track to the driver's track is better, but needs both on precise GPS. Urban GPS error is often larger than a lane.
  - An ambulance dashcam with number-plate reading is strongest. It is also surveillance under the DPDP Act and costs hardware per ambulance.

**Alternative 1: recognition instead of cash.**

- Give riders a "Rah-Veer rider" badge, platform rating points or monthly leaderboards, run with a platform or the union.
- It costs nothing per event and is hard to monetise by fraud.
- Rapido's existing Rah-Veer campaign is the hook.

**Alternative 2: evidence for enforcement, not payment.**

- Ambulance dashcam clips of vehicles blocking the way go to traffic police for e-challans under section 194E.
- Gurugram already announced video-based fines.
- The police could become a paying B2G customer.
- It is unpopular, and it changes the brand from helper to watchdog.

## 7. Legal, safety and liability risk

The law already tells drivers to move left for ambulances, so the message is lawful. The risks are distraction rules, crash liability and access to 108 data. This is a risk summary, not legal advice. Statute wording came from search excerpts because government sites were blocked, so check it before relying on it.

| Rule | What it says | Effect on the product |
| --- | --- | --- |
| MV Act s.194E (from 1 Sep 2019) | Failing to draw to the side for a fire vehicle, ambulance or State-specified emergency vehicle: up to 6 months, or a ₹10,000 fine, or both ([Delhi Traffic Police](https://traffic.delhipolice.gov.in/en/node/24)) | The alert supports an existing duty, and gives police a reason to back it |
| Driving Regulations 2017, reg. 27(5)-(6) | Give way by moving **left**, close to the kerb, and stop if needed; keep 50 m behind an emergency vehicle ([copy](https://ebook.commerciallawpublishers.com/fa/cmvr/files/basic-html/page844.html)) | "Keep left, clear right" matches the rule. Never instruct "move right" |
| Proviso to reg. 37(1), G.S.R. 586(E), in force 1 Oct 2020 | A handheld device may be used "solely for route navigation", fixed on the dashboard, without disturbing concentration ([notification](https://www.simpliance.in/India/EHS/govt_notification/Central/the-motor-vehicles-driving-amendment-regulations-2020)) | The alert must be voice-only, with no touch needed. Two-wheelers have no dashboard: a grey zone |
| CMVR rules 108 and 119 | Beacons and multi-tone horns restricted to designated emergency vehicles | Sirens are often misused, so siren-on is a weak emergency signal |
| DPDP Act 2023 and Rules (gazetted 13 Nov 2025) | Consent-manager rules from about 13 Nov 2026; main duties from about 13 May 2027 ([PIB](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf)); penalties up to ₹250 crore (unverified) | Build consent, purpose limitation and deletion now. Never store a patient link with ambulance tracks |
| Telangana Act 21 of 2026 ([PRS](https://prsindia.org/files/bills_acts/acts_states/telangana/2026/Act21of2026TG.pdf)) | Gig-worker welfare; rules released 14 Nov 2026 | Tracking or nudging riders may draw union and regulator attention |
| 108 data ownership | State PPP contracts likely make the state the data owner (unverified) | Needs Health Department or NHM approval. You cannot sign this with EMRI alone |

**Liability precedents (fact):**

- November 2024, Budaun (UP): three men died driving off an incomplete bridge. An FIR named four PWD engineers and an unnamed Google Maps regional manager ([Business Today](https://www.businesstoday.in/amp/technology/news/story/up-bridge-tragedy-engineers-google-maps-official-booked-after-accident-claims-3-lives-455109-2024-11-26)).
- US: Paxson v. Google (2023) alleges Google routed a driver over a collapsed bridge ([NBC News](https://www.nbcnews.com/news/us-news/widow-man-died-driving-collapsed-bridge-sues-google-directing-rcna110616)).
- No outcome was found for either case. In India an FIR can name staff of an app company.

**What could kill the company (opinion, ranked):**

1. A crash blamed on an alert leads to an FIR against the founder and partners walking away.
2. A leak of patient-linked ambulance movements.
3. No durable access to ambulance data (108 is state-controlled; private fleets can switch you off).
4. Spoofed fake-ambulance alerts destroy trust.
5. Police or platforms object under the navigation-only phone rule.

**Mitigations:**

- Voice-only alerts that say "if safe, move left".
- Terms of use that make drivers responsible for their own manoeuvres.
- Signed alerts from authenticated ambulance devices.
- No patient data at all.
- Professional-indemnity insurance before any public launch (cost not verified).

## 8. Technical feasibility

A working prototype is easy. A reliable one on Indian Android phones is hard. Whether it actually saves ambulance minutes has never been measured in the field anywhere.

**Getting the ambulance's live location:**

| Source | Status | Verdict |
| --- | --- | --- |
| 108 GPS/AVL in state control rooms | Common, and feeds city signal systems in Raipur and Rajkot; no public API found | Needs state approval; months to years |
| AIS-140 trackers (CMVR rule 125H, from Apr 2018) | Covers "public service vehicles"; whether ambulances are covered is unclear ([Autocar Pro](https://www.autocarpro.in/news-national/ais-140-norm-public-transport-vehicles-mean-28696)) | Pings go to state backends, not to you |
| App on the ambulance crew's phone, started on dispatch | Fully under your control; private operators can mandate it | **Use this for the MVP** |
| Siren detection on drivers' phones | Not researched; siren misuse makes it a poor trigger | Skip |

**Failure modes:**

- **Delivery.** Firebase high-priority messages wake a phone but carry no latency guarantee. Firebase downgrades them if no visible notification follows, and it cannot override Xiaomi, Samsung, Oppo or Vivo battery managers ([Android Authority](https://androidauthority.com/samsung-dontkillmyapp-battery-management-1201603)).
  - Mitigation: a foreground service in the driver app, or delivery by the platform's own already-running app (the API route).
- **Timing.** The fixed 1 km trigger is wrong. At 40 km/h, 1 km is 90 s; at 10 km/h in a jam it is 6 minutes, and drivers will have forgotten. HAAS reports 10-30 s warnings (company claim).
  - Trigger on predicted arrival (about 30-60 s) along the ambulance's route, not on distance.
- **Geometry.** Flyovers, service roads and divided carriageways make "on the same road, ahead" ambiguous. Use direction, speed and road-snapping. No Indian accuracy data was found.
- **False alarms.** Ambulances running sirens with no patient, plus GPS jumps. Alert only when the crew app is in an "emergency run" state set at dispatch.
- **Coverage, battery, offline.** Background location drains batteries. With no network the alert is simply lost, so fail silent and never show stale alerts.

**Effectiveness evidence:**

- Driving-simulator studies in Sweden, the Netherlands ([SWOV](https://swov.nl/en/publicatie/detection-emergency-vehicles-driver-responses-advance-warning-driving-simulator)) and the US show warned drivers slow down and yield earlier.
- No field study shows shorter ambulance trips from driver alerts.
- The best measured gain is signal preemption: 14-23% faster US trips.
- An alert fixes "I didn't notice", not "there is no space".

**Minimum product that proves the concept (8 weeks of solo work, estimate):**

1. An Android crew app: a dispatch button and GPS every 2-3 s.
2. A backend that snaps the ambulance to roads (OSRM on OpenStreetMap, free) and marks the 300-800 m stretch it will cover in the next 60 s.
3. A standalone Android driver app with a foreground service and a voice prompt ("Ambulance behind you. If safe, move left."), installed on 100-300 recruited riders.
4. A logging pipeline that compares the ambulance's speed on each segment when alerts were sent with matched runs when they were not.

Running cost: about ₹2,000-5,000 a month on a small cloud server (estimate).

## 9. Moat

The alert technology has no moat. The only defensible assets are signed ambulance-operator integrations and the travel-time data they produce, and even those are weak against Google. Assessments below are opinion.

| Asset | Defensible? | Why |
| --- | --- | --- |
| Alert algorithm and app | No | Waze and HAAS already run it; Google could ship an India version in months once any feed exists |
| Patents | No | Public deployments since 2014 and patents back to 2009 make broad claims unlikely |
| Exclusive contracts with private ambulance operators | Moderate | Switching costs rise if you also run their dispatch and response-time reports, not just alerts |
| 108 / state data access | Moderate to strong if won | A government MoU is slow to win and slow for rivals to copy. The state can also hand it to Google free, as police already do with Mappls |
| Measured before/after travel-time data on Hyderabad corridors | Moderate | Nobody has it. It is the proof that sells to cities and insurers |
| Gig-fleet integrations | Weak | The platform controls the switch, and Ola already owns its maps |
| Brand with riders and the union | Weak to moderate | Useful locally; it does not travel across cities |

**Copyable within six months by a large company:** the phone alert, the voice prompt, the routing logic and the reward mechanics. Google, MapmyIndia, Ola Maps, HAAS Alert, or any ITMS integrator (as part of a city tender) could all do it.

## 10. Go-to-market: 90-day Hyderabad pilot

Pilot with one private ambulance operator (target: RED.Health; backup: one hospital fleet), on 2-3 fixed corridors, with 100-300 directly recruited riders. Do not wait for a platform. The cost is about ₹1-2 lakh (estimate).

1. **Days 1-30: baseline and sign-up.**
   - Sign a free pilot letter with the operator.
   - Install the crew app on 5-10 ambulances, with alerts off.
   - Log 2 weeks of baseline speed on chosen corridors, for example Gachibowli-Madhapur-Jubilee Hills to hospital clusters.
   - Recruit 100 riders through the gig-workers union and rider hubs; pay ₹200 each for installing and keeping the app on.
   - **Gate:** at least 50 logged emergency runs, and at least 70% of riders still active after 2 weeks.
2. **Days 31-60: alerts on.**
   - Turn alerts on for alternate runs or days (a built-in control group).
   - Measure delivery latency and rider response from their GPS.
   - Interview 20 riders and 5 ambulance drivers.
   - **Gate:** median alert delivery under 5 s and 95% of alerts under 15 s; no safety incidents.
3. **Days 61-90: measure and sell.**
   - Compare segment travel times with and without alerts.
   - Present results to the operator with a paid offer of ₹1,000-2,000 per ambulance per month, bundling dispatch and response-time reports.
   - Share anonymised results with Cyberabad police ("Cyberabad Moves" mobility track) and with Ola Maps and Mappls.
   - **Gate:** a signed paid contract or letter of intent.

**Success metrics:**

| Metric | Target |
| --- | --- |
| Alert delivery latency | Median under 5 s, 95% under 15 s |
| Alerted riders who visibly slow down or shift left inside the window | At least 50% |
| Ambulance speed on alerted segments vs control | At least 10% faster |
| Rider retention at day 60 | At least 60% |
| Commercial outcome | 1 paid letter of intent at ₹1,000 or more per ambulance per month |

**Cost (estimate):**

- Rider install bonuses: about ₹20,000-60,000.
- Crew stipends: about ₹25,000.
- Cloud and SMS: about ₹15,000.
- 2-3 used Android test phones: about ₹30,000.
- Travel: about ₹10,000.

**Build vs fake:**

| Build | Fake manually |
| --- | --- |
| Crew app (dispatch button, GPS) | Route prediction: the crew picks the destination hospital from a list |
| Driver alert app with voice prompt | Rider recruitment and support over WhatsApp groups |
| Logging and the before/after analysis | Dashboards for the operator: a weekly PDF made by hand |
|  | Platform "integration": a demo API with a recorded video |

## 11. Kill criteria and verdict

Five assumptions carry the whole idea. Each can be tested for under ₹50,000 within 60 days.

| # | Assumption | Cheapest test | Stop if |
| --- | --- | --- | --- |
| 1 | A private ambulance operator will pay ₹1,000 or more per ambulance per month for faster transit and ETA tools | 10 founder interviews in Hyderabad (RED.Health, Medulance, 3 hospital fleets), ending with a request for a paid letter of intent | Zero of 10 will sign even a conditional paid letter |
| 2 | Traffic that could move is a big enough share of delay that alerts save minutes | GPS-log 50 runs; count minutes spent below 10 km/h on roads with space to move | Under 15% of run time is "blocked but clearable" |
| 3 | Warned riders actually move left | 2-week trial with 100 riders; compare speed and position change after the alert against controls | Under 30% respond, or any alert-linked near-miss |
| 4 | Alerts arrive in time on cheap Android phones | Latency logs across Xiaomi, Realme, Samsung, Oppo and Vivo | 95th-percentile latency over 20 s, or more than 10% of alerts lost |
| 5 | Someone besides you will fund the driver side (platform, police, CSR) | Pitch 2 platforms, Cyberabad police and 2 incubators with pilot data | No yes within 120 days. Then keep the alert only as an operator feature |

**Verdict: pivot.** Probabilities are opinion, for reaching ₹1 crore a year in revenue within 3 years:

| Option | Probability | Reason |
| --- | --- | --- |
| Pursue as stated (gig-fleet alert network plus driver payments) | about 3-5% | No payer; platforms gatekeep; Google can copy; liability lands on you |
| Pivot: operator software (dispatch, live ETA to hospital, response-time reports) with the alert as a feature | about 15-20% | Real payer and price anchors. Hyderabad hosts RED.Health and EMRI. The alert pilot becomes a differentiator, not the business |
| Drop | Not recommended yet | The cheapest tests above cost under ₹50,000 and 60 days. Run them first |

**More profitable angles on the same problem (opinion, ranked):**

1. Dispatch and response-time reporting software for private fleets (above).
2. Corporate, industrial and campus emergency-response contracts, run with an ambulance-operator partner.
3. Two-wheeler crash detection sold to insurers or platforms. Zomato reportedly already has it, single source.
4. Signal-priority software, a real budget but locked inside large integrator tenders.

Organ green-corridor tooling is too small: Bengaluru ran about 22 corridors in 2023, coordinated free over WhatsApp.

## 30-day action plan (23 Nov - 20 Dec 2026)

The goal by 20 December: know whether an operator will pay (assumption 1) and whether there is clearable traffic (assumption 2), for under ₹25,000 of spend.

**Week 1 (23-29 Nov)**

- [ ] Attend Cyberabad Moves (26-28 Nov), whose Mobility Innovation Challenge is open to students ([Daily Pioneer](https://dailypioneer.com/amp/story/telangana/cyberabad-moves-2026-to-focus-on-reducing-private-vehicle-use-improving-public-transport)). Meet Cyberabad traffic police and SCSC.
- [ ] Write a one-page problem brief and a 10-question interview script for operators.
- [ ] Request 30-minute meetings with RED.Health (Madhapur), Medulance, Dial4242 and 3 hospital fleet managers.

**Week 2 (30 Nov - 6 Dec)**

- [ ] Hold at least 6 operator interviews. Ask what a 1-minute faster trip is worth to them and what software they use now.
- [ ] Ride along on 2-3 ambulance runs, if an operator allows it. Log GPS with a phone app.
- [ ] Apply to one Startup India Seed Fund incubator (CIE at IIIT Hyderabad, i-TIC at IIT Hyderabad or ASPIRE at the University of Hyderabad). Check NIDHI-PRAYAS deadlines.

**Week 3 (7-13 Dec)**

- [ ] Build the crew app (dispatch button, GPS every 2-3 s) and the logging backend. No driver app yet.
- [ ] Get 1 operator to run the logger on 3-5 ambulances, with alerts off.
- [ ] Meet the Telangana Gig and Platform Workers Union about recruiting 100 riders for a January trial.

**Week 4 (14-20 Dec)**

- [ ] Analyse logged runs: share of minutes below 10 km/h, and how much of that is clearable versus gridlock (assumption 2).
- [ ] Ask the most engaged operator for a conditional paid letter of intent at ₹1,000-2,000 per ambulance per month.
- [ ] Decide on 20 Dec:
  - Letter signed and clearable traffic at least 15%: run the 90-day pilot from January.
  - Interest but no payment: pivot to the operator dispatch product without the alert.
  - Neither: drop.

## What could not be verified

The research hit two limits: a shared web-search budget, and a network allowlist that blocked most Indian government and news sites. So most figures come from search-result summaries, not from reading the pages. Treat the following as open:

- Statute wording (MV Act, Driving Regulations, DPDP penalties, Consumer Protection Act product liability). Check it at indiacode.nic.in and egazette.gov.in.
- Whether 108 contracts give the state ownership of ambulance data; Telangana's 108 contract term with EMRI.
- Whether AIS-140 covers ambulances.
- Exact HAAS Alert revenue (the $9.8M figure is a third-party estimate) and its sales-cycle length.
- Siren-detection accuracy; a systematic Indian patent search (databases blocked automated queries).
- Navigation stacks of Uber, Zomato and Blinkit; how long riders keep navigation on.
- Emergency-vehicle features in Mappls, Google Maps India and Ola Maps.
- Tax, TDS, RBI and GST treatment of micro-payouts to drivers; liability insurance cost for a startup.
- In-house fleets of Hyderabad hospitals (Apollo, Yashoda, KIMS, Care, AIG).
- Conflicting figures:
  - RED.Health FY24 revenue: ₹100 crore versus over ₹200 crore.
  - EMRI fleet: 14,445 to 21,162 ambulances.
  - Telangana 108 fleet: 430 to 626 ambulances.
- Price and probability figures marked "estimate" or "opinion" are reasoning, not data.

## Sources

Key sources are linked in each section above. The full research notes, about 65,000 words with more than 600 links, are in the [project repository](https://github.com/ashishgeddam2002/BLATTA/tree/claude/ambulance-alert-india-analysis-b8uz09/research_notes) on branch claude/ambulance-alert-india-analysis-b8uz09. Additional sources not linked above:

- [HAAS Alert public-safety pricing](https://haasalert.com/pricing-public-safety)
- [Troy, Michigan council agenda, 11 Jul 2022 (HAAS purchase)](https://apps.troymi.gov/Meetings/Meetings/DownloadPDF/5439908)
- [TechCrunch: HAAS Alert $5M seed, Aug 2021](https://techcrunch.com/2021/08/30/haas-alert-raises-5m-seed-round-to-scale-its-automotive-collision-prevention-system)
- [Miovision acquires GTT, Apr 2023](https://miovision.com/press-release/miovision-acquires-global-traffic-technologies-gtt/)
- [Telecompaper: ambulances warn via Flitsmeister](https://www.telecompaper.com/nieuws/ambulances-gaan-waarschuwen-via-flitsmeister-app--1004933)
- [CAG audit of Karnataka 108](https://cag.gov.in/uploads/icisa_it_reports/f081103b45fccc4748d202e6c6ea7fbe-06245a65d635d22-75261345.pdf)
- [World Bank press release, Feb 2020](https://www.worldbank.org/en/news/press-release/2020/02/20/india-needs-additional-100-plus-billion-for-safer-roads)
- [Business Today: Blinkit 10-minute ambulance launch, 2 Jan 2025](https://www.businesstoday.in/amp/india/story/profit-is-not-a-goal-here-blinkit-rolls-out-10-minute-ambulance-service-starting-in-gurugram-459361-2025-01-02)
- [Storyboard18: Blinkit ambulance, one year, 4,200+ cases](https://www.storyboard18.com/brand-marketing/blinkit-marks-one-year-of-ambulance-service-in-delhi-ncr-handles-over-4200-emergency-cases-87071.htm)
- [Google Cloud: Rapido on Google Maps Platform](https://cloud.google.com/customers/rapido-maps)
- [Inc42: Ola drivers' fake-location fraud](https://inc42.com/buzz/bengaluru-drivers-that-duped-ola-for-lakhs-with-fake-location-apps-arrested)
- [Startup India: public procurement relaxations](https://www.startupindia.gov.in/content/dam/startupindia/homebanners/Relaxation_of_Norms_Startups_Medium_Enterprises_PublicProcurement.pdf)
- [Meghalaya 108 evaluation (per-ambulance cost)](https://rrcnes.s3.amazonaws.com/division_reports/phe/Meghalaya+'108'+Ambulance+service+RRCNE+140222.pdf)
- [Kia Connect subscription packages](https://www.kia.com/in/Kia-connect/subscription-packages.html)
- [Tribune: EMRI Green Health Services and Boehringer MoU](https://www.tribuneindia.com/news/business/boehringer-ingelheim-india-and-emri-green-health-services-a-gvk-enterprise-sign-mou-to-transform-pre-hospital-stroke-care-in-india)

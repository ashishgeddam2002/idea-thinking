# Research gaps: what was checked, what is still open

First pass 27 Nov 2026; second pass (this version) 16 Dec 2026, both from a cloud container. Labels: **FACT** (linked), **ESTIMATE**, **OPINION**, **UNVERIFIED**. **Not legal advice.** Exact quotations are in [legal_texts.md](legal_texts.md).
Confidence: High = official text (gazette page or its direct copy) read by me; Medium = a reprint or mirror read in full, or several consistent secondary sources; Low = one source, snippet or inference.

## 0. Summary of this pass

| # | Question | Result |
|---|---|---|
| 1 | 2020 proviso to reg. 37(1) | **Closed (text).** Gazette text read. It allows phone use "solely for route navigation by fixing the device on the dashboard". It does **not** clearly cover a handlebar screen showing ambulance alerts. Still no safe basis for a two-wheeler screen. |
| 2 | Rule 125H and ambulances | **Mostly closed.** Rule text read. It covers "public service vehicles" under s.2(35) (passenger carriage for hire or reward). An ambulance is not named; on the face of the text it is not covered unless it carries paying passengers. |
| 3 | 108/112 data ownership | **Still open.** No clause found. Several state hosts blocked. |
| 4 | Map-product features | **Updated.** No ambulance-approaching alert found in Google Maps India, Mappls or Ola Maps. Ola evidence is weak (pages are mostly script-rendered). |
| 5 | DPDP Act and Rules numbers | **Closed.** Gazette text of the Act and a reprint of the Rules read. Corrections to `privacy_design.md` in §5.4 below. One real conflict: the Rules require one-year log retention. |
| 6 | Telangana Act 21 of 2026 | **Act text read** (OCR scan). Rules text **not** read. Nothing found that reaches a rider's own alert app. |
| 7 | ISO 15005 and human-factors set | **ISO 15005 confirmed to exist** (edition 2017, current). Better citation set below; abstracts read only where stated. |
| 8 | Other items | Partly. See §8. |

**Hosts that failed or refused from this container (named, not guessed past):**
1. `egazette.gov.in`: no response (HTTP 000), again.
2. `web.archive.org` page fetches: first connection reset, then HTTP 403 "policy" (the `archive.org/wayback/available` API answered, so I could see that snapshots exist, but not open them).
3. `iso.org` and `webstore.ansi.org`: HTTP 403.
4. `theprint.in`, `casemine.com`: HTTP 403.
5. `cfw.ap.nic.in`, `apmsidc.ap.nic.in`, `phsc.punjab.gov.in`, `nhmodisha.gov.in`, `health.odisha.gov.in`, `odisha.gov.in`, `cyberabadpolice.gov.in`, `transport.tripura.gov.in`: connection closed by the egress proxy (no content). These are where the 108 RFPs sit.
6. `indiacode.nic.in`: the PDF URL returned an HTML shell, not the file. The Act text came from a TRAI-hosted gazette copy instead.
7. The MoRTH VLTD Order PDF link (via the Hindi-domain portal) returned 404; the `morth.gov.in` G.S.R. 485(E) link returned HTML.
8. WebSearch is US-biased and summarises; where a row says "search summary" I did not open the page.

## 1. Statute text (priority 1)

| Provision | Answer | Source | Confidence |
|---|---|---|---|
| MV Act s.194E | "Whoever while driving a motor vehicle fails to draw to the side of the road, on the approach of a fire service vehicle or of an ambulance or other emergency vehicle as may be specified by the State Government, shall be punishable with imprisonment for a term which may extend to six months, or with a fine of ten thousand rupees or with both." Says "draw to the side", not "left". | [Indian Kanoon mirror](https://indiankanoon.org/doc/132499746/) (carried over from the first pass; not re-read) | High for wording (mirror; gazette not read) |
| Reg. 27(5)(a)-(b), Driving Regulations 2017 | With "its multi-toned horn and light flasher on", an emergency vehicle "overtaking, approaching or entering the path": unless a police officer directs otherwise, (a) yield "by driving to the left as close as practicable to the kerb or edge of the roadway in the shortest possible time"; (b) "stop, if required, and remain stationary in that position until the emergency vehicle has passed". | [27(5)](https://indiankanoon.org/doc/21177923/) | High (mirror) |
| Reg. 27(6) | At least "fifty meters" from an emergency vehicle with siren or flasher on, unless directed by its crew. | [reg. 27](https://indiankanoon.org/doc/15262949/) | High (mirror) |
| Reg. 27(3)(iv) | Emergency vehicle may "with utmost care" drive "in either direction on a 'NO ENTRY' or a 'One Way' street". Design consequence: "ahead, same direction" alerts cannot cover head-on ambulances. | [reg. 27](https://indiankanoon.org/doc/15262949/) | High (mirror) |
| **Reg. 37(1) and the 2020 proviso** | Base text: "The driver shall not use any hand held mobile phone or other communication device." **G.S.R. 586(E), dated 25 Sept 2020, in force 1 Oct 2020**, inserted after sub-regulation (1): "Provided that such use is solely for route navigation by fixing the device on the dashboard of the vehicle in such a manner that shall not disturb the concentration of the driver while driving." | [Gazette PDF of G.S.R. 586(E)](https://www.acma.in/uploads/otherdocmanager/Final%20Notification-GSR%20586(E)-25Sept2020-DrivingRegulation2020.pdf) (a copy of the Gazette of India page, hosted by ACMA; signed and numbered); [PIB release](https://pib.gov.in/PressReleasePage.aspx?PRID=1659408) | **High** for the text and date |
| Is the proviso still in force? | I found **no later amendment to reg. 37**. A search summary of a consolidated list names G.S.R. 586(E) of 25 Sep 2020 as amending regs 37, 38(1), 38(3), 38(5) and G.S.R. 38(E) of 15 Jan 2024 as amending regs 8 and 15(4) only. I did not read a current consolidated text. The Indian Kanoon "entire regulations" mirror still shows no proviso, so it is out of date. | search summary only | **Medium-Low** ("no amendment found", not "none exists") |
| Related duty, reg. 5(10)-(11) (number now confirmed from the mirror's headings) | "(10) The driver shall ensure that loud music is not played in the vehicle. (11) The driver shall not watch digital motion pictures or videos while driving, except where required for route navigation: Provided that the driver shall use a device for route navigation in such a manner as not to distract his attention from driving." | [mirror](https://indiankanoon.org/doc/164893636/) | Medium-High |
| "Driver" includes the person riding a two-wheeler | The Regulations define "rider" as a person travelling on a vehicle "otherwise than as a driver", so the person operating a motorcycle is the "driver" and reg. 37 applies. | [mirror](https://indiankanoon.org/doc/164893636/) | Medium-High (my reading of the definition) |

### 1.1 What the proviso means for the two-wheeler screen (L1) — mixture of FACT and OPINION

- **FACT:** hand-held phone use is barred by default. The only carve-out is use "solely for route navigation" with the device "fix[ed] ... on the dashboard of the vehicle" and "in such a manner that shall not disturb the concentration of the driver".
- **OPINION (not legal advice):** an ambulance-approach alert is not "route navigation", so the carve-out does not clearly apply to an alert screen, even on a fixed mount. A motorcycle has no "dashboard" in the ordinary sense; whether a handlebar mount counts is a question of interpretation I could not resolve (no case, circular or FAQ found). A screen that shows alerts only while a navigation app is also in use is a thinner argument still. The text also tests concentration, which is exactly the thing a screen puts at risk.
- **Effect on the product:** L1 is **answered with a negative default**. Unless a lawyer says otherwise, two-wheelers get **voice and vibration only, no screen**, in tests and releases. The conditional reduced screen in [alert_message_spec.md §4b-4c](alert_message_spec.md#4c-blocking-legal-check-l1-phone-screens-while-riding-or-driving) should be treated as off. A lawyer question remains for cars: does a dashboard-mounted phone showing a non-navigation alert fall within the proviso? (Same text; same doubt, but the "dashboard" word fits cars.)

## 2. Rule 125H and ambulances (priority 2)

| Finding | Source | Confidence |
|---|---|---|
| **Rule 125H(1), CMVR 1989:** "All public service vehicles, as defined under clause (35) of section 2 of the Act, shall be equipped with or fitted with vehicle location tracking device and one or more emergency buttons", except two-wheelers, e-rickshaws and three-wheelers. Inserted by G.S.R. 1095(E) of 28-11-2016, in force 1-4-2018 per the reprint's footnote. Specification: AIS-140:2016. | [CMVR 1989 reprint, p. 333](https://ebook.commerciallawpublishers.com/fa/cmvr/files/basic-html/page333.html) | Medium-High (reprint, not the gazette page) |
| **Definition, MV Act s.2(35):** "public service vehicle means any motor vehicle used or adapted to be used for the carriage of passengers for hire or reward, and includes a maxicab, a motorcab, contract carriage, and stage carriage;" | [Indian Kanoon, s.2](https://indiankanoon.org/doc/946665/) | High (mirror; wording matches my earlier memory) |
| Section 2 as printed has no definition of "ambulance" or "emergency vehicle". In the CMVR text I read, ambulances appear only in the priority-vehicle table and a light-colour rule, not in any tracker rule. | [Act s.2](https://indiankanoon.org/doc/946665/); [CMVR text (CAG-hosted PDF)](https://cag.gov.in/uploads/media/Cmvr1989-20200726065919.pdf) | Medium |
| Timing: S.O. 1663(E) of 18-04-2018 and an order of 25-10-2018 deferred the date; a High Court order (J&K and Ladakh) and reports of a Supreme Court matter say compliance is low. | [SCC Online blog](https://www.scconline.com/blog/wp-json/wp/v2/posts/258316); search summary (2026 Supreme Court report, via ThePrint, 403) | Medium for the High Court summary; Low for the Supreme Court item |
| The VLTD and Emergency Button Order 2018 itself: **not read** (404). Its notification number is reported as S.O. 5453(E) by one source and S.O. 5454(E) by another. | search summary | **Unverified** |

**Answer:** no. On the face of the text, a rule that applies to "public service vehicles" (passenger carriage for hire or reward) does not require trackers on ambulances, since an ambulance carries a patient, not fare-paying passengers in the sense of s.2(35). **OPINION:** a state could treat ambulance operators as covered by its own order, and an operator might fit AIS-140 devices anyway. I found no state document that says so. **Confidence: Medium-Low** (reasoning from the definition, no authority that applies it to ambulances). Keep the "app on the crew phone" MVP. Remaining step: read the 2018 Order text, and ask RED.Health or a 108 operator what devices their fleets carry.

## 3. Who owns 108/112 ambulance data (priority 3)

**Answer: still unknown. I found no contract, RFP or CAG text that states data ownership for 108.** Blocked: every state 108 RFP host listed in §0 item 5.

| Finding | Source | Confidence |
|---|---|---|
| A CAG audit of some state e-governance project says the State Government did not have access to the project database (earlier note; the report is not tied to 108). | [CAG report](https://cag.gov.in/uploads/icisa_it_reports/f081103b45fccc4748d202e6c6ea7fbe-06245a65d635d22-75261345.pdf) | Low |
| Gujarat said data on patient referrals and ambulance use is centrally available through 108 EMRI GHS. | [DeshGujarat](https://deshgujarat.com/?p=255329) | Low |
| Karnataka is moving 108 from the EMRI GHS PPP model to a government-run model on the 112 ERSS software. | [Deccan Herald](https://www.deccanherald.com/india/karnataka/now-health-dept-to-operate-108-ambulance-service-3585408) | Medium (policy move); none on data terms |
| Telangana tender: an opinion piece says Telangana State Technology Services, for the National Health Mission, issued an RFP for setting up, operating and managing 108 services (a repost is dated 4 July 2022); the RFP itself sits on the Telangana eProcurement portal. I did not find or read it. | [Hans India opinion](https://thehansindia.com/hans/opinion/news-analysis/108-104-totally-dissimilar-services-751732) (search result, not opened) | Low |
| **Read, no ownership clause:** NHSRC's 2011 evaluation of 108 in three Andhra Pradesh districts says it relied on "secondary data taken from the EMRIs own reports". Searching its text for "own...data", "property" and "intellectual" found no ownership statement. The UP NHM ALS-ambulance RFP Part 2 schedules list "GPS Tracking Data" among logs in a table, with no ownership clause in the text I searched. | [NHSRC PDF](https://www.nhsrcindia.org/sites/default/files/2021-02/Evaluation_Report_108_Scheme_EMRI_in_Andhra_Pradesh.pdf) (the downloaded copy was a 10-page extract); [UP RFP Part 2](https://upnrhm.gov.in/assets/site-files/tenders/als-ambulance/RFP_Part_2_Schedules_-_ALS_Ambulance_Project.pdf) | Medium that these two documents contain no clause (keyword search only) |
| **Leads to read next** (found by search, not opened): Odisha NHM 2023 RFP for 108/boat ambulance/102/104 (its table of contents lists "2.12 Investment and Ownership"); Odisha 2026 Phase II RFP, Annexure 5 (agreement); AP "RFP for 108, 104 and ERC under QCBS Model". | search summaries | Leads only |

**OPINION:** treat data as controlled by the state health department, with the operator holding the live feed, until a clause says otherwise. Do not plan on 108 data without written state approval. **Next step (needs a person with a normal network):** download the Odisha 2023 and 2026 RFPs and the Andhra Pradesh RFP and search for "data", "IPR" and "ownership"; for Telangana, the agreement through the department or an RTI request (**ESTIMATE**: weeks to months; contacting anyone was out of scope here).

## 4. Emergency-vehicle features in map products, India (priority 4)

| Product | What exists | What was not found | Source | Confidence |
|---|---|---|---|---|
| Waze | "Waze automatically alerts you when ambulances and other emergency vehicles are along your route". "Emergency vehicles are added to the map based on reports from our partners and map editors." "This feature is currently not supported on Android Auto, Android Automotive (AAOS), and CarPlay." The help page lists no countries. | Country list (earlier notes said US, Canada, Mexico, France as of Jan 2026; not re-verified). | [Waze Help](https://support.google.com/waze/answer/14716475?hl=en) (read 16 Dec) | High for the page text |
| Google Maps India | India posts describe accident-prone area alerts (built "in partnership with government authorities"), official speed limits, disruption alerts with traffic police in 18 cities, and an NHAI partnership. | I searched the text of both Google India blog posts for "ambulance" and "emergency": zero hits. No release note found for an approaching-ambulance alert. | [Google India, safety and disruption alerts](https://blog.google/intl/en-in/products/explore-communicate/google-maps-in-india-keeping-you-informed-with-new-safety-disruption-alerts/); [Gemini and India-first features](https://blog.google/intl/en-in/products/explore-communicate/google-maps-in-india-supercharged-with-gemini-and-new-india-first-features/) | Medium that nothing is announced; absence is not proof |
| Mappls (MapmyIndia) | Government sells dispatch tooling: "AVTS" tracking of fire and ambulance vehicles, with navigation on in-vehicle terminals for the control room. Consumer app features seen in news: signal timers, toll savings, multimodal routes, police-linked alerts (Gujarat). | No driver-facing "ambulance approaching" feature in the product pages or news I opened. | [Mappls emergency response](https://about.mappls.com/government-smart-city-solutions/emergency_response.php) (read); [Autocar Pro on Mappls signal timers](https://www.autocarpro.in/news/mappls-app-launches-traffic-signal-timers-and-toll-savings-features-128899) (read; no hit for ambulance/emergency) | Medium |
| Ola Maps | Docs and product pages list maps, places, routing and navigation SDKs. | **Inconclusive.** I fetched [products](https://maps.olakrutrim.com/products) and [docs](https://maps.olakrutrim.com/docs); they returned little text (script-rendered), with no "ambulance" or "emergency" hit. I did not read the API reference. | as left | **Low** |

**Answer:** no confirmed driver-facing ambulance-approaching alert in Google Maps India or Mappls; Ola Maps unknown. **Waze** has one, based on partner and editor reports, only on its phone app. Re-check release notes before any pitch.

## 5. DPDP Act 2023 and Rules 2025 (priority 5)

Texts read: [Act, Gazette copy on trai.gov.in](https://www.trai.gov.in/sites/default/files/2024-09/DPDT_11082024.pdf) (High); [Rules, English text on dpdpa.com](https://dpdpa.com/DPDP_Rules_2025_English_only.pdf), a reprint of the Gazette pages, heading "G.S.R. 846(E)" and "13th November, 2025" (Medium-High; not compared with meity.gov.in). Quotations in [legal_texts.md §3-4](legal_texts.md#3-digital-personal-data-protection-act-2023-act-22-of-2023).

### 5.1 Numbers confirmed

| Topic | Act | Rules | Short note |
|---|---|---|---|
| Notice | s.5(1), 5(3) | rule 3 | Notice must itemise the data and purpose, give links, and say how to withdraw and complain; language option, English or Eighth Schedule language. |
| Consent | s.6(1), 6(4), 6(10) | (rule 3) | "free, specific, informed, unconditional and unambiguous with a clear affirmative action"; limited to data "necessary for such specified purpose"; the fiduciary must prove notice and consent. |
| Legitimate uses | s.7 | — | s.7(f): "medical emergency involving a threat to the life or immediate threat to the health of the Data Principal or any other individual". s.7(g) epidemic; s.7(h) disaster or breakdown of public order. |
| Research exemption | s.17(2)(b) | rule 16, Second Schedule | Needs "not ... used to take any decision specific to a Data Principal" and prescribed standards. |
| Breach | s.8(6) | rule 7 | Affected people "without delay"; Board "without delay" and a detailed report "within seventy-two hours". Penalty up to ₹200 crore (Schedule, row 2). |
| Children | s.9, s.2(f) (under 18) | rules 10, 12, Fourth Schedule | s.9(3): no "tracking or behavioural monitoring of children". |
| Retention and erasure | s.8(7), 8(8) | rule 8 and Third Schedule; **also** rules 6(1)(e), 8(3) | See 5.3. |
| Security | s.8(5) | rule 6 | Penalty up to ₹250 crore (Schedule, row 1). |
| Contact and grievance | s.8(9) contact; s.8(10) grievance mechanism | rules 9, 14(3) | Grievance reply "not exceeding ninety days". |
| Rights | ss.11-14 | rule 14 | s.11 access, s.12 correction, completion, updating and erasure, s.13 grievance redressal, s.14 nominate (opening lines of each read in the gazette text). |
| Cross-border | s.16 | rule 15 | Allowed unless the Government restricts by notification. |
| Consent managers | s.6(7)-(9) | rule 4, First Schedule | Rule 4 in force one year after publication. |
| Startup exemption | s.17(3) | none found | The Government *may* notify startups out of s.5, s.8(3), s.8(7), s.10, s.11. I found no notification and no mention of "startup" in the Rules. |
| Commencement | s.1(2) (by notification) | rule 1(2)-(4) | Rules 1, 2, 17-21: on publication (gazette dated 13 Nov 2025). Rule 4: one year after (about 13 Nov 2026, so now in force by arithmetic). Rules 3, 5-16, 22, 23: eighteen months after (about **13 May 2027**, by arithmetic; exact counting is a lawyer question). Which **Act** sections are in force today depends on a separate commencement notification **that I did not read**. |

### 5.2 Date discrepancy

The Rules' own heading says "New Delhi, the 13th November, 2025"; PIB says "notified on 14 November 2025". Use 13 Nov as the gazette date and 14 Nov as the public announcement date, and say so.

### 5.3 A conflict inside the project's privacy design (FACT + OPINION)

Rule 8(3) says a Data Fiduciary "shall retain ... personal data, associated traffic data and other logs of the processing for a minimum period of one year ... for the purposes as specified in the Seventh Schedule". Rule 6(1)(e) says the security measures include retaining "logs and personal data for a period of one year". The Seventh Schedule purposes I read are State-use purposes (sovereignty, legal functions, SDF assessment). **OPINION:** if the founder is a Data Fiduciary for any logged data, assume a one-year log retention duty applies; "raw tracks 30 days" and "delete within 30 days of withdrawal" in `privacy_design.md` §2-3 may conflict with it for processing logs (not necessarily for the data content). A lawyer should say how s.8(7) (erase when purpose served) interacts with rule 8(3). The on-device design (no server-side personal data) avoids most of this; the optional research logs do not.
**Also (FACT):** the Third Schedule's fixed three-year erasure clocks apply only to named classes (large e-commerce, online gaming, social media; I read their headings). They do not apply to this product.

### 5.4 Corrections to list for `privacy_design.md` (that file is not edited)

1. **§4 Dates:** it says Rules notified 14 Nov 2025 and the main duties "about 12 May 2027". Gazette date is 13 Nov 2025 (14 Nov is PIB's date). The eighteen-month date works out to about **13 May 2027**, not 12 May. Rule 4 (consent managers) is one year after publication; the file's "about 14 Nov 2026" should be "about 13 Nov 2026".
2. **"Grievance and contact" row:** it cites s.8(10) for publishing contact details. Contact publication is **s.8(9)** (rule 9); **s.8(10)** is the grievance mechanism (rule 14(3), up to 90 days).
3. **"Data principal rights" row** says respond within 90 days. The 90-day period is in rule 14(3) for grievances; I did not find a 90-day cap on access or erasure requests in the Act text. Treat "90 days" as the grievance reply limit.
4. **"Data minimisation" row** cites "principle (PIB)". The statutory hook is **s.6(1)** ("limited to such personal data as is necessary for such specified purpose") and rule 3, plus Second Schedule (c) for research.
5. **"Retention and erasure"** s.8(7) is correct, but add **s.8(8)**, **rule 8** and the **rule 6(1)(e) / 8(3) one-year log retention** (see 5.3).
6. **"Notice"** s.5 is correct. Add **rule 3** for what the notice must contain, and s.5(3) for the language option.
7. **"Children"** s.9 is correct and "child" is under 18 (s.2(f)). Add rules 10 and 12 and the Fourth Schedule. The PIB "real-time safety" exception is Fourth Schedule Part B item 4, for the real-time location of a child; it is not a general safety exemption.
8. **"Section 7"** s.7 is correct. The medical-emergency limb is **s.7(f)**, not an "emergency" heading; it speaks of "responding to a medical emergency", so whether it covers an app that alerts other road users about an ambulance is a real question (a rider's location is not data about the emergency). Keep "not relied on".
9. **"Research exemption"** s.17(2)(b) is correct. Add **rule 16** and the **Second Schedule** standards (necessary-only data, accuracy, retention only as required, security, accountability).
10. **"Consent managers"** "Rules (check rule no.)": it is **rule 4** and the First Schedule.
11. **"Breach notice"** s.8(6) is correct. Add **rule 7**: affected people "without delay"; the Board "without delay" plus a full report in **72 hours**. The file's "written incident plan" should be built around that.
12. **"Security"** s.8(5) is correct; add **rule 6** (encryption or masking, access control, logging, backups, and one-year log retention).
13. **"Accuracy"** s.8(3) is correct. **"Significant Data Fiduciary"** s.10 is correct. **"Cross-border"** s.16 is correct; add rule 15. **"Purpose limitation"** is better cited as s.4(1) and s.6(1), s.2(za) "specified purpose".
14. **§3b (is the founder a fiduciary at all?)** Add **s.3(c)(i)** (Act does not apply to data processed by an individual "for any personal or domestic purpose") and the definition of "processing" in **s.2(x)** (includes "collection, recording ... use ... retrieval"). Whether on-device matching by the user's own phone is processing by the founder remains **UNVERIFIED** and a lawyer question.
15. **§9 "Not verified" item 1** can be reduced: Act section numbers and Rules rule numbers are now read from the gazette text. Still open: which Act sections are in force today, and whether any startup exemption was notified under s.17(3).
16. **Add** the startup point: s.17(3) exists, but no notification was found and the Rules do not mention startups, so assume **no exemption**.

## 6. Telangana Act 21 of 2026 and the Rules of 14 Nov 2026 (priority 6)

| Finding | Source | Confidence |
|---|---|---|
| Act text read (OCR scan of the Telangana Gazette, 28 Apr 2026; PRS says its copy is not independently verified). The Act applies to "Aggregators, platforms operating in the State of Telangana ..." and to registered gig workers (s.1(4)); services in Schedule I include ride sharing, food and grocery delivery, and logistics. | [PRS PDF](https://prsindia.org/files/bills_acts/acts_states/telangana/2026/Act21of2026TG.pdf) | Medium (OCR) |
| **Algorithms:** s.2(c) defines "Automated monitoring and decision-making systems" as "systems which make decisions by automated means ... maintained by the aggregator". s.12(1) requires aggregators to tell workers, in Telugu, Hindi or another Eighth Schedule language, "the procedure to seek information in respect of the automated monitoring and decision-making systems ... which have an impact on their working conditions, including ... fares, earnings, customer feedback"; s.12(2) bars discrimination by those systems on religion, race, caste, gender, place of birth or disability; s.13(2) requires 14 days' notice of "any material change in the automated monitoring and decision-making system". | same | Medium (OCR) |
| **Data:** aggregators must give the Board a database of gig workers within 45 days of commencement (s.10(2)) and share new workers' data within 30 days (s.10(3)); the Board may use the data only "to achieve the aims and objectives of this Act" (proviso). s.21 requires every payment to be mapped on a real-time fee-verification system, which must comply with data-protection law (s.21(4)). | same | Medium (OCR) |
| **Commencement:** the Act's own s.1(3) says by notification, with different dates possible. Summaries say "in force 2 June 2026"; I saw a listing that cites G.O.Ms.No.7 for an implementation notification (updated 1 Jun 2026) and a news item about an August rollout; I did not read either notification. | [Simpliance listing](https://simpliance.in/India/LEI/govt_notification/telangana/notification-regarding-implementation-of-telangana-platform-based-gig-workers-registration-social-security-and-welfare-act-2026-9534); [TeamLease RegTech](https://teamleaseregtech.com/updates/article/61358/telangana-platform-based-gig-workers-registration-social-security-and-/) | Medium-Low |
| **Rules, G.O.Ms.No.18, 14 Nov 2026:** date and G.O. number agree across three summaries. TeamLease says Rule 3 covers the worker database (identity, contact, Aadhaar, bank, "operating location", e-Shram UAN, hours) and notes that its extract covers only Chapter I and part of Chapter II. **The Rules text was not read**; no source I opened discusses algorithm or app-notification provisions in the Rules. | TeamLease, DCPSOL, Ascent HR (links in [legal_texts.md §5](legal_texts.md#5-telangana-platform-based-gig-workers-registration-social-security-and-welfare-act-2026-act-21-of-2026)) | Medium for date and number; **unverified** for content |
| Welfare fee "up to 2% of payouts": news-level (Deccan Chronicle via search); The Wire describes a flexible rate "to be notified". | search summary | Low |

**Effect on the product (OPINION, not legal advice):** the Act regulates aggregators and their own systems. I found nothing in the Act text that regulates a third-party safety app a rider installs, or an ambulance alert. Two things to watch: (a) if a platform **integrates** the alert into its rider app (the "platform API" idea in `mvp_architecture.md`), that integration is part of a system the platform maintains and could be argued to fall within "automated monitoring", with s.12 and s.13(2) duties on the platform, not on us; (b) alert-response data used by a platform for rider ratings would be the exact situation the Act's transparency rules were written for, which supports the existing design rule that no rider data flows to platforms. Read the Rules text before any platform deal.

## 7. ISO 15005 and human-factors citations (priority 7)

**ISO 15005 (FACT, Medium-High):** "ISO 15005:2017, Road vehicles — Ergonomic aspects of transportation and control systems — Dialogue management principles and compliance procedures." Confirmed by the BSI page: [BS EN ISO 15005:2017, status "Current", published 31 Jul 2017](https://knowledge.bsigroup.com/products/road-vehicles-ergonomic-aspects-of-transportation-and-control-systems-dialogue-management-principles-and-compliance-procedures). A search summary of the ISO catalogue ([standard/69238](https://www.iso.org/standard/69238.html), 403 from here) adds: reviewed and confirmed in 2022; priced at CHF 100; scope is driver dialogues with transport information and control systems while moving. **The earlier citation in `alert_message_spec.md` (iso.org/standard/50805) is not this standard's page as far as I could tell** (that URL returned 403, so unresolved) and ISO 15008 is a different standard (visual presentation). Standard text and the principles themselves: **not read** (paid). Cite only the title, number and year.

**Better citation set (peer-reviewed; I confirmed each DOI and metadata in Crossref on 16 Dec; abstracts read only where marked):**

| Topic | Citation | Read? |
|---|---|---|
| What makes a warning sound more urgent | Edworthy, J., Loxley, S., Dennis, I. (1991). Improving auditory warning design: relationship between warning sound parameters and perceived urgency. *Human Factors* 33(2). [doi:10.1177/001872089103300206](https://doi.org/10.1177/001872089103300206) | Abstract read: pitch, harmonics, envelope and delayed harmonics have "clear and consistent effects on perceived urgency". Lab, not riders. |
| Quantified urgency mapping | Hellier, E., Edworthy, J., Dennis, I. (1993). Improving auditory warning design: quantifying and predicting the effects of different warning parameters on perceived urgency. *Human Factors* 35(4). [doi:10.1177/001872089303500408](https://doi.org/10.1177/001872089303500408) | Abstract read (speed, pitch, repetition, inharmonicity scaled with Stevens's power law). |
| Auditory cues capturing a driver's attention | Ho, C., Spence, C. (2005). Assessing the effectiveness of various auditory cues in capturing a driver's visual attention. *J. Experimental Psychology: Applied* 11(3). [doi:10.1037/1076-898x.11.3.157](https://doi.org/10.1037/1076-898x.11.3.157) | Metadata only. Cars. |
| Warning concepts for motorcyclists (curve warning, simulator) | Huth, V., Biral, F., Martín, Ó., Lot, R. (2012). Comparison of two warning concepts of an intelligent Curve Warning system for motorcyclists in a simulator study. *Accident Analysis & Prevention*. [doi:10.1016/j.aap.2011.04.023](https://doi.org/10.1016/j.aap.2011.04.023) | Metadata only. Rider warning modality, but for curves. |
| Intersection support for powered two-wheelers | Huth, V., Lot, R., Biral, F. (2012). Intelligent intersection support for powered two-wheeled riders: a human factors perspective. *IET Intelligent Transport Systems*. [doi:10.1049/iet-its.2011.0130](https://doi.org/10.1049/iet-its.2011.0130) | Metadata only. |
| Helmet noise (is audio audible?) | Özer, Terzioğlu, Öztürk (2019). Experimental evaluation on noise reduction performance of a motorcycle helmet. *Int. J. Automotive Engineering and Technologies*. [doi:10.18245/ijaet.566705](https://doi.org/10.18245/ijaet.566705) | Abstract read: states no controlled study compares helmet test conditions in the literature it reviewed. |
| Rider noise exposure and active noise reduction | Brown (2011). Motorcycle helmet noise and active noise reduction. *The Open Acoustics Journal*. [doi:10.2174/1874837601104010014](https://doi.org/10.2174/1874837601104010014) | Metadata only. |
| Speech vs non-speech warnings (reference works) | Stanton, N., Baber, C. (2019), *Speech-based alarm displays*, in *Human Factors in Auditory Warnings* (Routledge). [doi:10.4324/9780429455742-12](https://doi.org/10.4324/9780429455742-12) | Metadata only. A book chapter; not peer-reviewed in the journal sense. |

**Carried over from the first pass (not re-verified, labels unchanged):** [US DOT connected-motorcycle warning study 2016](https://rosap.ntl.bts.gov/view/dot/30671/dot_30671_DS1.pdf) (abstract level, Medium); [2026 helmet HMI preprint, N=13, no significant effect on reaction time](https://bazilinskyy.github.io/publications/vanheuvelen2026second) (Low); [Frontiers 2020](https://www.frontiersin.org/articles/10.3389/frsc.2020.00019) and [SWOV](https://swov.nl/en/publicatie/detection-emergency-vehicles-driver-responses-advance-warning-driving-simulator) on earlier yielding with advance warnings for car drivers (Medium); EEG and TU Dresden items (Low).

**Answer:** the urgency and speech-versus-tone literature is solid but mostly for car drivers or in the lab. For riders there is a small set of simulator warning studies, one hardware-noise paper and no study I could find on Indian riders, Indian traffic noise, or ambulance alerts for riders. **A Crossref keyword search is noisy and rate-limited; this is not a systematic review**, so the "gap" claim for the paper plan still needs a proper search (Scopus or Google Scholar by someone with a normal network) before it is made.

## 8. Other items from the first pass (priority 8)

| Item | Status now |
|---|---|
| DPDP Rules date | Gazette heading says 13 Nov 2025; PIB says 14 Nov 2025. See §5.2. High for the heading, from the text I read. |
| DPDP penalties | Now read from the Act's Schedule: ₹250 crore (s.8(5) security), ₹200 crore (s.8(6) breach notice; s.9 children), ₹150 crore (s.10 SDF), ₹10,000 (s.15 duties of Data Principal), ₹50 crore (any other). **High.** Earlier PIB figures match. |
| DPDP phase-in | Dates are in rule 1 (§5.1). High. Act commencement notification: not read (open). |
| NHTSA 2 s / 12 s | Unchanged: confirmed as voluntary Phase 1 guidelines ([Federal Register](https://www.govinfo.gov/link/fr/78/24861)); the NHTSA PDF stays 403. Medium-High. |
| ISO 15008 | Unchanged (standard exists, 2017, text paid). |
| Wayback copies | Could not be opened (§0 item 2). Snapshot availability for `egazette.gov.in` is listed (4 Dec 2026), unopened. |
| Siren-detection accuracy, systematic Indian patent search, hospital in-house fleets, insurance for startups, micro-payout tax | Not worked on. Still open. |

## 9. Still open (ranked)

1. **Lawyer question on the proviso (cars and two-wheelers).** The text is now known (§1.1). Default: no two-wheeler screen. Owner: founder; due week 7 (11-17 Jan 2027), as before.
2. Telangana (and other) 108 data clauses: read the Odisha, Andhra Pradesh and Telangana RFPs from a normal network; file an RTI for the Telangana agreement.
3. Telangana Rules text (G.O.Ms.No.18) and the commencement notification for the Act; Act commencement notification for the DPDP Act.
4. VLTD and Emergency Button Order 2018: read the text; check whether any state treats ambulances as covered.
5. Ola Maps API reference and Mappls help centre: read directly; re-check Google Maps release notes.
6. ISO 15005 text (paid) and a systematic literature search for rider warning studies.
7. Whether the founder is a Data Fiduciary under on-device matching, and how rule 8(3)'s one-year log retention applies (lawyer).
8. Whether any startup exemption was notified under DPDP Act s.17(3).

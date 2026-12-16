# Outreach list notes: Hyderabad ambulance operators and hospital fleets

Built 16 Dec 2026. File: [data/hyderabad_operators.csv](../data/hyderabad_operators.csv). **No one was contacted.** No forms, sign-ups, calls or messages.

## 1. How the list was built
1. Web searches (standard mode) for: private ambulance operators in Hyderabad/Secunderabad, booking aggregators, and hospital ambulance fleets.
2. Every row was checked by opening its source page (curl, or the page-fetch agent where curl was refused). Search snippets alone were not used as a source. Where a page could not be opened, the row was dropped (see §3).
3. Contacts are only what the company or directory page shows publicly. No personal numbers, no named individuals, nothing behind a login.
4. Fleet sizes are copied only where a page states them. Blank means not stated.

## 2. Sources used (opened on 16 Dec 2026)
| Source | Used for |
|---|---|
| red.health (home and Hyderabad blog) | RED Health contact line and email |
| carehospitals.com/ambulance-services | CARE Hospitals ambulance line |
| kimshospitals.com/services-facilities/ | KIMS ambulance statement and phones |
| sites.google.com/view/poojasriambulanceservices/home | Pooja Sri own page and phone |
| tezride.netlify.app/ambulance/hyderabad | TEZride marketplace description and email |
| medifyhome.com area pages (?p=118535 Secunderabad, 119439 New Malakpet, 120130 Nizampet, 119317 Kothaguda, 118644 Lingampally, 117435 Kukatpally) | Names of operators listed by the directory |
| telanganatoday.com: StanPlus fleet article; Yashoda command-centre article; RED Health 500-cities article (via page-fetch agent) | Fleet claims and news context |
| yashodahospitals.com/bandham-corporate/ | Checked; no ambulance phone found |

## 3. Excluded or not used, and why
- **Apollo Hospitals Hyderabad** (apollohospitals.com/ambulance-services/hyderabad): page returned **403** to both curl and the page-fetch agent. Not used. Apollo's fleet figures in search snippets conflict (60 vs 200+), so no number is given.
- **ZHL / Zodiac** (zhl.org.in): **DNS lookup failed** from the page-fetch agent. Not used.
- **Narayana Health ambulance page** (narayanahealth.org/ambulance-services): **404**. Not used. Narayana's ambulance management by StanPlus is press-reported only.
- **Yashoda ambulance page** (yashodahospitals.com/ambulance-services): **404**. Not used.
- **redambulances.com**: did not load from this environment. StanPlus row has no website for this reason.
- **Ambulance Squad own site** (theflyingengineer listing): 403. Kept only as a Medifyhome-listed name.
- **AmbiPalm** and **CallHealth**: only 2021 news found. Status today unknown. Not listed.
- **GVK EMRI**: public-private partnership, not a private operator. Excluded.
- **108 (government)** and Yashoda/Apollo/KIMS as *public* services: excluded as public.
- **Aarya Hospitals** (aarya-care-connect.lovable.app): a demo-style app page, not verified as a business. Excluded.
- **eSahai**: fleet-management software, not an operator. Excluded.
- **Narayana, Sunshine**: no own ambulance page found.
- **Google Maps and JustDial** (named in the execution plan): not searched. Their terms restrict automated access, and this session has no permitted route. Manual checks are still needed.

## 4. What is unverified
- Medifyhome-listed operators (16 rows): they appear on directory pages only. Their existence, current operation, and areas are not confirmed. Their phone numbers are Medifyhome's booking numbers (+91 9100907036, +91 9100907622, +91 8065881018), not the operators'.
- Possible duplicates: Lucky Ambulance appears on four Medifyhome pages (one row kept); "Shivaram Ambulance" in New Malakpet and Kukatpally may be one firm.
- Elixir EMS address comes from a search snippet of a directory, not from the opened page.
- RED Health's 6000+ fleet is a Telangana Today claim dated 20 Sep 2024, with no attribution in the article. It is multi-city, not Hyderabad-only.
- StanPlus fleet (3,000 platform / 500 own) is a company COO quote in a news article whose date was not confirmed.
- KIMS: the page does not say whether its ambulances are owned or contracted.
- No fleet sizes were estimated. The CSV has none for operators.

## 5. Suggested contact order (opinion)
1. **RED Health**: a published line and email, and the largest claimed fleet in the list. Easiest route to someone who runs dispatch. Expect a corporate gatekeeper.
2. **CARE Hospitals** (ambulance line): hospital-run fleet; a hospital ops manager is a likely buyer for a response-time report.
3. **KIMS Secunderabad**: a published emergency line; first confirm whether it runs its own fleet.
4. **Pooja Sri Ambulance Services**: small, owner-run likely; a phone call is possible. Easy first practice.
5. **Medifyhome-listed independents** (Lucky, Navaneeth, Jai Sri Ram, Bhavya, others): reachable only after finding their own numbers, e.g. at ambulance stands. Verify each first.
6. **StanPlus**: large, but the contact path is unclear; find its current site first.

## 6. Interview questions (from docs/project_plan.md §6)
1. Tell me about the last emergency run. Who took the call, how was the ambulance chosen, how did the crew know where to go?
2. How do you record a run today? Can you show me?
3. Has a hospital, company or government body ever asked you for response times? What did you send?
4. What software or GPS do you pay for today? How much per vehicle per month?
5. What goes wrong most often in dispatch?

## 7. Summary counts
- 24 rows. High confidence: 2 (RED Health, CARE). Medium: 6 (KIMS, Yashoda, StanPlus, Pooja Sri, TEZride, Medifyhome). Low: 16 (all named on Medifyhome pages only).
- Target was at least 30. **Short of target**: only 2 rows are high confidence and no row has a stated fleet size except RED Health (unattributed) and StanPlus (company-quoted). More rows need sources that do not block automated access, or manual checks at ambulance stands.

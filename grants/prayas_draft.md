# Draft: NIDHI-PRAYAS 2.0 application (CIE IIIT-H or i-TIC IIT-H)

Draft date: 16 Dec 2026. Sources and what was readable: [sources.md](sources.md). Facts come only from `docs/` (business_plan, execution_plan, pitch_outline, paper_plan, questions_for_founder). Missing facts are `[to fill: ...]`. Nothing here is submitted. **Not legal or financial advice. No novelty or patent claim is made.**

## 0. Read this before writing anything: this scheme probably does not fit

| Finding (from the 2026 guidelines, read 16 Dec 2026) | Why it matters |
|---|---|
| "The following will not be considered under NIDHI-PRAYAS: Projects related to **Pure Software development, e-Commerce, Service solutions, App based solutions**" (guidelines p. on exclusions; also on the [innovators page](https://nidhi-prayas.org/innovators)) | Our product is browser and Android software sold as a service. It matches the exclusion as written. |
| "The proposed prototype must be a **tangible, physical product** grounded in science or technology" (§5.4.1 item 4) | We have no physical product. The plans say "no hardware". |
| The only public call (19 May to 30 Jun 2026) is for **incubators** to become PRAYAS Centres. | Whether CIE or i-TIC is a 2.0 centre, and whether any innovator call is open, is **unknown**. The CIE page still shows PRAYAS 1.0 text. |
| NOC from the institution must "confirm that any intellectual property generated will vest entirely with the innovator or startup" (§5.4.1 item 9) | [execution_plan.md](../docs/execution_plan.md) records that CBIT's IPR policy §4.1.2 keeps software developed with CBIT resources with CBIT. CBIT may refuse this NOC. |
| "Full-time engagement during the project duration" (item 18) | The founder is a full-time M.Tech student (3rd semester). |
| Preference for deep tech, patents, "no prior equivalent"; we have no patent and make **no novelty claim** | We will score low on the preference list. |

**Recommendation (OPINION):** do not reword the product as hardware to fit; that would misstate it. Write one short email to the CIE and i-TIC PRAYAS contacts asking: "Is a software-only operations tool for ambulance operators eligible, and is an innovator call open?" (Founder to send; this session contacts no one.) If the answer is no, drop PRAYAS and use [sisfs_draft.md](sisfs_draft.md) and [incubator_draft.md](incubator_draft.md). The answers below are kept ready in case the answer is yes or the rules change.

Also update `docs/`: it says PRAYAS 1.0 ₹10 lakh; the 2026 scheme says up to ₹20 lakh at a PC.

## 1. Questions, in order

The innovator form is on a login portal and was **not public**. The order below follows the eligibility and fund-usage structure of the guidelines plus the usual prototype-grant questions. Items marked (G) are directly in the guidelines; (U) are usual questions I expect, **unverified**.

### 1.1 Applicant details (G: §5.4.1 items 1, 5, 6)
- **Type:** individual innovator (no registered startup). Company is not incorporated (decision in [execution_plan.md](../docs/execution_plan.md): incorporate after gate G1; fees need a source).
- **Name, DOB, citizenship proof (passport, Aadhaar or voter ID):** `[to fill: founder name, DOB]`. Evidence: ID copy.
- **Institute / status:** M.Tech student, 3rd semester, CBIT Hyderabad `[to confirm]` ([questions_for_founder.md](../docs/questions_for_founder.md)).
- **Team:** solo founder. No co-founder, no team agreement needed. (Co-founder question is open.)
- **Lead innovator's bank account:** `[to fill: student's own savings account, name and IFSC]`.

### 1.2 Ownership of IP (G: item 1, item 9)
"I am the sole developer. Code is written on my own laptop and my own internet outside lab hours, per the plan's rule until CBIT's IPR position is settled in writing." Status: **CBIT written position `[to fill]`; not obtained.** Evidence: NOC from CBIT confirming IP vests with the innovator (see [checklist.md](checklist.md)). Do not state that IP is clear until this letter exists.

### 1.3 Project title and one-line description (U)
Title: `[to fill: product name]`. One line: "No-hardware operations software for private ambulance operators (dispatch board, live ETA link to the hospital, monthly response-time report), with an opt-in give-way alert built in." ([pitch_outline.md](../docs/pitch_outline.md) slide 1.)

### 1.4 Problem and need (U)
- Fact: Indian law requires drivers to make way for ambulances (MV Act s.194E; Driving Regulations 2017, reg. 27(5)); links in [business_plan.md §1.1](../docs/business_plan.md).
- Hypotheses, not evidence: small operators dispatch by phone and WhatsApp with no record of response times (H1); clients ask for response-time proof (H2). Status: **0 interviews completed as of the plan date; `[to fill: interviews done, "X of Y operators said ..."]`.**

### 1.5 Proposed solution and prototype (G: item 12 asks for idea to prototype/MVP)
Versions per [execution_plan.md §1.2](../docs/execution_plan.md):
- A. Crew web app + dispatch board (V0: login code, start/end run, GPS every 5 s, Leaflet map).
- B. Shareable live ETA link. C. Monthly response-time report (CSV, then one-page PDF).
- D. Browser alert simulator in English, Hindi, Telugu (labelled **simulation**).
- E. Native Android alert app: later; founder has no Android experience; 1.5-2x slip assumed.
Known limits: browser tracking stops with the screen off; no patient data; alert is not tested on real roads.
**Current stage:** `[to fill: what exists today, e.g. "demo of A-V0 on two phones"; no repo evidence of results in docs]`. Evidence: 1-minute demo video, repo link.

### 1.6 Innovation and novelty (U) — careful
"We make **no novelty claim**. Related work: HAAS Alert, Waze emergency-vehicle alerts, a Dutch national feed, and patents US8483651B1 and US10832579B2 (listed, not read, no legal opinion). Our difference, unproven: no hardware, small-operator price, reports for client conversations, on-device matching for privacy." ([paper_plan.md §3](../docs/paper_plan.md)). No patent filing is planned or claimed.

### 1.7 Technology readiness and 15-month plan (G: item 4, §5.4.1; "within 15 months")
Starting point `[to fill: TRL as the form defines it]`. Milestones from [execution_plan.md](../docs/execution_plan.md) (week 1 = 30 Nov 2026):

| When | Milestone | Evidence |
|---|---|---|
| Week 4 (21 Dec 2026), gate G1 | A-V0 works on 2 phones on a real drive; at least 30 contacts, 6 conversations, 2 interested | Gate note in `docs/`, demo video |
| Week 8 (18 Jan 2027), gate G2 | At least 1 free trial running with 3 or more ambulances | Signed trial letter |
| Week 12 (15 Feb 2027), gate G3 | At least 1 signed paid order or invoice (or custom-build letter with 50% paid) | Invoice or written reasons for each "no" |
| Weeks 13-24 | Native app E-V0; paper RQ1 latency and battery benchmark on 5 phone brands | Benchmark table |
| By about month 6 | Paper draft (to CBIT supervisor); lab usability study if ethics approved | Draft; study data |
| Months 7-15 | `[to fill: only after G3 data; plan not written yet]` | |

If a gate fails, the plan stops that stream (kill criteria in [execution_plan.md](../docs/execution_plan.md) gates table). State this to the committee; it is a strength (**OPINION**).

### 1.8 Market and customers (U)
Buyer map ([business_plan.md §4](../docs/business_plan.md)): small and mid private operators (5-50 ambulances) first; hospital fleets second; RED.Health and Medulance as possible partners, not buyers; 108 and gig platforms "not now". Number of operators in Hyderabad: `[to fill]`. Customers: **none. No letters of intent.**

### 1.9 Competition (U)
RED.Health, Medulance, eSahai (status UNVERIFIED), Drlogy, Ziqitza, Mappls, GPS vendors. Say plainly: "none of this is a moat; relationships and service are" (pitch outline slide 8).

### 1.10 Business model (U)
All ESTIMATES, untested: 30 days free, then founding price ₹1,000 per ambulance per month for 3 months, then ₹1,500; minimum ₹5,000 a month ([execution_plan.md §4.1](../docs/execution_plan.md)). Y3 revenue scenarios ₹12.6 lakh / ₹49.5 lakh / ₹1.44 crore, assumptions in [business_plan.md §10](../docs/business_plan.md).

### 1.11 Team and gaps (U)
Solo founder; builds web apps with AI-assisted coding and has deployed one website. Gaps: sales (none), Android (none), EMS domain, legal. Mentor requested from CBIT cell `[to fill: not yet asked]`. **No advisors, partners or co-founders are named because none exist.**

### 1.12 Prior funding undertaking (G: item 14; item 10 on EIR)
Prior government or private funding received: **none (own money ₹0; only a Claude Pro subscription)**. Undertaking text `[to fill: use the portal's template]`. Not applied to NIDHI-EIR.

### 1.13 Budget (G: allowed heads under "Guidelines for usage of funds")
Allowed heads include outsourcing, raw material, fabrication, travel (10% cap), patent, contingency, **sustenance up to 20% of the grant**, and "field tests, pilot deployment". The usage list does not mention cloud hosting or phones explicitly; **ask the centre whether they count as consumables or outsourcing.** All figures are **ESTIMATES from [mvp_architecture.md §5](../docs/mvp_architecture.md) and [execution_plan.md](../docs/execution_plan.md), not quotes.**

| Item | ₹ | Basis |
|---|---|---|
| Hosting, small server in India, 12 months | 42,000 | ₹3,500 x 12 (mid of ₹2,000-5,000) |
| Crew phones, 2 used | 15,000 | mvp_architecture §5 |
| Test phones for 5-brand benchmark (only if none can be borrowed) | 30,000 | mvp_architecture §5 |
| Lab usability participants, 20 x ₹300 | 6,000 | mvp_architecture §5; needs ethics approval |
| Native-language review, 3 languages | 10,500 | mid of ₹2,000-5,000 each |
| Travel to operators, 12 months | 12,000 | ₹1,000 a month (execution_plan §2.3) |
| Pilot crew stipends (conditional on field pilot approvals) | 25,000 | low end of ₹25,000-60,000 |
| Legal advice and insurance | `[to fill: quote]` | no field pilot without insurance |
| Patent filing | 0 | none planned; no claim |
| Sustenance (founder), 12 months at ₹25,000 | 3,00,000 | business_plan §10 assumption; must be at most 20% of the grant, so a grant of at least ₹15 lakh would be needed, which this budget does not support |
| Contingency (5%, excl. stipend) | 7,000 | ESTIMATE |
| **Total excluding quotes** | **about 4.5 lakh (rounded)** | |

**Flag:** the plans say "about ₹10 lakh". A line-by-line budget supports about ₹4.5 lakh plus quotes, and the 20% sustenance cap means the stipend line cannot be ₹3 lakh unless the grant is larger. Fix before asking: either ask for about ₹2.0 lakh of non-stipend items plus a capped stipend, or build more real costs. `[to decide with the centre]`

### 1.14 Expected outcomes and metrics (G: PRAYAS KPIs include working prototype, startups registered)
Working crew app + dispatch board; one paid operator or documented "no"; gate notes; a paper draft. **No outcome is promised as achieved.**

### 1.15 Declarations and attachments
Undertakings, NOC, ID proof, demo video: see [checklist.md](checklist.md).

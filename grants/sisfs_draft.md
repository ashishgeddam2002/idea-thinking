# Draft: Startup India Seed Fund Scheme (SISFS) application to an incubator

Draft date: 16 Dec 2026. Sources: [sources.md](sources.md). Facts only from `docs/`. Missing facts: `[to fill: ...]`. Nothing submitted. **Not legal or financial advice. No novelty or patent claim.**

## 0. Status: not eligible today

SISFS is paid **through an incubator**, to a startup that is **DPIIT-recognised** and **incorporated no more than 2 years before applying**, with at least 51% Indian promoters' shareholding ([official guidelines](https://www.startupindia.gov.in/content/dam/invest-india/Templates/public/Guidelines%20for%20Startup%20India%20Seed%20Fund%20Scheme.pdf) returned 403 to me; criteria read from a [Taxscan copy](https://www.taxscan.in/govt-issues-guidelines-for-startup-india-seed-fund-scheme-read-guidelines/106257), **SECONDARY, verify on the official portal**). The founder has **no company yet**; the plan is to incorporate after gate G1 (week 4, 21 Dec 2026) and the fees have no source (₹0 own money). Until then this file is a rehearsal.

The startup form is on a login portal ([seedfund.startupindia.gov.in](https://seedfund.startupindia.gov.in/)) and was **not public**. The incubator also has its own intake. Below: the official eligibility tests first (these are real), then the questions I expect on the application (**UNVERIFIED**; reshape once the portal is visible).

## 1. Official eligibility tests, answered (from the Taxscan copy of the guidelines)

| Test | Our answer | Evidence to attach |
|---|---|---|
| DPIIT-recognised | **No.** Not incorporated. Plan: incorporate after G1, then apply for recognition ([execution_plan.md](../docs/execution_plan.md); [questions_for_founder.md](../docs/questions_for_founder.md) #6 "Yes, incorporate"). DPIIT number `[to fill]` | DPIIT certificate |
| Incorporated at most 2 years ago | N/A until incorporation. `[to fill: date]` | Certificate of incorporation |
| Business idea with market fit, commercialisation, scale | Hypothesis stage; see §2 | Interview notes, trial letters when they exist |
| Technology in the core product | Yes: phone-based dispatch, live ETA and reports | Demo video, repo |
| Preferred sectors include healthcare, mobility | Healthcare logistics and mobility | none needed |
| Not more than ₹10 lakh other central or state support | **None received** (₹0 own money; no grants). Declare it. `[to fill: undertaking]` | Undertaking |
| At least 51% Indian promoters | Founder is the sole promoter; Indian citizen `[to confirm]` | Cap table, ID |
| No earlier seed support | None | Undertaking |
| Grant up to ₹20 lakh in milestone instalments; up to ₹50 lakh convertible or debt later | We ask for the grant only; **no debt** | n/a |
| Seed fund not for creating facilities | Our budget has none | Budget |

## 2. Expected application questions, in order (UNVERIFIED), with draft answers

### 2.1 Startup profile
- Name `[to fill]`; legal entity and date `[to fill: not incorporated]`; DPIIT no. `[to fill]`; sector: healthcare / mobility software; city: Hyderabad.
- Founder: `[to fill: name]`, M.Tech student, CBIT Hyderabad `[to confirm]`; sole founder; no employees.
- Stage: **demo; no customers, no letters, no revenue.** (Do not tick "pilot" or "revenue".)

### 2.2 Problem
Drivers must give way to ambulances (law, with links in [business_plan.md §1.1](../docs/business_plan.md)). Hypotheses to test, not facts: small operators dispatch by phone and WhatsApp and cannot prove response times to clients (H1, H2); emergency departments want a reliable ETA (H3). Evidence of validation: `[to fill: "X of Y operators said ..." after interviews; plan is 12-15 interviews]`.

### 2.3 Solution and product
"No-hardware operations software for private ambulance operators: crew web app (big Start run button), dispatch map, live ETA link for the receiving hospital, monthly response-time report. An opt-in give-way alert, never saying 'move right', 'if safe' wording, fail-silent, is built in as a feature and a research pilot, not as the business." Never stores patient data. Languages: English, Telugu, Hindi. Known limits: browser tracking stops with the screen off. Evidence: demo video, repo.

### 2.4 Target customer and market size
Small and mid private operators (5-50 ambulances) in Hyderabad; hospital fleets second. Market size: `[to fill: number of operators; none counted yet]`. Do not quote a TAM that is not sourced.

### 2.5 Business model and traction
ESTIMATES, untested: ₹1,500 per ambulance per month list (range ₹1,000-2,000), founding price ₹1,000 for 3 months, minimum ₹5,000 a month, custom builds ₹25,000-75,000 ([execution_plan.md §4.1](../docs/execution_plan.md)). Gross margin about 70-85% (ESTIMATE). **Traction: 0 customers; no existing contacts; target 10+ cold-outreach interviews.**
Y3 revenue scenarios: Low ₹12.6 lakh / Base ₹49.5 lakh / High ₹1.44 crore, labelled "ESTIMATE, assumptions in plan" ([business_plan.md §10](../docs/business_plan.md)). The plan itself says even the High 12-month case does not pay a salary before a grant.

### 2.6 Competition
RED.Health, Medulance, eSahai (UNVERIFIED status), Drlogy, Ziqitza, Mappls, GPS vendors; alert prior art HAAS Alert and Waze. "None of this is a moat; relationships and service are." **No novelty or patent claim.**

### 2.7 Team
Solo founder, M.Tech, builds web apps with AI help. No sales, Android or EMS experience. Gaps and mitigations: mentor via incubator; CBIT B.Tech or M.Tech student reviewer for Android; legal clinic. **No named advisors or hires; none exist.**

### 2.8 Milestones and tranches (SISFS pays in milestone-based instalments)
Milestones match [execution_plan.md](../docs/execution_plan.md); dates assume the plan started 30 Nov 2026 and **actual progress for weeks 1-3 is `[to fill]`**.

| # | Milestone | Target | Evidence | Suggested tranche share |
|---|---|---|---|---|
| M1 | Gate G1: A-V0 works on 2 phones on a real drive; 30 contacts; 6 conversations; 2 interested | Week 4, 21 Dec 2026 | Gate note, demo video | before application |
| M2 | Gate G2: free trial running, 3 or more ambulances | Week 8, 18 Jan 2027 | Signed trial letter | n/a (pre-company) |
| M3 | Gate G3: one signed paid order or invoice | Week 12, 15 Feb 2027 | Invoice | n/a |
| M4 | Incorporation and DPIIT recognition | `[to fill: date; fee source]` | Certificates | gate to apply |
| M5 | Tranche 1: V1 run stages, monthly PDF report, road ETA; 2 trials converted or reasons recorded | `[to fill: 3 months after M4]` | Usage data, reports | 30% (ESTIMATE) |
| M6 | Tranche 2: 3 paying operators, 10+ ambulances, operator-signed pilot report | `[to fill: 9 months after M4]` | Invoices, signed report | 40% (ESTIMATE) |
| M7 | Tranche 3: Android alert app benchmark on 5 brands (paper RQ1) and lab usability study if ethics approved; paper draft | `[to fill]` | Benchmark table, draft | 30% (ESTIMATE) |

Tranche shares are my suggestion; the incubator and its committee decide.

### 2.9 Fund requirement and use of funds
All numbers are **ESTIMATES**, the Base case of the plan's Y1 cost build ([business_plan.md §10](../docs/business_plan.md)); no quotes yet.

| Line | ₹ lakh | Note |
|---|---|---|
| Founder stipend | 3.0 | Whether SISFS allows founder pay: `[to confirm with incubator]` |
| Cloud hosting | 1.2 | India region, after free tiers |
| Company, legal, CA, insurance | 1.0 | `[to fill: quotes]` |
| Pilot costs (phones, crew stipends) | 1.2 | |
| Travel, tools, misc | 0.6 | |
| **Total Y1 (Base)** | **7.0** | Within the ₹20 lakh grant ceiling; **we do not need the ceiling** |

Own contribution: ₹0. Funds already received: none.

### 2.10 Risks
Operators may not pay; large operators build in-house; liability and phone-use law for the alert (legal check L1 pending; two-wheeler screen blocked until it passes); data protection (DPDP, on-device matching, no patient data); founder time (M.Tech) and no Android experience. Mitigations and kill criteria: [business_plan.md §9](../docs/business_plan.md), [execution_plan.md gates](../docs/execution_plan.md).

### 2.11 Declarations
No parallel central or state grant; shareholding; no earlier seed support. Attach per [checklist.md](checklist.md).

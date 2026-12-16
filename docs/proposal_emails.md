# Proposal emails (drafts, not sent)

Drafts for the founder to review and send. **Sent so far:** RED.Health (info@red.health), 16 Dec 2026, Email 1 with the basic idea expanded and the one-pager attached. Everything else is unsent. Each mail describes the project honestly as a **working prototype, not a finished or road-tested product.** Calling it finished would be untrue and would hurt trust once the company asks for pilot data.

Attach: `pitch/operator_onepager.pdf` (operators) or `docs/proposal.md` exported as PDF (map companies).

## Where to send (addresses as published; check before sending)

| Company | Address / route | Source |
|---|---|---|
| RED.Health (RED Ambulances) | info@red.health | red.health, captured in `data/hyderabad_operators.csv` (16 Dec 2026) |
| Other Hyderabad operators and hospital fleets | See `data/hyderabad_operators.csv` (most list phone only) | same |
| Google Maps Platform | "Contact sales" form on mapsplatform.google.com; **no public email found** | not verified |
| Waze partners | Waze Partners help centre (support.google.com/waze/partners). Waze for Cities is only for government agencies and road operators | `docs/survey_funding_partners.md` |
| Mappls (MapmyIndia) | Contact form on about.mappls.com; **no address verified** | not verified |
| Ola Maps | Contact or support page on maps.olakrutrim.com; **no address verified** | not verified |

Do not guess email addresses. Use the company's own contact form where no address is published.

---

## Email 1: ambulance operators

**Subject:** Live ambulance tracking + give-way alerts: free pilot offer for your Hyderabad fleet

Dear [Name / Operations team],

I am Ashish Geddam, an M.Tech student in Hyderabad. I have built a working software prototype that helps ambulance operators in two ways:

1. **Live tracking and reports.** The crew's phone shares the ambulance location; your dispatcher sees all ambulances on one screen; the patient's family gets a live ETA link; you get monthly response-time reports. No extra hardware.
2. **Give-way alerts.** When your ambulance is on an active call, drivers on the road ahead can get a short voice alert: "Ambulance behind you. Move left and slow down." The alert follows the Driving Regulations 2017 (move left, never right), and drivers' locations never leave their phones.

The software works in tests on a laptop. It has **not yet been tested on real roads**, so I am looking for one operator to try it with me.

My request: a 30-minute call. If the problem is real for you, a **free 30-day pilot with 2-5 ambulances**. I am not asking for any payment.

A one-page summary is attached. Is there someone in operations I could speak with next week?

Regards,
Ashish Geddam
[phone]

---

## Email 2: Google (Google Maps / Waze)

**Subject:** Proposal: emergency-vehicle give-way alerts in India, feed from private ambulance operators

Dear Google Maps / Waze Partnerships team,

I am Ashish Geddam, a student founder in Hyderabad, India. I am proposing a give-way alert for ambulances in India and would like to know whether it could appear inside Google Maps or Waze.

**What we want to do:**
- Ambulance operators share the live route of an ambulance on an active call.
- Our server publishes only the next few hundred metres of that route, signed, refreshed every few seconds. No driver data is collected.
- A navigation app that receives this feed can show drivers on that road a short alert: "Ambulance behind you. Move LEFT and slow down." The message follows Indian Driving Regulations 2017, reg. 27(5) (move left, stop if needed).

**What exists:** a working software prototype (backend feed, operator app, alert simulator) with automated tests. It has not been tested on real roads yet. The feed format is a documented API.

**Our questions:**
1. Does Google accept emergency-vehicle data from third parties in India, and through which programme (for example Waze partner SDKs or Google Maps Platform)?
2. If yes, are you willing to review our feed format and alert wording?
3. If not, do you object to a separate app showing this alert while Google Maps is open?

I am not asking for funding. A two-page proposal is attached.

Regards,
Ashish Geddam
Hyderabad, India

---

## Email 3: Indian map companies (Mappls, Ola Maps)

Same as Email 2, with these changes:
- Subject: "Proposal: ambulance give-way alert feed for [Mappls / Ola Maps] users in India"
- Replace question 1 with: "Would you show an emergency-vehicle alert from a third-party feed to your navigation users, or offer it to your fleet customers?"
- Add: "Your routing APIs could also serve the operator dispatch board."

---

## Before sending (checklist)

- [ ] Replace [Name] and [phone].
- [ ] Attach the right file.
- [ ] Send from your personal address (not a CBIT address), because of the CBIT IPR question in `docs/proposal.md` §6.
- [ ] Log each sent mail (date, company, reply) in `data/hyderabad_operators.csv` notes.

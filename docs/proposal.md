# Proposal: ambulance give-way alerts and live ambulance tracking for India

**Status: proposal with a working software prototype.** Development is paused. Nothing has been piloted on real roads, with real ambulances or with real drivers. Every number below is labelled as a fact (with source), an estimate or a simulated result.

Author: Ashish Geddam, M.Tech student, Hyderabad. Solo founder. Not legal advice.

---

## 1. The problem

- An ambulance stuck in city traffic loses time that patients may not have. Drivers often hear a siren but cannot tell where it is coming from or which way to move.
- Indian rules already say what drivers must do. Driving Regulations 2017, reg. 27(5): move to the **left**, close to the kerb, and stop if needed when an emergency vehicle with siren and flasher approaches. MV Act s.194E: not giving way can cost up to ₹10,000. (FACT; texts in [legal_texts.md](legal_texts.md).)
- What is missing is a **timely, clear warning on the phone or map the driver is already using**, and for ambulance operators, a simple way to see where their ambulances are and how long they take.

## 2. What we propose

Two parts, sold to ambulance operators and offered to map companies:

| Part | Who uses it | What it does |
|---|---|---|
| **A. Operator software** | Private ambulance operators and hospital fleets | Crew phone shares the ambulance location; dispatcher board shows all ambulances live; families get a live ETA link; monthly response-time reports. |
| **B. Give-way alert feed** | Map and navigation apps (Google Maps, Waze, Mappls, Ola Maps), and our own driver app as a fallback | When an ambulance on an active call is about 30-60 seconds away on the same road, nearby drivers get a short voice message and a map banner: "Ambulance behind you. Move LEFT and slow down." |

Key design choices:

- **Never tells a driver to move right.** Matches reg. 27(5). Two-wheeler riders get voice only, never a screen.
- **Privacy by design.** The server publishes only the ambulance's next few hundred metres of road (signed). Each phone checks locally whether it is on that road. **Driver locations never leave the phone.**
- **Fail silent.** If data is old or unsigned, no alert is shown.
- **Abuse control.** Only a signed-in crew on an active dispatch can start an alert.

Details: [alert_message_spec.md](alert_message_spec.md), [privacy_design.md](privacy_design.md), [mvp_architecture.md](mvp_architecture.md).

## 3. What already works (prototype, software only)

All of this runs on a laptop. None of it has been tested on real roads or real phones in traffic.

| Component | Folder | Checked by automated tests (run 16 Dec 2026) |
|---|---|---|
| Corridor backend + partner API (signed corridors, MQTT, crew reports) | `backend/` | 44 pass, 3 skipped (need an OpenStreetMap extract) |
| Operator web app: crew tracking, dispatcher board, ETA link, reports | `app/` | 38 unit tests + 49 end-to-end checks pass |
| Alert simulator and usability-study harness (English, Hindi, Telugu) | `alert_sim/` | all pass |
| Android driver app core (signature check, local matching, alert text) | `android/` | 63 JVM tests reported by the builder; **not re-run by me** (no Android toolchain here) |
| Traffic simulation for the research paper (SUMO) | `sim/` | **not re-run** (SUMO not installed here); results are simulated and unvalidated |

Interactive demo: `alert_sim/index.html` (open in a browser).

## 4. What we ask

**From ambulance operators (e.g. RED.Health, hospital fleets in Hyderabad):**
1. A 30-minute call to check whether the problem is real for them.
2. If yes, a free 30-day pilot with 2-5 ambulances: the crew uses a phone web page, the dispatcher uses the board. No hardware.
3. Permission to report anonymised response-time results.

**From map companies (Google Maps / Waze, Mappls, Ola Maps):**
1. Tell us whether you accept an emergency-vehicle feed from a third party in India, and through which programme.
2. If yes, review our feed format (`backend/openapi.yaml`) and the alert wording.
3. If not, tell us whether you have any objection to a separate driver app showing an alert while your map is open.

We are **not** asking anyone for money now.

## 5. Business model (ESTIMATE)

- Operators pay ₹1,000-2,000 per ambulance per month (estimate, not tested with any customer). The alert feed is free to map partners.
- 24-month model: `finance/model.xlsx`, summary in `finance/model_summary.md`. Base case break-even around month 23 (estimate).

## 6. Open risks

- **No demand evidence yet.** No operator has been asked.
- **Legal check L1:** whether a phone screen alert is allowed while driving (reg. 37 proviso unverified). Until checked, cars get voice plus a mounted-phone banner only; two-wheelers voice only.
- **No access to Google Maps.** Third-party apps cannot draw inside Google Maps. An alert inside a map app needs that company to agree.
- **Ownership of code:** CBIT IPR policy §4.1.2 may claim software made by students. A written no-claim from CBIT is needed before any commercial deal.
- The 108/112 public ambulance services are out of scope until a pilot shows results.

## 7. Contact

Ashish Geddam, Hyderabad. Code and documents: this repository.

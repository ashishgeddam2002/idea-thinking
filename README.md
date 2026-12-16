# Ambulance give-way alerts and live ambulance tracking (India): proposal

**Status: proposal with a working software prototype. Development is paused.** Nothing has been tested on real roads, with real ambulances or with real drivers. Simulated and test results are labelled as such.

- **Start here:** [docs/proposal.md](docs/proposal.md), covering the problem, what we propose, what works and what we ask.
- **Emails to companies (drafts):** [docs/proposal_emails.md](docs/proposal_emails.md)
- **Pitch:** `pitch/operator_onepager.pdf`, `pitch/deck.pptx`. Finance: `finance/model.xlsx` (all estimates).

## Prototype code

| Folder | What | Run |
|---|---|---|
| `backend/` | Signed corridor feed, partner API, crew reports | `cd backend && npm install && npm test` |
| `app/` | Operator app: crew tracking, dispatcher board, ETA link, reports | `cd app && npm install && npm start` |
| `alert_sim/` | Alert demo and usability-study harness (en/hi/te) | open `alert_sim/index.html` |
| `android/` | Android driver-app core (Kotlin) | `cd android && ./gradlew test` |
| `sim/` | SUMO traffic simulation for the paper (simulated, unvalidated) | see `sim/README` / `run_all.sh` |

## Other documents

`docs/`: design specs (alert, privacy, architecture), business plan, research and paper plan, legal texts, surveys. `grants/`: grant drafts. `data/`: public contact list of Hyderabad operators.

Not legal advice. No novelty or patent claims.

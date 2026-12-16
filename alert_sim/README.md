# Alert simulator and usability-study harness

Static files, no build step, no server, no accounts, no API keys, no network calls. Everything here is a **simulation**: the road, the ambulance and all numbers are made up. **No study has been run, no ethics approval is claimed, and no participant data exists.** Not legal advice. No novelty or patent claim.

Design source: [`../docs/alert_message_spec.md`](../docs/alert_message_spec.md) (decision table in section 2, wording in section 3, usability plan in section 8) and [`../docs/paper_plan.md`](../docs/paper_plan.md) (RQ2). Privacy rules: [`../docs/privacy_design.md`](../docs/privacy_design.md). Open legal and evidence gaps: [`../docs/research_gaps.md`](../docs/research_gaps.md).

## What is here

| File | What it is |
|---|---|
| `index.html` | Demo for operators and incubators: animated simulation, four situations, three languages, a "what the software is doing" panel. Replaces the old `demo.html`. |
| `study.html` + `study.js` | Study task for participants on their own phone or laptop (RQ2). |
| `alert_core.js` | Shared logic: decision table, wording, trial randomisation, CSV writer. Runs in the browser and in Node. |
| `alert_scene.js`, `alert_view.js`, `alert_audio.js`, `alert.css`, `common.js` | Road drawing, the simulated phone screen, speech and siren, styles and tokens, theme toggle. |
| `analysis/analyze.py` | Reads a folder of CSVs: per-condition correct rate and median reaction time with bootstrap 95% CIs, plus an SVG chart. Python standard library only. |
| `analysis/make_synthetic.py`, `analysis/example/SYNTHETIC_example.csv` | **Synthetic** example data (12 fake participants) so the script can be tested. Not findings. |
| `tests/` | Decision-table test (Node), analysis tests (Python), browser smoke test (Playwright), `run_all.sh`. |

## Run it

- **Open the file.** Double-click `index.html` or `study.html`. It works from `file://` because the scripts are plain `<script>` tags, not ES modules.
- **Or serve the folder** (any static server), for example: `python3 -m http.server -d alert_sim 8000`, then open `http://localhost:8000/`.
- **Voices.** Speech uses the browser's built-in speech synthesis. Many desktop browsers have no Hindi or Telugu voice; most Android phones do. The pages detect this and fall back to showing the spoken line as text; the study records which mode was used (`voice_mode`), so such trials can be filtered out.
- Add `?theme=dark` or `?theme=light` to force a theme (there is also a toggle). Demo: `?scenario=leftmost&lang=hi`.
- **Study URL parameters** (for piloting and tests; recorded in the JSON): `n` (limit the number of main trials), `reps` (1-3 repeats of the 16 condition x scenario cells), `fp=min,max` (foreperiod range in ms, default `1500,3500`), `timeout` (ms, default `10000`).

## Deploy free on a static host (UNVERIFIED: not tried; free-tier terms change, check each site)

The whole `alert_sim/` folder is the site. Candidates:
1. **GitHub Pages.** Pages serves a branch root or a `/docs` folder, so `alert_sim/` would need to be copied there or published with a workflow. Not verified.
2. **Netlify** drag-and-drop deploy of the folder. Not verified.
3. **Cloudflare Pages** direct upload of the folder. Not verified.

No HTTPS-only features are used, so any static host should work. Before any real participant uses the study page: replace the consent placeholder (see Ethics below), test on the phones you expect, and check that the host adds no analytics or scripts of its own (the page cannot control that).

## Study protocol summary (what the harness does)

This is the screen-based task in spec section 8, step 2, for **RQ2**: which message design gets the legally correct response, fastest.

1. **Consent screen.** Placeholder only: `[ethics-approved text goes here]`, in English, Hindi and Telugu slots, with a visible "no ethics approval is claimed" notice. The 18+ and agree boxes gate the Continue button. Declining records nothing. A separate box lists technical facts about data handling (not consent wording).
2. **Language choice and sound check.** English, Hindi or Telugu (no Urdu). The participant plays a test siren and a sentence and says whether they heard it; if no voice exists or it was not heard, messages are shown as text and the data are marked `voice_mode=caption`.
3. **Participant code.** Random 6 characters from `crypto.getRandomValues`; no names. Optional coarse role (two-wheeler / car, auto or cab / other / prefer not to say).
4. **Practice trial** with feedback (banner condition, "left free"), repeatable.
5. **Main trials.** All 4 conditions x 4 scenarios = 16 cells (times `reps`), in an order that is shuffled by a PRNG seeded from the participant code (so the order can be reproduced). Each trial: Start -> foreperiod (1.5-3.5 s, random) -> onset (the alert plays; the timer bar starts) -> answer **Left / Stay / Nothing** by tap or key (`L`/`S`/`N` or `1`/`2`/`3`; there is no "right" option) -> 1-5 clarity rating. 10 s to answer; a timeout is recorded as incorrect. No feedback after the practice.
6. **Workload.** Three 1-7 questions adapted from NASA-TLX subscales (mental demand, effort, frustration). This is **not** the validated instrument.
7. **Download.** CSV and JSON, then optional "Delete my data".

**Conditions** (spec section 4b and 8): (a) voice only; (b) voice + arrow banner (full-panel banner with arrow or stop sign, at most 5 words, distance); (c) voice + map with blue side band (amber stop sign for "stay"); (d) voice + full-red screen as the **negative control**. For (d) I chose the same words and arrow as (b) on a full-red background, so (b) vs (d) isolates the effect of the colour; the spec does not fix this detail. The red screen is steady (no flashing) and exists only in the study, never in the demo. The spec's section 8 list also has "banner only"; it was not in this task's four conditions and is not included.

**Scenarios and correct answers** (from the decision table, `alert_core.js` `decide()`; the test compares them with an independent copy of the spec):

| Scenario | Spec case | Correct answer |
|---|---|---|
| Left lane free | 3 | Left |
| Already in the leftmost lane | 4 | Stay |
| Gridlock (under 5 km/h for 10 s) | 4 | Stay |
| Siren off (not an emergency run) | 0 | Nothing |

Where the spec's table is silent, the code makes two assumptions (marked in `alert_core.js`): TTA under 30 s with the ambulance 100 m or more behind is treated as case 3, and an ambulance under 100 m behind with a driver who is not yet "moving" is treated as case 3.

**Pass criteria in the spec** (section 8.1: at least 90% correct and median under 2 s, in each language) were written for the lab mock-up. `analyze.py` reports per condition, per scenario and per language so they can be checked, but it does not make a pass/fail claim.

### Data and privacy

- All data stay in the page's memory until the participant taps **Download my results**. The page states this on screen. No server, no `fetch`/XHR, no analytics, no external fonts or scripts. The smoke test fails if any request leaves `file:`/`data:`/`blob:`.
- A copy goes to `sessionStorage` so an accidental reload does not lose data. It vanishes when the tab closes or on **Delete my data**. There is a "Recover" button on the consent screen if such a copy exists.
- Recorded: code, language, optional role, per-trial condition, scenario, expected and given answer, correct, timeout, reaction time, early presses, input type (touch/mouse/key), voice mode, speech start/end, foreperiod, clarity rating, workload items, viewport size; the JSON also has a touch-capable yes/no. **Not recorded:** name, contact, IP (the page makes no requests), user-agent string, location, audio, video.
- Once a participant sends you their file, you hold pseudonymous research data; follow your ethics approval and [`privacy_design.md`](../docs/privacy_design.md) section 3 (retention, withdrawal by code, aggregated or synthetic release only). **Not legal advice.**

### CSV columns

`data_label, app_version, participant_code, language, role, trial_index, practice, condition, scenario, expected_answer, answer, correct, timeout, rt_ms, rt_after_speech_ms, early_presses, input_type, voice_mode, speech_start_ms, speech_end_ms, foreperiod_ms, clarity_1to5, tlx_mental_1to7, tlx_effort_1to7, tlx_frustration_1to7, viewport_w, viewport_h`

`practice=1` rows are practice; `analyze.py` drops them. `rt_ms` is measured from the alert onset (the first painted frame after the alert is shown; for "no alert" trials, from the same scheduled moment, when the timer bar starts) to the response event timestamp. `rt_after_speech_ms = rt_ms - speech_end_ms` (negative if the participant answered before the sentence ended). Condition ids: `voice`, `banner`, `map`, `red`. Scenario ids: `left_free`, `leftmost`, `gridlock`, `no_alert`.

### Analysis

```
python3 analysis/analyze.py FOLDER_OF_CSVS            # writes FOLDER/analysis_out/
python3 analysis/analyze.py analysis/example          # try it on the SYNTHETIC example
python3 analysis/analyze.py FOLDER --rt-col rt_after_speech_ms
```

Outputs: per-condition, per-scenario and per-language tables, answer counts (to see wrong-direction and timeout patterns), `summary.md` and `chart.svg`. Correct rate counts timeouts as incorrect. Median RT uses correct, non-timeout trials in scenarios with an alert (add `--rt-include-no-alert` to include "no alert" trials). CIs are percentile intervals from a participant-level bootstrap; "vs voice only" differences are paired. It is descriptive: no hypothesis test and no multiple-comparison correction. **The synthetic example uses the same assumed parameters for every condition, so any gap between conditions in its chart is chance, not a finding;** everything produced from it is stamped SYNTHETIC.

## Accessibility

Keyboard: tabs use arrow keys, all controls have a visible focus ring, answers work by key, 44-48 px minimum targets. Banner text contrast (parsed from `alert.css` by the test): 13.7:1 (move left), 11.9:1 (stay), 12.7:1 (passed), 7.9:1 (full-red control), all above the 7:1 target (the target is an **ESTIMATE** from common accessibility practice, as in the spec). Page text is at least 7.3:1 in light and dark. Meaning is never colour alone: every state has words and a shape (left arrow, stop sign, tick). No flashing in the study; the demo's ambulance light flashes at 2 Hz and stops under `prefers-reduced-motion`. Not yet tested with a screen reader or a colour-blindness simulator (spec section 5 asks for one).

## Languages

English, Hindi (`hi`) and Telugu (`te`). Voice and banner strings are copied from spec section 3; the test parses the spec and fails if they differ. **They are drafts that have not been reviewed by native speakers**, and the UI says so. In the study UI, the words for "Left" and "Stay" reuse spec phrases, but "Nothing", the two question texts and the rating end-labels are **additional drafts written for this harness and not in the spec**. The consent text is a placeholder in all three languages. Instructions, workload items and buttons such as "Start" are English only. Urdu is not included (the spec moves it to a later release).

## Limits (read before quoting any result)

- **Simulated screen, not driving.** A top-down picture and a drawn phone. No vehicle, no road noise, no real stress or siren. Reaction times here are not on-road response times.
- **Small N.** The spec plans 20 participants; that gives wide intervals and cannot detect small differences. Volunteer bias, young and male over-representation, and the Hawthorne effect all apply (paper plan section 6).
- **Draft translations** (above). Comprehension results by language are only as good as the wording.
- **Reaction time includes the speech.** A spoken sentence takes seconds, so voice and text conditions differ in when the content is available; compare `rt_ms` with `rt_after_speech_ms`. Speech start latency varies by device and is not controlled. Voices differ by phone and browser.
- **"No alert" trials.** There is no stimulus to react to, so their RT is "time to decide nothing is happening" from the neutral timer onset. Analyse separately (the default excludes them from RT).
- **Not counterbalanced beyond random order:** answer buttons are always Left / Stay / Nothing in that order; learning and fatigue effects are possible. Touch, mouse and keyboard timings differ (`input_type` is recorded).
- **Siren and device audio** are synthetic and quiet; the participant's own volume setting is not controlled.
- **The static scene** shows the ambulance only as a distance marker, not approaching.
- **No glance measurement** (the spec's 2 s glance target needs video or an eye tracker).
- **Timing precision** is browser-level (about a frame, 16 ms, plus input latency), fine for second-scale effects.
- The two-wheeler handlebar screen condition is **not** included (spec section 4c: blocked on legal check L1).
- Tested in headless Chromium on Linux only. Not tested on iOS Safari, Firefox, or real low-cost Android phones.

## Ethics (what you must do before using the study page with people)

No approval exists or is claimed. The paper plan (section 7) requires institutional ethics approval before **any** human-participant work, including this task. Then: (1) replace the three `CONSENT_PLACEHOLDER` strings in `study.js` and the checkbox wording in `study.html` with the approved text; (2) remove the "PLACEHOLDER" notice only when that is done; (3) confirm 18+ only, a stated retention period and a named contact in the approved text; (4) decide how participants will send you the file. Pay only as the approval allows, never tied to correctness.

## Tests

```
bash tests/run_all.sh
```
Runs: `tests/decision_table.test.js` (decision table vs an independent copy of the spec, no "right" anywhere, wording equals spec section 3, contrast, seeded randomisation, CSV quoting); `tests/test_analyze.py` (known-value checks of rates, medians, paired differences, practice and timeout handling, the synthetic example, and that CSV columns match the browser); `tests/smoke.test.js` (Playwright: the full study flow in headless Chromium at phone size, wrong answer and timeout recorded, CSV and JSON downloaded, `analyze.py` reads the CSV, no network request, every condition x scenario renders in en/hi/te with no horizontal overflow). The browser test needs `npm install playwright` and its Chromium (`npx playwright install chromium`).

## What changed from `demo.html`

Bugs fixed: the ambulance gap was updated with the wrong sign, so in three of four scenarios the ambulance never arrived and no alert fired (only gridlock worked, because it started inside the alert window); no doctype, charset or viewport meta (quirks mode, no mobile scaling); an external Google Fonts request (now system fonts, so the page works offline); tabs had no keyboard support; the distance label sat on varying backgrounds; parked cars did not move with the road; muted text was below 7:1. Added: shared decision logic, theme toggle, voice-availability notice, draft-translation notice. Removed: the "What you need" tab (internal tooling plan, with a personal plan reference) and first-person phrasing; the map-app tab is kept and reworded as options, not agreements.

## Next steps

1. Get the ethics route confirmed (ask the supervisor), then replace the consent placeholders; run the 5-speaker review per language on the wording (spec section 3).
2. Pilot with 3-5 volunteers on real phones (Android first); check voices, timings and fit on small screens; fix what breaks. Consider adding the spec's "banner only" condition.
3. Resolve legal check L1 (spec section 4c) before adding any two-wheeler screen condition; keep voice-only as the default for riders.

#!/usr/bin/env python3
"""Generate example/SYNTHETIC_example.csv: SYNTHETIC data to test analyze.py. Not real participants, not findings.

Assumed generating parameters (arbitrary, chosen only to exercise the script; the SAME for every condition, so a correct
analysis should show no real difference between conditions, apart from chance):
  * P(correct) = 0.92 for alert scenarios, 0.88 for no_alert.
  * Reaction time ~ lognormal, median about 1800 ms (about 2600 ms for no_alert), with a per-person speed factor.
  * Wrong answers are drawn at random from the other answers; about 1% of trials time out.
Run:  python3 make_synthetic.py        (deterministic: fixed seed)
"""
import csv
import math
import os
import random

COLUMNS = ["data_label", "app_version", "participant_code", "language", "role", "trial_index", "practice", "condition", "scenario",
           "expected_answer", "answer", "correct", "timeout", "rt_ms", "rt_after_speech_ms", "early_presses", "input_type", "voice_mode",
           "speech_start_ms", "speech_end_ms", "foreperiod_ms", "clarity_1to5", "tlx_mental_1to7", "tlx_effort_1to7", "tlx_frustration_1to7",
           "viewport_w", "viewport_h"]
CONDS = ["voice", "banner", "map", "red"]
SCEN = {"left_free": "left", "leftmost": "stay", "gridlock": "stay", "no_alert": "nothing"}


def main(path=None):
    rng = random.Random(20261216)
    here = os.path.dirname(os.path.abspath(__file__))
    if path is None:
        outdir = os.path.join(here, "example")
        os.makedirs(outdir, exist_ok=True)
        path = os.path.join(outdir, "SYNTHETIC_example.csv")
    rows = []
    for pi in range(1, 13):
        code = "SYN%03d" % pi
        speed = math.exp(rng.gauss(0, 0.25))
        lang = ["en", "hi", "te"][pi % 3]
        role = ["two_wheeler", "car_auto_cab"][pi % 2]
        tlx = [rng.randint(2, 5) for _ in range(3)]
        cells = [(c, s) for c in CONDS for s in SCEN]
        rng.shuffle(cells)
        plan = [("banner", "left_free", 1)] + [(c, s, 0) for c, s in cells]
        n = 0
        for cond, scen, prac in plan:
            n += 0 if prac else 1
            exp = SCEN[scen]
            p_ok = 0.88 if scen == "no_alert" else 0.92
            timeout = rng.random() < 0.01
            if timeout:
                ans, rt = "timeout", ""
            else:
                ans = exp if rng.random() < p_ok else rng.choice([a for a in ["left", "stay", "nothing"] if a != exp])
                med = 2600 if scen == "no_alert" else 1800
                rt = int(med * speed * math.exp(rng.gauss(0, 0.3)))
            s_end = "" if scen == "no_alert" else int(2200 + rng.gauss(0, 150))
            rows.append({
                "data_label": "synthetic", "app_version": "synthetic", "participant_code": code, "language": lang, "role": role,
                "trial_index": 0 if prac else n, "practice": prac, "condition": cond, "scenario": scen, "expected_answer": exp, "answer": ans,
                "correct": int(ans == exp), "timeout": int(timeout), "rt_ms": rt,
                "rt_after_speech_ms": "" if (rt == "" or s_end == "") else rt - s_end, "early_presses": 0, "input_type": "touch",
                "voice_mode": "none" if scen == "no_alert" else "speech", "speech_start_ms": "" if s_end == "" else 120, "speech_end_ms": s_end,
                "foreperiod_ms": rng.randint(1500, 3500), "clarity_1to5": "" if prac else rng.randint(3, 5),
                "tlx_mental_1to7": tlx[0], "tlx_effort_1to7": tlx[1], "tlx_frustration_1to7": tlx[2], "viewport_w": 390, "viewport_h": 780})
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=COLUMNS, lineterminator="\r\n")
        w.writeheader()
        w.writerows(rows)
    print("wrote %s (%d rows, 12 SYNTHETIC participants)" % (path, len(rows)))


if __name__ == "__main__":
    main()

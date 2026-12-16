#!/usr/bin/env python3
"""Analyse CSV files downloaded from study.html.

Usage:  python3 analyze.py FOLDER [--out OUTDIR] [--rt-col rt_ms] [--boot 5000] [--seed 1]
                           [--baseline voice] [--rt-include-no-alert]

Reads every *.csv in FOLDER (one file per participant, or several concatenated), drops practice rows, and writes to OUTDIR
(default FOLDER/analysis_out):
  summary_by_condition.csv          correct rate and median reaction time per condition, with bootstrap 95% CIs
  summary_by_condition_scenario.csv same, per condition x scenario
  summary_by_condition_language.csv same, per condition x language
  answer_counts.csv                 how often each answer was given (shows wrong-direction and timeout patterns)
  summary.md                        the tables above as text, plus method notes
  chart.svg                         correct rate and median RT per condition with CIs (no plotting library needed)

Method (descriptive, not a hypothesis test):
  * Correct rate = share of trials with correct=1 (timeouts count as incorrect).
  * Median RT is taken over trials that were correct, not timed out, and (by default) in scenarios with an alert, because
    "no alert" trials have no stimulus to react to (see README). Use --rt-include-no-alert to include them.
  * 95% CIs are percentile intervals from a participant-level (cluster) bootstrap: participants are resampled with
    replacement and all of their trials kept, so repeated trials from one person are not treated as independent.
  * "vs baseline" columns are paired differences (each participant saw every condition), same bootstrap.
  * With a small number of participants the intervals are wide. No correction for multiple comparisons is applied.
Standard library only. If any row has data_label == "synthetic", every output is stamped SYNTHETIC.
"""
import argparse
import csv
import glob
import os
import random
import statistics
import sys

CONDITIONS = [("voice", "Voice only"), ("banner", "Voice + arrow banner"), ("map", "Voice + map with side band"), ("red", "Voice + full-red (negative control)")]
COND_ORDER = [c for c, _ in CONDITIONS]
COND_LABEL = dict(CONDITIONS)
COLORS = {"voice": "#0072B2", "banner": "#E69F00", "map": "#009E73", "red": "#CC3311"}  # Okabe-Ito based; direct labels carry the meaning
REQUIRED = ["participant_code", "condition", "scenario", "expected_answer", "answer", "correct", "timeout", "rt_ms", "practice"]


def load(folder):
    paths = sorted(glob.glob(os.path.join(folder, "*.csv")))
    if not paths:
        sys.exit("No .csv files found in %s" % folder)
    rows = []
    for p in paths:
        with open(p, newline="", encoding="utf-8") as f:
            rd = csv.DictReader(f)
            missing = [c for c in REQUIRED if c not in (rd.fieldnames or [])]
            if missing:
                sys.exit("%s is missing columns: %s" % (p, ", ".join(missing)))
            for r in rd:
                r["_file"] = os.path.basename(p)
                rows.append(r)
    return rows, paths


def prepare(rows, rt_col, include_no_alert):
    main = [r for r in rows if r["practice"].strip() not in ("1", "1.0")]
    labels = {r.get("data_label", "") for r in rows}
    trials = []
    for r in main:
        try:
            correct = int(float(r["correct"]))
        except ValueError:
            continue
        rt = None
        if correct == 1 and r["timeout"].strip() in ("0", "0.0", "") and r.get(rt_col, "").strip() != "":
            if include_no_alert or r["scenario"] != "no_alert":
                try:
                    rt = float(r[rt_col])
                except ValueError:
                    rt = None
        trials.append({"p": r["participant_code"], "cond": r["condition"], "scen": r["scenario"], "lang": r.get("language", "") or "unknown", "ans": r["answer"], "exp": r["expected_answer"], "correct": correct, "rt": rt})
    return trials, ("synthetic" in labels), len(labels - {""}) > 1


def pct(sorted_vals, q):
    if not sorted_vals:
        return None
    i = min(len(sorted_vals) - 1, max(0, int(round(q * (len(sorted_vals) - 1)))))
    return sorted_vals[i]


def cluster_index(trials, key, value):
    """pid -> list of trial dicts for the subset where trial[key]==value"""
    d = {}
    for t in trials:
        if t[key] == value:
            d.setdefault(t["p"], []).append(t)
    return d


def stat_rate(ts):
    return (sum(t["correct"] for t in ts) / len(ts)) if ts else None


def stat_median_rt(ts):
    v = [t["rt"] for t in ts if t["rt"] is not None]
    return statistics.median(v) if v else None


def pooled(idx, drawn):
    out = []
    for pid in drawn:
        out.extend(idx.get(pid, ()))
    return out


def boot(idx_list, stat, pids, B, rng, combine=None):
    """Cluster bootstrap. idx_list: one cluster index per group. Returns (point, lo, hi, n_valid)."""
    pt = [stat(pooled(ix, pids)) for ix in idx_list]
    point = combine(pt) if combine else pt[0]
    vals = []
    for _ in range(B):
        drawn = [pids[rng.randrange(len(pids))] for _ in pids]
        s = [stat(pooled(ix, drawn)) for ix in idx_list]
        if any(x is None for x in s):
            continue
        vals.append(combine(s) if combine else s[0])
    vals.sort()
    if point is None or len(vals) < max(20, B // 20):
        return point, None, None, len(vals)
    return point, pct(vals, 0.025), pct(vals, 0.975), len(vals)


def fmt(x, nd=1):
    return "" if x is None else ("%.*f" % (nd, x))


def summarise(trials, second, B, rng, baseline):
    """second: None (per condition), "scen" (condition x scenario) or "lang" (condition x language)."""
    pids = sorted({t["p"] for t in trials})
    out = []
    if second is None:
        groups = [(c,) for c in COND_ORDER if any(t["cond"] == c for t in trials)]
    else:
        vals = sorted({t[second] for t in trials})
        groups = [(c, v) for c in COND_ORDER for v in vals if any(t["cond"] == c and t[second] == v for t in trials)]
    base_cache = {}
    for g in groups:
        sub = [t for t in trials if t["cond"] == g[0] and (len(g) == 1 or t[second] == g[1])]
        ix = {}
        for t in sub:
            ix.setdefault(t["p"], []).append(t)
        n_p = len(ix)
        n = len(sub)
        rate, rlo, rhi, _ = boot([ix], stat_rate, pids, B, rng)
        med, mlo, mhi, _ = boot([ix], stat_median_rt, pids, B, rng)
        row = {"condition": g[0], "subgroup": g[1] if len(g) > 1 else "all", "n_participants": n_p, "n_trials": n,
               "n_timeouts": sum(1 for t in sub if t["ans"] == "timeout"), "correct_rate": rate, "correct_lo": rlo, "correct_hi": rhi,
               "n_rt_trials": sum(1 for t in sub if t["rt"] is not None), "median_rt_ms": med, "rt_lo": mlo, "rt_hi": mhi,
               "diff_rate_vs_baseline": None, "diff_rate_lo": None, "diff_rate_hi": None, "diff_rt_vs_baseline": None, "diff_rt_lo": None, "diff_rt_hi": None}
        if second is None and baseline and g[0] != baseline and any(t["cond"] == baseline for t in trials):
            if baseline not in base_cache:
                base_cache[baseline] = cluster_index(trials, "cond", baseline)
            bx = base_cache[baseline]
            sub_n = lambda a, b: None if (a is None or b is None) else a - b
            d, dlo, dhi, _ = boot([ix, bx], stat_rate, pids, B, rng, combine=lambda s: sub_n(s[0], s[1]))
            row.update(diff_rate_vs_baseline=d, diff_rate_lo=dlo, diff_rate_hi=dhi)
            d, dlo, dhi, _ = boot([ix, bx], stat_median_rt, pids, B, rng, combine=lambda s: sub_n(s[0], s[1]))
            row.update(diff_rt_vs_baseline=d, diff_rt_lo=dlo, diff_rt_hi=dhi)
        out.append(row)
    return out


def answer_counts(trials):
    d = {}
    for t in trials:
        k = (t["cond"], t["scen"], t["exp"], t["ans"])
        d[k] = d.get(k, 0) + 1
    return [{"condition": c, "scenario": s, "expected": e, "answer": a, "count": n} for (c, s, e, a), n in sorted(d.items(), key=lambda kv: (COND_ORDER.index(kv[0][0]) if kv[0][0] in COND_ORDER else 99, kv[0][1:]))]


def write_csv(path, rows, cols):
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(cols)
        for r in rows:
            w.writerow(["" if r[c] is None else (round(r[c], 4) if isinstance(r[c], float) else r[c]) for c in cols])


SUM_COLS = ["condition", "subgroup", "n_participants", "n_trials", "n_timeouts", "correct_rate", "correct_lo", "correct_hi", "n_rt_trials",
            "median_rt_ms", "rt_lo", "rt_hi", "diff_rate_vs_baseline", "diff_rate_lo", "diff_rate_hi", "diff_rt_vs_baseline", "diff_rt_lo", "diff_rt_hi"]


def md_table(rows, sub_label):
    head = ["Condition"] + ([sub_label] if sub_label else []) + ["Participants", "Trials", "Timeouts", "Correct rate [95% CI]", "Median RT ms [95% CI] (n)"]
    lines = ["| " + " | ".join(head) + " |", "|" + "---|" * len(head)]
    for r in rows:
        cr = "%s%% [%s, %s]" % (fmt(None if r["correct_rate"] is None else 100 * r["correct_rate"]), fmt(None if r["correct_lo"] is None else 100 * r["correct_lo"]), fmt(None if r["correct_hi"] is None else 100 * r["correct_hi"]))
        rt = "%s [%s, %s] (%d)" % (fmt(r["median_rt_ms"], 0), fmt(r["rt_lo"], 0), fmt(r["rt_hi"], 0), r["n_rt_trials"]) if r["median_rt_ms"] is not None else "n/a"
        cells = [COND_LABEL.get(r["condition"], r["condition"])] + ([r["subgroup"]] if sub_label else []) + [str(r["n_participants"]), str(r["n_trials"]), str(r["n_timeouts"]), cr, rt]
        lines.append("| " + " | ".join(cells) + " |")
    return "\n".join(lines)


def svg_chart(rows, synthetic, n_p, rt_col, B):
    W, H, M = 820, 420, 60
    out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" font-family="system-ui,Arial,sans-serif" role="img" aria-label="Correct rate and median reaction time by condition with 95%% bootstrap confidence intervals">' % (W, H, W, H),
           '<rect width="%d" height="%d" fill="#ffffff"/>' % (W, H)]
    title = ("SYNTHETIC DATA, NOT REAL PARTICIPANTS. " if synthetic else "") + "%d participants; 95%% CI = participant-level bootstrap (B=%d)" % (n_p, B)
    out.append('<text x="%d" y="22" font-size="14" font-weight="700" fill="%s">%s</text>' % (M, "#a8200d" if synthetic else "#1c2226", title))

    def panel(x0, w, title_, key, lo_key, hi_key, vmax, unit, nd):
        y0, y1 = 70, H - 80
        out.append('<text x="%d" y="52" font-size="13" font-weight="600" fill="#1c2226">%s</text>' % (x0, title_))
        for i in range(0, 6):
            v = vmax * i / 5
            y = y1 - (y1 - y0) * i / 5
            out.append('<line x1="%d" y1="%.1f" x2="%d" y2="%.1f" stroke="#d5dbdf"/>' % (x0, y, x0 + w, y))
            out.append('<text x="%d" y="%.1f" font-size="11" fill="#46535a" text-anchor="end">%s</text>' % (x0 - 6, y + 4, ("%.0f" if vmax > 5 else "%.1f") % v))
        step = w / max(1, len(rows))
        for i, r in enumerate(rows):
            cx = x0 + step * (i + 0.5)
            v = r[key]
            if v is None:
                continue
            v = v * (100 if unit == "%" else 1)
            lo = r[lo_key] * (100 if unit == "%" else 1) if r[lo_key] is not None else None
            hi = r[hi_key] * (100 if unit == "%" else 1) if r[hi_key] is not None else None
            sc = lambda val: y1 - (y1 - y0) * min(max(val, 0), vmax) / vmax
            col = COLORS.get(r["condition"], "#555")
            if lo is not None and hi is not None:
                out.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="%s" stroke-width="2"/>' % (cx, sc(lo), cx, sc(hi), col))
                for yy in (sc(lo), sc(hi)):
                    out.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="%s" stroke-width="2"/>' % (cx - 7, yy, cx + 7, yy, col))
            out.append('<circle cx="%.1f" cy="%.1f" r="6" fill="%s" stroke="#ffffff" stroke-width="1.5"/>' % (cx, sc(v), col))
            out.append('<text x="%.1f" y="%.1f" font-size="11" fill="#1c2226" text-anchor="middle">%s%s</text>' % (cx + 0, sc(v) - 12 if lo is None else sc(hi) - 7, ("%.*f" % (nd, v)), "" if unit != "%" else "%"))
            label = {"voice": "Voice only", "banner": "Banner", "map": "Map + band", "red": "Full red"}.get(r["condition"], r["condition"])
            out.append('<text x="%.1f" y="%d" font-size="12" fill="#1c2226" text-anchor="middle">%s</text>' % (cx, y1 + 20, label))
            out.append('<text x="%.1f" y="%d" font-size="10" fill="#46535a" text-anchor="middle">n=%d trials</text>' % (cx, y1 + 34, r["n_trials"]))
        out.append('<line x1="%d" y1="%d" x2="%d" y2="%d" stroke="#46535a"/>' % (x0, y1, x0 + w, y1))

    rt_max = max([r["rt_hi"] or r["median_rt_ms"] or 0 for r in rows] + [1000])
    rt_max = int((rt_max * 1.1) // 500 + 1) * 500
    panel(M, 330, "Correct response rate (%)", "correct_rate", "correct_lo", "correct_hi", 100, "%", 0)
    panel(M + 400, 330, "Median reaction time, correct alert trials (ms)", "median_rt_ms", "rt_lo", "rt_hi", rt_max, "ms", 0)
    out.append('<text x="%d" y="%d" font-size="10" fill="#46535a">RT column: %s. Timeouts count as incorrect. Descriptive only; no multiple-comparison correction.</text>' % (M, H - 14, rt_col))
    if synthetic:
        out.append('<text x="%d" y="%d" font-size="90" font-weight="800" fill="#a8200d" fill-opacity="0.10" text-anchor="middle" transform="rotate(-20 %d %d)">SYNTHETIC</text>' % (W // 2, H // 2 + 30, W // 2, H // 2))
    out.append("</svg>")
    return "\n".join(out)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("folder")
    ap.add_argument("--out", default=None)
    ap.add_argument("--rt-col", default="rt_ms", help="rt_ms (default) or rt_after_speech_ms")
    ap.add_argument("--boot", type=int, default=5000)
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--baseline", default="voice")
    ap.add_argument("--rt-include-no-alert", action="store_true")
    a = ap.parse_args(argv)
    rows, paths = load(a.folder)
    trials, synthetic, mixed = prepare(rows, a.rt_col, a.rt_include_no_alert)
    if not trials:
        sys.exit("No non-practice trials found.")
    if mixed:
        print("WARNING: files have more than one data_label; do not mix synthetic and collected data.", file=sys.stderr)
    out = a.out or os.path.join(a.folder, "analysis_out")
    os.makedirs(out, exist_ok=True)
    rng = random.Random(a.seed)
    by_c = summarise(trials, None, a.boot, rng, a.baseline)
    by_cs = summarise(trials, "scen", a.boot, rng, None)
    by_cl = summarise(trials, "lang", a.boot, rng, None)
    write_csv(os.path.join(out, "summary_by_condition.csv"), by_c, SUM_COLS)
    write_csv(os.path.join(out, "summary_by_condition_scenario.csv"), by_cs, SUM_COLS)
    write_csv(os.path.join(out, "summary_by_condition_language.csv"), by_cl, SUM_COLS)
    ac = answer_counts(trials)
    write_csv(os.path.join(out, "answer_counts.csv"), ac, ["condition", "scenario", "expected", "answer", "count"])
    n_p = len({t["p"] for t in trials})
    banner = "**SYNTHETIC DATA: generated by a script with assumed parameters; not real participants; not findings.**\n\n" if synthetic else ""
    md = ["# Study summary", "", banner + "Files read: %d (%s). Participants: %d. Non-practice trials: %d." % (len(paths), ", ".join(os.path.basename(p) for p in paths), n_p, len(trials)), "",
          "## By condition", "", md_table(by_c, None), "", "## By condition and scenario", "", md_table(by_cs, "Scenario"), "", "## By condition and language", "", md_table(by_cl, "Language"), ""]
    if a.baseline and any(r["diff_rate_vs_baseline"] is not None for r in by_c):
        md += ["## Paired difference vs %s (condition minus baseline)" % a.baseline, "", "| Condition | Correct-rate difference, points [95% CI] | Median-RT difference, ms [95% CI] |", "|---|---|---|"]
        for r in by_c:
            if r["diff_rate_vs_baseline"] is None:
                continue
            md.append("| %s | %s [%s, %s] | %s [%s, %s] |" % (COND_LABEL.get(r["condition"], r["condition"]), fmt(100 * r["diff_rate_vs_baseline"]), fmt(None if r["diff_rate_lo"] is None else 100 * r["diff_rate_lo"]), fmt(None if r["diff_rate_hi"] is None else 100 * r["diff_rate_hi"]),
                                                      fmt(r["diff_rt_vs_baseline"], 0), fmt(r["diff_rt_lo"], 0), fmt(r["diff_rt_hi"], 0)))
        md.append("")
    md += ["## Method notes", "", "- Practice trials are dropped. Timeouts count as incorrect.",
           "- Median RT: correct, non-timeout trials%s; column `%s`." % ("" if a.rt_include_no_alert else " in scenarios with an alert (no_alert excluded: nothing to react to)", a.rt_col),
           "- CIs: percentile intervals, participant-level bootstrap, B=%d, seed=%d. Small N gives wide intervals. No multiple-comparison correction." % (a.boot, a.seed),
           "- Reaction time includes the time the spoken message takes to play; compare `rt_ms` with `rt_after_speech_ms` (see README).", ""]
    with open(os.path.join(out, "summary.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(md))
    with open(os.path.join(out, "chart.svg"), "w", encoding="utf-8") as f:
        f.write(svg_chart(by_c, synthetic, n_p, a.rt_col, a.boot))
    print(("SYNTHETIC DATA\n" if synthetic else "") + md_table(by_c, None))
    print("\nWrote summary_by_condition.csv, summary_by_condition_scenario.csv, summary_by_condition_language.csv, answer_counts.csv, summary.md, chart.svg to %s" % out)
    return 0


if __name__ == "__main__":
    sys.exit(main())

"""Tests for analysis/analyze.py. Run: python3 -I tests/test_analyze.py   (standard library only)"""
import csv
import importlib.util
import os
import re
import tempfile
import unittest
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def rd(path, **kw):
    with open(path, **kw) as f:
        return f.read()


def load(name, rel):
    spec = importlib.util.spec_from_file_location(name, os.path.join(ROOT, rel))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


analyze = load("analyze", "analysis/analyze.py")
synth = load("make_synthetic", "analysis/make_synthetic.py")
FIELDS = ["data_label", "participant_code", "condition", "scenario", "expected_answer", "answer", "correct", "timeout", "rt_ms", "practice"]


def write(path, rows):
    with open(path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        for r in rows:
            w.writerow(dict({"data_label": "collected_by_harness", "timeout": 0, "practice": 0}, **r))


def row(p, cond, scen, exp, ans, rt, **kw):
    d = {"participant_code": p, "condition": cond, "scenario": scen, "expected_answer": exp, "answer": ans, "correct": int(exp == ans), "rt_ms": rt}
    d.update(kw)
    return d


class Known(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        write(os.path.join(self.d, "a.csv"), [
            row("P1", "voice", "left_free", "left", "left", 1000), row("P1", "voice", "leftmost", "stay", "stay", 2000),
            row("P1", "voice", "gridlock", "stay", "left", 1500), row("P1", "voice", "no_alert", "nothing", "nothing", 500),
            row("P1", "banner", "left_free", "left", "left", 800),
            row("P1", "voice", "left_free", "left", "stay", 400, practice=1)])  # practice: must be ignored
        write(os.path.join(self.d, "b.csv"), [
            row("P2", "voice", "left_free", "left", "left", 3000), row("P2", "voice", "leftmost", "stay", "timeout", "", correct=0, timeout=1),
            row("P2", "banner", "left_free", "left", "left", 1200)])

    def run_it(self, *extra):
        out = os.path.join(self.d, "out")
        analyze.main([self.d, "--out", out, "--boot", "400", "--seed", "3"] + list(extra))
        with open(os.path.join(out, "summary_by_condition.csv")) as f:
            return {r["condition"]: r for r in csv.DictReader(f)}, out

    def test_point_estimates(self):
        s, _ = self.run_it()
        v, b = s["voice"], s["banner"]
        self.assertEqual((v["n_participants"], v["n_trials"], v["n_timeouts"]), ("2", "6", "1"))  # practice dropped
        self.assertAlmostEqual(float(v["correct_rate"]), 4 / 6, places=3)    # 4 of 6 correct; timeout counts as wrong
        self.assertEqual(float(v["median_rt_ms"]), 2000.0)                     # correct, alert trials: 1000, 2000, 3000
        self.assertEqual(float(b["correct_rate"]), 1.0)
        self.assertEqual(float(b["median_rt_ms"]), 1000.0)
        self.assertAlmostEqual(float(b["diff_rate_vs_baseline"]), 1 - 4 / 6, places=3)
        self.assertEqual(float(b["diff_rt_vs_baseline"]), -1000.0)

    def test_no_alert_rt_flag(self):
        s, _ = self.run_it("--rt-include-no-alert")
        self.assertEqual(float(s["voice"]["median_rt_ms"]), 1500.0)           # 500, 1000, 2000, 3000

    def test_ci_brackets_point(self):
        s, _ = self.run_it()
        v = s["voice"]
        self.assertLessEqual(float(v["correct_lo"]), float(v["correct_rate"]))
        self.assertGreaterEqual(float(v["correct_hi"]), float(v["correct_rate"]))

    def test_not_stamped_synthetic(self):
        _, out = self.run_it()
        self.assertNotIn("SYNTHETIC", rd(os.path.join(out, "chart.svg")))

    def test_missing_column_errors(self):
        d = tempfile.mkdtemp()
        with open(os.path.join(d, "x.csv"), "w") as f:
            f.write("participant_code,condition\nP1,voice\n")
        with self.assertRaises(SystemExit):
            analyze.main([d])


class Synthetic(unittest.TestCase):
    def test_example_file_runs_and_is_labelled(self):
        folder = os.path.join(ROOT, "analysis", "example")
        out = tempfile.mkdtemp()
        analyze.main([folder, "--out", out, "--boot", "300"])
        for f in ("summary_by_condition.csv", "summary_by_condition_scenario.csv", "summary_by_condition_language.csv", "answer_counts.csv", "summary.md", "chart.svg"):
            self.assertTrue(os.path.getsize(os.path.join(out, f)) > 0, f)
        svg = rd(os.path.join(out, "chart.svg"), encoding="utf-8")
        ET.fromstring(svg)  # well-formed XML
        self.assertIn("SYNTHETIC", svg)
        self.assertIn("SYNTHETIC DATA", rd(os.path.join(out, "summary.md"), encoding="utf-8"))

    def test_same_seed_same_output(self):
        folder = os.path.join(ROOT, "analysis", "example")
        a, b = tempfile.mkdtemp(), tempfile.mkdtemp()
        analyze.main([folder, "--out", a, "--boot", "200", "--seed", "5"])
        analyze.main([folder, "--out", b, "--boot", "200", "--seed", "5"])
        self.assertEqual(rd(os.path.join(a, "summary.md")), rd(os.path.join(b, "summary.md")))

    def test_example_csv_matches_generator_and_is_marked(self):
        tmp = os.path.join(tempfile.mkdtemp(), "x.csv")
        synth.main(tmp)
        self.assertEqual(rd(tmp, newline=""), rd(os.path.join(ROOT, "analysis", "example", "SYNTHETIC_example.csv"), newline=""))
        with open(tmp, newline="") as f:
            rows = list(csv.DictReader(f))
        self.assertTrue(all(r["data_label"] == "synthetic" and r["participant_code"].startswith("SYN") for r in rows))


class Columns(unittest.TestCase):
    def test_columns_match_the_browser_harness(self):
        js = rd(os.path.join(ROOT, "alert_core.js"), encoding="utf-8")
        block = re.search(r"CSV_COLUMNS = \[(.*?)\];", js, re.S).group(1)
        cols = re.findall(r"'([a-z0-9_]+)'", block)
        self.assertEqual(cols, synth.COLUMNS)
        for c in analyze.REQUIRED:
            self.assertIn(c, cols)


if __name__ == "__main__":
    unittest.main(verbosity=2)

"""Scenario grid + sensitivity runner -> results/*.csv.  SIMULATED, UNVALIDATED, ASSUMED PARAMETERS.

usage: python -m corridor.experiments main [--seeds 20] [--network synthetic] [--procs 4]
       python -m corridor.experiments sensitivity [--seeds 10]
Resumable: rows already in the CSV (same key) are skipped.
"""
import argparse, csv, itertools, os
from multiprocessing import Pool
from . import params as P

RES = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "results")
HEADER = [f"# {P.BANNER}",
          "# Synthetic or OSM-derived corridor, assumed traffic mix/demand/response rates. NOT measured, NOT Hyderabad data.",
          "# Do not cite these numbers as real-world results."]
KEY = ["scenario", "network", "seed", "demand_level", "two_wheeler_share", "response_rate", "preemption",
       "early_green", "reaction_delay", "stay_if_gridlock", "slow_factor"]


def mix_with_two_wheeler(s):
    base = P.Mix()
    rest = base.auto + base.car + base.bus
    k = (1 - s) / rest
    return P.Mix(two_wheeler=s, auto=base.auto * k, car=base.car * k, bus=base.bus * k)


def make_job(name, network, seed, level, r=0.0, pre=False, tw=None, early=False, delay=2.0, stay=True, window=None, slow=0.5):
    return dict(name=name, network=network, seed=seed, level=level, r=r, pre=pre,
                tw=tw if tw is not None else P.Mix().two_wheeler, early=early, delay=delay, stay=stay, window=window, slow=slow)


def _exec(j):
    from .runner import run_one
    run = P.Run(seed=j["seed"])
    if j["window"]:
        run.window = j["window"]
    res = run_one(j["name"], network=j["network"],
                  alert=P.Alert(response_rate=j["r"], reaction_delay=j["delay"], stay_if_gridlock=j["stay"], slow_factor=j["slow"], slow_floor=(2.0 if j["slow"] < 1 else 99)),
                  preempt=P.Preempt(enabled=j["pre"], early_green=j["early"]),
                  traffic=P.Traffic(level=j["level"], mix=mix_with_two_wheeler(j["tw"])), run=run)
    res["stay_if_gridlock"] = j["stay"]
    return res


def _key(row):
    return tuple(str(row[k]) for k in KEY)


def run_jobs(jobs, out, procs):
    os.makedirs(RES, exist_ok=True)
    done, rows = set(), []
    if os.path.exists(out):
        with open(out) as f:
            rows = list(csv.DictReader(l for l in f if not l.startswith("#")))
        done = {_key(r) for r in rows}
    todo = [j for j in jobs if (j["name"], j["network"], str(j["seed"]), j["level"], str(j["tw"]), str(j["r"]),
                                str(j["pre"]), str(j["early"]), str(j["delay"]), str(j["stay"]), str(float(j["slow"]))) not in done]
    print(f"{len(jobs)} jobs, {len(todo)} to run -> {out}", flush=True)
    new = not os.path.exists(out)
    with open(out, "a", newline="") as f, Pool(procs) as pool:
        w = None
        if new:
            f.write("\n".join(HEADER) + "\n")
        for i, res in enumerate(pool.imap_unordered(_exec, todo), 1):
            if w is None:
                cols = list(res)
                if new:
                    w = csv.DictWriter(f, cols); w.writeheader()
                else:
                    w = csv.DictWriter(f, list(rows[0]) if rows else cols, extrasaction="ignore")
            w.writerow(res); f.flush()
            if i % 10 == 0:
                print(f"  {i}/{len(todo)}", flush=True)


def main_grid(network, seeds):
    jobs = []
    for level, seed in itertools.product(["low", "medium", "high"], range(1, seeds + 1)):
        jobs.append(make_job("no_alert", network, seed, level))
        for r in (0.1, 0.3, 0.5, 0.7):
            jobs.append(make_job(f"alert_r{int(r*100)}", network, seed, level, r=r))
        jobs.append(make_job("preempt_only", network, seed, level, pre=True))
        for r in (0.1, 0.3, 0.5, 0.7):
            jobs.append(make_job(f"alert_r{int(r*100)}+preempt", network, seed, level, r=r, pre=True))
    return jobs


def sensitivity_grid(network, seeds, level="medium"):
    jobs = []
    for seed in range(1, seeds + 1):
        for tw, r in itertools.product((0.2, 0.4, 0.55, 0.7, 0.85), (0.0, 0.1, 0.3, 0.5, 0.7, 0.9)):
            jobs.append(make_job("sens_r_x_tw", network, seed, level, r=r, tw=tw))
        for d in (1.0, 2.0, 4.0):
            jobs.append(make_job("sens_delay", network, seed, level, r=0.5, delay=d))
        jobs.append(make_job("sens_shift_only_no_slowing", network, seed, level, r=0.5, slow=1.0))
        jobs.append(make_job("sens_no_gridlock_rule", network, seed, level, r=0.5, stay=False))
        jobs.append(make_job("sens_early_green", network, seed, level, pre=True, early=True))
    return jobs


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("what", choices=["main", "sensitivity"])
    ap.add_argument("--seeds", type=int, default=None)
    ap.add_argument("--network", default="synthetic")
    ap.add_argument("--procs", type=int, default=4)
    a = ap.parse_args()
    if a.what == "main":
        run_jobs(main_grid(a.network, a.seeds or 20), os.path.join(RES, f"main_grid_{a.network}.csv"), a.procs)
    else:
        run_jobs(sensitivity_grid(a.network, a.seeds or 10), os.path.join(RES, f"sensitivity_{a.network}.csv"), a.procs)

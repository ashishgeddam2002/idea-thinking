"""Figures + summary tables from results/*.csv, with bootstrap 95% CIs over seeds.
Every figure carries the banner in its title area and footer. SIMULATED, UNVALIDATED, ASSUMED PARAMETERS.
usage: python plot_results.py [--network synthetic]
"""
import argparse, os
import numpy as np, pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

BANNER = "SIMULATED, UNVALIDATED, ASSUMED PARAMETERS"
ROOT = os.path.dirname(os.path.abspath(__file__))
RES, FIG = os.path.join(ROOT, "results"), os.path.join(ROOT, "figures")
OI = ["#0072B2", "#E69F00", "#009E73", "#CC79A7", "#56B4E9", "#D55E00"]   # Okabe-Ito, colour-blind safe
ORDER = ["no_alert", "alert_r10", "alert_r30", "alert_r50", "alert_r70", "preempt_only",
         "alert_r10+preempt", "alert_r30+preempt", "alert_r50+preempt", "alert_r70+preempt"]
LEVELS = ["low", "medium", "high"]
rng = np.random.default_rng(0)


def boot_ci(x, n=2000):
    x = np.asarray(x, float); x = x[~np.isnan(x)]
    if len(x) < 2:
        return (np.nan, np.nan)
    m = rng.choice(x, (n, len(x))).mean(1)
    return tuple(np.percentile(m, [2.5, 97.5]))


def load(name):
    p = os.path.join(RES, name)
    return pd.read_csv(p, comment="#") if os.path.exists(p) else None


def finish(fig, title, path, note=""):
    fig.suptitle(f"{title}\n[{BANNER}]", fontsize=11, color="#8a1c1c", fontweight="bold")
    fig.text(0.5, 0.005, f"{BANNER}. Not measured. Not Hyderabad data. {note}", ha="center", fontsize=7.5, color="#8a1c1c")
    fig.tight_layout(rect=(0, 0.03, 1, 0.92))
    fig.savefig(path, dpi=160, metadata={"Title": BANNER, "Description": BANNER})
    plt.close(fig)


def summary(df, col, by):
    rows = []
    for k, g in df.groupby(by):
        lo, hi = boot_ci(g[col])
        rows.append(dict(zip(by, k if isinstance(k, tuple) else (k,)), mean=g[col].mean(), ci_lo=lo, ci_hi=hi, n=len(g)))
    return pd.DataFrame(rows)


def write_csv(df, path):
    with open(path, "w") as f:
        f.write(f"# {BANNER}\n# Bootstrap 95% CI over seeds. Not measured. Not Hyderabad data.\n")
        df.to_csv(f, index=False)


def paired(df, col, base="no_alert"):
    """per-seed difference vs the no_alert run on the same seed and demand (paired design)."""
    b = df[df.scenario == base].set_index(["seed", "demand_level"])[col]
    d = df[df.scenario != base].copy()
    d["delta"] = [r[col] - b.get((r.seed, r.demand_level), np.nan) for _, r in d.iterrows()]
    return d


def main_figs(net):
    df = load(f"main_grid_{net}.csv")
    if df is None:
        return
    os.makedirs(FIG, exist_ok=True)
    sc = [s for s in ORDER if s in set(df.scenario)]
    metrics = [("amb_travel_time_s", "Ambulance travel time (s)", "fig1_amb_travel_time"),
               ("amb_time_below_10kmh_s", "Ambulance time below 10 km/h (s)", "fig2_amb_time_below_10kmh"),
               ("others_mean_speed_mps", "Other vehicles: mean speed (m/s)", "fig3_others_mean_speed"),
               ("others_mean_timeloss_s", "Other vehicles: mean time loss (s)", "fig4_others_time_loss")]
    for col, lab, fn in metrics:
        fig, axs = plt.subplots(1, 3, figsize=(15, 5), sharey=False)
        for ax, lvl in zip(axs, LEVELS):
            g = df[df.demand_level == lvl]
            for i, s in enumerate(sc):
                x = g[g.scenario == s][col]
                if x.empty:
                    continue
                lo, hi = boot_ci(x)
                kind = 0 if s == "no_alert" else (1 if "+" in s else (2 if s == "preempt_only" else 3))
                ax.errorbar(i, x.mean(), yerr=[[x.mean() - lo], [hi - x.mean()]], fmt="o", ms=6, capsize=3, color=OI[[0, 1, 2, 4][kind]])
            ax.set_xticks(range(len(sc))); ax.set_xticklabels(sc, rotation=60, ha="right", fontsize=8)
            ax.set_title(f"demand: {lvl} (assumed)"); ax.set_ylabel(lab); ax.grid(alpha=0.25)
            n = g.seed.nunique()
            ax.text(0.02, 0.97, f"n={n} seeds/scenario\nmean, bootstrap 95% CI", transform=ax.transAxes, va="top", fontsize=8)
        finish(fig, f"{lab} by scenario, {net} corridor", f"{FIG}/{fn}_{net}.png",
               "Colour: blue=no alert, green=alert only, amber=alert+preemption, sky=preemption only.")
    # paired differences vs no_alert for ambulance travel time
    d = paired(df, "amb_travel_time_s")
    fig, axs = plt.subplots(1, 3, figsize=(15, 5), sharey=False)
    for ax, lvl in zip(axs, LEVELS):
        g = d[d.demand_level == lvl]
        for i, s in enumerate([x for x in sc if x != "no_alert"]):
            x = g[g.scenario == s].delta
            lo, hi = boot_ci(x)
            ax.errorbar(i, x.mean(), yerr=[[x.mean() - lo], [hi - x.mean()]], fmt="o", capsize=3, color=OI[1] if "+" in s else OI[2])
        ax.axhline(0, color="k", lw=0.8)
        names = [x for x in sc if x != "no_alert"]
        ax.set_xticks(range(len(names))); ax.set_xticklabels(names, rotation=60, ha="right", fontsize=8)
        ax.set_title(f"demand: {lvl} (assumed)"); ax.set_ylabel("travel time minus no_alert, same seed (s)\nnegative = faster"); ax.grid(alpha=0.25)
    finish(fig, f"Paired change in ambulance travel time vs no alert, {net} corridor", f"{FIG}/fig5_paired_delta_{net}.png")
    # tables
    t = summary(df, "amb_travel_time_s", ["demand_level", "scenario"])
    for col in ["amb_time_below_10kmh_s", "amb_stops", "others_mean_speed_mps", "others_mean_timeloss_s", "collisions", "teleports"]:
        t = t.merge(df.groupby(["demand_level", "scenario"])[col].mean().rename(f"mean_{col}").reset_index(), on=["demand_level", "scenario"])
    t["censored_runs"] = [int(df[(df.demand_level == a) & (df.scenario == b)].amb_censored.sum()) for a, b in zip(t.demand_level, t.scenario)]
    t = t.rename(columns={"mean": "amb_travel_time_mean_s", "ci_lo": "amb_tt_ci_lo", "ci_hi": "amb_tt_ci_hi"})
    write_csv(t.round(3), f"{RES}/summary_table_{net}.csv")


def sens_figs(net):
    df = load(f"sensitivity_{net}.csv")
    if df is None:
        return
    g = df[df.scenario == "sens_r_x_tw"]
    if not g.empty:
        base = g[g.response_rate == 0].set_index(["seed", "two_wheeler_share"]).amb_travel_time_s
        g = g.copy()
        g["delta"] = [r.amb_travel_time_s - base.get((r.seed, r.two_wheeler_share), np.nan) for r in g.itertuples()]
        fig, axs = plt.subplots(1, 2, figsize=(13, 5))
        for i, tw in enumerate(sorted(g.two_wheeler_share.unique())):
            s = summary(g[g.two_wheeler_share == tw], "amb_travel_time_s", ["response_rate"])
            axs[0].errorbar(s.response_rate * 100 + i * 0.8, s["mean"], yerr=[s["mean"] - s.ci_lo, s.ci_hi - s["mean"]], marker="o", capsize=2,
                            color=OI[i % 6], label=f"two-wheelers {int(tw*100)}%")
            s = summary(g[g.two_wheeler_share == tw], "delta", ["response_rate"])
            axs[1].errorbar(s.response_rate * 100 + i * 0.8, s["mean"], yerr=[s["mean"] - s.ci_lo, s["mean"] - s.ci_lo], marker="o", capsize=2, color=OI[i % 6])
        axs[0].set_ylabel("Ambulance travel time (s)"); axs[1].set_ylabel("Change vs r=0, same seed (s)"); axs[1].axhline(0, color="k", lw=.8)
        for ax in axs:
            ax.set_xlabel("response rate r (%) (assumed)"); ax.grid(alpha=.25)
        axs[0].legend(fontsize=8)
        finish(fig, f"Sensitivity: response rate x two-wheeler share (medium demand), {net} corridor", f"{FIG}/fig6_sens_r_x_tw_{net}.png",
               "mean, bootstrap 95% CI over seeds; x offsets only avoid overlap.")
    o = df[df.scenario.str.startswith("sens_") & (df.scenario != "sens_r_x_tw")]
    base = df[(df.scenario == "sens_r_x_tw") & (df.response_rate == 0.5) & (df.two_wheeler_share == 0.55)]
    rows = []
    for name, x in list(o.groupby(["scenario", "reaction_delay"])) + [(("sens_r50_default (delay 2.0, slow 0.5, gridlock rule on)", 2.0), base)]:
        lo, hi = boot_ci(x.amb_travel_time_s)
        rows.append(dict(variant=f"{name[0]} (reaction delay {name[1]})", mean_amb_tt_s=x.amb_travel_time_s.mean(), ci_lo=lo, ci_hi=hi, n=len(x),
                         mean_time_below_10kmh=x.amb_time_below_10kmh_s.mean()))
    write_csv(pd.DataFrame(rows).round(2), f"{RES}/sensitivity_variants_{net}.csv")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--network", default="synthetic")
    a = ap.parse_args()
    main_figs(a.network); sens_figs(a.network)

"""Smoke test: one short scenario end to end (SUMO + TraCI + controller). SIMULATED, UNVALIDATED, ASSUMED PARAMETERS."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from corridor import params as P, runner


def test_short_scenario_runs_and_alert_fires():
    run = P.Run(seed=1, warmup=150.0, window=300.0)
    res = runner.run_one("smoke", alert=P.Alert(response_rate=1.0), preempt=P.Preempt(enabled=True),
                         traffic=P.Traffic(level="low"), run=run)
    print("\nSMOKE RESULT (" + P.BANNER + "):", {k: res[k] for k in
          ("amb_travel_time_s", "amb_censored", "amb_time_below_10kmh_s", "alerted", "responded", "lateral_moves", "others_arrived")})
    assert res["banner"] == P.BANNER
    assert res["amb_censored"] == 0 and 100 < res["amb_travel_time_s"] < 300
    assert res["alerted"] > 0 and res["responded"] == res["alerted"]      # r=1 => everyone alerted responds


def test_no_alert_has_no_responses():
    res = runner.run_one("smoke0", traffic=P.Traffic(level="low"), run=P.Run(seed=1, warmup=150.0, window=300.0))
    assert res["alerted"] == 0 and res["lateral_moves"] == 0


def test_csv_header_banner():
    from corridor import experiments
    assert experiments.HEADER[0] == "# " + P.BANNER

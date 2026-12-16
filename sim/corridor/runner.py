"""Run ONE scenario end to end and return a metrics dict. SIMULATED, UNVALIDATED, ASSUMED PARAMETERS."""
import copy, json, os, tempfile, xml.etree.ElementTree as ET
from dataclasses import asdict
from . import params as P, demand
from .sumo_env import binary

NET_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "network")
LOW_SPEED = 10 / 3.6      # 10 km/h in m/s


def run_one(scenario, network="synthetic", alert=None, preempt=None, traffic=None, run=None, workdir=None):
    """scenario: free-text label. Returns dict of metrics."""
    import traci
    from .controller import Controller
    alert, preempt = alert or P.Alert(), preempt or P.Preempt()
    traffic, run = traffic or P.Traffic(), run or P.Run()
    cj_path = os.path.join(NET_DIR, f"{network}.corridor.json")
    own = workdir is None
    wd = tempfile.mkdtemp(prefix="sumorun_") if own else workdir
    os.makedirs(wd, exist_ok=True)
    t_end = run.warmup + run.window
    # demand depends only on (seed, level, mix) so scenarios are PAIRED on the same arrivals
    info = demand.build(cj_path, os.path.join(wd, "routes.rou.xml"), traffic, run, run.seed, t_end)
    tripinfo = os.path.join(wd, "tripinfo.xml")
    cmd = [binary("sumo"), "-n", info["net"], "-r", os.path.join(wd, "routes.rou.xml"),
           "--step-length", str(run.step), "--lateral-resolution", str(run.lateral_resolution),
           "--seed", str(run.seed), "--tripinfo-output", tripinfo,
           "--no-step-log", "true", "--no-warnings", "true", "--time-to-teleport", "120",
           "--collision.action", "warn", "--end", str(t_end + 5)]
    traci.start(cmd)
    ctl = Controller(alert, preempt, run.seed)
    amb_t0 = amb_t1 = None
    below = 0.0
    stops = 0
    was_moving = False
    other_speed_sum = other_n = 0
    t = 0.0
    coll = tele = 0
    try:
        while t < t_end:
            traci.simulationStep()
            t = traci.simulation.getTime()
            coll += traci.simulation.getCollidingVehiclesNumber()
            tele += traci.simulation.getStartingTeleportNumber()
            ids = traci.vehicle.getIDList()
            if "AMB" in ids:
                if amb_t0 is None:
                    amb_t0 = t
                v = traci.vehicle.getSpeed("AMB")
                if v < LOW_SPEED:
                    below += run.step
                if v < 0.1 and was_moving:
                    stops += 1          # a stop = speed falls to ~0 after having moved at >= 1 m/s
                    was_moving = False
                elif v >= 1.0:
                    was_moving = True
                ctl.step(t)
            elif amb_t0 is not None and amb_t1 is None:
                amb_t1 = t
            if amb_t0 is not None and amb_t1 is None:
                sp = [traci.vehicle.getSpeed(i) for i in ids if i != "AMB"]
                other_speed_sum += sum(sp)
                other_n += len(sp)
            if amb_t1 is not None and t > amb_t1 + 60:
                break
    finally:
        traci.close()
    censored = amb_t1 is None
    amb_tt = (t_end - amb_t0) if censored else (amb_t1 - amb_t0)
    # tripinfo of other vehicles that finished during the ambulance run window
    n_arr, loss, wait = 0, 0.0, 0.0
    if os.path.exists(tripinfo):
        for ti in ET.parse(tripinfo).getroot().iter("tripinfo"):
            if ti.get("id") == "AMB":
                continue
            if amb_t0 is not None and float(ti.get("arrival")) >= amb_t0 and float(ti.get("arrival")) <= (amb_t1 or t_end):
                n_arr += 1
                loss += float(ti.get("timeLoss"))
                wait += float(ti.get("waitingTime"))
    res = {
        "scenario": scenario, "network": network, "banner": P.BANNER,
        "seed": run.seed, "demand_level": traffic.level,
        "two_wheeler_share": traffic.mix.two_wheeler,
        "response_rate": alert.response_rate, "preemption": preempt.enabled, "early_green": preempt.early_green,
        "reaction_delay": alert.reaction_delay,
        "amb_travel_time_s": round(amb_tt, 2), "amb_censored": int(censored),
        "amb_time_below_10kmh_s": round(below, 2), "amb_stops": stops,
        "others_mean_speed_mps": round(other_speed_sum / other_n, 3) if other_n else float("nan"),
        "others_arrived": n_arr,
        "others_mean_timeloss_s": round(loss / n_arr, 2) if n_arr else float("nan"),
        "others_mean_wait_s": round(wait / n_arr, 2) if n_arr else float("nan"),
        "alerted": ctl.stats["alerted"], "responded": ctl.stats["responded"],
        "blocked_gridlock": ctl.stats["blocked_gridlock"], "lateral_moves": ctl.stats["moved"],
        "n_background": info["n_veh"], "collisions": coll, "teleports": tele,
        "slow_factor": alert.slow_factor,
    }
    return res

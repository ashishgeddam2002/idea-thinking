"""TraCI controller: alert-response model + signal preemption. SIMULATED, UNVALIDATED, ASSUMED PARAMETERS.

Alert model (docs/alert_message_spec.md cases 3, 4):
  * For vehicles AHEAD of the ambulance on its route, TTA = gap / max(ambulance speed, v_pred_floor).
  * The first time a vehicle's TTA is inside [tta_min, tta_max] it is 'alerted' once (one alert per driver).
  * With probability r it responds after reaction_delay: shift left (use any free space to the left) and cap speed.
  * Gridlock rule (spec case 4): if the vehicle has been below 5 km/h for 10 s it stays put -> no effect.
  * The sim decides whether the lateral shift physically succeeds (SUMO sublane safety checks). If there is no
    room, the vehicle only slows; this is the 'no space to move' case.
Signal preemption: within `horizon` seconds of the next stop line, hold the ambulance's green (extension);
  optionally call green (early_green).
"""
import random
try:
    import traci
    import traci.constants as tc
except ImportError:  # pragma: no cover
    traci = None


class Controller:
    def __init__(self, alert, preempt, seed):
        self.a, self.p = alert, preempt
        self.rng = random.Random(10_000 + seed)       # independent of SUMO's own RNG
        self.seen = {}        # vid -> decision ('resp' | 'ignore')
        self.pending = []     # [t_act, vid]
        self.active = {}      # vid -> (t_start, orig_maxspeed)
        self.low_since = {}   # vid -> time speed first dropped under gridlock speed
        self.held = set()     # tls ids currently held by preemption
        self.stats = {"alerted": 0, "responded": 0, "blocked_gridlock": 0, "moved": 0}
        self._lens = {}

    # --- helpers -----------------------------------------------------------------------------------------
    def _elen(self, e):
        if e not in self._lens:
            self._lens[e] = traci.lane.getLength(e + "_0")
        return self._lens[e]

    def step(self, t, amb="AMB"):
        if amb not in traci.vehicle.getIDList():
            return
        if self.a.response_rate > 0:
            self._alerts(t, amb)
        if self.p.enabled:
            self._preempt(amb)

    # --- alert model -------------------------------------------------------------------------------------
    def _alerts(self, t, amb):
        route = traci.vehicle.getRoute(amb)
        idx = traci.vehicle.getRouteIndex(amb)
        a_speed = traci.vehicle.getSpeed(amb)
        v_pred = max(a_speed, self.a.v_pred_floor)
        max_gap = self.a.tta_max * v_pred
        pos_amb = traci.vehicle.getLanePosition(amb)
        road = traci.vehicle.getRoadID(amb)
        if road.startswith(":"):
            return
        dist0 = -pos_amb          # distance from ambulance to start of route[idx]
        cum = dist0
        for k in range(idx, len(route)):
            e = route[k]
            if cum > max_gap:
                break
            for vid in traci.edge.getLastStepVehicleIDs(e):
                if vid == amb:
                    continue
                gap = cum + traci.vehicle.getLanePosition(vid)
                if k == idx and gap <= 0:
                    continue
                if gap < 0:
                    continue
                spd = traci.vehicle.getSpeed(vid)
                if spd < self.a.gridlock_speed:
                    self.low_since.setdefault(vid, t)
                else:
                    self.low_since.pop(vid, None)
                tta = gap / v_pred
                if vid not in self.seen and self.a.tta_min <= tta <= self.a.tta_max:
                    self.stats["alerted"] += 1
                    if self.rng.random() < self.a.response_rate:
                        self.seen[vid] = "resp"
                        self.pending.append([t + self.a.reaction_delay, vid])
                    else:
                        self.seen[vid] = "ignore"
            cum += self._elen(e)
        self._act(t, amb, route, idx)

    def _act(self, t, amb, route, idx):
        ids = set(traci.vehicle.getIDList())
        still = []
        for t_act, vid in self.pending:
            if vid not in ids:
                continue
            if t >= t_act and vid not in self.active:
                self.stats["responded"] += 1
                if self.a.stay_if_gridlock and vid in self.low_since and t - self.low_since[vid] >= self.a.gridlock_window:
                    self.stats["blocked_gridlock"] += 1          # spec case 4: 'stay where you are'
                    continue
                self.active[vid] = (t, traci.vehicle.getMaxSpeed(vid))
                v = traci.vehicle.getSpeed(vid)
                traci.vehicle.setMaxSpeed(vid, max(self.a.slow_floor, self.a.slow_factor * v))
            else:
                still.append([t_act, vid])
        self.pending = [p for p in still if p[1] not in self.active]
        # maintain active yielders: shift left, release when ambulance has passed or on timeout
        a_edge = traci.vehicle.getRoadID(amb)
        a_pos = traci.vehicle.getLanePosition(amb)
        for vid in list(self.active):
            t0, vmax = self.active[vid]
            if vid not in ids:
                del self.active[vid]
                continue
            passed = self._passed(vid, amb, route, idx, a_edge, a_pos)
            if passed or t - t0 > self.a.hold_max:
                traci.vehicle.setMaxSpeed(vid, vmax)
                del self.active[vid]
                continue
            self._shift_left(vid)

    def _passed(self, vid, amb, route, idx, a_edge, a_pos):
        r = traci.vehicle.getRoadID(vid)
        if r == a_edge:
            return traci.vehicle.getLanePosition(vid) < a_pos
        if r in route:
            return route.index(r) < idx
        return True      # left the corridor

    def _shift_left(self, vid):
        lane = traci.vehicle.getLaneIndex(vid)
        edge = traci.vehicle.getRoadID(vid)
        n = traci.edge.getLaneNumber(edge)
        w = traci.lane.getWidth(f"{edge}_{lane}")
        vw = traci.vehicle.getWidth(vid)
        lat = traci.vehicle.getLateralLanePosition(vid)          # + = left of lane centre
        room = (n - 1 - lane) * w + (w / 2 - vw / 2 - self.a.lateral_margin) - lat
        if room > 0.05:
            d = min(room, 1.5 * 0.5)       # <= maxSpeedLat * step
            traci.vehicle.changeSublane(vid, d)
            self.stats["moved"] += 1

    # --- preemption --------------------------------------------------------------------------------------
    def _preempt(self, amb):
        want = set()
        for tls, link, dist, _state in traci.vehicle.getNextTLS(amb):
            v = max(traci.vehicle.getSpeed(amb), self.p.v_floor)
            if dist / v > self.p.horizon:
                break
            want.add(tls)
            st = traci.trafficlight.getRedYellowGreenState(tls)
            if st[link] in "Gg":
                traci.trafficlight.setPhaseDuration(tls, self.p.hold_step)   # extend: re-arm the green
            elif self.p.early_green and st[link] == "r" and "y" not in st.lower():
                prog = traci.trafficlight.getAllProgramLogics(tls)[0]
                cur = traci.trafficlight.getPhase(tls)
                traci.trafficlight.setPhase(tls, (cur + 1) % len(prog.phases))
            break      # only the next signal
        for tls in list(self.held):
            if tls not in want:
                traci.trafficlight.setPhaseDuration(tls, 1.0)
                self.held.discard(tls)
        self.held |= want

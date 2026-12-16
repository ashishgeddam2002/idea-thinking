"""Generate SUMO vType + route files for a corridor (synthetic or OSM). SIMULATED, UNVALIDATED, ASSUMED PARAMETERS.

Sublane model: each vType has an explicit width, so two-wheelers (0.8 m) can filter laterally in a 3.2 m lane.
vType numbers (sizes, accel, lc*) are ASSUMED textbook-ish values, not calibrated to Indian traffic.
"""
import json, os, random
import sumolib

VTYPES = {
 # id: (vClass, length, width, minGap, accel, decel, maxSpeed, extra attrs)
 "two_wheeler": ('motorcycle', 2.0, 0.8, 0.4, 3.0, 4.5, 16.7, 'lcSublane="2.0" lcPushy="0.6" lcAssertive="2.0" sigma="0.6" maxSpeedLat="1.5" latAlignment="arbitrary" minGapLat="0.12"'),
 "auto":        ('passenger',   2.6, 1.4, 0.8, 2.0, 4.0, 13.9, 'lcSublane="1.0" sigma="0.5" maxSpeedLat="1.0" latAlignment="center" minGapLat="0.2"'),
 "car":         ('passenger',   4.5, 1.8, 1.0, 2.6, 4.5, 16.7, 'lcSublane="1.0" sigma="0.5" maxSpeedLat="1.0" latAlignment="center" minGapLat="0.25"'),
 "bus":         ('bus',        12.0, 2.5, 1.5, 1.2, 4.0, 11.1, 'lcSublane="0.5" sigma="0.5" maxSpeedLat="0.6" latAlignment="center" minGapLat="0.3"'),
}


def vtype_xml(amb_speed_factor):
    out = ['<routes xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">']
    for k, (vc, l, w, mg, a, d, mx, extra) in VTYPES.items():
        out.append(f'<vType id="{k}" vClass="{vc}" length="{l}" width="{w}" minGap="{mg}" accel="{a}" decel="{d}" '
                   f'maxSpeed="{mx}" {extra}/>')
    # Ambulance: SUMO's built-in 'bluelight' device is NOT used: the yielding response is modelled explicitly
    # in corridor/controller.py so that response rate r is a controlled parameter.
    out.append(f'<vType id="ambulance" vClass="emergency" length="6.0" width="2.0" minGap="1.0" accel="3.0" decel="5.0" '
               f'maxSpeed="30" speedFactor="{amb_speed_factor}" lcSublane="3.0" lcAssertive="3.0" lcSpeedGain="3.0" '
               f'sigma="0.1" maxSpeedLat="1.5" latAlignment="arbitrary" minGapLat="0.15"/>')
    return out


def _poisson(rng, rate_per_s, t_end):
    t, ts = 0.0, []
    while True:
        t += rng.expovariate(rate_per_s)
        if t >= t_end:
            return ts
        ts.append(t)


def build(cj_path, out_path, traffic, run, seed_demand, t_end):
    """Write routes file. Returns dict with ambulance route edges and corridor edges."""
    here = os.path.dirname(cj_path)
    cj = json.load(open(cj_path))
    net = sumolib.net.readNet(os.path.join(here, cj["net"]))
    edges = cj["edges"]
    rng = random.Random(seed_demand)
    shares = traffic.mix.normalised()
    types, weights = list(shares), list(shares.values())
    main_rate = traffic.main_veh_per_h[traffic.level] / 3600.0
    veh = []  # (depart, xml)

    def add(t, route, tag):
        vt = rng.choices(types, weights)[0]
        veh.append((t, f'<vehicle id="{tag}{len(veh)}" type="{vt}" depart="{t:.2f}" departLane="random" '
                       f'departPosLat="random" departSpeed="max"><route edges="{" ".join(route)}"/></vehicle>'))

    if cj.get("synthetic", True) and "cross_in" in cj:
        # main flow: through (default) or turn off at a junction
        junc = cj["junctions"]
        for t in _poisson(rng, main_rate, t_end):
            if rng.random() < traffic.turnoff_share * len(junc):
                k = rng.randrange(len(junc))
                j = junc[k]
                route = edges[:k + 1] + [rng.choice(cj["cross_out"][j])]
            else:
                route = edges
            add(t, route, "m")
        # cross traffic through each junction (crosses the corridor), ASSUMED ratio of main flow
        for j in junc:
            for cin in cj["cross_in"][j]:
                outs = [o for o in cj["cross_out"][j] if o.split("_")[1][0] != cin[0]]
                for t in _poisson(rng, main_rate * traffic.cross_ratio, t_end):
                    add(t, [cin, rng.choice(outs)], "x")
    else:
        # OSM corridor: sub-paths of the corridor + crossing trips at signalised nodes (see network/build_osm.py)
        n = len(edges)
        for t in _poisson(rng, main_rate, t_end):
            if rng.random() < 0.5:
                a = 0
            else:
                a = rng.randrange(0, n - 3)
            b = rng.randrange(min(n - 1, a + max(3, n // 5)), n)
            add(t, edges[a:b + 1], "m")
        for r in cj.get("cross_routes", []):
            for t in _poisson(rng, main_rate * traffic.cross_ratio, t_end):
                add(t, r, "x")
    amb = (run.warmup, f'<vehicle id="AMB" type="ambulance" depart="{run.warmup}" departLane="best" departSpeed="max">'
                       f'<route edges="{" ".join(edges)}"/></vehicle>')
    body = sorted(veh + [amb], key=lambda p: p[0])
    xml = vtype_xml(run.amb_speed_factor) + [v for _, v in body] + ['</routes>']
    open(out_path, "w").write("\n".join(xml))
    return {"edges": edges, "net": os.path.join(here, cj["net"]), "n_veh": len(veh)}

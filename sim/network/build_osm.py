"""Build a REAL-GEOMETRY corridor from OpenStreetMap (Gachibowli -> Jubilee Hills, Hyderabad).

Geometry, lane counts (OSM tags/guesses by netconvert) and signal positions come from OSM (c) OpenStreetMap
contributors, ODbL. Signal TIMINGS, speeds, traffic demand are NOT from OSM: netconvert generates static
programs (assumed). Result is still SIMULATED, UNVALIDATED, ASSUMED PARAMETERS.

Needs outbound HTTPS to api.openstreetmap.org (small tiles, 8 requests). In the build session
overpass-api.de, lz4.overpass-api.de and download.geofabrik.de reset the connection; api.openstreetmap.org worked.
usage: python network/build_osm.py [--window-km 5]
"""
import argparse, glob, json, os, subprocess, sys, time, urllib.request
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from corridor.sumo_env import binary
import sumolib

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "osm_raw")
UA = "corridor-sim-research/0.1 (academic simulation, low volume)"
LONS, LATS, D = [78.34, 78.36, 78.38, 78.40], [17.415, 17.435], 0.02
KEEP = "highway.trunk,highway.trunk_link,highway.primary,highway.primary_link,highway.secondary,highway.secondary_link,highway.tertiary,highway.tertiary_link"


def fetch():
    os.makedirs(RAW, exist_ok=True)
    i = 0
    for lon in LONS:
        for lat in LATS:
            f = os.path.join(RAW, f"tile_{i}.osm"); i += 1
            if os.path.exists(f) and os.path.getsize(f) > 1000:
                continue
            url = f"https://api.openstreetmap.org/api/0.6/map?bbox={lon},{lat},{round(lon+D,3)},{round(lat+D,3)}"
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            open(f, "wb").write(urllib.request.urlopen(req, timeout=120).read())
            time.sleep(2)


def build(window_km):
    fetch()
    full = os.path.join(HERE, "osm_full.net.xml")
    subprocess.run([binary("netconvert"), "--osm-files", ",".join(sorted(glob.glob(RAW + "/tile_*.osm"))),
                    "--keep-edges.by-type", KEEP, "--geometry.remove", "--roundabouts.guess", "--junctions.join",
                    "--tls.guess-signals", "--tls.join", "--tls.default-type", "static", "--tls.cycle.time", "90",
                    "--remove-edges.isolated", "--keep-edges.components", "1", "--default.lanewidth", "3.2",
                    "--lefthand", "true", "--no-turnarounds", "true", "--osm.lane-access", "false",
                    "--output.street-names", "true", "-o", full], check=True, capture_output=True)
    n = sumolib.net.readNet(full)

    def near(lat, lon):
        x, y = n.convertLonLat2XY(lon, lat)
        c = sorted(((d, e) for e, d in n.getNeighboringEdges(x, y, r=300) if e.allows("passenger")), key=lambda t: t[0])
        return c[0][1]
    a, b = near(17.4400, 78.3500), near(17.4310, 78.4090)
    path, _ = n.getShortestPath(a, b)
    L = [e.getLength() for e in path]
    istls = [e.getToNode().getType() == "traffic_light" for e in path]
    best = None
    for i in range(len(path)):            # window of >= window_km with most signals
        s, j = 0, i
        while j < len(path) and s < window_km * 1000:
            s += L[j]; j += 1
        if s < window_km * 1000 * 0.9:
            break
        score = sum(istls[i:j])
        if best is None or score > best[0]:
            best = (score, i, j)
    _, i, j = best
    win = path[i:j]
    cross = []
    ids = {e.getID() for e in win}
    for e in win:
        nd = e.getToNode()
        if nd.getType() != "traffic_light":
            continue
        for inc in nd.getIncoming():
            if inc.getID() in ids or not inc.allows("passenger"):
                continue
            for o in inc.getOutgoing():
                if o.getID() not in ids and o.getToNode() != inc.getFromNode():
                    cross.append([inc.getID(), o.getID()]); break
    # keep only the sub-network around the window to keep SUMO small
    keep = set(ids) | {x for r in cross for x in r}
    out_net = os.path.join(HERE, "osm.net.xml")
    subprocess.run([binary("netconvert"), "-s", full, "--keep-edges.explicit", ",".join(sorted(keep)),
                    "--no-turnarounds", "true", "-o", out_net], check=True, capture_output=True)
    cj = {"label": "OSM geometry (Gachibowli to Jubilee Hills area), assumed signals/demand", "net": "osm.net.xml",
          "synthetic": False, "edges": [e.getID() for e in win], "cross_routes": cross,
          "length_m": round(sum(e.getLength() for e in win)),
          "tls_on_window": sum(1 for e in win if e.getToNode().getType() == "traffic_light"),
          "lane_counts": [e.getLaneNumber() for e in win],
          "attribution": "(c) OpenStreetMap contributors, ODbL https://www.openstreetmap.org/copyright"}
    json.dump(cj, open(os.path.join(HERE, "osm.corridor.json"), "w"), indent=1)
    os.remove(full)
    print(cj["label"], cj["length_m"], "m,", cj["tls_on_window"], "signals,", len(cross), "cross routes")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--window-km", type=float, default=5)
    build(ap.parse_args().window_km)

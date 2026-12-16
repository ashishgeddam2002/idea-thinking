"""Build the SYNTHETIC corridor (NOT Hyderabad): 3 km, 3 lanes, 3 signalised junctions with cross streets.

Output: network/synthetic.net.xml and network/synthetic.corridor.json
All geometry, lane counts, limits and signal timings are ASSUMED. SIMULATED, UNVALIDATED, ASSUMED PARAMETERS.
"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from corridor.sumo_env import binary

HERE = os.path.dirname(os.path.abspath(__file__))
JX = [700, 1500, 2300]           # junction x positions (m)
END = 3000
LANES, MAIN_V, CROSS_V, XLEN = 3, 13.89, 11.11, 200


def build():
    nodes = ['<nodes>', '<node id="A" x="0" y="0"/>', f'<node id="B" x="{END}" y="0"/>']
    for i, x in enumerate(JX, 1):
        nodes.append(f'<node id="J{i}" x="{x}" y="0" type="traffic_light"/>')
        nodes.append(f'<node id="N{i}" x="{x}" y="{XLEN}"/>')
        nodes.append(f'<node id="S{i}" x="{x}" y="-{XLEN}"/>')
    nodes.append('</nodes>')
    names = ["A"] + [f"J{i}" for i in range(1, len(JX) + 1)] + ["B"]
    edges = ['<edges>']
    main_ids = []
    for a, b in zip(names[:-1], names[1:]):
        eid = f"{a}_{b}"
        main_ids.append(eid)
        edges.append(f'<edge id="{eid}" from="{a}" to="{b}" numLanes="{LANES}" speed="{MAIN_V}" width="3.2"/>')
    for i in range(1, len(JX) + 1):
        for s in ("N", "S"):
            edges.append(f'<edge id="{s}{i}_J{i}" from="{s}{i}" to="J{i}" numLanes="1" speed="{CROSS_V}" width="3.2"/>')
            edges.append(f'<edge id="J{i}_{s}{i}" from="J{i}" to="{s}{i}" numLanes="1" speed="{CROSS_V}" width="3.2"/>')
    edges.append('</edges>')
    open(f"{HERE}/synthetic.nod.xml", "w").write("\n".join(nodes))
    open(f"{HERE}/synthetic.edg.xml", "w").write("\n".join(edges))
    cmd = [binary("netconvert"), "-n", f"{HERE}/synthetic.nod.xml", "-e", f"{HERE}/synthetic.edg.xml",
           "-o", f"{HERE}/synthetic.net.xml", "--lefthand", "true", "--no-turnarounds", "true",
           "--tls.default-type", "static", "--tls.cycle.time", "80", "--tls.layout", "opposites"]
    subprocess.run(cmd, check=True, capture_output=True)
    cj = {"label": "SYNTHETIC (not Hyderabad)", "net": "synthetic.net.xml", "edges": main_ids,
          "junctions": [f"J{i}" for i in range(1, len(JX) + 1)],
          "cross_in": {f"J{i}": [f"N{i}_J{i}", f"S{i}_J{i}"] for i in range(1, len(JX) + 1)},
          "cross_out": {f"J{i}": [f"J{i}_N{i}", f"J{i}_S{i}"] for i in range(1, len(JX) + 1)},
          "length_m": END}
    json.dump(cj, open(f"{HERE}/synthetic.corridor.json", "w"), indent=1)
    print("built synthetic network:", cj["length_m"], "m,", len(JX), "signalised junctions")


if __name__ == "__main__":
    build()

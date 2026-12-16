#!/usr/bin/env bash
# Prepare and start a LOCAL OSRM on an OpenStreetMap extract (Docker). Never uses the public OSRM demo server.
#   scripts/osrm_setup.sh [extract.osm.pbf]
# Default: download the Telangana extract from the openstreetmap.fr mirror (Geofabrik was blocked in the build environment; if you can
# reach it, use https://download.geofabrik.de/asia/india/telangana-latest.osm.pbf instead), cut a Hyderabad bbox with osmium,
# run osrm-extract / partition / customize (MLD) and start osrm-routed on 127.0.0.1:5000. Then build the way index.
set -euo pipefail
cd "$(dirname "$0")/.."
WORK="${OSM_WORK:-data/generated/osm}"          # git-ignored
IMG="${OSRM_IMAGE:-ghcr.io/project-osrm/osrm-backend:v5.27.1}"
BBOX="${HYD_BBOX:-78.20,17.20,78.70,17.65}"      # lon_min,lat_min,lon_max,lat_max (Hyderabad + ORR + outskirts)
URL="${OSM_URL:-https://download.openstreetmap.fr/extracts/asia/india/telangana.osm.pbf}"
mkdir -p "$WORK"
SRC="${1:-$WORK/telangana.osm.pbf}"
if [ ! -f "$SRC" ]; then echo "downloading $URL"; curl -fL --retry 3 -o "$SRC" "$URL"; fi
command -v osmium >/dev/null || { echo "osmium-tool missing (apt-get install osmium-tool)"; exit 1; }
osmium extract -b "$BBOX" "$SRC" -o "$WORK/hyd.osm.pbf" --overwrite
docker run --rm -v "$PWD/$WORK:/data" "$IMG" osrm-extract -p /opt/car.lua /data/hyd.osm.pbf
docker run --rm -v "$PWD/$WORK:/data" "$IMG" osrm-partition /data/hyd.osrm
docker run --rm -v "$PWD/$WORK:/data" "$IMG" osrm-customize /data/hyd.osrm
STATE="$(curl -fsL "${URL%.osm.pbf}.state.txt" 2>/dev/null | grep -E '^timestamp' | cut -d= -f2 | tr -d '\\' || true)"
node scripts/build_way_index.js "$WORK/hyd.osm.pbf" data/generated/hyd_ways.json.gz "${STATE:-unknown}"
docker rm -f osrm-hyd >/dev/null 2>&1 || true
docker run -d --name osrm-hyd -p 127.0.0.1:5000:5000 -v "$PWD/$WORK:/data" "$IMG" osrm-routed --algorithm mld /data/hyd.osrm
echo "OSRM up on http://127.0.0.1:5000 ; start the backend with:  npm start"

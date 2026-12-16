#!/bin/sh
# Rebuild model.xlsx from build_model.py and recalculate with LibreOffice so cached values are stored.
set -e
cd "$(dirname "$0")/.."
TMP=${TMPDIR:-/tmp}/finmodel; mkdir -p "$TMP"
python3 finance/build_model.py "$TMP/model_raw.xlsx"
soffice --headless --calc --convert-to xlsx --outdir "$TMP/out" "$TMP/model_raw.xlsx" >/dev/null 2>&1
cp "$TMP/out/model_raw.xlsx" finance/model.xlsx

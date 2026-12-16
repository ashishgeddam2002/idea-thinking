#!/usr/bin/env bash
# Full experiment run. Takes about an hour on 4 cores. SIMULATED, UNVALIDATED, ASSUMED PARAMETERS.
set -e
cd "$(dirname "$0")"
python -m corridor.experiments main --seeds ${MAIN_SEEDS:-12}
python -m corridor.experiments sensitivity --seeds ${SENS_SEEDS:-6}
python plot_results.py

#!/usr/bin/env bash
# Runs every test. Needs: node, python3, and (for the browser test) the `playwright` npm package with Chromium.
set -u
cd "$(dirname "$0")/.."
fail=0
echo "== 1. Decision table, wording vs spec, contrast, randomisation (node) =="; node tests/decision_table.test.js || fail=1
echo; echo "== 2. analyze.py and synthetic example (python) =="; python3 -I tests/test_analyze.py 2>&1 | grep -E "\.\.\. |^Ran|^OK|^FAIL" || fail=1; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
echo; echo "== 3. Browser smoke test: full study flow (Playwright, headless Chromium) =="; node tests/smoke.test.js || fail=1
echo; [ $fail = 0 ] && echo "ALL TESTS PASSED" || echo "SOME TESTS FAILED"
exit $fail

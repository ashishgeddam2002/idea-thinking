'use strict';
// Nearest-rank percentile (no interpolation): the smallest value such that at
// least p% of values are <= it. p in (0,100]. Returns null for an empty list.
function percentile(values, p) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * s.length);
  return s[Math.min(s.length, Math.max(1, rank)) - 1];
}

// Median = average of the two middle values for an even count.
function median(values) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

module.exports = { percentile, median };

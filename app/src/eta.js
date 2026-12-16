'use strict';
const { haversineM } = require('./geo');

// ESTIMATE ONLY. Straight-line distance to the destination divided by the
// ambulance's recent average speed. It ignores roads, signals and traffic, so it
// is usually optimistic on distance and wrong when speed changes. Every screen
// that shows it must say so.
const DEFAULTS = {
  windowMs: 30000, // "recent" = last 30 s of fixes
  minSpeedMps: 1.5, // below this the ambulance is treated as not moving: no ETA
  maxSpeedMps: 40, // ~144 km/h; ignore GPS jumps above this
  arrivedM: 75, // within 75 m of the destination = arrived
};

// positions: [{lat, lon, t(ms), speed?(m/s)}] oldest..newest
function recentSpeedMps(positions, now, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const pts = positions.filter((p) => now - p.t <= o.windowMs);
  if (pts.length < 2) return null;
  let dist = 0;
  for (let i = 1; i < pts.length; i++) dist += haversineM(pts[i - 1], pts[i]);
  const dt = (pts[pts.length - 1].t - pts[0].t) / 1000;
  if (dt <= 0) return null;
  return Math.min(dist / dt, o.maxSpeedMps);
}

function estimateEta(positions, dest, now, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const label = 'Estimate only: straight-line distance divided by recent speed.';
  if (!positions.length || !dest) {
    return { distanceM: null, speedMps: null, etaS: null, state: 'no-data', label };
  }
  const last = positions[positions.length - 1];
  const distanceM = haversineM(last, dest);
  if (distanceM <= o.arrivedM) {
    return { distanceM, speedMps: 0, etaS: 0, state: 'arrived', label };
  }
  const speedMps = recentSpeedMps(positions, now, o);
  if (speedMps === null) {
    return { distanceM, speedMps: null, etaS: null, state: 'no-data', label };
  }
  if (speedMps < o.minSpeedMps) {
    return { distanceM, speedMps, etaS: null, state: 'stopped', label };
  }
  return { distanceM, speedMps, etaS: Math.round(distanceM / speedMps), state: 'moving', label };
}

module.exports = { estimateEta, recentSpeedMps, DEFAULTS };

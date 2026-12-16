// Small, dependency-free geometry + geohash helpers. All distances in metres, bearings in degrees (0 = north, clockwise).
const R = 6371008.8; // mean Earth radius (m)
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

export function haversine(a, b) {
  const dLat = rad(b[0] - a[0]);
  const dLon = rad(b[1] - a[1]);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Initial bearing a->b in [0,360). Points are [lat, lon]. */
export function bearing(a, b) {
  const y = Math.sin(rad(b[1] - a[1])) * Math.cos(rad(b[0]));
  const x = Math.cos(rad(a[0])) * Math.sin(rad(b[0])) - Math.sin(rad(a[0])) * Math.cos(rad(b[0])) * Math.cos(rad(b[1] - a[1]));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

/** Smallest absolute angle between two bearings, 0..180. */
export function angleDiff(a, b) {
  const d = Math.abs(((a - b) % 360 + 540) % 360 - 180);
  return d;
}

/** Local equirectangular projection around `origin` (fine for < 10 km). Returns metres [x(east), y(north)]. */
export function toXY(p, origin) {
  return [rad(p[1] - origin[1]) * R * Math.cos(rad(origin[0])), rad(p[0] - origin[0]) * R];
}
export function fromXY(xy, origin) {
  return [origin[0] + deg(xy[1] / R), origin[1] + deg(xy[0] / (R * Math.cos(rad(origin[0]))))];
}

/**
 * Project point p onto segment a-b. Returns { t (0..1), dist (m), point [lat,lon] }.
 */
export function projectOnSegment(p, a, b) {
  const o = a;
  const pa = [0, 0];
  const pb = toXY(b, o);
  const pp = toXY(p, o);
  const len2 = pb[0] * pb[0] + pb[1] * pb[1];
  let t = len2 === 0 ? 0 : (pp[0] * pb[0] + pp[1] * pb[1]) / len2;
  t = Math.max(0, Math.min(1, t));
  const q = [pa[0] + t * pb[0], pa[1] + t * pb[1]];
  const dist = Math.hypot(pp[0] - q[0], pp[1] - q[1]);
  return { t, dist, point: fromXY(q, o) };
}

export function interpolate(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

export function polylineLength(pts) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += haversine(pts[i - 1], pts[i]);
  return s;
}

/** Distance (m) from point to a polyline, plus index of nearest segment and fractional position. */
export function distToPolyline(p, pts) {
  let best = { dist: Infinity, i: -1, t: 0, point: null };
  for (let i = 1; i < pts.length; i++) {
    const r = projectOnSegment(p, pts[i - 1], pts[i]);
    if (r.dist < best.dist) best = { dist: r.dist, i: i - 1, t: r.t, point: r.point };
  }
  return best;
}

// ---- geohash (standard base32 geohash, https://en.wikipedia.org/wiki/Geohash) ----
const B32 = '0123456789bcdefghjkmnpqrstuvwxyz';

export function geohashEncode(lat, lon, precision = 5) {
  let latR = [-90, 90];
  let lonR = [-180, 180];
  let hash = '';
  let bit = 0;
  let ch = 0;
  let even = true;
  while (hash.length < precision) {
    const r = even ? lonR : latR;
    const v = even ? lon : lat;
    const mid = (r[0] + r[1]) / 2;
    if (v >= mid) { ch = (ch << 1) | 1; r[0] = mid; } else { ch = ch << 1; r[1] = mid; }
    even = !even;
    if (++bit === 5) { hash += B32[ch]; bit = 0; ch = 0; }
  }
  return hash;
}

/** Returns { lat:[min,max], lon:[min,max] } for a geohash cell. */
export function geohashBounds(hash) {
  let latR = [-90, 90];
  let lonR = [-180, 180];
  let even = true;
  for (const c of hash) {
    const idx = B32.indexOf(c);
    if (idx < 0) throw new Error(`bad geohash char ${c}`);
    for (let b = 4; b >= 0; b--) {
      const bitv = (idx >> b) & 1;
      const r = even ? lonR : latR;
      const mid = (r[0] + r[1]) / 2;
      if (bitv) r[0] = mid; else r[1] = mid;
      even = !even;
    }
  }
  return { lat: latR, lon: lonR };
}

export function isGeohash(s, precision) {
  return typeof s === 'string' && s.length === precision && [...s].every((c) => B32.includes(c));
}

/** The cell plus its 8 neighbours (what a driver phone subscribes to). */
export function geohashNeighbourhood(hash) {
  const b = geohashBounds(hash);
  const dLat = b.lat[1] - b.lat[0];
  const dLon = b.lon[1] - b.lon[0];
  const cLat = (b.lat[0] + b.lat[1]) / 2;
  const cLon = (b.lon[0] + b.lon[1]) / 2;
  const out = [];
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      const lat = cLat + i * dLat;
      const lon = ((cLon + j * dLon + 540) % 360) - 180;
      if (lat < -90 || lat > 90) continue;
      out.push(geohashEncode(lat, lon, hash.length));
    }
  }
  return [...new Set(out)];
}

/** Distinct geohash cells touched by a list of [lat,lon] points (sampled every <= 200 m so segments cannot skip a cell). */
export function cellsForPoints(points, precision = 5) {
  const cells = new Set();
  for (let i = 0; i < points.length; i++) {
    cells.add(geohashEncode(points[i][0], points[i][1], precision));
    if (i > 0) {
      const d = haversine(points[i - 1], points[i]);
      const n = Math.ceil(d / 200);
      for (let k = 1; k < n; k++) {
        const q = interpolate(points[i - 1], points[i], k / n);
        cells.add(geohashEncode(q[0], q[1], precision));
      }
    }
  }
  return [...cells];
}

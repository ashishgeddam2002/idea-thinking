'use strict';
const { median, percentile } = require('./stats');

const IST_OFFSET_MS = 330 * 60000; // report days are Indian Standard Time (UTC+5:30), a fixed offset
const dayKey = (ms) => new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 10);

// Group summaries by (day, vehicle) plus an "(all vehicles)" row per day.
// Durations are end minus start of the run on the server clock.
// "Time below 10 km/h" = seconds between consecutive fixes (gap <= 15 s) whose
// speed was under 10 km/h. Percentile = nearest-rank (see stats.js).
function buildReport(summaries, { from, to } = {}) {
  const rows = new Map();
  const add = (day, vehicle, s) => {
    const k = `${day}|${vehicle}`;
    if (!rows.has(k)) rows.set(k, { day, vehicle, d: [], low: 0, tracked: 0, dist: 0 });
    const r = rows.get(k);
    r.d.push(s.durationS);
    r.low += s.lowSpeedS;
    r.tracked += s.trackedS;
    r.dist += s.distanceM;
  };
  for (const s of summaries) {
    const day = dayKey(s.startedAt);
    if (from && day < from) continue;
    if (to && day > to) continue;
    add(day, s.vehicle, s);
    add(day, '(all vehicles)', s);
  }
  return [...rows.values()]
    .map((r) => ({
      day: r.day,
      vehicle: r.vehicle,
      runs: r.d.length,
      medianDurationS: median(r.d),
      p90DurationS: percentile(r.d, 90),
      lowSpeedS: r.low,
      trackedS: r.tracked,
      lowSpeedPct: r.tracked ? Math.round((1000 * r.low) / r.tracked) / 10 : null,
      distanceKm: Math.round(r.dist / 100) / 10,
    }))
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.vehicle.localeCompare(b.vehicle)));
}

const HEAD = ['operator', 'day_ist', 'vehicle', 'runs', 'median_duration_s', 'p90_duration_s',
  'time_below_10kmh_s', 'tracked_s', 'time_below_10kmh_pct', 'distance_km'];

const csvCell = (v) => {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stop spreadsheet formula injection
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function toCsv(rows, operatorLabel) {
  const lines = [HEAD.join(',')];
  for (const r of rows) {
    lines.push([operatorLabel, r.day, r.vehicle, r.runs, r.medianDurationS, r.p90DurationS,
      r.lowSpeedS, r.trackedS, r.lowSpeedPct, r.distanceKm].map(csvCell).join(','));
  }
  return lines.join('\r\n') + '\r\n';
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtS = (s) => (s == null ? '-' : s >= 120 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.round(s)} s`);

// Printable standalone page. Everything dynamic is escaped.
function toHtml(rows, { operatorName, from, to, generatedAt, retentionDays, csvHref }) {
  const body = rows.map((r) => `<tr class="${r.vehicle === '(all vehicles)' ? 'tot' : ''}"><td>${esc(r.day)}</td><td>${esc(r.vehicle)}</td><td>${r.runs}</td><td>${fmtS(r.medianDurationS)}</td><td>${fmtS(r.p90DurationS)}</td><td>${fmtS(r.lowSpeedS)}${r.lowSpeedPct != null ? ` (${r.lowSpeedPct}%)` : ''}</td><td>${r.distanceKm}</td></tr>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Response-time report</title>
<link rel="stylesheet" href="/static/app.css"></head><body class="report"><main>
<h1>Response-time report</h1>
<p>Operator: <strong>${esc(operatorName)}</strong> · Days in IST · ${from || to ? `Range ${esc(from || '…')} to ${esc(to || '…')} · ` : ''}Generated ${esc(generatedAt)}</p>
<table><thead><tr><th>Day</th><th>Vehicle</th><th>Runs</th><th>Median duration</th><th>p90 duration</th><th>Time below 10 km/h</th><th>Distance (km)</th></tr></thead><tbody>${body || '<tr><td colspan="7">No runs in this range.</td></tr>'}</tbody></table>
<h2>How to read this</h2>
<ul><li>Duration = run start (crew taps Start) to run end, on the server clock. It is a whole-run time, not call-to-scene time.</li>
<li>Median and p90 (nearest-rank) are over the runs in that row. With few runs, p90 is just the longest run.</li>
<li>Time below 10 km/h counts only intervals between GPS fixes that are 15 s apart or less; the percentage is of that tracked time.</li>
<li>Only runs tracked with this app are included. Positions are phone GPS and can be wrong near flyovers and tall buildings.</li>
<li>Raw GPS tracks are deleted after ${esc(retentionDays)} days; these aggregates (no coordinates) are kept. No patient or caller data is stored.</li></ul>
<p class="noprint"><a href="${esc(csvHref)}">Download CSV</a> · <button id="print" type="button">Print</button></p>
<script src="/static/print.js"></script></main></body></html>`;
}

module.exports = { buildReport, toCsv, toHtml, dayKey, HEAD };

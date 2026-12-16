'use strict';
const { haversineM } = require('./geo');

const LOW_SPEED_MPS = 10 / 3.6; // 10 km/h
const MAX_GAP_MS = 15000; // gaps longer than this are not counted as "tracked time"

// Aggregate for one finished run. Contains NO coordinates, so it can be kept
// after the raw track is deleted. Vehicle code and times only.
function summarizeRun(run, positions, newId) {
  let lowSpeedMs = 0;
  let trackedMs = 0;
  let distanceM = 0;
  for (let i = 1; i < positions.length; i++) {
    const a = positions[i - 1];
    const b = positions[i];
    const dt = b.t - a.t;
    if (dt <= 0 || dt > MAX_GAP_MS) continue;
    const d = haversineM(a, b);
    distanceM += d;
    const v = Number.isFinite(b.speed) ? b.speed : d / (dt / 1000);
    trackedMs += dt;
    if (v < LOW_SPEED_MPS) lowSpeedMs += dt;
  }
  return {
    id: newId(),
    operatorId: run.operatorId,
    vehicle: run.vehicle,
    startedAt: run.startedAt,
    endedAt: run.endedAt,
    durationS: Math.max(0, Math.round((run.endedAt - run.startedAt) / 1000)),
    lowSpeedS: Math.round(lowSpeedMs / 1000),
    trackedS: Math.round(trackedMs / 1000),
    distanceM: Math.round(distanceM),
    endReason: run.endReason || 'ended',
  };
}

module.exports = { summarizeRun, LOW_SPEED_MPS, MAX_GAP_MS };

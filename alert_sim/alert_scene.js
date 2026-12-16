/* Top-down road scene drawn on a canvas. Shared by the demo and the study. Simulation only: nothing here is measured. */
(function (root) {
  'use strict';
  var S = 4.2; // pixels per metre in the demo
  function laneX(W, i) { var rw = W - 40, lw = rw / 3; return 20 + lw * i + lw / 2; }
  function car(ctx, x, y, col, w, h) { ctx.fillStyle = col; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - w / 2, y - h / 2, w, h, 5); else ctx.rect(x - w / 2, y - h / 2, w, h); ctx.fill(); }
  /* s: { scenario, gap (m behind driver), dx, ax (px), road (px travelled), lightsOn, flash (bool), drivery (0..1 of H, default .72) } */
  function draw(ctx, W, H, s) {
    var DY = H * (s.driverY || 0.72), rw = W - 40, lw = rw / 3, k;
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#161d21'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#2a3238'; ctx.fillRect(20, 0, rw, H);
    ctx.fillStyle = '#3a444b'; ctx.fillRect(14, 0, 6, H); ctx.fillRect(W - 20, 0, 6, H);
    ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = 2; ctx.setLineDash([22, 18]); ctx.lineDashOffset = -((s.road || 0) % 40);
    [1, 2].forEach(function (i) { var x = 20 + lw * i; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }); ctx.setLineDash([]);
    if (s.scenario === 'leftmost') { for (k = 0; k < 4; k++) { var py = (((k * 150 + (s.road || 0)) % (H + 80)) + (H + 80)) % (H + 80) - 40; car(ctx, 10, py, '#55616a', 12, 38); } }
    if (s.scenario === 'gridlock') { [[0, -70], [0, 60], [1, -90], [2, -30], [2, 80], [1, 150], [0, 170], [2, 200]].forEach(function (c) { car(ctx, laneX(W, c[0]), DY + c[1] * (H / 500), '#6b7780', lw * 0.6, 44); }); }
    var gap = s.gap == null ? 9999 : s.gap, ay = DY + gap * S, on = s.lightsOn !== false;
    if (ay > -40 && ay < H + 40) {
      car(ctx, s.ax, ay, '#f4f6f7', lw * 0.64, 56);
      ctx.fillStyle = '#d23a2a'; ctx.fillRect(s.ax - lw * 0.32, ay - 6, lw * 0.64, 8);
      ctx.fillStyle = on && s.flash ? '#ff5a4a' : '#5a6770'; ctx.fillRect(s.ax - 14, ay - 24, 10, 6);
      ctx.fillStyle = on && s.flash ? '#4a8cff' : '#5a6770'; ctx.fillRect(s.ax + 4, ay - 24, 10, 6);
    }
    car(ctx, s.dx, DY, '#e8b84a', lw * 0.6, 46);
    ctx.fillStyle = '#0c1114'; ctx.fillRect(s.dx - lw * 0.2, DY - 14, lw * 0.4, 10);
    var txt = '';
    if (gap > 0 && gap < 9999) {
      txt = 'Ambulance ' + Math.round(gap) + ' m behind' + (on || s.hideSirenState ? '' : ' (siren off)');
      if (ay >= H - 10) { ctx.fillStyle = '#ffb199'; ctx.beginPath(); ctx.moveTo(W / 2 - 10, H - 52); ctx.lineTo(W / 2 + 10, H - 52); ctx.lineTo(W / 2, H - 38); ctx.fill(); }
    }
    return txt;
  }
  root.AlertScene = { draw: draw, laneX: laneX, S: S };
})(this);

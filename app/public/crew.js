(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const SAMPLE_MS = 2500;
  const MAX_AGE_MS = 10000; // positions older than this are dropped, never sent late
  const KEY = 'crewRun';
  let run = null, queue = [], latest = null, lastEnq = 0, watchId = null, timer = null, wakeLock = null;
  let inflight = false, sent = 0, dropped = 0, siren = false, hiddenAt = null, gpsErr = '';

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const save = (v) => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch {} };
  const show = (el, on, text) => { el.hidden = !on; if (text !== undefined) el.textContent = text; };

  if (!window.isSecureContext) show($('insecure'), true);

  fetch('/api/hospitals').then((r) => r.json()).then((hs) => {
    for (const h of hs) { const o = document.createElement('option'); o.value = h.id; o.textContent = h.name; $('dest').appendChild(o); }
  }).catch(() => show($('setupMsg'), true, 'Could not load the destination list. Check the connection.'));

  async function api(path, body, token) {
    const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body || {}) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.message || j.error || r.status); e.status = r.status; e.code = j.error; throw e; }
    return j;
  }

  $('start').addEventListener('click', async () => {
    show($('setupMsg'), false);
    try {
      const j = await api('/api/runs', { operatorCode: $('op').value.trim(), vehicle: $('veh').value.trim(), destinationId: $('dest').value, siren: $('sirenStart').checked });
      run = { runId: j.runId, token: j.token, trackPath: j.trackPath, vehicle: $('veh').value.trim(), dest: $('dest').selectedOptions[0].textContent };
      siren = $('sirenStart').checked;
      save(run);
      $('op').value = '';
      begin();
    } catch (e) { show($('setupMsg'), true, e.message); }
  });

  function begin() {
    show($('setup'), false); show($('active'), true);
    $('aVeh').textContent = run.vehicle; $('aDest').textContent = run.dest;
    paintSiren();
    queue = []; latest = null; lastEnq = 0; sent = 0; dropped = 0;
    if (!('geolocation' in navigator)) { gpsErr = 'This browser has no geolocation.'; }
    else watchId = navigator.geolocation.watchPosition(onFix, onGeoErr, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    timer = setInterval(tick, SAMPLE_MS);
    getWakeLock();
    tick();
  }

  function onFix(p) {
    gpsErr = '';
    latest = { lat: p.coords.latitude, lon: p.coords.longitude, t: p.timestamp, speed: Number.isFinite(p.coords.speed) ? p.coords.speed : undefined, acc: p.coords.accuracy };
  }
  function onGeoErr(e) {
    gpsErr = e.code === 1 ? 'Location permission denied. Allow location for this site and reload.' : e.code === 2 ? 'GPS position unavailable.' : 'GPS timed out.';
  }

  function dropOld() {
    const now = Date.now(), n = queue.length;
    queue = queue.filter((q) => now - q.t <= MAX_AGE_MS);
    dropped += n - queue.length;
  }

  function tick() {
    if (latest && latest.t !== lastEnq) { queue.push({ lat: latest.lat, lon: latest.lon, t: latest.t, speed: latest.speed }); lastEnq = latest.t; }
    flush();
    paint();
  }

  async function flush() {
    if (inflight || !run) return;
    dropOld();
    inflight = true;
    const batch = queue.slice(0, 100);
    try {
      const r = await api(`/api/runs/${run.runId}/positions`, { points: batch, siren, sentAt: Date.now() }, run.token);
      queue.splice(0, batch.length); sent += r.accepted; $('state').textContent = 'Tracking'; $('state').dataset.ok = '1';
    } catch (e) {
      if (e.status === 401 || e.status === 404 || e.status === 409) { finish(e.status === 409 ? 'This run was already ended.' : 'This run is no longer valid. Start a new run.'); }
      else { $('state').textContent = 'OFFLINE — queuing (positions older than 10 s are dropped)'; }
    } finally { inflight = false; }
  }

  function paint() {
    $('nSent').textContent = sent; $('nQueue').textContent = queue.length; $('nDrop').textContent = dropped;
    const age = latest ? Math.round((Date.now() - latest.t) / 1000) : null;
    $('gps').textContent = gpsErr || (latest ? `GPS fix ${age} s old, accuracy ±${Math.round(latest.acc)} m` : 'Waiting for first GPS fix…');
    if (!gpsErr && age !== null && age > 10) $('gps').textContent += ' — GPS signal is old; the dispatcher is not getting live positions';
  }

  function paintSiren() { $('siren').textContent = `Siren / flashers: ${siren ? 'ON' : 'off'}`; }
  $('siren').addEventListener('click', () => { siren = !siren; paintSiren(); flush(); });

  $('end').addEventListener('click', async () => {
    if (!run) return;
    try { const r = await api(`/api/runs/${run.runId}/end`, {}, run.token); finish(`Run ended. The ETA link stays valid until ${new Date(r.trackExpiresAt).toLocaleTimeString()} (30 min).`); }
    catch (e) { finish(e.status === 401 || e.status === 409 ? 'Run already ended.' : `Could not reach the server (${e.message}). Try End run again; the server also ends silent runs after a few minutes.`, e.status ? true : false); }
  });

  function finish(msg, force = true) {
    if (!force) { $('endMsg').textContent = msg; return; }
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    clearInterval(timer); watchId = timer = null;
    if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
    save(null); run = null; queue = [];
    show($('active'), false); show($('setup'), true);
    show($('setupMsg'), true, msg);
  }

  $('copy').addEventListener('click', async () => {
    const url = location.origin + run.trackPath;
    try { await navigator.clipboard.writeText(url); $('endMsg').textContent = 'Link copied.'; } catch { $('endMsg').textContent = url; }
  });

  async function getWakeLock() {
    if (!run) return;
    if (!('wakeLock' in navigator)) { show($('wlMsg'), true, 'This browser cannot keep the screen on. Turn off screen timeout in phone settings, or tracking will stop when the screen sleeps.'); return; }
    try { wakeLock = await navigator.wakeLock.request('screen'); show($('wlMsg'), false); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    catch { show($('wlMsg'), true, 'Could not keep the screen on (battery saver?). Keep touching the screen or change screen timeout.'); }
  }

  document.addEventListener('visibilitychange', () => {
    if (!run) return;
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt) {
      const s = Math.round((Date.now() - hiddenAt) / 1000);
      if (s >= 5) show($('pauseMsg'), true, `Tracking may have been paused for about ${s} s while this page was in the background. Positions for that time were not sent.`);
      hiddenAt = null;
    }
    getWakeLock(); tick();
  });

  const saved = load();
  if (saved && saved.runId) { run = saved; begin(); }
})();

(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const SKEY = 'dispatchKey';
  let key = new URLSearchParams(location.search).get('key');
  try { if (key) sessionStorage.setItem(SKEY, key); else key = sessionStorage.getItem(SKEY); } catch {}
  const runs = new Map(); // id -> view
  const markers = new Map();
  let map = null, tileOk = 0, tileErr = 0, fitted = false;

  if (!key) { $('login').hidden = false; $('go').addEventListener('click', () => { location.search = `?key=${encodeURIComponent($('key').value.trim())}`; }); return; }
  $('board').hidden = false;
  $('repLink').href = `/report?key=${encodeURIComponent(key)}`;

  function initMap() {
    if (typeof L === 'undefined') { note('The map library could not be loaded (offline?). The coordinate list below still works.'); $('map').hidden = true; return; }
    map = L.map('map', { zoomControl: true }).setView([17.4, 78.45], 11); // Hyderabad
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
    tiles.on('tileload', () => { tileOk++; });
    tiles.on('tileerror', () => { tileErr++; if (tileErr >= 3 && !tileOk) note('Map tiles could not be loaded. The coordinate list below is the fallback.'); });
  }
  function note(t) { $('mapNote').hidden = false; $('mapNote').textContent = t; }

  const fmtEta = (v) => {
    const e = v.eta;
    if (v.status !== 'active') return 'run ended';
    if (e.state === 'arrived') return 'arrived (within 75 m)';
    if (e.state === 'moving') return `~${Math.max(1, Math.round(e.etaS / 60))} min, ${(e.distanceM / 1000).toFixed(1)} km straight-line`;
    if (e.state === 'stopped') return `not moving, ${(e.distanceM / 1000).toFixed(1)} km straight-line`;
    return 'waiting for GPS';
  };

  function render() {
    const body = $('rows'); body.textContent = '';
    const list = [...runs.values()].sort((a, b) => a.vehicle.localeCompare(b.vehicle));
    $('empty').hidden = list.length > 0;
    for (const v of list) {
      const tr = document.createElement('tr');
      const cell = (t) => { const td = document.createElement('td'); if (t !== undefined) td.textContent = t; tr.appendChild(td); return td; };
      cell(v.vehicle).classList.add("b");
      const st = cell(''); const c = document.createElement('span'); c.className = 'chip'; c.textContent = 'ON RUN'; st.appendChild(c);
      if (v.siren) { const s = document.createElement('span'); s.className = 'chip siren'; s.textContent = 'SIREN'; st.append(' ', s); }
      cell(v.position && v.position.speedKmh != null ? `${v.position.speedKmh} km/h` : '-');
      const seen = cell(''); seen.dataset.t = v.position ? v.position.t : v.startedAt; seen.className = 'seen';
      cell(`${fmtEta(v)} → ${v.destination.name}`);
      const pos = cell(v.position ? `${v.position.lat.toFixed(5)}, ${v.position.lon.toFixed(5)}` : 'no fix yet'); pos.className = 'mono';
      const act = cell('');
      const b = document.createElement('button'); b.className = 'small secondary'; b.type = 'button'; b.textContent = 'Copy ETA link';
      b.addEventListener('click', async () => { const u = location.origin + v.trackPath; try { await navigator.clipboard.writeText(u); b.textContent = 'Copied'; } catch { b.textContent = u; } });
      act.appendChild(b);
      body.appendChild(tr);
    }
    tick();
    if (map) syncMarkers(list);
  }

  function syncMarkers(list) {
    const ids = new Set(list.map((v) => v.id));
    for (const [id, m] of markers) if (!ids.has(id)) { m.remove(); markers.delete(id); }
    const pts = [];
    for (const v of list) {
      if (!v.position) continue;
      const ll = [v.position.lat, v.position.lon]; pts.push(ll);
      let m = markers.get(v.id);
      if (!m) { m = L.circleMarker(ll, { radius: 9, color: '#fff', weight: 2, fillColor: '#c1121f', fillOpacity: 0.95 }).addTo(map); markers.set(v.id, m); }
      m.setLatLng(ll); m.unbindTooltip(); m.bindTooltip(v.vehicle, { permanent: true, direction: 'top', offset: [0, -8] });
    }
    if (pts.length && !fitted) { map.fitBounds(pts, { maxZoom: 15, padding: [40, 40] }); fitted = true; }
  }

  function tick() {
    for (const td of document.querySelectorAll('td.seen')) {
      const s = Math.max(0, Math.round((Date.now() - Number(td.dataset.t)) / 1000));
      td.textContent = `${s} s ago`;
      td.style.color = s > 15 ? 'var(--bad)' : '';
      if (s > 15 && !td.querySelector('.stale')) { const c = document.createElement('span'); c.className = 'chip stale'; c.textContent = 'STALE'; td.append(' ', c); }
    }
  }
  setInterval(tick, 1000);

  function connect() {
    const es = new EventSource(`/api/dispatch/stream?key=${encodeURIComponent(key)}`);
    es.addEventListener('open', () => { $('conn').textContent = 'live'; });
    es.addEventListener('error', () => { $('conn').textContent = 'reconnecting…'; });
    es.addEventListener('snapshot', (e) => { runs.clear(); for (const v of JSON.parse(e.data)) runs.set(v.id, v); render(); });
    es.addEventListener('update', (e) => { const v = JSON.parse(e.data); runs.set(v.id, v); render(); });
    es.addEventListener('ended', (e) => { runs.delete(JSON.parse(e.data).id); render(); });
  }
  initMap();
  connect();
})();

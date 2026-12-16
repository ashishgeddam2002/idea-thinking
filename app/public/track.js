(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const id = location.pathname.split('/').pop();
  let map = null, mk = null, dmk = null, tileOk = 0, tileErr = 0, view = null, es = null;

  function gone(text) { $('gone').hidden = false; $('gone').textContent = text; $('view').hidden = true; $('status').textContent = 'unavailable'; if (es) es.close(); }

  function initMap(v) {
    if (map) return;
    if (typeof L === 'undefined') { note('Map library not loaded; showing coordinates only.'); $('map').hidden = true; return; }
    map = L.map('map').setView([v.destination.lat, v.destination.lon], 13);
    const t = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
    t.on('tileload', () => { tileOk++; });
    t.on('tileerror', () => { tileErr++; if (tileErr >= 3 && !tileOk) note('Map tiles could not be loaded. Coordinates are shown below.'); });
    dmk = L.circleMarker([v.destination.lat, v.destination.lon], { radius: 8, color: '#fff', weight: 2, fillColor: '#0b5cad', fillOpacity: 1 }).addTo(map).bindTooltip('Destination', { permanent: true, direction: 'top' });
  }
  function note(t) { $('mapNote').hidden = false; $('mapNote').textContent = t; }

  function etaText(v) {
    const e = v.eta;
    if (v.status !== 'active') return 'Run ended';
    if (e.state === 'arrived') return 'Arrived at destination';
    if (e.state === 'moving') { const m = Math.max(1, Math.round(e.etaS / 60)); return `About ${m} min (estimate)`; }
    if (e.state === 'stopped') return 'Not moving right now: no ETA';
    return 'Waiting for the first position…';
  }

  function render(v) {
    view = v;
    $('view').hidden = false; $('gone').hidden = true;
    $('status').textContent = v.status === 'active' ? 'on run' : 'ended';
    $('veh').textContent = v.vehicle; $('dest').textContent = v.destination.name;
    $('eta').textContent = etaText(v);
    const e = v.eta;
    $('detail').textContent = e.distanceM != null ? `Straight-line distance to destination: ${(e.distanceM / 1000).toFixed(1)} km${e.speedKmh != null && v.status === 'active' ? ` · recent speed ${e.speedKmh} km/h` : ''}` : '';
    $('expiry').textContent = v.expiresAt ? `This link expires at ${new Date(v.expiresAt).toLocaleTimeString()}.` : '';
    $('coords').textContent = v.position ? `Last position: ${v.position.lat.toFixed(5)}, ${v.position.lon.toFixed(5)}` : '';
    initMap(v);
    if (map && v.position) {
      const ll = [v.position.lat, v.position.lon];
      if (!mk) { mk = L.circleMarker(ll, { radius: 9, color: '#fff', weight: 2, fillColor: '#c1121f', fillOpacity: 0.95 }).addTo(map); map.fitBounds([ll, [v.destination.lat, v.destination.lon]], { padding: [40, 40], maxZoom: 15 }); }
      else mk.setLatLng(ll);
    }
    age();
  }
  function age() {
    if (!view) return;
    if (view.status !== 'active') { $('age').textContent = ''; return; }
    if (!view.position) { $('age').textContent = ''; return; }
    // server time offset avoids trusting this device's clock
    const now = Date.now() + (view.serverTime - (view.receivedAt || Date.now()));
    const s = Math.max(0, Math.round((now - view.position.t) / 1000));
    $('age').textContent = `Position updated ${s} s ago${s > 30 ? ' (the ambulance phone may have lost signal or the screen locked)' : ''}`;
  }
  setInterval(age, 1000);

  async function start() {
    const r = await fetch(`/api/track/${encodeURIComponent(id)}`);
    if (r.status === 410) return gone('This link has expired (links stop working 30 minutes after the run ends).');
    if (!r.ok) return gone('This link was not found.');
    const v = await r.json(); v.receivedAt = Date.now(); render(v);
    es = new EventSource(`/api/track/${encodeURIComponent(id)}/stream`);
    es.addEventListener('update', (e) => { const n = JSON.parse(e.data); n.receivedAt = Date.now(); render(n); });
    es.addEventListener('expired', () => gone('This link has expired.'));
  }
  start().catch(() => gone('Could not load. Check your connection and reload.'));
})();

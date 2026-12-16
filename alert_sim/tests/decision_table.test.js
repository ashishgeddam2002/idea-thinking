/* Checks the decision table, the wording against the spec, contrast, and randomisation. Run: node tests/decision_table.test.js */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../alert_core.js');

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + (e && e.message || e)); }
}

/* Independent literal copy of the spec's expectations (docs/alert_message_spec.md section 2 and section 8). */
const SPEC = { left_free: 'left', leftmost: 'stay', gridlock: 'stay', no_alert: 'nothing' };

console.log('Decision table');
test('each study scenario maps to the answer the spec requires', () => {
  for (const [id, ans] of Object.entries(SPEC)) assert.equal(C.expectedAnswer(id), ans, id);
  assert.equal(C.SCENARIOS.length, Object.keys(SPEC).length);
});
const base = C.scenario('left_free').input;
const d = (o) => C.decide(Object.assign({}, base, o));
test('case 0: siren off or no emergency run -> no alert', () => {
  assert.equal(d({ sirenOn: false }).caseNo, 0);
  assert.equal(d({ emergencyRun: false }).caseNo, 0);
  assert.equal(d({ sirenOn: false }).voice, null);
});
test('case 1: not ahead of the ambulance, or not same direction -> no alert', () => {
  assert.equal(d({ aheadOfAmbulance: false }).caseNo, 1);
  assert.equal(d({ sameDirection: false }).caseNo, 1);
});
test('case 2: TTA over 60 s -> no alert yet; 60 s exactly alerts', () => {
  assert.equal(d({ ttaSec: 61 }).caseNo, 2);
  assert.equal(d({ ttaSec: 60 }).caseNo, 3);
});
test('case 3: left free, TTA 30-60 s -> move left', () => {
  const r = d({ ttaSec: 45 }); assert.equal(r.caseNo, 3); assert.equal(r.answer, 'left'); assert.equal(r.arrow, 'left');
});
test('case 4: leftmost lane, kerb/parked, bus stop, median, or gridlock -> stay', () => {
  for (const o of [{ leftmostLane: true }, { kerbOrParked: true }, { busStop: true }, { medianOnLeft: true }, { speedKmh: 4, slowForSec: 10 }]) {
    const r = d(o); assert.equal(r.caseNo, 4, JSON.stringify(o)); assert.equal(r.answer, 'stay'); assert.equal(r.arrow, 'stop');
  }
});
test('gridlock needs under 5 km/h for at least 10 s', () => {
  assert.equal(d({ speedKmh: 4, slowForSec: 9 }).caseNo, 3);
  assert.equal(d({ speedKmh: 5, slowForSec: 20 }).caseNo, 3);
});
test('case 5: ambulance under 100 m, driver moving, left free -> move left and stop', () => {
  const r = d({ gapM: 99, speedKmh: 20 }); assert.equal(r.caseNo, 5); assert.equal(r.answer, 'left');
  assert.equal(d({ gapM: 100, speedKmh: 20 }).caseNo, 3);
});
test('case 4 outranks case 5 (table is checked in order)', () => {
  assert.equal(d({ gapM: 50, speedKmh: 20, leftmostLane: true }).caseNo, 4);
});
test('no input combination ever yields a "right" answer or right arrow or the word right', () => {
  const bools = [false, true];
  for (const sirenOn of bools) for (const ahead of bools) for (const leftmost of bools) for (const kerb of bools)
    for (const tta of [10, 45, 90]) for (const gap of [50, 300]) for (const spd of [0, 30]) for (const slow of [0, 12]) {
      const r = d({ sirenOn, aheadOfAmbulance: ahead, leftmostLane: leftmost, kerbOrParked: kerb, ttaSec: tta, gapM: gap, speedKmh: spd, slowForSec: slow });
      assert.ok(['left', 'stay', 'nothing'].includes(r.answer));
      assert.ok(r.arrow !== 'right');
    }
  for (const l of Object.keys(C.STRINGS)) for (const [k, v] of Object.entries(C.STRINGS[l])) assert.ok(!/\bright\b/i.test(v), l + '.' + k);
  assert.ok(!C.ANSWERS.includes('right'));
});
test('every decided case has voice and banner text in every language; banners are at most 5 words', () => {
  for (const sc of C.SCENARIOS) {
    const r = C.decide(sc.input);
    if (r.voice) for (const l of Object.keys(C.STRINGS)) {
      assert.ok(C.STRINGS[l][r.voice], l + ' ' + r.voice);
      const words = C.STRINGS[l][r.banner].split(/\s+/).filter(Boolean).length;
      assert.ok(words <= 5, l + ' ' + r.banner + ' has ' + words + ' words');
    }
  }
});
test('languages are exactly English, Hindi, Telugu (no Urdu)', () => {
  assert.deepEqual(C.LANGS.map(l => l.id), ['en', 'hi', 'te']);
  assert.deepEqual(Object.keys(C.STRINGS), ['en', 'hi', 'te']);
});

console.log('Wording matches docs/alert_message_spec.md section 3');
const spec = fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'alert_message_spec.md'), 'utf8');
function specTable(headerStart) {
  const lines = spec.split('\n'); const rows = {};
  let on = false;
  for (const ln of lines) {
    if (ln.startsWith(headerStart)) { on = true; continue; }
    if (on) {
      if (!ln.startsWith('|')) { if (Object.keys(rows).length) break; else continue; }
      const cells = ln.split('|').slice(1, -1).map(s => s.trim());
      if (/^\d$/.test(cells[0])) rows[cells[0]] = { en: cells[1], te: cells[2], hi: cells[3] };
    }
  }
  return rows;
}
const voiceRows = specTable('| Case | English | Telugu | Hindi | Urdu (later; unreviewed) |');
test('spec voice table parsed (cases 3-6)', () => assert.deepEqual(Object.keys(voiceRows).sort(), ['3', '4', '5', '6']));
test('voice lines equal the spec, for all three languages', () => {
  for (const n of ['3', '4', '5', '6']) for (const l of ['en', 'te', 'hi']) {
    assert.equal(C.STRINGS[l]['c' + n].replace('{d}', '200'), voiceRows[n][l], l + ' case ' + n);
  }
});
// The banner table has the same header; take the second occurrence.
const idx = spec.indexOf('Banner strings');
const specAfter = spec.slice(idx);
const bannerRows = (() => {
  const rows = {}; let on = false;
  for (const ln of specAfter.split('\n')) {
    if (ln.startsWith('| Case |')) { on = true; continue; }
    if (on) { if (!ln.startsWith('|')) { if (Object.keys(rows).length) break; continue; }
      const cells = ln.split('|').slice(1, -1).map(s => s.trim()); if (/^\d$/.test(cells[0])) rows[cells[0]] = { en: cells[1], te: cells[2], hi: cells[3] }; }
  }
  return rows;
})();
test('banner strings equal the spec, for all three languages', () => {
  for (const n of ['3', '4', '5', '6']) for (const l of ['en', 'te', 'hi']) assert.equal(C.STRINGS[l]['b' + n], bannerRows[n][l], l + ' banner ' + n);
});

console.log('Contrast (parsed from alert.css)');
function lum(hex) {
  hex = hex.replace('#', ''); if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
  const v = [0, 2, 4].map(i => parseInt(hex.substr(i, 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const css = fs.readFileSync(path.join(__dirname, '..', 'alert.css'), 'utf8');
function vars(block) { const o = {}; for (const m of block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,6})\b/g)) o[m[1]] = m[2]; return o; }
const lightBlock = css.match(/:root\{([^}]*)\}/)[1];
const darkBlock = css.match(/:root\[data-theme="dark"\]\{([^}]*)\}/)[1];
const light = vars(lightBlock), dark = Object.assign({}, light, vars(darkBlock));
test('banner text pairs reach 7:1 (all four banner kinds)', () => {
  for (const k of ['left', 'stop', 'pass', 'red']) {
    const r = ratio(light['b-' + k + '-bg'], light['b-' + k + '-fg']);
    console.log('       banner ' + k + ': ' + r.toFixed(2) + ':1');
    assert.ok(r >= 7, k + ' ' + r.toFixed(2));
  }
});
test('page text reaches 7:1 in light and dark (fg, muted on bg and panel)', () => {
  for (const [nm, t] of [['light', light], ['dark', dark]]) for (const fg of ['fg', 'muted', 'accent']) for (const bg of ['bg', 'panel']) {
    const r = ratio(t[fg], t[bg]); console.log('       ' + nm + ' ' + fg + ' on ' + bg + ': ' + r.toFixed(2) + ':1');
    assert.ok(r >= 7, nm + ' ' + fg + '/' + bg + ' ' + r.toFixed(2));
  }
});
test('primary button text reaches 7:1 in light and dark', () => {
  for (const [nm, t] of [['light', light], ['dark', dark]]) { const r = ratio(t['btn-bg'], t['btn-fg']); console.log('       ' + nm + ' button: ' + r.toFixed(2) + ':1'); assert.ok(r >= 7, nm + ' ' + r.toFixed(2)); }
});

console.log('Randomisation and CSV');
test('trial plan is deterministic per participant code and covers every cell once per rep', () => {
  const a = C.buildTrialPlan('ABC123', 1, 1500, 3500), b = C.buildTrialPlan('ABC123', 1, 1500, 3500), c = C.buildTrialPlan('XYZ789', 1, 1500, 3500);
  assert.deepEqual(a, b); assert.notDeepEqual(a, c);
  assert.equal(a.length, 16);
  assert.equal(new Set(a.map(t => t.condition + '/' + t.scenario)).size, 16);
  assert.ok(a.every(t => t.foreperiodMs >= 1500 && t.foreperiodMs <= 3500));
  assert.equal(C.buildTrialPlan('ABC123', 2, 100, 200).length, 32);
});
test('CSV quoting', () => {
  const out = C.toCSV([{ participant_code: 'A"B', role: 'x,y', answer: 'left' }], ['participant_code', 'role', 'answer', 'rt_ms']);
  assert.equal(out, 'participant_code,role,answer,rt_ms\r\n"A""B","x,y",left,\r\n');
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

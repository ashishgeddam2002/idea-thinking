/* Shared logic for the alert simulator and the study harness.
   Works in a browser (window.AlertCore) and in Node (require). No dependencies, no network.
   Source of truth for wording and the decision table: ../docs/alert_message_spec.md (sections 2 and 3).
   Telugu and Hindi strings are DRAFTS, not yet reviewed by native speakers. Urdu is deliberately absent. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AlertCore = factory();
})(this, function () {
  'use strict';

  var LANGS = [
    { id: 'en', label: 'English', bcp: 'en-IN', draft: false },
    { id: 'hi', label: 'हिन्दी (Hindi)', bcp: 'hi-IN', draft: true },
    { id: 'te', label: 'తెలుగు (Telugu)', bcp: 'te-IN', draft: true }
  ];

  /* c = spoken line, b = banner (max 5 words). Keys are the case numbers of the spec's decision table. {d} = metres. */
  var STRINGS = {
    en: {
      c3: 'Ambulance behind you, {d} metres. Move left if safe.',
      c4: 'Ambulance behind you. Stay where you are.',
      c5: 'Ambulance close behind. Move left and stop.',
      c6: 'Ambulance has passed.',
      b3: 'AMBULANCE. MOVE LEFT', b4: 'AMBULANCE. STAY PUT', b5: 'MOVE LEFT. STOP', b6: 'PASSED',
      amb: 'AMBULANCE'
    },
    hi: {
      c3: 'एम्बुलेंस आपके पीछे, {d} मीटर। सुरक्षित हो तो बाईं ओर हो जाइए।',
      c4: 'एम्बुलेंस पीछे है। अपनी जगह रुके रहिए।',
      c5: 'एम्बुलेंस बहुत पास है। बाईं ओर होकर रुकिए।',
      c6: 'एम्बुलेंस निकल गई।',
      b3: 'एम्बुलेंस। बाएँ', b4: 'एम्बुलेंस। रुकिए', b5: 'बाएँ। रुकिए', b6: 'निकल गई',
      amb: 'एम्बुलेंस'
    },
    te: {
      c3: 'అంబులెన్స్ మీ వెనుక, {d} మీటర్లు. వీలైతే ఎడమవైపుకు వెళ్లండి.',
      c4: 'అంబులెన్స్ మీ వెనుక ఉంది. ఉన్న చోటే ఉండండి.',
      c5: 'అంబులెన్స్ దగ్గరగా ఉంది. ఎడమకు వెళ్లి ఆగండి.',
      c6: 'అంబులెన్స్ వెళ్లిపోయింది.',
      b3: 'అంబులెన్స్. ఎడమకు', b4: 'అంబులెన్స్. ఆగండి', b5: 'ఎడమకు. ఆగండి', b6: 'వెళ్లింది',
      amb: 'అంబులెన్స్'
    }
  };

  /* Study interface strings. "left" and "stay" reuse spec phrases (spec section 3). "nothing" and the question
     texts are NOT in the spec: they were drafted for this harness and are unreviewed in Hindi and Telugu. */
  var UI = {
    en: { left: 'LEFT', stay: 'STAY', nothing: 'NOTHING', qAction: 'What would you do?', qClear: 'How clear was it what to do?', clearLo: 'Not clear', clearHi: 'Very clear', timeLeft: 'Time left' },
    hi: { left: 'बाएँ', stay: 'अपनी जगह रुके रहिए', nothing: 'कुछ नहीं', qAction: 'आप क्या करेंगे?', qClear: 'क्या करना है, यह कितना साफ़ था?', clearLo: 'साफ़ नहीं', clearHi: 'बहुत साफ़', timeLeft: 'बचा समय' },
    te: { left: 'ఎడమకు', stay: 'ఉన్న చోటే ఉండండి', nothing: 'ఏమీ చేయకండి', qAction: 'మీరు ఏమి చేస్తారు?', qClear: 'ఏమి చేయాలో ఎంత స్పష్టంగా ఉంది?', clearLo: 'స్పష్టంగా లేదు', clearHi: 'చాలా స్పష్టంగా', timeLeft: 'మిగిలిన సమయం' }
  };

  var ANSWERS = ['left', 'stay', 'nothing'];

  /* Decision table, spec section 2 ("checked in order").
     in: { emergencyRun, sirenOn, aheadOfAmbulance, sameDirection, ttaSec, gapM, speedKmh, slowForSec,
           leftmostLane, kerbOrParked, busStop, medianOnLeft }
     out: { caseNo, answer: 'left'|'stay'|'nothing', voice: 'c3'|..|null, banner: 'b3'|..|null, arrow: 'left'|'stop'|null }
     Assumptions where the table is silent (flagged for review, not spec text):
       - TTA under 30 s with the ambulance 100 m or more behind and left free: treated as case 3.
       - Ambulance under 100 m behind, left free, but driver not moving (under 5 km/h for under 10 s): treated as case 3.
     Case 6 (passed) and case 7 (contra-flow, no alert in pilot) are not decided here. */
  function decide(s) {
    function out(n, answer, v, b, a) { return { caseNo: n, answer: answer, voice: v, banner: b, arrow: a }; }
    if (!s.emergencyRun || !s.sirenOn) return out(0, 'nothing', null, null, null);
    if (!s.aheadOfAmbulance || !s.sameDirection) return out(1, 'nothing', null, null, null);
    if (s.ttaSec > 60) return out(2, 'nothing', null, null, null);
    var gridlock = s.speedKmh < 5 && s.slowForSec >= 10;
    var leftBlocked = !!(s.leftmostLane || s.kerbOrParked || s.busStop || s.medianOnLeft || gridlock);
    if (leftBlocked) return out(4, 'stay', 'c4', 'b4', 'stop');
    if (s.gapM < 100 && s.speedKmh >= 5) return out(5, 'left', 'c5', 'b5', 'left');
    return out(3, 'left', 'c3', 'b3', 'left');
  }

  var BASE = { emergencyRun: true, sirenOn: true, aheadOfAmbulance: true, sameDirection: true, ttaSec: 45, gapM: 630, speedKmh: 30, slowForSec: 0,
               leftmostLane: false, kerbOrParked: false, busStop: false, medianOnLeft: false };
  function mk(over) { var o = {}, k; for (k in BASE) o[k] = BASE[k]; for (k in over) o[k] = over[k]; return o; }

  /* The four study/demo scenarios. Keys: id, label, input (for decide()), scene (drawing hints). */
  var SCENARIOS = [
    { id: 'left_free', label: 'Left lane is free',          input: mk({}) },
    { id: 'leftmost',  label: 'Already in the leftmost lane', input: mk({ leftmostLane: true, kerbOrParked: true }) },
    { id: 'gridlock',  label: 'Gridlock (cars all around)',  input: mk({ speedKmh: 2, slowForSec: 20, ttaSec: 36, gapM: 290 }) },
    { id: 'no_alert',  label: 'Siren off (not an emergency run)', input: mk({ sirenOn: false }) }
  ];
  function scenario(id) { for (var i = 0; i < SCENARIOS.length; i++) if (SCENARIOS[i].id === id) return SCENARIOS[i]; return null; }
  function expectedAnswer(id) { return decide(scenario(id).input).answer; }

  var CONDITIONS = [
    { id: 'voice',  label: 'Voice only' },
    { id: 'banner', label: 'Voice + arrow banner' },
    { id: 'map',    label: 'Voice + map with side band' },
    { id: 'red',    label: 'Voice + full-red screen (negative control)' }
  ];

  /* ---------- seeded randomisation (so a participant code reproduces the trial order) ---------- */
  function hashString(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rnd) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  /* All condition x scenario cells, repeated `reps` times, shuffled. Each trial gets a foreperiod in [fpMin, fpMax] ms. */
  function buildTrialPlan(seedStr, reps, fpMin, fpMax) {
    var rnd = mulberry32(hashString(String(seedStr)));
    var cells = [];
    for (var r = 0; r < reps; r++) CONDITIONS.forEach(function (c) { SCENARIOS.forEach(function (s) { cells.push({ condition: c.id, scenario: s.id }); }); });
    return shuffle(cells, rnd).map(function (c) {
      c.foreperiodMs = Math.round(fpMin + rnd() * (fpMax - fpMin));
      return c;
    });
  }

  /* ---------- CSV ---------- */
  var CSV_COLUMNS = ['data_label', 'app_version', 'participant_code', 'language', 'role', 'trial_index', 'practice', 'condition', 'scenario',
    'expected_answer', 'answer', 'correct', 'timeout', 'rt_ms', 'rt_after_speech_ms', 'early_presses', 'input_type', 'voice_mode',
    'speech_start_ms', 'speech_end_ms', 'foreperiod_ms', 'clarity_1to5', 'tlx_mental_1to7', 'tlx_effort_1to7', 'tlx_frustration_1to7',
    'viewport_w', 'viewport_h'];
  function csvCell(v) {
    if (v === null || v === undefined) return '';
    var s = String(v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCSV(rows, cols) {
    cols = cols || CSV_COLUMNS;
    var lines = [cols.join(',')];
    rows.forEach(function (r) { lines.push(cols.map(function (c) { return csvCell(r[c]); }).join(',')); });
    return lines.join('\r\n') + '\r\n';
  }

  return { LANGS: LANGS, STRINGS: STRINGS, UI: UI, ANSWERS: ANSWERS, decide: decide, SCENARIOS: SCENARIOS, scenario: scenario,
    expectedAnswer: expectedAnswer, CONDITIONS: CONDITIONS, hashString: hashString, mulberry32: mulberry32, shuffle: shuffle,
    buildTrialPlan: buildTrialPlan, CSV_COLUMNS: CSV_COLUMNS, toCSV: toCSV, VERSION: '0.1.0' };
});

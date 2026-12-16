/* Study harness. All data stays in this page's memory (plus a sessionStorage copy) until the participant downloads it.
   No network calls, no analytics. See README.md for the protocol and limits. */
(function () {
'use strict';
var C = AlertCore, A = AlertAudio;
function $(i) { return document.getElementById(i); }
var qs = new URLSearchParams(location.search);
function intParam(name, def, lo, hi) { var v = parseInt(qs.get(name), 10); return isNaN(v) ? def : Math.max(lo, Math.min(hi, v)); }
var fpPair = (qs.get('fp') || '1500,3500').split(',').map(function (x) { return parseInt(x, 10); });
var P = { reps: intParam('reps', 1, 1, 3), n: intParam('n', 0, 0, 96), timeoutMs: intParam('timeout', 10000, 2000, 60000),
          fpMin: isNaN(fpPair[0]) ? 1500 : Math.max(0, fpPair[0]), fpMax: isNaN(fpPair[1]) ? 3500 : Math.max(0, fpPair[1]) };
if (P.fpMax < P.fpMin) P.fpMax = P.fpMin;
var STORE = 'alert_sim_study_v1';
var PRACTICE = { condition: 'banner', scenario: 'left_free', foreperiodMs: 2000 };

var S = { lang: 'en', consentLang: 'en', code: '', role: 'not_given', plan: [], idx: 0, rows: [], tlx: null, startedAt: null, voiceFound: false, soundHeard: null, downloaded: false };
var T = null; // current trial

/* ---------- screens ---------- */
var SCREENS = ['consent', 'language', 'code', 'instr', 'trial', 'tlx', 'done', 'declined'];
function show(name) {
  SCREENS.forEach(function (s) { $('sc-' + s).hidden = s !== name; });
  document.body.classList.toggle('in-trial', name === 'trial');
  var h = $('sc-' + name).querySelector('h2'); if (h) h.focus({ preventScroll: false });
  $('status').textContent = h ? h.textContent : '';
  window.scrollTo(0, 0);
}
function langObj(id) { return C.LANGS.filter(function (l) { return l.id === id; })[0]; }

/* ---------- consent (PLACEHOLDER) ---------- */
var CONSENT_PLACEHOLDER = {
  en: '[ethics-approved text goes here] (English)',
  hi: '[ethics-approved text goes here] (Hindi: translation to be supplied with the approved text)',
  te: '[ethics-approved text goes here] (Telugu: translation to be supplied with the approved text)'
};
function renderConsentLang() {
  $('cText').textContent = CONSENT_PLACEHOLDER[S.consentLang]; $('cText').lang = S.consentLang;
  Array.prototype.forEach.call($('cLang').querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.l === S.consentLang)); });
}
C.LANGS.forEach(function (l) {
  var b = document.createElement('button'); b.type = 'button'; b.dataset.l = l.id; b.textContent = l.label; b.setAttribute('aria-pressed', 'false');
  b.addEventListener('click', function () { S.consentLang = l.id; renderConsentLang(); });
  $('cLang').appendChild(b);
});
renderConsentLang();
function consentGate() { $('btnConsent').disabled = !($('ck18').checked && $('ckAgree').checked); }
$('ck18').addEventListener('change', consentGate); $('ckAgree').addEventListener('change', consentGate);
$('btnConsent').addEventListener('click', function () { S.lang = S.consentLang; $('langRadios').querySelector('input[value="' + S.lang + '"]').checked = true; langChanged(); show('language'); });
$('btnDecline').addEventListener('click', function () { show('declined'); });

/* ---------- language + sound check ---------- */
C.LANGS.forEach(function (l) {
  var lab = document.createElement('label'), r = document.createElement('input'); r.type = 'radio'; r.name = 'lang'; r.value = l.id; r.checked = l.id === 'en';
  lab.appendChild(r); lab.appendChild(document.createTextNode(' ' + l.label + (l.draft ? ' (draft wording)' : '')));
  r.addEventListener('change', langChanged); $('langRadios').appendChild(lab);
});
function langChanged() {
  var r = $('langRadios').querySelector('input:checked'); S.lang = r.value;
  $('langDraft').hidden = !langObj(S.lang).draft; $('heardBox').hidden = true; $('heardNo').hidden = true; S.soundHeard = null; $('voiceInfo').textContent = '';
  A.hasVoice(langObj(S.lang).bcp).then(function (ok) { S.voiceFound = ok; });
}
$('btnSound').addEventListener('click', function () {
  var L = langObj(S.lang);
  A.hasVoice(L.bcp).then(function (ok) {
    S.voiceFound = ok;
    A.sirenStart(0.05); setTimeout(A.sirenStop, 1800);
    if (ok) { setTimeout(function () { A.speak(C.STRINGS[S.lang].c6, L.bcp); }, 500); $('voiceInfo').textContent = 'A voice for ' + L.label + ' was found on this device. You should hear the sentence "' + C.STRINGS[S.lang].c6 + '"'; }
    else $('voiceInfo').textContent = 'No voice for ' + L.label + ' was found on this device. The messages will be shown as text instead (marked "caption" in your data).';
    $('heardBox').hidden = !ok; if (!ok) { S.soundHeard = false; }
  });
});
Array.prototype.forEach.call(document.querySelectorAll('input[name="heard"]'), function (r) {
  r.addEventListener('change', function () { S.soundHeard = r.value === 'yes'; $('heardNo').hidden = S.soundHeard; });
});
$('btnLang').addEventListener('click', function () {
  S.code = makeCode(); $('codeShow').textContent = S.code; show('code');
});

/* ---------- code + role ---------- */
function makeCode() {
  var al = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', out = '', i, a;
  try { a = new Uint32Array(6); crypto.getRandomValues(a); for (i = 0; i < 6; i++) out += al[a[i] % al.length]; }
  catch (e) { for (i = 0; i < 6; i++) out += al[Math.floor(Math.random() * al.length)]; }
  return out;
}
$('btnCode').addEventListener('click', function () {
  S.role = document.querySelector('input[name="role"]:checked').value;
  var full = C.buildTrialPlan(S.code + '|' + P.reps, P.reps, P.fpMin, P.fpMax);
  S.plan = P.n ? full.slice(0, P.n) : full; S.startedAt = new Date().toISOString();
  $('nTrials').textContent = S.plan.length; save(); show('instr');
});

/* ---------- answers UI ---------- */
var ICO = {
  left: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M26 16H6M14 8l-8 8 8 8"/></svg>',
  stay: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M11 3h10l8 8v10l-8 8H11l-8-8V11z"/><path d="M9 16h14"/></svg>',
  nothing: '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12"/><path d="M10 10l12 12M22 10L10 22"/></svg>'
};
function buildAnswers() {
  var U = C.UI[S.lang], box = $('answers'); box.innerHTML = '';
  C.ANSWERS.forEach(function (a, i) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'ans'; b.dataset.a = a; b.setAttribute('aria-disabled', 'true');
    b.innerHTML = ICO[a] + '<span></span>' + (S.lang !== 'en' ? '<small></small>' : '');
    b.querySelector('span').textContent = U[a]; if (S.lang !== 'en') b.querySelector('small').textContent = C.UI.en[a];
    b.setAttribute('aria-keyshortcuts', ['L', 'S', 'N'][i]);
    b.addEventListener('pointerdown', function (e) { respond(a, e, e.pointerType || 'mouse'); });
    b.addEventListener('click', function (e) { if (e.detail === 0) respond(a, e, 'key'); });
    box.appendChild(b);
  });
  $('qAction').textContent = U.qAction; $('timeLbl').textContent = U.timeLeft;
  $('qAction').lang = S.lang;
}
function buildRatings() {
  var U = C.UI[S.lang], box = $('ratings'); box.innerHTML = '';
  for (var n = 1; n <= 5; n++) (function (n) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'ans'; b.textContent = String(n); b.setAttribute('aria-label', n + ' of 5');
    b.addEventListener('click', function () { rate(n); }); box.appendChild(b);
  })(n);
  $('qClear').textContent = U.qClear; $('qClear').lang = S.lang;
  $('clearLo').textContent = '1 = ' + U.clearLo; $('clearHi').textContent = '5 = ' + U.clearHi;
}

/* ---------- trial flow ---------- */
function trialTotal() { return S.plan.length; }
function setPanel(name) { ['tReady', 'tRun', 'tFeedback', 'tRate'].forEach(function (p) { $(p).hidden = p !== name; }); $('trialTitle').classList.toggle('sr', name === 'tRun'); }
$('btnPractice').addEventListener('click', function () { openTrial(PRACTICE, true); });
$('btnRepeat').addEventListener('click', function () { openTrial(PRACTICE, true); });
$('btnMain').addEventListener('click', function () { S.idx = 0; nextMain(); });
function nextMain() {
  if (S.idx >= trialTotal()) { buildTlx(); show('tlx'); return; }
  openTrial(S.plan[S.idx], false);
}
function openTrial(def, practice) {
  T = { def: def, practice: practice, state: 'ready', early: 0 };
  show('trial'); setPanel('tReady');
  $('trialTitle').textContent = practice ? 'Practice trial' : 'Trial ' + (S.idx + 1);
  $('trialProg').textContent = practice ? 'Practice (feedback is shown)' : 'Trial ' + (S.idx + 1) + ' of ' + trialTotal();
  $('readyText').textContent = practice ? 'This is a practice. Press Start when you are ready. Keep your sound on.' : 'Press Start when you are ready.';
  $('btnStart').focus();
}
function roundD(g) { return Math.max(50, Math.round(g / 50) * 50); }
$('btnStart').addEventListener('click', function () {
  var def = T.def, sc = C.scenario(def.scenario), alertOn = C.decide(sc.input).caseNo >= 3;
  T.state = 'waiting'; T.sc = sc; T.dec = C.decide(sc.input); T.dist = roundD(sc.input.gapM);
  setPanel('tRun'); buildAnswers();
  $('voiceText').hidden = true; $('waitLbl').textContent = 'Get ready…';
  var timer = $('timer'); timer.classList.remove('run'); var bar = timer.querySelector('i'); bar.style.transition = 'none'; bar.style.width = '100%';
  // road card + phone panel
  var cv = $('roadCv'), r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  var lane = sc.id === 'leftmost' ? 0 : 1;
  var scene = { scenario: sc.id, gap: T.dist, dx: AlertScene.laneX(r.width, lane), ax: AlertScene.laneX(r.width, 1), road: 0, lightsOn: sc.id !== 'no_alert', flash: true, hideSirenState: true, driverY: 0.6 };
  var txt = AlertScene.draw(ctx, r.width, r.height, scene); $('roadCap').textContent = txt;
  var mode = { voice: 'voice', banner: 'banner', map: 'map', red: 'red' }[def.condition];
  T.view = AlertView.create($('phoneScr'), { mode: mode, idleText: mode === 'voice' ? 'Voice only: nothing is shown on the screen.' : 'Screen waiting. No alert.' });
  if (mode === 'map') T.view.draw(scene);
  if (alertOn) A.sirenStart(0.04);
  T.timerId = setTimeout(function () { onset(alertOn); }, def.foreperiodMs);
});
function onset(alertOn) {
  if (!T || T.state !== 'waiting') return;
  var def = T.def, d = T.dec;
  if (alertOn) T.view.show(d.voice.replace('c', ''), S.lang, T.dist);
  requestAnimationFrame(function () {
    if (!T || T.state !== 'waiting') return;
    T.onset = performance.now(); T.state = 'open';
    var text = alertOn ? C.STRINGS[S.lang][d.voice].replace('{d}', String(T.dist)) : null;
    T.voiceMode = !alertOn ? 'none' : (S.voiceFound && S.soundHeard !== false ? 'speech' : 'caption'); // caption = text shown because no voice was found or heard
    if (text && T.voiceMode === 'speech') {
      var ok = A.speak(text, langObj(S.lang).bcp, { onstart: function (t) { if (T) T.sStart = t; }, onend: function (t) { if (T) T.sEnd = t; } });
      if (!ok) T.voiceMode = 'caption';
    }
    if (text && T.voiceMode === 'caption') { $('voiceText').textContent = text; $('voiceText').lang = S.lang; $('voiceText').hidden = false; }
    Array.prototype.forEach.call($('answers').children, function (b) { b.setAttribute('aria-disabled', 'false'); });
    $('waitLbl').textContent = '';
    var bar = $('timer').querySelector('i'); void bar.offsetWidth; bar.style.transition = 'width ' + P.timeoutMs + 'ms linear'; $('timer').classList.add('run'); bar.style.width = '0%';
    T.toId = setTimeout(function () { respond('timeout', null, ''); }, P.timeoutMs);
  });
}
function respond(ans, ev, inputType) {
  if (!T) return;
  if (T.state === 'waiting') { T.early++; return; }
  if (T.state !== 'open') return;
  T.state = 'answered';
  var now = performance.now(), rt = null;
  if (ans !== 'timeout') { var ts = ev && ev.timeStamp > 0 ? ev.timeStamp : now; rt = ts - T.onset; if (rt < 0 || rt > P.timeoutMs + 1000) rt = now - T.onset; }
  clearTimeout(T.toId); clearTimeout(T.timerId); A.sirenStop(); A.stopSpeech();
  var exp = T.dec.answer, row = {
    data_label: 'collected_by_harness', app_version: C.VERSION, participant_code: S.code, language: S.lang, role: S.role,
    trial_index: T.practice ? 0 : S.idx + 1, practice: T.practice ? 1 : 0, condition: T.def.condition, scenario: T.def.scenario,
    expected_answer: exp, answer: ans, correct: ans === exp ? 1 : 0, timeout: ans === 'timeout' ? 1 : 0,
    rt_ms: rt === null ? '' : Math.round(rt), early_presses: T.early, input_type: inputType, voice_mode: T.voiceMode, foreperiod_ms: T.def.foreperiodMs,
    speech_start_ms: T.sStart ? Math.round(T.sStart - T.onset) : '', speech_end_ms: T.sEnd ? Math.round(T.sEnd - T.onset) : '',
    clarity_1to5: '', viewport_w: window.innerWidth, viewport_h: window.innerHeight
  };
  row.rt_after_speech_ms = (rt !== null && row.speech_end_ms !== '') ? Math.round(rt) - row.speech_end_ms : '';
  T.row = row; S.rows.push(row); save();
  if (T.practice) {
    var fb = ans === exp ? 'Correct.' : (ans === 'timeout' ? 'Time ran out.' : 'Not quite.');
    var what = { left: 'The message said to move left (if safe).', stay: 'The message said to stay where you are.', nothing: 'There was no alert, so nothing to do.' }[exp];
    $('fbText').textContent = fb + ' ' + what; setPanel('tFeedback'); $('btnMain').focus();
  } else {
    buildRatings(); setPanel('tRate'); T.rateFrom = performance.now(); $('ratings').firstChild.focus({ preventScroll: true });
  }
}
function rate(n) {
  if (!T || !T.row || T.row.clarity_1to5 !== '' || performance.now() - T.rateFrom < 400) return;
  T.row.clarity_1to5 = n; save(); S.idx++; T = null; nextMain();
}
document.addEventListener('keydown', function (e) {
  if (e.ctrlKey || e.metaKey || e.altKey || !T || $('sc-trial').hidden) return;
  var k = e.key.toLowerCase(), m = { l: 'left', '1': 'left', s: 'stay', '2': 'stay', n: 'nothing', '3': 'nothing' };
  if (!$('tRun').hidden) { if (m[k]) { e.preventDefault(); respond(m[k], e, 'key'); } }
  else if (!$('tRate').hidden && /^[1-5]$/.test(k)) { e.preventDefault(); rate(parseInt(k, 10)); }
});

/* ---------- workload (3 items) ---------- */
var TLX = [
  { id: 'tlx_mental_1to7', q: 'How mentally demanding was it to decide what to do?' },
  { id: 'tlx_effort_1to7', q: 'How hard did you have to work to answer correctly?' },
  { id: 'tlx_frustration_1to7', q: 'How frustrated, stressed or annoyed did you feel?' }
];
function buildTlx() {
  var box = $('tlxBox'); box.innerHTML = ''; S.tlx = {};
  TLX.forEach(function (it) {
    var fs = document.createElement('fieldset'); fs.style.cssText = 'border:0;padding:0;margin:0 0 16px';
    var lg = document.createElement('legend'); lg.textContent = it.q; lg.style.fontWeight = '700'; fs.appendChild(lg);
    var sc = document.createElement('div'); sc.className = 'scale';
    for (var n = 1; n <= 7; n++) (function (n) {
      var lab = document.createElement('label'), r = document.createElement('input'); r.type = 'radio'; r.name = it.id; r.value = n;
      r.addEventListener('change', function () { S.tlx[it.id] = n; $('btnTlx').disabled = !TLX.every(function (x) { return S.tlx[x.id]; }); });
      lab.appendChild(r); lab.appendChild(document.createTextNode(String(n))); sc.appendChild(lab);
    })(n);
    fs.appendChild(sc); box.appendChild(fs);
  });
  $('btnTlx').disabled = true;
}
$('btnTlx').addEventListener('click', function () {
  S.rows.forEach(function (r) { TLX.forEach(function (it) { r[it.id] = S.tlx[it.id]; }); });
  S.finishedAt = new Date().toISOString(); save(); showDone();
});

/* ---------- done + download ---------- */
function showDone() {
  var main = S.rows.filter(function (r) { return !r.practice; }).length;
  $('doneText').textContent = 'You completed ' + main + ' trials. Thank you for taking part.';
  $('dlNote').textContent = 'File names contain only your random code: alert_study_' + S.code + '.csv / .json';
  show('done');
}
function download(name, mime, text) {
  var blob = new Blob([text], { type: mime }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); S.downloaded = true;
}
function jsonDoc() {
  return JSON.stringify({ meta: { data_label: 'collected_by_harness', app_version: C.VERSION, participant_code: S.code, language: S.lang, role: S.role,
    started_at: S.startedAt, finished_at: S.finishedAt || null, params: P, voice_found: S.voiceFound, sound_heard: S.soundHeard,
    has_touch: ('ontouchstart' in window) || navigator.maxTouchPoints > 0, note: 'Rows with practice=1 are practice trials; exclude them from analysis.' },
    workload_1to7: S.tlx, trials: S.rows }, null, 2);
}
$('btnCsv').addEventListener('click', function () { download('alert_study_' + S.code + '.csv', 'text/csv;charset=utf-8', C.toCSV(S.rows)); });
$('btnJson').addEventListener('click', function () { download('alert_study_' + S.code + '.json', 'application/json', jsonDoc()); });
$('btnDelete').addEventListener('click', function () {
  try { sessionStorage.removeItem(STORE); } catch (e) {}
  S.rows = []; S.tlx = null; S.downloaded = true; $('doneText').textContent = 'Your data was deleted from this browser. If you already saved a file, that file is still on your device.';
  $('btnCsv').disabled = $('btnJson').disabled = true; $('btnDelete').hidden = true; $('btnNew').hidden = false;
});
$('btnNew').addEventListener('click', function () { location.reload(); });

/* ---------- session storage copy (so an accidental reload does not lose data) ---------- */
function save() { try { sessionStorage.setItem(STORE, JSON.stringify({ S: { code: S.code, lang: S.lang, role: S.role, rows: S.rows, tlx: S.tlx, startedAt: S.startedAt, finishedAt: S.finishedAt, voiceFound: S.voiceFound, soundHeard: S.soundHeard } })); } catch (e) {} S.downloaded = false; }
try {
  var saved = JSON.parse(sessionStorage.getItem(STORE) || 'null');
  if (saved && saved.S && saved.S.rows && saved.S.rows.length) {
    $('btnRecover').hidden = false;
    $('btnRecover').addEventListener('click', function () { var s = saved.S; for (var k in s) S[k] = s[k]; showDone(); });
  }
} catch (e) {}
window.addEventListener('beforeunload', function (e) { if (S.rows.length && !S.downloaded) { e.preventDefault(); e.returnValue = ''; } });

langChanged(); show('consent');
window.__study = { get rows() { return S.rows; }, params: P };
})();

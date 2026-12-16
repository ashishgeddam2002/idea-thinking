/* Speech and siren helpers. Browser speech synthesis only: no network calls are made by this code,
   but some browsers may fetch an online voice themselves; the harness records voice_mode so this is visible in the data. */
(function (root) {
  'use strict';
  function synth() { try { return window.speechSynthesis || null; } catch (e) { return null; } }
  function voicesFor(bcp) {
    var s = synth(); if (!s) return [];
    var pre = bcp.split('-')[0].toLowerCase();
    return (s.getVoices() || []).filter(function (v) { return (v.lang || '').toLowerCase().replace('_', '-').split('-')[0] === pre; });
  }
  /* Resolves true if a voice for the language exists. Voices load asynchronously in some browsers, so wait briefly. */
  function hasVoice(bcp) {
    return new Promise(function (res) {
      var s = synth(); if (!s) return res(false);
      if (voicesFor(bcp).length) return res(true);
      var done = false;
      function fin() { if (done) return; done = true; res(voicesFor(bcp).length > 0); }
      try { s.addEventListener('voiceschanged', fin, { once: true }); } catch (e) {}
      setTimeout(fin, 1200);
    });
  }
  /* cb: { onstart(perfNow), onend(perfNow) }. Returns true if speech was requested. */
  function speak(text, bcp, cb) {
    var s = synth(); if (!s) return false;
    try {
      s.cancel();
      var u = new SpeechSynthesisUtterance(text); u.lang = bcp;
      var vs = voicesFor(bcp); if (vs.length) u.voice = vs[0];
      if (cb && cb.onstart) u.onstart = function () { cb.onstart(performance.now()); };
      if (cb && cb.onend) { u.onend = function () { cb.onend(performance.now()); }; u.onerror = function () { cb.onend(performance.now()); }; }
      s.speak(u); return true;
    } catch (e) { return false; }
  }
  function stopSpeech() { var s = synth(); try { s && s.cancel(); } catch (e) {} }

  /* Quiet two-tone siren from the Web Audio API (no audio files). Needs a user gesture to start in most browsers. */
  var actx = null, osc = null, gain = null, tm = null;
  function sirenStart(volume) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      actx = actx || new AC(); if (actx.state === 'suspended') actx.resume();
      sirenStop();
      osc = actx.createOscillator(); gain = actx.createGain(); osc.type = 'sine'; gain.gain.value = volume == null ? 0.05 : volume;
      osc.connect(gain); gain.connect(actx.destination); osc.start();
      var hi = false; function flip() { osc.frequency.setValueAtTime(hi ? 960 : 700, actx.currentTime); hi = !hi; tm = setTimeout(flip, 600); } flip();
      return true;
    } catch (e) { return false; }
  }
  function sirenStop() {
    try { if (tm) clearTimeout(tm); tm = null; if (osc) { osc.stop(); osc.disconnect(); } if (gain) gain.disconnect(); } catch (e) {}
    osc = null; gain = null;
  }
  root.AlertAudio = { hasVoice: hasVoice, speak: speak, stopSpeech: stopSpeech, sirenStart: sirenStart, sirenStop: sirenStop };
})(this);

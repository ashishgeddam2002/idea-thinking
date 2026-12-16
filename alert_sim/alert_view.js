/* The simulated driver-phone screen. Modes: 'map' (road + blue side band, spec 4b), 'banner' (full-panel arrow banner),
   'red' (full-red negative control, study only, never used in the demo), 'voice' (no visual alert). */
(function (root) {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var ICONS = {
    left: '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><path d="M44 8 L16 32 L44 56 L44 42 L56 42 L56 22 L44 22 Z" fill="#fff" stroke="#0a2a66" stroke-width="3" stroke-linejoin="round"/></svg>',
    leftOnBlue: '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><path d="M44 8 L16 32 L44 56 L44 42 L56 42 L56 22 L44 22 Z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>',
    stop: '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><polygon points="20,4 44,4 60,20 60,44 44,60 20,60 4,44 4,20" fill="#0c1114" stroke="#0c1114" stroke-width="3"/><rect x="16" y="26" width="32" height="12" fill="#ffc400"/></svg>',
    stopWhite: '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><polygon points="20,4 44,4 60,20 60,44 44,60 20,60 4,44 4,20" fill="none" stroke="#fff" stroke-width="5"/><rect x="16" y="26" width="32" height="12" fill="#fff"/></svg>',
    stopMap: '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><polygon points="20,4 44,4 60,20 60,44 44,60 20,60 4,44 4,20" fill="#0c1114" stroke="#fff" stroke-width="3"/><rect x="16" y="26" width="32" height="12" fill="#ffc400"/></svg>',
    tick: '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><circle cx="32" cy="32" r="28" fill="#0c1114" stroke="#fff" stroke-width="3"/><path d="M18 33 L28 43 L47 22" fill="none" stroke="#9be3b8" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  var KIND = { '3': 'left', '5': 'left', '4': 'stop', '6': 'pass' };

  function create(root_, opt) {
    opt = opt || {};
    var mode = opt.mode || 'map', C = root.AlertCore;
    root_.innerHTML = '';
    var el = {};
    function div(cls, parent) { var d = document.createElement('div'); d.className = cls; (parent || root_).appendChild(d); return d; }
    if (mode === 'map') {
      el.cv = document.createElement('canvas'); el.cv.setAttribute('role', 'img');
      el.cv.setAttribute('aria-label', 'Simulated top-down view of three lanes with your car and an ambulance behind.');
      root_.appendChild(el.cv);
      el.band = div('band'); el.band.innerHTML = ICONS.leftOnBlue;
      el.amber = div('amber'); el.amber.innerHTML = ICONS.stopMap;
      el.good = div('good'); el.good.innerHTML = ICONS.tick;
      el.ban = div('banner'); el.dst = div('dist');
    } else if (mode === 'banner' || mode === 'red') {
      el.pane = div('pane'); el.pane.style.display = 'none';
      el.idle = div('idle'); el.idle.textContent = opt.idleText || 'Screen waiting. No alert.';
    } else {
      el.idle = div('idle'); el.idle.textContent = opt.idleText || 'Voice only: nothing is shown on the screen.';
    }
    if (opt.caption) { el.cap = div('caption'); el.cap.setAttribute('aria-live', 'polite'); }

    var ctx = null, W = 280, H = 480;
    function resize() {
      if (!el.cv) return;
      var r = el.cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
      W = r.width || 280; H = r.height || 480; el.cv.width = Math.round(W * d); el.cv.height = Math.round(H * d);
      ctx = el.cv.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    if (el.cv) { resize(); window.addEventListener('resize', function () { resize(); if (view.last) view.draw(view.last); }); }

    var view = {
      el: el, mode: mode, last: null,
      draw: function (s) { view.last = s; if (!ctx) return ''; var t = root.AlertScene.draw(ctx, W, H, s); if (el.dst) el.dst.textContent = t; return t; },
      size: function () { return { W: W, H: H }; },
      resize: resize,
      clear: function () {
        if (el.band) { el.band.classList.remove('show'); el.amber.classList.remove('show'); el.good.classList.remove('show'); el.ban.className = 'banner'; el.ban.textContent = ''; }
        if (el.pane) { el.pane.style.display = 'none'; el.pane.className = 'pane'; el.pane.innerHTML = ''; el.idle.style.display = ''; }
      },
      /* k: '3' | '4' | '5' | '6'; lang: 'en'|'hi'|'te'; d: metres (for the distance label) */
      show: function (k, lang, d) {
        view.clear();
        var L = C.STRINGS[lang], kind = KIND[k], text = L['b' + k];
        if (mode === 'map') {
          el.ban.textContent = text; el.ban.classList.add('k-' + kind);
          if (kind === 'left') el.band.classList.add('show'); else if (kind === 'stop') el.amber.classList.add('show'); else el.good.classList.add('show');
        } else if (mode === 'banner' || mode === 'red') {
          var pk = mode === 'red' ? 'red' : kind;
          el.idle.style.display = 'none'; el.pane.style.display = 'flex'; el.pane.className = 'pane k-' + pk;
          var icon = kind === 'left' ? ICONS.leftOnBlue : kind === 'stop' ? (mode === 'red' ? ICONS.stopWhite : ICONS.stop) : ICONS.tick;
          el.pane.innerHTML = icon + '<div class="ptxt"></div>' + (d ? '<div class="dtxt"></div>' : '');
          el.pane.querySelector('.ptxt').textContent = text;
          if (d) el.pane.querySelector('.dtxt').textContent = d + ' m';
        }
      },
      caption: function (t) { if (el.cap) el.cap.textContent = t; }
    };
    return view;
  }
  root.AlertView = { create: create, ICONS: ICONS };
})(this);

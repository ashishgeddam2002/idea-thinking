/* Theme toggle (Auto / Light / Dark). ?theme=light|dark also works. Nothing is stored. */
(function () {
  'use strict';
  var html = document.documentElement, box = document.getElementById('themebox');
  function set(t) {
    if (t === 'light' || t === 'dark') html.setAttribute('data-theme', t); else html.removeAttribute('data-theme');
    if (box) Array.prototype.forEach.call(box.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.t === (t || 'auto'))); });
  }
  if (box) box.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) set(b.dataset.t === 'auto' ? null : b.dataset.t); });
  var q = new URLSearchParams(location.search).get('theme');
  set(q === 'light' || q === 'dark' ? q : null);
})();

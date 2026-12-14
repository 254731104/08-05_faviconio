/* Local-only persistence. All keys are prefixed with favicon-. */
(function () {
  var PREFIX = 'favicon-';
  var memory = {};
  function get(key, fallback) {
    try {
      var v = localStorage.getItem(PREFIX + key);
      return v === null ? fallback : JSON.parse(v);
    } catch (e) {
      return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : fallback;
    }
  }
  function set(key, value) {
    memory[key] = value;
    try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch (e) {}
  }
  function remove(key) {
    delete memory[key];
    try { localStorage.removeItem(PREFIX + key); } catch (e) {}
  }
  window.FaviconStore = { get: get, set: set, remove: remove, prefix: PREFIX };

  window.FaviconToast = (function () {
    var el;
    return function (msg) {
      if (!el) { el = document.querySelector('.toast'); }
      if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); }
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(el._faviconTimer);
      el._faviconTimer = setTimeout(function () { el.classList.remove('show'); }, 1500);
    };
  })();

  window.copyText = function (text, label) {
    function done() { window.FaviconToast((label || 'Copied') + ' to clipboard'); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { window.FaviconToast('Copy failed: select the text manually'); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else { fallback(); }
  };
})();

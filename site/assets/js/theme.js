(function () {
  var KEY = 'favicon-theme';
  function systemTheme() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function apply(t) {
    var resolved = t === 'auto' ? systemTheme() : t;
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.setAttribute('data-theme-choice', t);
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    if (metas.length) metas[metas.length - 1].setAttribute('content', resolved === 'dark' ? '#0e0e12' : '#ffffff');
  }
  var stored = null;
  try { stored = localStorage.getItem(KEY); } catch (e) {}
  if (stored !== 'dark' && stored !== 'light' && stored !== 'auto') stored = 'auto';
  apply(stored);
  window.toggleTheme = function () {
    var current = document.documentElement.getAttribute('data-theme-choice') || 'auto';
    var next = current === 'dark' ? 'light' : current === 'light' ? 'auto' : 'dark';
    apply(next);
    try { localStorage.setItem(KEY, next); } catch (e) {}
    if (window.FaviconToast) window.FaviconToast('Theme: ' + next);
  };
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var onChange = function () {
      var choice = document.documentElement.getAttribute('data-theme-choice') || 'auto';
      if (choice === 'auto') apply('auto');
    };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
      b.addEventListener('click', window.toggleTheme);
    });
  });
})();

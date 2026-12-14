/* UI controller for the generator pages: inputs, previews, exports, snippets, favorites. */
(function (root) {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function escapeHtml(text) {
    return String(text === null || text === undefined ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/'/g, '&#39;').replace(/"/g, '&quot;');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var app = $('fav-app');
    if (!app) return;
    var R = root.FaviconRenderer;
    var E = root.FaviconExport;
    var F = root.FaviconFavorites;
    var S = root.FaviconSnippet;

    var preset = null;
    try { preset = JSON.parse(app.getAttribute('data-preset') || 'null'); } catch (e) { preset = null; }
    var saved = F.loadLast();
    var config = R.normalizeConfig(saved || preset || R.DEFAULT_CONFIG);
    var format = F.loadFormat();
    var saveTimer = null;
    var inputTimer = null;
    var dirty = false;

    var input = $('fav-input');
    var counter = $('fav-counter');
    var previews = $('fav-previews');
    var snippetEl = $('fav-snippet');
    var modal = $('fav-preview-modal');
    var modalCanvas = $('fav-modal-canvas');
    var modalLabel = $('fav-modal-label');

    function readControls() {
      return R.normalizeConfig({
        mode: app.querySelector('.fav-mode-btn.active') ? app.querySelector('.fav-mode-btn.active').getAttribute('data-mode') : config.mode,
        label: input ? input.value : config.label,
        bg: $('fav-bg') ? $('fav-bg').value : config.bg,
        fg: $('fav-fg') ? $('fav-fg').value : config.fg,
        font: $('fav-font') ? $('fav-font').value : config.font,
        radiusRatio: $('fav-radius') ? $('fav-radius').value : config.radiusRatio
      });
    }

    function syncControls(cfg) {
      if (input) input.value = cfg.label;
      if ($('fav-bg')) $('fav-bg').value = cfg.bg;
      if ($('fav-bg-hex')) $('fav-bg-hex').value = cfg.bg;
      if ($('fav-fg')) $('fav-fg').value = cfg.fg;
      if ($('fav-fg-hex')) $('fav-fg-hex').value = cfg.fg;
      if ($('fav-font')) $('fav-font').value = cfg.font;
      if ($('fav-radius')) $('fav-radius').value = String(cfg.radiusRatio);
      app.querySelectorAll('.fav-mode-btn').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-mode') === cfg.mode);
        btn.setAttribute('aria-pressed', btn.getAttribute('data-mode') === cfg.mode ? 'true' : 'false');
      });
      app.querySelectorAll('.fav-format-btn').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-format') === format);
      });
    }

    function renderPreviews(cfg) {
      if (!previews) return;
      previews.innerHTML = '';
      R.SIZES.forEach(function (size) {
        var card = document.createElement('button');
        card.type = 'button';
        card.className = 'preview-card' + (size >= 180 ? ' large' : '');
        card.setAttribute('data-size', String(size));
        card.setAttribute('aria-label', 'Enlarge ' + size + ' by ' + size + ' pixel preview');
        var canvas = R.createCanvas(size, cfg);
        var display = size <= 64 ? size : size <= 192 ? 96 : 128;
        canvas.style.width = display + 'px';
        canvas.style.height = display + 'px';
        var tag = document.createElement('span');
        tag.className = 'size-tag';
        tag.textContent = size + ' × ' + size;
        card.appendChild(canvas);
        card.appendChild(tag);
        card.addEventListener('click', function () { openModal(cfg, size); });
        previews.appendChild(card);
      });
    }

    function openModal(cfg, size) {
      if (!modal || !modalCanvas) return;
      R.drawToCanvas(modalCanvas, 512, cfg);
      if (modalLabel) modalLabel.textContent = 'Zoomed preview · exported at ' + size + ' × ' + size + ' pixels';
      modal.hidden = false;
      modalCanvas.focus && modalCanvas.focus();
    }
    function closeModal() { if (modal) modal.hidden = true; }

    function renderFavorites() {
      var host = $('fav-favorites');
      if (!host) return;
      var items = F.list();
      if (!items.length) { host.innerHTML = '<p class="hint-text">No favorites yet. Save a configuration to see it here.</p>'; return; }
      host.innerHTML = items.map(function (item) {
        var cfg = R.normalizeConfig(item.config);
        return '<div class="fav-saved-card" data-id="' + escapeHtml(item.id) + '">' +
          (item.thumb ? '<img src="' + escapeHtml(item.thumb) + '" alt="Saved favicon thumbnail">' : '<span class="badge badge-success">★</span>') +
          '<div class="meta"><input aria-label="Favorite name" value="' + escapeHtml(item.name) + '" data-rename="' + escapeHtml(item.id) + '">' +
          '<small>' + escapeHtml(cfg.mode + ' · ' + cfg.label + ' · ' + cfg.bg) + '</small>' +
          '<button class="btn btn-ghost btn-sm" data-load="' + escapeHtml(item.id) + '">Load</button></div>' +
          '<button class="del" aria-label="Delete favorite" data-delete="' + escapeHtml(item.id) + '">×</button></div>';
      }).join('');
    }

    function renderRecents() {
      var host = $('fav-recents');
      if (!host) return;
      var items = F.recents();
      if (!items.length) { host.innerHTML = '<p class="hint-text">Your recent configurations appear here.</p>'; return; }
      host.innerHTML = items.map(function (item, i) {
        var cfg = R.normalizeConfig(item.config);
        var json = escapeHtml(JSON.stringify({ mode: cfg.mode, label: cfg.label, bg: cfg.bg, fg: cfg.fg, font: cfg.font, radiusRatio: cfg.radiusRatio }));
        return '<button class="btn btn-ghost btn-sm" data-recent="' + i + '" data-recent-config="' + json + '">' +
          escapeHtml(cfg.label) + ' · ' + escapeHtml(cfg.bg) + '</button>';
      }).join('');
    }

    function scheduleSave() {
      if (!dirty) return;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(function () {
        F.saveLast(config);
        F.noteRecent(config);
        dirty = false;
      }, 500);
    }

    function refresh(fromInput) {
      config = readControls();
      if (counter) {
        var n = config.graphemes.length;
        counter.textContent = config.truncated ? '64 / 64 glyph limit reached' : n + ' / 64 glyphs';
      }
      renderPreviews(config);
      S.update(snippetEl, config, format);
      if (fromInput && config.mode === 'emoji' && !config.label) {
        config = R.normalizeConfig({ mode: 'emoji', label: '🚀', bg: config.bg, fg: config.fg, font: config.font, radiusRatio: config.radiusRatio });
      }
      dirty = true;
      scheduleSave();
    }

    function applyConfig(next) {
      config = R.normalizeConfig(next);
      syncControls(config);
      refresh(false);
    }

    function formatToast() {
      if (window.FaviconToast) window.FaviconToast('Ready: all files are generated in your browser');
    }

    if (input) {
      input.addEventListener('input', function () {
        clearTimeout(inputTimer);
        inputTimer = setTimeout(function () { refresh(true); }, 120);
      });
    }
    app.querySelectorAll('.fav-mode-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-mode');
        app.querySelectorAll('.fav-mode-btn').forEach(function (b) { b.classList.toggle('active', b === btn); });
        if (mode === 'emoji' && input && !input.value.trim()) input.value = '🚀';
        if (mode === 'text' && input && input.value.trim() === '🚀') input.value = 'A';
        refresh(false);
      });
    });
    app.querySelectorAll('.fav-format-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        format = btn.getAttribute('data-format') === 'markdown' ? 'markdown' : 'html';
        F.saveFormat(format);
        syncControls(config);
        S.update(snippetEl, config, format);
      });
    });

    [['fav-bg', 'fav-bg-hex'], ['fav-fg', 'fav-fg-hex']].forEach(function (pair) {
      var picker = $(pair[0]);
      var hex = $(pair[1]);
      if (picker) picker.addEventListener('input', function () { if (hex) hex.value = picker.value.toUpperCase(); refresh(false); });
      if (hex) hex.addEventListener('change', function () {
        var normalized = R.normalizeConfig({ bg: pair[0] === 'fav-bg' ? hex.value : config.bg, fg: pair[0] === 'fav-fg' ? hex.value : config.fg, label: config.label });
        var value = pair[0] === 'fav-bg' ? normalized.bg : normalized.fg;
        hex.value = value;
        if (picker) picker.value = value;
        refresh(false);
      });
    });
    if ($('fav-font')) $('fav-font').addEventListener('change', function () { refresh(false); });
    if ($('fav-radius')) $('fav-radius').addEventListener('change', function () { refresh(false); });

    app.querySelectorAll('.fav-emoji').forEach(function (chip) {
      chip.addEventListener('click', function () {
        if (input) input.value = chip.getAttribute('data-emoji') || '🚀';
        app.querySelectorAll('.fav-mode-btn').forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-mode') === 'emoji');
        });
        refresh(false);
      });
    });

    if ($('fav-png')) $('fav-png').addEventListener('click', function () {
      E.downloadPng(config, $('fav-png-size') ? $('fav-png-size').value : 32)
        .then(formatToast).catch(function () { window.FaviconToast('Could not export PNG'); });
    });
    if ($('fav-all')) $('fav-all').addEventListener('click', function () {
      E.downloadAll(config).then(formatToast).catch(function () { window.FaviconToast('Could not export ZIP'); });
    });
    if ($('fav-ico')) $('fav-ico').addEventListener('click', function () {
      E.downloadIco(config).then(formatToast).catch(function () { window.FaviconToast('Could not export ICO'); });
    });
    if ($('fav-apple')) $('fav-apple').addEventListener('click', function () {
      E.downloadApple(config).then(formatToast).catch(function () { window.FaviconToast('Could not export Apple Touch Icon'); });
    });
    if ($('fav-svg')) $('fav-svg').addEventListener('click', function () {
      root.FaviconSvg.downloadSvg(config);
      window.FaviconToast('SVG downloaded');
    });
    if ($('fav-copy')) $('fav-copy').addEventListener('click', function () {
      S.copy(config, format);
    });

    if ($('fav-favorite')) $('fav-favorite').addEventListener('click', function () {
      var canvas = R.createCanvas(64, config);
      var thumb = '';
      try { thumb = canvas.toDataURL('image/png'); } catch (e) { thumb = ''; }
      var result = F.add(config, thumb);
      if (!result.ok) { window.FaviconToast('Favorite limit reached: 12 items. Remove one first.'); return; }
      renderFavorites();
      window.FaviconToast('Favorite saved');
    });

    if ($('fav-favorites')) {
      $('fav-favorites').addEventListener('click', function (event) {
        var target = event.target;
        var id = target.getAttribute('data-delete') || target.getAttribute('data-load');
        if (!id) return;
        var items = F.list();
        if (target.hasAttribute('data-delete')) { F.remove(id); renderFavorites(); window.FaviconToast('Favorite removed'); return; }
        for (var i = 0; i < items.length; i++) {
          if (items[i].id === id) { applyConfig(items[i].config); window.FaviconToast('Favorite loaded'); return; }
        }
      });
      $('fav-favorites').addEventListener('change', function (event) {
        var id = event.target.getAttribute('data-rename');
        if (id) { F.rename(id, event.target.value); renderFavorites(); window.FaviconToast('Name updated'); }
      });
    }
    if ($('fav-recents')) {
      $('fav-recents').addEventListener('click', function (event) {
        var raw = event.target.getAttribute('data-recent-config');
        if (!raw) return;
        try { applyConfig(JSON.parse(raw)); window.FaviconToast('Recent configuration loaded'); } catch (e) {}
      });
    }

    if (modal) {
      $('fav-modal-close') && $('fav-modal-close').addEventListener('click', closeModal);
      modal.addEventListener('click', function (event) { if (event.target === modal) closeModal(); });
    }
    document.addEventListener('keydown', function (event) {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        E.downloadAll(config).then(formatToast).catch(function () {});
      }
      if (event.key === 'Escape') {
        if (modal && !modal.hidden) { closeModal(); return; }
        if (input) { input.value = config.mode === 'emoji' ? '🚀' : 'A'; refresh(false); }
      }
    });

    syncControls(config);
    refresh(false);
    renderFavorites();
    renderRecents();
  });
})(typeof window !== 'undefined' ? window : globalThis);

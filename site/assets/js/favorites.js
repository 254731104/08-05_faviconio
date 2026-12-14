/* Favorites and recent configurations, stored locally under the favicon- prefix. */
(function (root) {
  'use strict';
  var FAV_KEY = 'favorites';
  var RECENT_KEY = 'recent';
  var LAST_KEY = 'last-config';
  var FORMAT_KEY = 'code-format';
  var MAX_FAVORITES = 12;
  var MAX_RECENT = 8;

  function list() {
    var items = root.FaviconStore.get(FAV_KEY, []);
    return Array.isArray(items) ? items : [];
  }
  function persist(items) {
    root.FaviconStore.set(FAV_KEY, items.slice(0, MAX_FAVORITES));
  }
  function add(config, thumb) {
    var items = list();
    if (items.length >= MAX_FAVORITES) return { ok: false, reason: 'limit', items: items };
    var cfg = root.FaviconRenderer.normalizeConfig(config);
    var item = {
      id: 'fav-' + Date.now() + '-' + Math.floor(Math.random() * 10000),
      name: cfg.label.slice(0, 18) || 'Favicon',
      config: { mode: cfg.mode, label: cfg.label, bg: cfg.bg, fg: cfg.fg, font: cfg.font, radiusRatio: cfg.radiusRatio },
      thumb: thumb && thumb.length <= 32768 ? thumb : '',
      createdAt: new Date().toISOString()
    };
    items.unshift(item);
    persist(items);
    return { ok: true, item: item, items: items };
  }
  function remove(id) {
    var items = list().filter(function (item) { return item.id !== id; });
    persist(items);
    return items;
  }
  function rename(id, name) {
    var items = list();
    for (var i = 0; i < items.length; i++) {
      if (items[i].id === id) items[i].name = String(name || '').slice(0, 40) || 'Favicon';
    }
    persist(items);
    return items;
  }

  function recents() {
    var items = root.FaviconStore.get(RECENT_KEY, []);
    return Array.isArray(items) ? items : [];
  }
  function noteRecent(config) {
    var cfg = root.FaviconRenderer.normalizeConfig(config);
    var summary = {
      config: { mode: cfg.mode, label: cfg.label, bg: cfg.bg, fg: cfg.fg, font: cfg.font, radiusRatio: cfg.radiusRatio },
      createdAt: new Date().toISOString()
    };
    var items = recents().filter(function (item) {
      return !item.config || item.config.label !== summary.config.label || item.config.bg !== summary.config.bg;
    });
    items.unshift(summary);
    items = items.slice(0, MAX_RECENT);
    root.FaviconStore.set(RECENT_KEY, items);
    return items;
  }

  function saveLast(config) { root.FaviconStore.set(LAST_KEY, config); }
  function loadLast() { return root.FaviconStore.get(LAST_KEY, null); }
  function saveFormat(format) { root.FaviconStore.set(FORMAT_KEY, format); }
  function loadFormat() { return root.FaviconStore.get(FORMAT_KEY, 'html') === 'markdown' ? 'markdown' : 'html'; }

  root.FaviconFavorites = {
    MAX_FAVORITES: MAX_FAVORITES,
    MAX_RECENT: MAX_RECENT,
    list: list,
    add: add,
    remove: remove,
    rename: rename,
    recents: recents,
    noteRecent: noteRecent,
    saveLast: saveLast,
    loadLast: loadLast,
    saveFormat: saveFormat,
    loadFormat: loadFormat
  };
})(typeof window !== 'undefined' ? window : globalThis);

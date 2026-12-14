/* Real PNG rendering and all download paths: PNG, Apple Touch Icon, ICO, SVG, ZIP pack. */
(function (root) {
  'use strict';

  function renderer() { return root.FaviconRenderer; }
  function binary() { return root.FaviconBinary; }

  function renderEntry(size, config) {
    var cfg = renderer().normalizeConfig(config);
    var canvas = renderer().createCanvas(size, cfg);
    return renderer().canvasToBytes(canvas).then(function (bytes) {
      return { size: size, canvas: canvas, bytes: bytes };
    });
  }

  function renderAll(config) {
    var cfg = renderer().normalizeConfig(config);
    return Promise.all(renderer().SIZES.map(function (size) { return renderEntry(size, cfg); }));
  }

  function pngBlob(bytes) { return new Blob([bytes], { type: 'image/png' }); }

  function save(bytes, filename) {
    binary().downloadBytes(bytes, filename, 'image/png');
  }

  function pngName(size) {
    return size === 180 ? 'apple-touch-icon.png' : 'favicon-' + size + '.png';
  }

  function downloadPng(config, size) {
    var target = Number(size) || 32;
    return renderEntry(target, config).then(function (entry) {
      save(entry.bytes, pngName(target));
      return entry;
    });
  }

  function renderAppleBytes(config) {
    var cfg = renderer().normalizeConfig(config);
    cfg.radiusRatio = 0;
    var canvas = renderer().createCanvas(180, cfg);
    return renderer().canvasToBytes(canvas);
  }

  function downloadApple(config) {
    return renderAppleBytes(config).then(function (bytes) {
      save(bytes, 'apple-touch-icon.png');
      return bytes;
    });
  }

  function buildIcoBytes(config, rendered) {
    var cfg = renderer().normalizeConfig(config);
    var sizes = renderer().ICO_SIZES;
    var bySize = {};
    for (var i = 0; i < rendered.length; i++) bySize[rendered[i].size] = rendered[i].bytes;
    var pending = sizes.map(function (size) {
      if (bySize[size]) return Promise.resolve({ size: size, bytes: bySize[size] });
      return renderEntry(size, cfg);
    });
    return Promise.all(pending).then(function (entries) {
      return binary().buildIco(entries);
    });
  }

  function downloadIco(config, rendered) {
    return buildIcoBytes(config, rendered || []).then(function (bytes) {
      binary().downloadBytes(bytes, 'favicon.ico', 'image/x-icon');
      return bytes;
    });
  }

  function zipFiles(config, rendered) {
    var cfg = renderer().normalizeConfig(config);
    var bySize = {};
    for (var i = 0; i < rendered.length; i++) bySize[rendered[i].size] = rendered[i].bytes;
    return renderAppleBytes(cfg).then(function (appleBytes) {
      return buildIcoBytes(cfg, rendered).then(function (icoBytes) {
        var files = [
          { name: 'favicon-16.png', bytes: bySize[16] },
          { name: 'favicon-32.png', bytes: bySize[32] },
          { name: 'favicon-48.png', bytes: bySize[48] },
          { name: 'favicon-64.png', bytes: bySize[64] },
          { name: 'apple-touch-icon.png', bytes: appleBytes },
          { name: 'favicon-192.png', bytes: bySize[192] },
          { name: 'favicon-512.png', bytes: bySize[512] },
          { name: 'favicon.ico', bytes: icoBytes },
          { name: 'favicon.svg', bytes: new TextEncoder().encode(root.FaviconSvg.buildSvg(cfg)) }
        ];
        return files;
      });
    });
  }

  function downloadAll(config) {
    var cfg = renderer().normalizeConfig(config);
    return renderAll(cfg).then(function (rendered) {
      return zipFiles(cfg, rendered);
    }).then(function (files) {
      var bytes = binary().buildZip(files);
      binary().downloadBytes(bytes, 'favicon-pack.zip', 'application/zip');
      return bytes;
    });
  }

  var api = {
    renderEntry: renderEntry,
    renderAll: renderAll,
    downloadPng: downloadPng,
    downloadApple: downloadApple,
    buildIcoBytes: buildIcoBytes,
    downloadIco: downloadIco,
    zipFiles: zipFiles,
    downloadAll: downloadAll,
    pngBlob: pngBlob
  };
  root.FaviconExport = api;
})(typeof window !== 'undefined' ? window : globalThis);

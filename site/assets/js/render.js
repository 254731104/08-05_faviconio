/* Favicon rendering kernel: grapheme parsing, Canvas drawing, SVG and HTML snippet generation. */
(function (root) {
  'use strict';

  var SIZES = [16, 32, 48, 64, 180, 192, 512];
  var ICO_SIZES = [16, 32, 48, 64];
  var MAX_GRAPHEMES = 64;
  var DEFAULT_CONFIG = {
    mode: 'text',
    label: 'A',
    bg: '#4F46E5',
    fg: '#FFFFFF',
    font: 'sans',
    radiusRatio: 0.12
  };

  var segmenter = null;
  try {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      segmenter = new Intl.Segmenter('zh', { granularity: 'grapheme' });
    }
  } catch (e) { segmenter = null; }

  function graphemes(input) {
    var text = input === null || input === undefined ? '' : String(input);
    if (segmenter) {
      var out = [];
      var it = segmenter.segment(text);
      for (var part of it) { out.push(part.segment); }
      return out;
    }
    return Array.from ? Array.from(text) : text.split('');
  }

  function validHex(value, fallback) {
    if (typeof value !== 'string') return fallback;
    var v = value.trim();
    if (/^#?[0-9a-fA-F]{3}$/.test(v)) {
      v = v.replace('#', '');
      v = '#' + v[0] + v[0] + v[1] + v[1] + v[2] + v[2];
    }
    return /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : fallback;
  }

  function normalizeConfig(raw) {
    var c = raw || {};
    var useGraphemes = graphemes(c.label === undefined || c.label === null ? '' : c.label);
    var truncated = useGraphemes.length > MAX_GRAPHEMES;
    var label = truncated ? useGraphemes.slice(0, MAX_GRAPHEMES).join('') : useGraphemes.join('');
    var mode = c.mode === 'emoji' ? 'emoji' : 'text';
    if (!label) label = mode === 'emoji' ? '🚀' : 'A';
    var radius = parseFloat(c.radiusRatio);
    if (!isFinite(radius)) radius = 0.12;
    radius = Math.min(0.5, Math.max(0, radius));
    var font = c.font === 'serif' || c.font === 'monospace' || c.font === 'rounded' ? c.font : 'sans';
    return {
      mode: mode,
      label: label,
      graphemes: graphemes(label),
      truncated: truncated,
      bg: validHex(c.bg, DEFAULT_CONFIG.bg),
      fg: validHex(c.fg, DEFAULT_CONFIG.fg),
      font: font,
      radiusRatio: radius
    };
  }

  function fontStack(cfg) {
    var stacks = {
      sans: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      serif: 'Georgia, "Times New Roman", serif',
      monospace: 'ui-monospace, SFMono-Regular, Consolas, monospace',
      rounded: '"Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif'
    };
    var stack = stacks[cfg.font] || stacks.sans;
    if (cfg.mode === 'emoji') {
      stack += ', "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji"';
    }
    return stack;
  }

  function fontSize(size, count) {
    var n = Math.max(1, count || 1);
    var s = Math.floor(size * 0.62 / Math.sqrt(n));
    var result = Math.max(8, Math.min(Math.floor(size * 0.8), s));
    if (size <= 32 && n > 2) result = Math.floor(result * 0.9);
    return result;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (r <= 0) { ctx.rect(x, y, w, h); return; }
    if (typeof ctx.roundRect === 'function') { ctx.roundRect(x, y, w, h, r); return; }
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function drawToCanvas(canvas, size, config) {
    var cfg = normalizeConfig(config);
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');
    if (!ctx) return canvas;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = cfg.bg;
    roundRectPath(ctx, 0, 0, size, size, cfg.radiusRatio * size);
    ctx.fill();
    var fs = fontSize(size, cfg.graphemes.length);
    ctx.font = fs + 'px ' + fontStack(cfg);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = cfg.fg;
    ctx.fillText(cfg.label, size / 2, size / 2 + fs * 0.04);
    return canvas;
  }

  function createCanvas(size, config) {
    if (typeof document === 'undefined') return null;
    var canvas = document.createElement('canvas');
    return drawToCanvas(canvas, size, config);
  }

  function escapeXml(text) {
    return String(text === null || text === undefined ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/'/g, '&apos;')
      .replace(/"/g, '&quot;');
  }

  function buildSvg(config) {
    var cfg = normalizeConfig(config);
    var radius = (cfg.radiusRatio * 512).toFixed(2);
    var size = fontSize(512, cfg.graphemes.length);
    return "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'>" +
      "<rect width='512' height='512' rx='" + radius + "' fill='" + cfg.bg + "'/>" +
      "<text x='256' y='256' text-anchor='middle' dominant-baseline='central' " +
      "font-family='" + escapeXml(fontStack(cfg)) + "' font-size='" + size + "' fill='" + cfg.fg + "'>" +
      escapeXml(cfg.label) + '</text></svg>';
  }

  function normalizeBase(basePath) {
    var base = typeof basePath === 'string' && basePath ? basePath : '/';
    if (base.charAt(base.length - 1) !== '/') base += '/';
    return base;
  }

  function buildSnippet(config, format, basePath) {
    var base = normalizeBase(basePath);
    if (format === 'markdown') {
      return '![favicon](' + base + 'favicon-32.png)';
    }
    return "<link rel='icon' type='image/png' sizes='16x16' href='" + base + "favicon-16.png'>\n" +
      "<link rel='icon' type='image/png' sizes='32x32' href='" + base + "favicon-32.png'>\n" +
      "<link rel='apple-touch-icon' sizes='180x180' href='" + base + "apple-touch-icon.png'>\n" +
      "<link rel='icon' type='image/svg+xml' href='" + base + "favicon.svg'>";
  }

  function canvasToBytes(canvas) {
    return new Promise(function (resolve, reject) {
      if (!canvas) { reject(new Error('Canvas unavailable')); return; }
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          if (!blob) { reject(new Error('Blob unavailable')); return; }
          blob.arrayBuffer().then(resolve).catch(reject);
        }, 'image/png');
      } else {
        try {
          var data = canvas.toDataURL('image/png').split(',')[1];
          var bin = atob(data);
          var bytes = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          resolve(bytes.buffer);
        } catch (e) { reject(e); }
      }
    });
  }

  var api = {
    SIZES: SIZES,
    ICO_SIZES: ICO_SIZES,
    MAX_GRAPHEMES: MAX_GRAPHEMES,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    graphemes: graphemes,
    normalizeConfig: normalizeConfig,
    fontStack: fontStack,
    fontSize: fontSize,
    drawToCanvas: drawToCanvas,
    createCanvas: createCanvas,
    escapeXml: escapeXml,
    buildSvg: buildSvg,
    buildSnippet: buildSnippet,
    canvasToBytes: canvasToBytes
  };
  root.FaviconRenderer = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

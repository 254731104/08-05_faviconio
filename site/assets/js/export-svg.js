/* SVG generation and download helper. XML escaping lives in render.js. */
(function (root) {
  'use strict';
  function buildSvg(config) {
    return root.FaviconRenderer.buildSvg(config);
  }
  function downloadSvg(config) {
    var svg = buildSvg(config);
    var blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'favicon.svg';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    return svg;
  }
  var api = { buildSvg: buildSvg, downloadSvg: downloadSvg };
  root.FaviconSvg = api;
})(typeof window !== 'undefined' ? window : globalThis);

/* HTML/Markdown snippet generation and one-click copy with a visible aria-live toast. */
(function (root) {
  'use strict';
  function basePath() {
    return (root.FAVICON_SITE && root.FAVICON_SITE.basePath) || '/';
  }
  function build(config, format) {
    return root.FaviconRenderer.buildSnippet(config, format || 'html', basePath());
  }
  function copy(config, format) {
    var text = build(config, format);
    root.copyText(text, 'Code');
    return text;
  }
  function update(el, config, format) {
    if (!el) return '';
    var text = build(config, format);
    el.textContent = text;
    return text;
  }
  root.FaviconSnippet = { build: build, copy: copy, update: update, basePath: basePath };
})(typeof window !== 'undefined' ? window : globalThis);

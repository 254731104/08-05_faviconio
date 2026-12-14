/* Minimal binary containers: ICO (Vista PNG entries) and store-only ZIP. No external library. */
(function (root) {
  'use strict';

  var CRC_TABLE = (function () {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function u16(n) { return [(n & 0xFF), ((n >>> 8) & 0xFF)]; }
  function u32(n) { return [(n & 0xFF), ((n >>> 8) & 0xFF), ((n >>> 16) & 0xFF), ((n >>> 24) & 0xFF)]; }

  function asBytes(value) {
    if (value instanceof Uint8Array) return value;
    if (value && value.byteLength !== undefined) return new Uint8Array(value);
    if (Array.isArray(value)) return new Uint8Array(value);
    return new Uint8Array(0);
  }

  function concat(parts) {
    var total = 0;
    var i;
    for (i = 0; i < parts.length; i++) total += parts[i].length;
    var out = new Uint8Array(total);
    var offset = 0;
    for (i = 0; i < parts.length; i++) {
      out.set(parts[i], offset);
      offset += parts[i].length;
    }
    return out;
  }

  function nameBytes(name) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(name);
    var out = new Uint8Array(name.length);
    for (var i = 0; i < name.length; i++) out[i] = name.charCodeAt(i) & 0xFF;
    return out;
  }

  /* entries: [{ size: 16|32|48|64, bytes: ArrayBuffer|Uint8Array }] */
  function buildIco(entries) {
    var list = (entries || []).filter(function (e) {
      return e && e.bytes && e.size > 0 && e.size <= 256;
    }).slice(0, 4);
    if (!list.length) throw new Error('No PNG entries supplied for ICO');
    var header = [0x00, 0x00, 0x01, 0x00].concat(u16(list.length));
    var directory = [];
    var dataOffset = 6 + 16 * list.length;
    var dataParts = [];
    for (var i = 0; i < list.length; i++) {
      var entry = list[i];
      var bytes = asBytes(entry.bytes);
      var dim = entry.size === 256 ? 0 : entry.size;
      directory = directory.concat(
        [dim, dim, 0, 0], u16(1), u16(32), u32(bytes.length), u32(dataOffset)
      );
      dataParts.push(bytes);
      dataOffset += bytes.length;
    }
    return concat([new Uint8Array(header), new Uint8Array(directory)].concat(dataParts));
  }

  /* files: [{ name: 'favicon-16.png', bytes: ArrayBuffer|Uint8Array }] */
  function buildZip(files) {
    var list = files || [];
    var localParts = [];
    var centralParts = [];
    var offset = 0;
    // Fixed DOS timestamp: 2026-01-01 00:00:00 (deterministic output).
    var time = 0;
    var date = ((2026 - 1980) << 9) | (1 << 5) | 1;
    for (var i = 0; i < list.length; i++) {
      var name = nameBytes(String(list[i].name).replace(/[^A-Za-z0-9._-]/g, '_'));
      var bytes = asBytes(list[i].bytes);
      var crc = crc32(bytes);
      var local = concat([
        new Uint8Array(u32(0x04034b50)), new Uint8Array(u16(20)), new Uint8Array(u16(0)),
        new Uint8Array(u16(0)), new Uint8Array(u16(time)), new Uint8Array(u16(date)),
        new Uint8Array(u32(crc)), new Uint8Array(u32(bytes.length)), new Uint8Array(u32(bytes.length)),
        new Uint8Array(u16(name.length)), new Uint8Array(u16(0)), name, bytes
      ]);
      var central = concat([
        new Uint8Array(u32(0x02014b50)), new Uint8Array(u16(20)), new Uint8Array(u16(20)),
        new Uint8Array(u16(0)), new Uint8Array(u16(0)), new Uint8Array(u16(time)), new Uint8Array(u16(date)),
        new Uint8Array(u32(crc)), new Uint8Array(u32(bytes.length)), new Uint8Array(u32(bytes.length)),
        new Uint8Array(u16(name.length)), new Uint8Array(u16(0)), new Uint8Array(u16(0)),
        new Uint8Array(u16(0)), new Uint8Array(u16(0)), new Uint8Array(u32(0)),
        new Uint8Array(u32(offset)), name
      ]);
      localParts.push(local);
      centralParts.push(central);
      offset += local.length;
    }
    var centralSize = 0;
    for (var j = 0; j < centralParts.length; j++) centralSize += centralParts[j].length;
    var end = concat([
      new Uint8Array(u32(0x06054b50)), new Uint8Array(u16(0)), new Uint8Array(u16(0)),
      new Uint8Array(u16(list.length)), new Uint8Array(u16(list.length)),
      new Uint8Array(u32(centralSize)), new Uint8Array(u32(offset)), new Uint8Array(u16(0))
    ]);
    return concat(localParts.concat(centralParts, [end]));
  }

  function downloadBytes(bytes, filename, mime) {
    var blob = new Blob([bytes], { type: mime || 'application/octet-stream' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  var api = {
    crc32: crc32,
    buildIco: buildIco,
    buildZip: buildZip,
    downloadBytes: downloadBytes
  };
  root.FaviconBinary = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

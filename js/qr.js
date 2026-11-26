/* BJM-WORKSHOP — QR encoder (byte mode, error correction M, versions 1-15).
   Written locally so the app can draw a payment QR without any dependency or network call.
   Output is a module matrix; qr.js also builds the EMVCo / DuitNow payload. */
(function (global) {
  'use strict';

  /* Galois field GF(256) with the QR polynomial 0x11D. */
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  (function () {
    let x = 1;
    for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();
  const mul = (a, b) => (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];

  /* Level M tables: [ec codewords per block, group1 blocks, group1 data, group2 blocks, group2 data] */
  const BLOCKS = {
    1: [10, 1, 16, 0, 0], 2: [16, 1, 28, 0, 0], 3: [26, 1, 44, 0, 0], 4: [18, 2, 32, 0, 0],
    5: [24, 2, 43, 0, 0], 6: [16, 4, 27, 0, 0], 7: [18, 4, 31, 0, 0], 8: [22, 2, 38, 2, 39],
    9: [22, 3, 36, 2, 37], 10: [26, 4, 43, 1, 44], 11: [30, 1, 50, 4, 51], 12: [22, 6, 36, 2, 37],
    13: [22, 8, 37, 1, 38], 14: [24, 4, 40, 5, 41], 15: [24, 5, 41, 5, 42]
  };
  const ALIGN = {
    1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42],
    9: [6, 26, 46], 10: [6, 28, 50], 11: [6, 30, 54], 12: [6, 32, 58], 13: [6, 34, 62], 14: [6, 26, 46, 66], 15: [6, 26, 48, 70]
  };
  const VERSION_INFO = {
    7: 0x07C94, 8: 0x085BC, 9: 0x09A99, 10: 0x0A4D3, 11: 0x0BBF6, 12: 0x0C762,
    13: 0x0D847, 14: 0x0E60D, 15: 0x0F928
  };

  function dataCodewords(version) { const b = BLOCKS[version]; return b[1] * b[2] + b[3] * b[4]; }
  function totalCodewords(version) { const b = BLOCKS[version]; return dataCodewords(version) + b[0] * (b[1] + b[3]); }

  function utf8(text) {
    const out = [];
    const s = String(text);
    for (let i = 0; i < s.length; i++) {
      let c = s.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c >= 0xd800 && c <= 0xdbff) { const c2 = s.charCodeAt(++i); const cp = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00); out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63)); }
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }

  function pickVersion(bytes) {
    for (let v = 1; v <= 15; v++) {
      const bits = dataCodewords(v) * 8, count = v < 10 ? 8 : 16;
      if (bytes * 8 + 4 + count <= bits) return v;
    }
    throw new Error('Data terlalu panjang untuk QR versi 1-15');
  }

  function bitStream(bytes, version) {
    const bits = [];
    const push = (value, len) => { for (let i = len - 1; i >= 0; i--) bits.push((value >> i) & 1); };
    push(4, 4);                                   // byte mode
    push(bytes.length, version < 10 ? 8 : 16);    // character count
    bytes.forEach((b) => push(b, 8));
    const capacity = dataCodewords(version) * 8;
    push(0, Math.min(4, capacity - bits.length)); // terminator
    while (bits.length % 8) bits.push(0);
    const words = [];
    for (let i = 0; i < bits.length; i += 8) { let v = 0; for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j]; words.push(v); }
    const pads = [0xec, 0x11];
    for (let i = 0; words.length < dataCodewords(version); i++) words.push(pads[i % 2]);
    return words;
  }

  function generator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      for (let j = 0; j < poly.length; j++) { next[j] ^= poly[j]; next[j + 1] ^= mul(poly[j], EXP[i]); }
      poly = next;
    }
    return poly;
  }
  function remainder(data, degree) {
    const gen = generator(degree), buf = data.concat(new Array(degree).fill(0));
    for (let i = 0; i < data.length; i++) {
      const factor = buf[i];
      if (!factor) continue;
      for (let j = 0; j < gen.length; j++) buf[i + j] ^= mul(gen[j], factor);
    }
    return buf.slice(data.length);
  }

  function codewords(bytes, version) {
    const spec = BLOCKS[version], words = bitStream(bytes, version);
    const blocks = [];
    let offset = 0;
    for (let g = 0; g < 2; g++) {
      const count = g === 0 ? spec[1] : spec[3], size = g === 0 ? spec[2] : spec[4];
      for (let b = 0; b < count; b++) { const chunk = words.slice(offset, offset + size); offset += size; blocks.push({ data: chunk, ec: remainder(chunk, spec[0]) }); }
    }
    const out = [];
    const maxData = Math.max(...blocks.map((b) => b.data.length));
    for (let i = 0; i < maxData; i++) blocks.forEach((b) => { if (i < b.data.length) out.push(b.data[i]); });
    for (let i = 0; i < spec[0]; i++) blocks.forEach((b) => out.push(b.ec[i]));
    return out;
  }

  function blank(size) { return Array.from({ length: size }, () => new Array(size).fill(false)); }

  function build(version) {
    const size = version * 4 + 17;
    const m = blank(size), fn = blank(size);
    const set = (r, c, v) => { m[r][c] = Boolean(v); fn[r][c] = true; };
    const finder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
        const rr = r0 + r, cc = c0 + c;
        if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
        const inner = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        set(rr, cc, inner);
      }
    };
    finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
    for (let i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    ALIGN[version].forEach((r) => ALIGN[version].forEach((c) => {
      const nearFinder = (r <= 8 && c <= 8) || (r <= 8 && c >= size - 9) || (r >= size - 9 && c <= 8);
      if (nearFinder) return;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
    }));
    set(size - 8, 8, true); // dark module
    const reserveFormat = () => {
      for (let i = 0; i < 9; i++) { if (!fn[8][i]) set(8, i, false); if (!fn[i][8]) set(i, 8, false); }
      for (let i = 0; i < 8; i++) { if (!fn[8][size - 1 - i]) set(8, size - 1 - i, false); if (!fn[size - 1 - i][8]) set(size - 1 - i, 8, false); }
    };
    reserveFormat();
    if (version >= 7) {
      const v = VERSION_INFO[version];
      for (let i = 0; i < 18; i++) {
        const bit = ((v >> i) & 1) === 1, r = Math.floor(i / 3), c = i % 3;
        set(size - 11 + c, r, bit); set(r, size - 11 + c, bit);
      }
    }
    return { size, m, fn, set };
  }

  function placeData(g, words) {
    const { size, m, fn } = g;
    let bit = 0, up = true;
    const total = words.length * 8;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let i = 0; i < size; i++) {
        const row = up ? size - 1 - i : i;
        for (let k = 0; k < 2; k++) {
          const c = col - k;
          if (fn[row][c]) continue;
          let value = false;
          if (bit < total) value = ((words[bit >> 3] >> (7 - (bit & 7))) & 1) === 1;
          m[row][c] = value; bit++;
        }
      }
      up = !up;
    }
  }

  const MASKS = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (r, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
  ];

  function penalty(m) {
    const size = m.length;
    let score = 0;
    const runScore = (line) => { let run = 1, total = 0; for (let i = 1; i < line.length; i++) { if (line[i] === line[i - 1]) run++; else { if (run >= 5) total += 3 + (run - 5); run = 1; } } if (run >= 5) total += 3 + (run - 5); return total; };
    for (let r = 0; r < size; r++) { score += runScore(m[r]); score += runScore(m.map((row) => row[r])); }
    for (let r = 0; r < size - 1; r++) for (let c = 0; c < size - 1; c++) { const v = m[r][c]; if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) score += 3; }
    const hasFinder = (line, i) => {
      const pat = [true, false, true, true, true, false, true];
      for (let k = 0; k < 7; k++) if (line[i + k] !== pat[k]) return false;
      const before = line.slice(Math.max(0, i - 4), i), after = line.slice(i + 7, i + 11);
      return before.every((v) => v === false) || after.every((v) => v === false);
    };
    for (let r = 0; r < size; r++) {
      const row = m[r], col = m.map((x) => x[r]);
      for (let i = 0; i + 7 <= size; i++) { if (hasFinder(row, i)) score += 40; if (hasFinder(col, i)) score += 40; }
    }
    const dark = m.reduce((n, row) => n + row.filter(Boolean).length, 0);
    score += Math.floor(Math.abs(dark * 100 / (size * size) - 50) / 5) * 10;
    return score;
  }

  function formatBits(mask) {
    const data = (0 << 3) | mask;            // 00 = level M
    let value = data << 10;
    for (let i = 14; i >= 10; i--) if ((value >> i) & 1) value ^= 0x537 << (i - 10);
    return ((data << 10) | value) ^ 0x5412;
  }

  function applyFormat(m, mask) {
    const size = m.length, bits = formatBits(mask);
    const bit = (i) => ((bits >> i) & 1) === 1;
    /* Bit 0 is the LSB. First copy runs down column 8, second copy runs left along row 8. */
    for (let i = 0; i <= 5; i++) m[i][8] = bit(i);
    m[7][8] = bit(6); m[8][8] = bit(7); m[8][7] = bit(8);
    for (let i = 9; i <= 14; i++) m[8][14 - i] = bit(i);
    for (let i = 0; i <= 7; i++) m[8][size - 1 - i] = bit(i);
    for (let i = 8; i <= 14; i++) m[size - 15 + i][8] = bit(i);
    m[size - 8][8] = true;
  }

  /** Encode text and return { size, modules, version }. */
  function encode(text) {
    const bytes = utf8(text);
    const version = pickVersion(bytes.length);
    const words = codewords(bytes, version);
    const g = build(version);
    placeData(g, words);
    let best = null;
    for (let mask = 0; mask < 8; mask++) {
      const trial = g.m.map((row) => row.slice());
      for (let r = 0; r < g.size; r++) for (let c = 0; c < g.size; c++) if (!g.fn[r][c] && MASKS[mask](r, c)) trial[r][c] = !trial[r][c];
      applyFormat(trial, mask);
      const score = penalty(trial);
      if (!best || score < best.score) best = { score, modules: trial, mask };
    }
    return { size: g.size, modules: best.modules, version, mask: best.mask };
  }

  /** SVG string; quietZone in modules, module size in px. */
  function svg(text, options) {
    options = options || {};
    const q = encode(text), quiet = options.quiet == null ? 4 : options.quiet, unit = options.scale || 1;
    const dim = (q.size + quiet * 2) * unit;
    let path = '';
    for (let r = 0; r < q.size; r++) for (let c = 0; c < q.size; c++) if (q.modules[r][c]) path += `M${(c + quiet) * unit} ${(r + quiet) * unit}h${unit}v${unit}h-${unit}z`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" role="img" aria-label="${options.label || 'QR kod'}" shape-rendering="crispEdges"><rect width="${dim}" height="${dim}" fill="#FFFFFF"/><path d="${path}" fill="${options.dark || '#000000'}"/></svg>`;
  }

  /* ---------- EMVCo merchant payload (same structure banks and DuitNow readers use) ---------- */
  function tlv(id, value) { return id + String(value.length).padStart(2, '0') + value; }
  function crc16(text) {
    let crc = 0xffff;
    for (let i = 0; i < text.length; i++) {
      crc ^= text.charCodeAt(i) << 8;
      for (let b = 0; b < 8; b++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }

  /**
   * Build a QR payload for one invoice.
   * merchant: { name, city, proxy (DuitNow ID / phone / business reg no) }
   * With a proxy the payload carries the DuitNow merchant account block (tag 26);
   * without it the QR still encodes amount + reference but is NOT a payable DuitNow QR.
   */
  function paymentPayload(opts) {
    const name = String(opts.name || 'BJM-WORKSHOP').slice(0, 25).toUpperCase();
    const city = String(opts.city || 'PUCHONG').slice(0, 15).toUpperCase();
    const amount = Math.max(0, Math.round((Number(opts.amount) || 0) * 100) / 100).toFixed(2);
    const ref = String(opts.reference || '').replace(/[^A-Za-z0-9\-]/g, '').slice(0, 25);
    let out = tlv('00', '01');
    out += tlv('01', amount > 0 ? '12' : '11');                 // 12 = dynamic (amount set), 11 = static
    if (opts.proxy) {
      let account = tlv('00', 'A0000006150001');                 // DuitNow GUID
      account += tlv('01', opts.proxyType || '02');              // 02 = phone, 03 = business registration
      account += tlv('02', String(opts.proxy).replace(/\D/g, '') || String(opts.proxy));
      out += tlv('26', account);
    }
    out += tlv('52', '7538');                                    // merchant category: automotive service shops
    out += tlv('53', '458');                                     // MYR
    if (amount > 0) out += tlv('54', amount);
    out += tlv('58', 'MY');
    out += tlv('59', name);
    out += tlv('60', city);
    if (ref) out += tlv('62', tlv('05', ref));
    out += '6304';
    return out + crc16(out);
  }

  global.QR = { encode, svg, paymentPayload, crc16, tlv, utf8 };
})(window);

/* ==========================================================================
   photos.js — procedural demo imagery
   Seeded photos render as generated SVG "panel captures" so the gallery is
   never empty in the demo. Real uploads are stored as data URLs by store.js.
   ========================================================================== */
(function (global) {
  'use strict';

  const cache = new Map();

  const TONES = [
    ['#20262E', '#0E1116', '#FF5A1F'],
    ['#2A2118', '#12100D', '#F5B93D'],
    ['#1B2430', '#0C1015', '#5B8CFF'],
    ['#232A26', '#0D110F', '#37D39A']
  ];

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  function build(photo, job) {
    const key = photo.id + ':' + photo.kind + ':' + photo.seed;
    if (cache.has(key)) return cache.get(key);

    if (photo.dataUrl) { cache.set(key, photo.dataUrl); return photo.dataUrl; }

    const t = TONES[(photo.tone || 0) % TONES.length];
    const seed = photo.seed || 0;
    const rnd = (n) => {
      const x = Math.sin((seed + n) * 12.9898) * 43758.5453;
      return x - Math.floor(x);
    };

    const w = 640, h = 480;
    const isBefore = photo.kind === 'before';
    const isAfter = photo.kind === 'after';

    // panel seams + reflection sweeps
    let seams = '';
    for (let i = 0; i < 3; i++) {
      const x = 90 + rnd(i * 3) * 460;
      seams += `<path d="M${x} ${40 + rnd(i) * 60} Q${x + 14} ${200 + rnd(i * 2) * 60} ${x - 10} ${400 - rnd(i * 5) * 50}" stroke="${t[0]}" stroke-width="1.4" fill="none" opacity="0.85"/>`;
    }
    for (let i = 0; i < 4; i++) {
      const y = 80 + i * 90 + rnd(i * 7) * 24;
      seams += `<rect x="0" y="${y}" width="${w}" height="${5 + rnd(i) * 4}" fill="url(#sweep)" opacity="${0.05 + rnd(i * 11) * 0.05}"/>`;
    }

    // damage marks only on "before"
    let damage = '';
    if (isBefore) {
      const cx = 150 + rnd(3) * 340;
      const cy = 140 + rnd(5) * 220;
      damage = `
        <g opacity="0.9">
          <ellipse cx="${cx}" cy="${cy}" rx="${52 + rnd(2) * 34}" ry="${34 + rnd(4) * 26}" fill="#0A0C0F" opacity="0.55"/>
          <ellipse cx="${cx}" cy="${cy}" rx="${40 + rnd(2) * 26}" ry="${26 + rnd(4) * 20}" fill="#000" opacity="0.35"/>
          <path d="M${cx - 46} ${cy - 12} l18 26 l-8 30 l22 18" stroke="${t[2]}" stroke-width="2" fill="none" opacity="0.85"/>
          <path d="M${cx + 10} ${cy - 40} l-6 34 l16 12 l-10 32" stroke="${t[2]}" stroke-width="1.5" fill="none" opacity="0.6"/>
          <circle cx="${cx}" cy="${cy}" r="64" stroke="${t[2]}" stroke-width="1" fill="none" stroke-dasharray="4 6" opacity="0.5"/>
        </g>`;
    }

    // tape/masking artifacts during progress
    let tape = '';
    if (photo.kind === 'progress') {
      for (let i = 0; i < 5; i++) {
        const x = 60 + i * 118 + rnd(i) * 30;
        tape += `<rect x="${x}" y="0" width="${16 + rnd(i) * 12}" height="${h}" fill="${t[2]}" opacity="${0.07 + rnd(i * 2) * 0.05}" transform="rotate(${-8 + rnd(i * 3) * 16} ${x} ${h / 2})"/>`;
      }
    }

    const badge = isBefore ? 'SEBELUM' : isAfter ? 'SELEPAS' : 'PROSES';
    const plateText = job ? esc(job.plate) : 'BENGKEL KILAT';

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="${t[0]}"/>
          <stop offset="1" stop-color="${t[1]}"/>
        </linearGradient>
        <linearGradient id="sweep" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/>
          <stop offset="0.5" stop-color="#FFFFFF" stop-opacity="0.85"/>
          <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
        </linearGradient>
        <radialGradient id="vig" cx="0.5" cy="0.42" r="0.78">
          <stop offset="0.45" stop-color="#000" stop-opacity="0"/>
          <stop offset="1" stop-color="#000" stop-opacity="0.55"/>
        </radialGradient>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#bg)"/>
      ${seams}
      ${damage}
      ${tape}
      <rect width="${w}" height="${h}" fill="url(#vig)"/>
      <g opacity="0.5">
        <text x="22" y="${h - 46}" font-family="'JetBrains Mono',monospace" font-size="13" fill="#fff" letter-spacing="1.4">${badge}</text>
        <text x="22" y="${h - 24}" font-family="'JetBrains Mono',monospace" font-size="11" fill="${t[2]}" letter-spacing="1">${plateText}</text>
      </g>
      <g opacity="0.35">
        <circle cx="${w - 34}" cy="34" r="4" fill="${t[2]}"/>
        <text x="${w - 74}" y="38" font-family="'JetBrains Mono',monospace" font-size="10" fill="#fff">DEMO</text>
      </g>
    </svg>`;

    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    cache.set(key, url);
    return url;
  }

  global.Photos = { src: build, clear() { cache.clear(); } };
})(window);

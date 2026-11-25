/* ==========================================================================
   ui.js — icons, formatting, sheets, toasts, charts, small primitives
   ========================================================================== */
(function (global) {
  'use strict';

  const S = global.Store;

  // ---------- icons (stroke, currentColor, 24 grid) ----------
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.5 20v-6h5v6"/>',
    jobs: '<rect x="4" y="4" width="16" height="17" rx="2.5"/><path d="M9 4V3h6v1"/><path d="M8.5 10h7M8.5 14h7M8.5 18h4"/>',
    invoice: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.05A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.05A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.05a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.05a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.05a1.7 1.7 0 0 0-1.55 1Z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    chevronR: '<path d="m9 18 6-6-6-6"/>',
    chevronL: '<path d="m15 18-6-6 6-6"/>',
    chevronD: '<path d="m6 9 6 6 6-6"/>',
    arrowUp: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    arrowDown: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    camera: '<path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.9l1.3-2h6.6l1.3 2h1.9A2.5 2.5 0 0 1 21 8.5v9A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5Z"/><circle cx="12" cy="13" r="3.4"/>',
    star: '<path d="m12 3.6 2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 17l-5.3 2.8 1.1-5.9L3.5 9.8l5.9-.8Z"/>',
    wrench: '<path d="M14.5 6.5a4 4 0 1 0 5 5L21 13l-8 8-3-3 8-8Z"/><path d="M6.5 13.5 3 17l4 4 3.5-3.5"/>',
    car: '<path d="M5 16.5h14"/><path d="M6.5 16.5c-.6-2.2-.9-4.6-.4-6.3.3-1 1.2-1.7 2.2-2l1.6-.4h4.2l1.6.4c1 .3 1.9 1 2.2 2 .5 1.7.2 4.1-.4 6.3"/><path d="M7 16.5v1.8M17 16.5v1.8"/><circle cx="8.4" cy="16.6" r="1.4"/><circle cx="15.6" cy="16.6" r="1.4"/>',
    users: '<circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c0-3.4 2.9-5.6 6.5-5.6s6.5 2.2 6.5 5.6"/><path d="M16.5 5.2a3.4 3.4 0 0 1 0 6.6M18 14.8c2 .7 3.5 2.3 3.5 5.2"/>',
    clip: '<path d="M9 3h6v3H9z"/><path d="M9 4.5H6.5A1.5 1.5 0 0 0 5 6v13.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H15"/>',
    phone: '<path d="M5 3h3l2 5-2.5 1.5a12 12 0 0 0 6 6L15 13l5 2v3a2 2 0 0 1-2.2 2A17.5 17.5 0 0 1 3.5 5.2 2 2 0 0 1 5 3Z"/>',
    pin: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
    doc: '<path d="M6 3h8l5 5v13H6Z"/><path d="M14 3v5h5"/>',
    pen: '<path d="m15 4 5 5-9 9H6v-5Z"/><path d="m13 6 5 5"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>',
    print: '<path d="M7 8V3h10v5"/><rect x="4" y="8" width="16" height="8" rx="2"/><path d="M7 16h10v5H7z"/>',
    share: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.3 10.7 7.4-4.4M8.3 13.3l7.4 4.4"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.7-6"/><path d="M20 4v5h-5"/>',
    download: '<path d="M12 3v12M7 11l5 5 5-5"/><path d="M4 19h16"/>',
    bolt: '<path d="M13 2 4 14h6l-1 8 9-12h-6Z"/>',
    shield: '<path d="M12 3 5 6v6c0 4.5 3 7.6 7 9 4-1.4 7-4.5 7-9V6Z"/><path d="m9 12 2 2 4-4"/>',
    receipt: '<path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
    inbox: '<path d="M4 13h4l1.5 3h5L16 13h4"/><path d="M4 13V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7l-2 7H6Z"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6v.4"/>',
    alert: '<path d="M12 3 2.5 20h19Z"/><path d="M12 9v5M12 17.2v.3"/>',
    logout: '<path d="M9 4H5v16h4"/><path d="M13 8l4 4-4 4M17 12H9"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2s-.7-2-2-2h-2a3 3 0 0 1 0-6h5a3 3 0 0 0 3-3c0-2.6-2.7-5-6-5Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7.5" r="1"/><circle cx="15" cy="7" r="1"/>',
    sparkle: '<path d="m12 3 1.9 5.4L19.5 10l-5.6 1.6L12 17l-1.9-5.4L4.5 10l5.6-1.6Z"/><path d="M18 16.5 19 19l2.5 1-2.5 1-1 2.5-1-2.5L14.5 20l2.5-1Z"/>',
    folder: '<path d="M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v11H3Z"/><path d="M3 10h18"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z"/><path d="M10 21h4"/>',
    filter: '<path d="M3 5h18M6 12h12M10 19h4"/>',
    message: '<path d="M21 12a8 8 0 0 1-8 8H4l2-4a8 8 0 1 1 15-4Z"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>'
  };

  function icon(name, cls) {
    const path = P[name];
    if (!path) return '';
    return `<svg class="${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  }

  // ---------- formatting ----------
  const MONTHS_MS = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogos', 'Sep', 'Okt', 'Nov', 'Dis'];
  const DOW_MS = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
  const DOW_SHORT = ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'];

  function fmtDate(d, style) {
    const x = d instanceof Date ? d : new Date(d);
    if (isNaN(x)) return '—';
    const day = x.getDate();
    const mon = MONTHS_SHORT[x.getMonth()];
    if (style === 'long') return `${day} ${MONTHS_MS[x.getMonth()]} ${x.getFullYear()}`;
    if (style === 'dow') return `${DOW_MS[x.getDay()]}, ${day} ${MONTHS_MS[x.getMonth()]}`;
    if (style === 'time') return `${pad2(x.getHours())}:${pad2(x.getMinutes())}`;
    return `${day} ${mon}`;
  }
  const pad2 = (n) => String(n).padStart(2, '0');

  function relTime(d) {
    const then = d instanceof Date ? d : new Date(d);
    const diff = Date.now() - then.getTime();
    const min = Math.round(diff / 60000);
    if (min < 1) return 'baru sahaja';
    if (min < 60) return `${min} min lalu`;
    const hr = Math.round(min / 60);
    if (hr < 24) return `${hr} jam lalu`;
    const d2 = Math.round(hr / 24);
    if (d2 === 1) return 'semalam';
    if (d2 < 30) return `${d2} hari lalu`;
    const mo = Math.round(d2 / 30);
    return `${mo} bulan lalu`;
  }

  function daysUntil(d) {
    const x = d instanceof Date ? d : new Date(d);
    const a = S.startOfDay(new Date());
    const b = S.startOfDay(x);
    return Math.round((b - a) / 86400000);
  }

  function initials(name) {
    return String(name || '?')
      .replace(/^(En\.|Encik|Puan|Ms\.|Mr\.|Dato'|Datin|Hj\.|Hjh\.)\s*/i, '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // ---------- toasts ----------
  let toastTimer = null;
  function toast(msg, kind) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast toast-' + (kind || 'ok');
    const ic = kind === 'bad' ? 'alert' : kind === 'warn' ? 'alert' : 'checkCircle';
    el.innerHTML = `${icon(ic)}<span>${esc(msg)}</span>`;
    root.appendChild(el);
    setTimeout(() => {
      el.classList.add('is-out');
      setTimeout(() => el.remove(), 240);
    }, 2400);
  }

  // ---------- sheet ----------
  let openSheetEl = null;

  function closeSheet() {
    const el = openSheetEl;
    if (!el) return;
    openSheetEl = null;
    el.dataset.closed = '1';
    el.style.pointerEvents = 'none';
    el.classList.remove('is-open');
    setTimeout(() => el.remove(), 320);
    document.body.style.overflow = '';
  }

  function sheet(opts) {
    closeSheet();
    const root = document.getElementById('sheet-root');
    const el = document.createElement('div');
    el.className = 'sheet';
    el.innerHTML = `
      <div class="sheet-backdrop" data-sheet-close></div>
      <section class="sheet-dialog" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <div class="sheet-head">
          <div class="grow">
            <div class="sheet-title" id="sheet-title">${esc(opts.title || '')}</div>
            ${opts.sub ? `<div class="sheet-sub">${esc(opts.sub)}</div>` : ''}
          </div>
          <button class="sheet-close" data-sheet-close aria-label="Tutup">${icon('x')}</button>
        </div>
        <div class="sheet-body">${opts.body || ''}</div>
        ${opts.foot ? `<div class="sheet-foot">${opts.foot}</div>` : ''}
      </section>`;
    root.appendChild(el);
    openSheetEl = el;
    document.body.style.overflow = 'hidden';

    el.addEventListener('click', (e) => {
      if (el.dataset.closed) return;
      if (e.target.closest('[data-sheet-close]')) { closeSheet(); return; }
      const act = e.target.closest('[data-act]');
      if (act && opts.onAct) opts.onAct(act.dataset.act, act.dataset, el, e);
    });
    if (opts.onMount) opts.onMount(el);
    requestAnimationFrame(() => {
      el.classList.add('is-open');
      const first = el.querySelector('.input, .textarea, select');
      if (first && opts.focus !== false) {
        if (!('ontouchstart' in window)) first.focus();
      }
    });
    return el;
  }

  // ---------- charts ----------
  function barChart(data, opts) {
    const o = Object.assign({ height: 150, gap: 10, accentLast: true }, opts || {});
    const w = 600, h = o.height, padB = 28, padT = 20, plot = h - padB - padT;
    const max = Math.max(1, ...data.map((d) => d.value));
    const bw = Math.min(52, (w - o.gap * (data.length - 1)) / data.length - 10);
    const step = w / data.length;
    const grid = [0, .5, 1].map((ratio) => `<line class="chart-grid-line" x1="0" x2="${w}" y1="${padT + plot * ratio}" y2="${padT + plot * ratio}"/>`).join('');
    const bars = data.map((d, i) => {
      const bh = Math.max(3, (d.value / max) * plot);
      const x = i * step + (step - bw) / 2;
      const y = h - padB - bh;
      const last = i === data.length - 1;
      const fill = last && o.accentLast ? 'var(--primary)' : 'var(--border-strong)';
      return `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="5" fill="${fill}"/><text x="${x + bw / 2}" y="${h - 8}" text-anchor="middle" font-size="11" font-family="'DM Sans',sans-serif" fill="var(--muted)">${esc(d.label)}</text><text x="${x + bw / 2}" y="${Math.max(11, y - 7)}" text-anchor="middle" font-size="10" opacity="${d.value ? 0.9 : 0}" font-family="'DM Sans',sans-serif" fill="var(--muted)">${d.value && opts && opts.short ? S.moneyShort(d.value).replace('RM ', '') : ''}</text>`;
    }).join('');
    return `<div class="chart-wrap"><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Carta hasil diterima enam bulan">${grid}${bars}</svg></div>`;
  }

  function donut(segments, opts) {
    const size = 132, r = 52, cx = size / 2, cy = size / 2, stroke = 15;
    const total = segments.reduce((s, x) => s + x.value, 0) || 1;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    const arcs = segments.map((seg) => {
      const len = (seg.value / total) * circ;
      const el = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${seg.color}" stroke-width="${stroke}"
        stroke-dasharray="${len} ${circ - len}" stroke-dashoffset="${-offset}" stroke-linecap="butt"
        transform="rotate(-90 ${cx} ${cy})"/>`;
      offset += len;
      return el;
    }).join('');
    const center = opts && opts.center ? `
      <text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="24" font-weight="700"
        font-family="'Space Grotesk',sans-serif" fill="var(--ink)">${esc(opts.center)}</text>
      <text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="9.5"
        font-family="'JetBrains Mono',monospace" fill="var(--ink-3)" letter-spacing="1">${esc(opts.label || '')}</text>` : '';
    return `<div class="chart-wrap" style="max-width:${size}px">
      <svg viewBox="0 0 ${size} ${size}" role="img" aria-label="Carta donat">
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--surface-3)" stroke-width="${stroke}"/>
        ${arcs}${center}
      </svg></div>`;
  }

  function sparkline(values, opts) {
    const o = Object.assign({ stroke: 'var(--accent)', fill: true, h: 44 }, opts || {});
    const w = 200, h = o.h, pad = 3;
    const max = Math.max(1, ...values), min = Math.min(...values);
    const range = Math.max(1, max - min);
    const pts = values.map((v, i) => {
      const x = pad + (i / Math.max(1, values.length - 1)) * (w - pad * 2);
      const y = h - pad - ((v - min) / range) * (h - pad * 2);
      return [x, y];
    });
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const area = `${d} L${w - pad} ${h} L${pad} ${h} Z`;
    return `<div class="chart-wrap"><svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
      ${o.fill ? `<path d="${area}" fill="${o.stroke}" opacity="0.12"/>` : ''}
      <path d="${d}" fill="none" stroke="${o.stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg></div>`;
  }

  function meter(value, max, cls) {
    const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
    return `<div class="meter ${cls || ''}"><i style="width:${pct.toFixed(1)}%"></i></div>`;
  }

  function stars(rating, size) {
    let out = '<span class="stars">';
    for (let i = 1; i <= 5; i++) {
      out += `<svg class="${i <= Math.round(rating) ? '' : 'off'}" viewBox="0 0 24 24" fill="currentColor" stroke="none" style="${size ? `width:${size}px;height:${size}px` : ''}"><path d="m12 3.6 2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 17l-5.3 2.8 1.1-5.9L3.5 9.8l5.9-.8Z"/></svg>`;
    }
    return out + '</span>';
  }

  // ---------- misc ----------
  function statusBadge(status) {
    if (status === 'paid') return '<span class="badge badge-ok"><i class="bdot"></i>Berbayar</span>';
    if (status === 'partial') return '<span class="badge badge-warn"><i class="bdot"></i>Sebahagian</span>';
    return '<span class="badge badge-bad"><i class="bdot"></i>Belum bayar</span>';
  }

  function stageBadge(job) {
    const stage = S.stageInfo(job.stage);
    const overdue = S.isOverdue(job);
    if (job.closedAt) return '<span class="badge badge-neutral"><i class="bdot"></i>Selesai</span>';
    if (overdue) return '<span class="badge badge-bad"><i class="bdot"></i>Lewat</span>';
    return `<span class="badge badge-accent"><i class="bdot"></i>${esc(stage.short)}</span>`;
  }

  function emptyState(title, text, iconName, actionHtml) {
    return `<div class="empty">
      <div class="empty-icon">${icon(iconName || 'inbox')}</div>
      <div class="empty-title">${esc(title)}</div>
      ${text ? `<div class="empty-text">${esc(text)}</div>` : ''}
      ${actionHtml || ''}
    </div>`;
  }

  function logo(cls) {
    return `<span class="brand-logo ${cls || ''}"><img src="icons/bjm-logo.jpg" alt="BJM-WORKSHOP"></span>`;
  }

  function avatar(name, cls, image) {
    return `<div class="avatar ${cls || ''}">${image ? `<img src="${esc(image)}" alt="">` : esc(initials(name))}</div>`;
  }

  function ring(value, max, size, label) {
    const s = size || 64, r = s / 2 - 5, circ = 2 * Math.PI * r;
    const pct = Math.max(0, Math.min(1, value / Math.max(1, max)));
    return `<div class="chart-wrap" style="width:${s}px">
      <svg viewBox="0 0 ${s} ${s}" aria-hidden="true">
        <circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="none" stroke="var(--surface-3)" stroke-width="5"/>
        <circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="none" stroke="var(--accent)" stroke-width="5"
          stroke-linecap="round" stroke-dasharray="${circ * pct} ${circ}" transform="rotate(-90 ${s / 2} ${s / 2})"/>
        <text x="${s / 2}" y="${s / 2 + 4}" text-anchor="middle" font-size="${s * 0.24}" font-weight="700"
          font-family="'Space Grotesk',sans-serif" fill="var(--ink)">${esc(label != null ? label : Math.round(pct * 100))}</text>
      </svg></div>`;
  }

  global.UI = {
    icon, esc, initials, toast, sheet, closeSheet,
    fmtDate, relTime, daysUntil, pad2,
    MONTHS_MS, MONTHS_SHORT, DOW_MS, DOW_SHORT,
    barChart, donut, sparkline, meter, stars, ring,
    statusBadge, stageBadge, emptyState, avatar, logo
  };
})(window);

/* BJM-WORKSHOP — InteractiveCarDiagram.
   Plain-JS port of the requested component (this project has no build step, so no .tsx).
   Pins store x/y as percentages so positions survive resizing and printing. */
(function (global) {
  'use strict';
  const S = global.Store, U = global.UI;
  const VIEW_LABELS = { depan: 'Depan', belakang: 'Belakang', kiri: 'Sisi Kiri', kanan: 'Sisi Kanan', atas: 'Atas' };
  const INK = '#172033', FILL = '#F8FAFD', GLASS = '#DCE8F5';

  const wheel = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${INK}"/><circle cx="${cx}" cy="${cy}" r="${r * 0.52}" fill="#E4EAF2" stroke="${INK}" stroke-width="2"/>`;
  const body = (d) => `<path d="${d}" fill="${FILL}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`;
  const glass = (d) => `<path d="${d}" fill="${GLASS}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`;
  const line = (d) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`;

  /* Clean line-art cars, one per view. All use a 400 x 240 box. */
  const CARS = {
    kiri: () => body('M28 160 L30 138 Q34 128 56 122 L108 112 Q134 80 176 74 L244 74 Q286 78 312 108 L352 120 Q372 126 374 146 L374 160 Q374 170 362 170 L338 170 M92 170 L62 170 Q28 170 28 160')
      + glass('M122 110 Q142 86 178 82 L196 82 L196 110 Z') + glass('M206 82 L244 82 Q276 86 296 110 L206 110 Z')
      + line('M200 82 L200 150 M120 150 L330 150') + line('M60 126 L100 120 M340 124 L366 130')
      + wheel(88, 168, 27) + wheel(314, 168, 27),
    kanan: () => `<g transform="translate(400 0) scale(-1 1)">${CARS.kiri()}</g>`,
    depan: () => body('M92 168 L92 122 Q94 100 112 92 L136 62 Q146 52 166 52 L234 52 Q254 52 264 62 L288 92 Q306 100 308 122 L308 168 Z')
      + glass('M148 64 L252 64 L274 92 L126 92 Z') + body('M104 150 L296 150 L296 176 Q296 184 286 184 L114 184 Q104 184 104 176 Z')
      + `<rect x="106" y="106" width="46" height="24" rx="8" fill="#FFFFFF" stroke="${INK}" stroke-width="2"/><rect x="248" y="106" width="46" height="24" rx="8" fill="#FFFFFF" stroke="${INK}" stroke-width="2"/>`
      + `<rect x="166" y="116" width="68" height="20" rx="5" fill="${GLASS}" stroke="${INK}" stroke-width="1.8"/>` + line('M174 126 L226 126')
      + `<rect x="62" y="136" width="32" height="64" rx="9" fill="${INK}"/><rect x="306" y="136" width="32" height="64" rx="9" fill="${INK}"/>`,
    belakang: () => body('M92 168 L92 124 Q94 102 112 96 L134 64 Q144 54 164 54 L236 54 Q256 54 266 64 L288 96 Q306 102 308 124 L308 168 Z')
      + glass('M150 66 L250 66 L270 94 L130 94 Z') + body('M104 152 L296 152 L296 176 Q296 184 286 184 L114 184 Q104 184 104 176 Z')
      + `<rect x="104" y="108" width="44" height="22" rx="7" fill="#F8D9DC" stroke="${INK}" stroke-width="2"/><rect x="252" y="108" width="44" height="22" rx="7" fill="#F8D9DC" stroke="${INK}" stroke-width="2"/>`
      + `<rect x="166" y="124" width="68" height="20" rx="4" fill="#FFFFFF" stroke="${INK}" stroke-width="1.8"/>` + line('M176 134 L224 134')
      + `<rect x="62" y="138" width="32" height="62" rx="9" fill="${INK}"/><rect x="306" y="138" width="32" height="62" rx="9" fill="${INK}"/>`,
    atas: () => `<rect x="86" y="30" width="34" height="62" rx="9" fill="${INK}"/><rect x="280" y="30" width="34" height="62" rx="9" fill="${INK}"/><rect x="86" y="150" width="34" height="62" rx="9" fill="${INK}"/><rect x="280" y="150" width="34" height="62" rx="9" fill="${INK}"/>`
      + body('M120 28 Q200 12 280 28 Q300 40 300 70 L300 170 Q300 200 280 212 Q200 228 120 212 Q100 200 100 170 L100 70 Q100 40 120 28 Z')
      + glass('M126 84 Q200 72 274 84 L284 110 L116 110 Z') + glass('M120 150 L280 150 L270 176 Q200 186 130 176 Z')
      + `<rect x="130" y="112" width="140" height="36" rx="10" fill="#FFFFFF" stroke="${INK}" stroke-width="1.8"/>` + line('M200 30 L200 78 M200 186 L200 214')
  };

  function sceneImage(est, view) {
    const custom = est.customImages && est.customImages[view];
    if (custom) return `<img class="dg-photo" src="${U.esc(custom)}" alt="Gambar kereta ${VIEW_LABELS[view]}" draggable="false">`;
    return `<svg class="dg-svg" viewBox="0 0 400 240" role="img" aria-label="Lakaran kereta ${VIEW_LABELS[view]}">${CARS[view]()}</svg>`;
  }

  function pinHtml(est, pin, number, mode) {
    const done = Boolean(pin.part);
    const label = done ? `${pin.part} \u2014 ${pin.damageType || 'rosak'}` : 'Belum berlabel';
    return `<button type="button" class="dg-pin ${done ? 'is-done' : 'is-open'}" data-pin="${U.esc(pin.id)}" style="left:${pin.x}%;top:${pin.y}%" aria-label="Pin ${number}: ${U.esc(label)}" title="${U.esc(label)}"><span>${number}</span></button>`;
  }

  function pinNumber(est, pin) { return est.pins.indexOf(pin) + 1; }

  /** Static scene (used by print too): picture + numbered pins. */
  function sceneHtml(est, view, mode) {
    const pins = est.pins.filter((p) => p.view === view);
    return `<div class="dg-stage" data-view="${view}">${sceneImage(est, view)}${pins.map((p) => pinHtml(est, p, pinNumber(est, p), mode)).join('')}</div>`;
  }

  /** Full interactive component. mode: 'edit' | 'view'. */
  function render(est, view, mode) {
    const edit = mode === 'edit';
    const tabs = S.EST_VIEWS.map((id) => {
      const n = est.pins.filter((p) => p.view === id).length;
      return `<button type="button" role="tab" class="dg-tab ${id === view ? 'is-active' : ''}" aria-selected="${id === view}" data-dg-view="${id}">${VIEW_LABELS[id]}${n ? `<b>${n}</b>` : ''}</button>`;
    }).join('');
    const hasCustom = Boolean(est.customImages && est.customImages[view]);
    const tools = edit ? `<div class="dg-tools"><button type="button" class="btn btn-outline btn-sm" data-dg-upload>${U.icon('camera')} Upload gambar kereta</button>${hasCustom ? '<button type="button" class="btn btn-ghost btn-sm" data-dg-reset>Reset ke gambar default</button>' : ''}</div>` : '';
    const hint = edit ? 'Tekan di atas gambar untuk letak pin. Seret pin untuk alih.' : 'Tekan pin untuk lihat butiran kerosakan.';
    return `<div class="dg" data-mode="${mode}" data-est="${U.esc(est.id)}" data-view="${view}"><div class="dg-tabs" role="tablist" aria-label="Pandangan kereta">${tabs}</div>${tools}<div class="dg-board">${sceneHtml(est, view, mode)}</div><p class="dg-hint">${hint}</p><div class="dg-legend"><span><i class="dg-dot is-open"></i>Belum berlabel</span><span><i class="dg-dot is-done"></i>Sudah berlabel</span></div></div>`;
  }

  /** Pointer logic: add pin on tap, drag existing pins. Safe to call once per render. */
  function attach(root, opts) {
    const board = root.querySelector('.dg-board');
    if (!board || root.dataset.mode !== 'edit') return;
    let drag = null;
    const percent = (event, stage) => {
      const box = stage.getBoundingClientRect();
      return { x: Math.max(1, Math.min(99, (event.clientX - box.left) / box.width * 100)), y: Math.max(1, Math.min(99, (event.clientY - box.top) / box.height * 100)) };
    };
    board.addEventListener('pointerdown', (event) => {
      const pin = event.target.closest('.dg-pin');
      if (!pin) return;
      drag = { el: pin, id: pin.dataset.pin, stage: pin.closest('.dg-stage'), moved: false, sx: event.clientX, sy: event.clientY };
      try { pin.setPointerCapture(event.pointerId); } catch (e) { /* synthetic events */ }
      event.preventDefault();
    });
    board.addEventListener('pointermove', (event) => {
      if (!drag) return;
      if (!drag.moved && Math.hypot(event.clientX - drag.sx, event.clientY - drag.sy) < 5) return;
      drag.moved = true;
      const p = percent(event, drag.stage);
      drag.el.style.left = p.x + '%'; drag.el.style.top = p.y + '%';
      drag.last = p;
    });
    const finish = () => {
      if (!drag) return;
      const done = drag; drag = null;
      if (done.moved && done.last) { S.moveEstimatePin(root.dataset.est, done.id, done.last.x, done.last.y); done.el.dataset.justMoved = '1'; setTimeout(() => { delete done.el.dataset.justMoved; }, 0); }
      else opts.onOpenPin(done.id);
    };
    board.addEventListener('pointerup', finish);
    board.addEventListener('pointercancel', () => { drag = null; });
    board.addEventListener('click', (event) => {
      if (event.target.closest('.dg-pin')) return;
      const stage = event.target.closest('.dg-stage');
      if (!stage) return;
      const p = percent(event, stage);
      const pin = S.addEstimatePin(root.dataset.est, stage.dataset.view, p.x, p.y);
      if (pin) opts.onNewPin(pin.id);
    });
  }

  global.Diagram = { VIEW_LABELS, render, attach, sceneHtml, pinNumber };
})(window);

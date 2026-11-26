/* BJM-WORKSHOP — estimate interactions: pin label popup, signature pad, print preview, workflow actions. */
(function (global) {
  'use strict';
  const S = global.Store, U = global.UI, D = global.Diagram, E = global.Estimates;
  const esc = (v) => U.esc(v);
  let ctx = { rerender() {}, route() {}, state: {} };

  const option = (list, selected) => list.map((v) => `<option value="${esc(v)}" ${v === selected ? 'selected' : ''}>${esc(v)}</option>`).join('');
  const currentEst = () => S.estimateById(ctx.state.estimateId);

  /* ---------- diagram wiring ---------- */
  function mountDiagram() {
    const est = currentEst(), holder = document.getElementById('est-diagram');
    if (!est || !holder) return;
    const root = holder.querySelector('.dg');
    if (!root) return;
    const edit = root.dataset.mode === 'edit';
    D.attach(root, { onNewPin: (id) => { ctx.rerender(); openPinSheet(id, true); }, onOpenPin: (id) => openPinSheet(id, false) });
    if (!edit) root.addEventListener('click', (event) => { const pin = event.target.closest('.dg-pin'); if (pin) openPinSheet(pin.dataset.pin, false); });
  }

  function viewOnlyPin(est, pin) {
    const sev = S.EST_SEVERITY[pin.severity] || '';
    const rows = [['Part', pin.part || 'Belum berlabel'], ['Jenis kerosakan', pin.damageType], ['Kerja', pin.workType], ['Kategori', (S.EST_CATEGORIES[pin.category] || {}).label], ['Tahap', sev], ['Nota', pin.note], ['Anggaran', pin.part ? S.money(pin.price) : '']].filter((r) => r[1]);
    U.sheet({ title: `Pin ${D.pinNumber(est, pin)}`, sub: D.VIEW_LABELS[pin.view], body: `<dl class="info-list">${rows.map(([k, v]) => `<div class="info-row"><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`, foot: '<button class="btn btn-outline" data-sheet-close>Tutup</button>' });
  }

  function openPinSheet(pinId, isNew) {
    const est = currentEst(); if (!est) return;
    const pin = est.pins.find((p) => p.id === pinId); if (!pin) return;
    const editable = S.session().role !== 'customer' && (est.status === 'draf' || est.status === 'menunggu');
    if (!editable) { viewOnlyPin(est, pin); return; }
    const parts = S.estimateParts();
    const catOpts = Object.entries(S.EST_CATEGORIES).map(([id, c]) => `<option value="${id}" ${pin.category === id ? 'selected' : ''}>${esc(c.label)}</option>`).join('');
    const sevOpts = Object.entries(S.EST_SEVERITY).map(([id, l]) => `<option value="${id}" ${pin.severity === id ? 'selected' : ''}>${l}</option>`).join('');
    const body = `<form class="form-grid" id="pin-form" novalidate>
      <div class="field"><label class="label" for="pin-part">Part kereta</label><div class="row row-2"><select class="select grow" id="pin-part" name="part"><option value="">Pilih part\u2026</option>${option(parts, pin.part)}${pin.part && !parts.includes(pin.part) ? `<option selected value="${esc(pin.part)}">${esc(pin.part)}</option>` : ''}</select><button type="button" class="btn btn-outline" data-act="add-part">${U.icon('plus')} Part baru</button></div></div>
      <div class="field-row"><div class="field"><label class="label" for="pin-damage">Jenis kerosakan</label><select class="select" id="pin-damage" name="damageType"><option value="">Pilih\u2026</option>${option(S.EST_DAMAGE, pin.damageType)}</select></div><div class="field"><label class="label" for="pin-work">Kerja</label><select class="select" id="pin-work" name="workType"><option value="">Pilih\u2026</option>${option(S.EST_WORK, pin.workType)}</select></div></div>
      <div class="field-row"><div class="field"><label class="label" for="pin-cat">Kategori</label><select class="select" id="pin-cat" name="category">${catOpts}</select></div><div class="field"><label class="label" for="pin-sev">Tahap</label><select class="select" id="pin-sev" name="severity">${sevOpts}</select></div></div>
      <div class="field"><label class="label" for="pin-price">Anggaran harga (RM)</label><div class="input-group"><span class="input-prefix">RM</span><input class="input mono" id="pin-price" name="price" type="number" min="0" step="0.01" inputmode="decimal" value="${pin.price || ''}"></div></div>
      <div class="field"><label class="label" for="pin-note">Nota</label><textarea class="textarea" id="pin-note" name="note" placeholder="Contoh: kemek dalam di bahagian tengah">${esc(pin.note)}</textarea></div></form>`;
    U.sheet({
      title: `Pin ${D.pinNumber(est, pin)}`, sub: `${D.VIEW_LABELS[pin.view]} \u00b7 ${pin.part ? 'Kemas kini label' : 'Label baharu'}`, body,
      foot: '<button class="btn btn-danger" data-act="delete-pin">Padam pin</button><button class="btn btn-primary" data-act="save-pin">Simpan label</button>',
      onAct(action, data, el) {
        if (action === 'delete-pin') { S.removeEstimatePin(est.id, pin.id); U.closeSheet(); ctx.rerender(); U.toast('Pin dan item dipadam', 'ok'); return; }
        if (action === 'add-part') { askPart(el); return; }
        if (action === 'save-pin') {
          const form = el.querySelector('#pin-form'), values = Object.fromEntries(new FormData(form).entries());
          if (!values.part) { U.toast('Pilih part kereta dahulu', 'warn'); return; }
          S.saveEstimatePin(est.id, pin.id, values); U.closeSheet(); ctx.rerender(); U.toast('Label disimpan dan jadual dikemas kini', 'ok');
        }
      }
    });
  }

  function askPart(sheetEl) {
    const field = sheetEl.querySelector('#pin-part').closest('.field');
    if (field.querySelector('.new-part')) return;
    field.insertAdjacentHTML('beforeend', '<div class="new-part row row-2 mt-2"><input class="input grow" id="new-part-name" placeholder="Nama part baru" aria-label="Nama part baru"><button type="button" class="btn btn-primary" data-act="confirm-part">Tambah</button></div>');
    const input = field.querySelector('#new-part-name'); input.focus();
    field.querySelector('[data-act="confirm-part"]').addEventListener('click', () => {
      const name = S.addCustomPart(input.value);
      if (!name) { U.toast('Taip nama part dahulu', 'warn'); return; }
      const select = sheetEl.querySelector('#pin-part');
      if (![...select.options].some((o) => o.value === name)) select.insertAdjacentHTML('beforeend', `<option value="${esc(name)}">${esc(name)}</option>`);
      select.value = name; field.querySelector('.new-part').remove(); U.toast('Part disimpan untuk kegunaan akan datang', 'ok');
    });
  }

  /* ---------- signature pad ---------- */
  function openSignature(who) {
    const est = currentEst(); if (!est) return;
    const title = who === 'customer' ? 'Tandatangan pelanggan' : 'Tandatangan pemilik';
    const body = `<div class="sig-pad-wrap"><canvas class="sig-pad" id="sig-pad" aria-label="Ruang tandatangan"></canvas></div><p class="small muted mt-2">Lukis tandatangan dengan jari atau tetikus, atau upload gambar tandatangan.</p>`;
    U.sheet({
      title, body, foot: '<button class="btn btn-ghost" data-act="sig-clear">Clear</button><button class="btn btn-outline" data-act="sig-upload">Upload gambar</button><button class="btn btn-primary" data-act="sig-save">Simpan</button>',
      onMount(el) { setTimeout(() => setupPad(el.querySelector('#sig-pad')), 30); },
      onAct(action, data, el) {
        const pad = el.querySelector('#sig-pad');
        if (action === 'sig-clear') { clearPad(pad); return; }
        if (action === 'sig-upload') { pickImage(1000, (url) => { drawImage(pad, url); }); return; }
        if (action === 'sig-save') { if (!pad._inked) { U.toast('Tandatangan masih kosong', 'warn'); return; } S.setEstimateSignature(est.id, who, trimSignature(pad)); U.closeSheet(); ctx.rerender(); U.toast('Tandatangan disimpan', 'ok'); }
      }
    });
  }
  function setupPad(canvas) {
    if (!canvas) return;
    const ratio = Math.max(1, global.devicePixelRatio || 1), box = canvas.getBoundingClientRect();
    canvas.width = Math.max(300, box.width) * ratio; canvas.height = Math.max(150, box.height) * ratio;
    const c = canvas.getContext('2d'); if (!c) return;
    c.scale(ratio, ratio); c.lineWidth = 2.4; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#172033';
    canvas._inked = false; let drawing = false;
    const at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', (e) => { drawing = true; const [x, y] = at(e); c.beginPath(); c.moveTo(x, y); c.lineTo(x + .1, y + .1); c.stroke(); canvas._inked = true; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } e.preventDefault(); });
    canvas.addEventListener('pointermove', (e) => { if (!drawing) return; const [x, y] = at(e); c.lineTo(x, y); c.stroke(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => canvas.addEventListener(n, () => { drawing = false; }));
  }
  /* Crop to the ink and cap the size, so a stored signature never overflows its box or bloats localStorage. */
  function trimSignature(canvas) {
    const w = canvas.width, h = canvas.height, g = canvas.getContext('2d');
    let data; try { data = g.getImageData(0, 0, w, h).data; } catch (e) { return canvas.toDataURL('image/png'); }
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return canvas.toDataURL('image/png');
    const m = 6; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w - 1, x1 + m); y1 = Math.min(h - 1, y1 + m);
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1, k = Math.min(1, 420 / cw, 160 / ch);
    const out = document.createElement('canvas'); out.width = Math.max(1, Math.round(cw * k)); out.height = Math.max(1, Math.round(ch * k));
    out.getContext('2d').drawImage(canvas, x0, y0, cw, ch, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  }
  function clearPad(canvas) { const c = canvas.getContext('2d'); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height); c.restore(); canvas._inked = false; }
  function drawImage(canvas, url) {
    const img = new Image(); img.onload = () => { clearPad(canvas); const r = canvas.getBoundingClientRect(), scale = Math.min(r.width / img.width, r.height / img.height); const w = img.width * scale, h = img.height * scale; canvas.getContext('2d').drawImage(img, (r.width - w) / 2, (r.height - h) / 2, w, h); canvas._inked = true; }; img.src = url;
  }

  /* ---------- images (downscaled so localStorage does not fill up) ---------- */
  function pickImage(maxSide, done) {
    const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files && input.files[0]; if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { const img = new Image(); img.onload = () => { const k = Math.min(1, maxSide / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const g = c.getContext('2d'); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); done(c.toDataURL('image/jpeg', 0.78)); }; img.onerror = () => U.toast('Gambar tidak dapat dibaca', 'bad'); img.src = reader.result; };
      reader.readAsDataURL(file);
    };
    input.click();
  }

  /* ---------- print preview ---------- */
  function openPrint(est) {
    U.sheet({
      title: 'Pratonton cetakan', sub: `${est.id} \u00b7 A4, satu helaian`, body: `<div class="pr-preview">${E.printHtml(est)}</div>`,
      foot: '<button class="btn btn-ghost" data-sheet-close>Tutup</button><button class="btn btn-primary" data-act="do-print">' + U.icon('print') + ' Cetak / simpan PDF</button>',
      onAct(action) { if (action !== 'do-print') return; const layer = document.getElementById('print-layer'); layer.innerHTML = E.printHtml(est); document.body.classList.add('is-printing-est'); const done = () => { layer.innerHTML = ''; document.body.classList.remove('is-printing-est'); global.removeEventListener('afterprint', done); }; global.addEventListener('afterprint', done); global.print(); setTimeout(done, 1500); }
    });
  }

  /* ---------- sheets for new estimate / manual item / reject ---------- */
  function openNewEstimate() {
    const body = '<form class="form-grid" id="est-form" novalidate><div class="field"><label class="label" for="ne-name">Nama pelanggan</label><input class="input" id="ne-name" name="customer" required></div><div class="field-row"><div class="field"><label class="label" for="ne-plate">No. plat</label><input class="input mono" id="ne-plate" name="plate" required autocapitalize="characters"></div><div class="field"><label class="label" for="ne-phone">Telefon</label><input class="input" id="ne-phone" name="phone" inputmode="tel"></div></div><div class="field-row"><div class="field"><label class="label" for="ne-make">Jenama</label><input class="input" id="ne-make" name="make" required></div><div class="field"><label class="label" for="ne-model">Model</label><input class="input" id="ne-model" name="model" required></div></div><div class="field"><label class="label" for="ne-colour">Warna</label><input class="input" id="ne-colour" name="colour"></div></form>';
    U.sheet({ title: 'Buat anggaran baru', sub: 'Maklumat asas kenderaan. Kerosakan ditanda pada diagram.', body, foot: '<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-primary" data-act="create-est">Buat anggaran</button>', onAct(action, data, el) { if (action !== 'create-est') return; const form = el.querySelector('#est-form'); if (!global.Controls.validate(form)) return; const est = S.createEstimate(Object.fromEntries(new FormData(form).entries())); U.closeSheet(); ctx.route('#/anggaran/' + est.id); U.toast(`${est.id} dibuka sebagai draf`, 'ok'); } });
  }
  function openManualItem(estId) {
    const cats = Object.entries(S.EST_CATEGORIES).map(([id, c]) => `<option value="${id}">${esc(c.label)}</option>`).join('');
    const body = `<form class="form-grid" id="mi-form" novalidate><div class="field"><label class="label" for="mi-desc">Perihal</label><input class="input" id="mi-desc" name="desc" required></div><div class="field"><label class="label" for="mi-cat">Kategori</label><select class="select" id="mi-cat" name="category">${cats}</select></div><div class="field-row"><div class="field"><label class="label" for="mi-qty">Kuantiti</label><input class="input mono" id="mi-qty" name="qty" type="number" min="1" value="1"></div><div class="field"><label class="label" for="mi-price">Harga seunit (RM)</label><input class="input mono" id="mi-price" name="price" type="number" min="0" step="0.01" required></div></div><div class="field-row"><div class="field"><label class="label" for="mi-damage">Jenis rosak</label><input class="input" id="mi-damage" name="damageType"></div><div class="field"><label class="label" for="mi-work">Kerja</label><input class="input" id="mi-work" name="workType"></div></div></form>`;
    U.sheet({ title: 'Tambah item manual', body, foot: '<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-primary" data-act="save-mi">Tambah item</button>', onAct(action, data, el) { if (action !== 'save-mi') return; const form = el.querySelector('#mi-form'); if (!global.Controls.validate(form)) return; S.addEstimateItem(estId, Object.fromEntries(new FormData(form).entries())); U.closeSheet(); ctx.rerender(); U.toast('Item ditambah', 'ok'); } });
  }
  function confirm(opts) {
    U.sheet({ title: opts.title, sub: opts.sub || '', body: `<div class="confirm-layout"><span class="confirm-icon ${opts.danger ? 'is-danger' : ''}">${U.icon(opts.danger ? 'alert' : 'checkCircle')}</span><div><strong class="small">${esc(opts.message)}</strong><p class="small muted mt-2">${esc(opts.detail || '')}</p>${opts.field ? '<textarea class="textarea mt-3" id="confirm-extra" placeholder="' + esc(opts.field) + '"></textarea>' : ''}</div></div>`, foot: `<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn ${opts.danger ? 'btn-danger' : 'btn-primary'}" data-act="ok">${esc(opts.confirm)}</button>`, onAct(action, data, el) { if (action !== 'ok') return; const extra = el.querySelector('#confirm-extra'); U.closeSheet(); opts.onConfirm(extra ? extra.value : ''); } });
  }

  /* ---------- delegated actions (called from app.js) ---------- */
  function handleAction(name, id, node) {
    const est = S.estimateById(id || ctx.state.estimateId);
    switch (name) {
      case 'new-estimate': openNewEstimate(); return true;
      case 'est-print': if (est) openPrint(est); return true;
      case 'est-add-item': openManualItem(est.id); return true;
      case 'est-remove-item': confirm({ title: 'Padam item?', message: 'Item ini akan dibuang daripada anggaran.', detail: 'Jika item datang daripada pin, pin pada diagram juga akan dipadam.', confirm: 'Padam item', danger: true, onConfirm() { S.removeEstimateItem(ctx.state.estimateId, node.dataset.item); ctx.rerender(); U.toast('Item dan pin dipadam', 'ok'); } }); return true;
      case 'est-save-draft': U.toast('Draf disimpan', 'ok'); return true;
      case 'est-send': if (!est.items.length) { U.toast('Tambah sekurang-kurangnya satu item', 'warn'); return true; } S.sendEstimate(est.id); ctx.rerender(); U.toast('Anggaran dihantar untuk kelulusan', 'ok'); return true;
      case 'est-sign': openSignature(node.dataset.who); return true;
      case 'est-sign-clear': S.setEstimateSignature(est.id, node.dataset.who, null); ctx.rerender(); return true;
      case 'est-approve': {
        if (!est.items.length) { U.toast('Tiada item dalam anggaran', 'warn'); return true; }
        confirm({ title: 'Setuju & mulakan kerja?', message: `Anggaran ${S.money(S.estimateTotals(est).total)} akan diluluskan.`, detail: 'Job card baharu dibuka secara automatik. Anggaran ini bukan invois.', confirm: 'Setuju & mulakan', onConfirm() { S.approveEstimate(est.id, { name: est.customerSignName }); ctx.rerender(); U.toast('Anggaran diluluskan, job card dibuka', 'ok'); } }); return true;
      }
      case 'est-reject': confirm({ title: 'Tolak anggaran?', message: 'Status akan ditukar kepada DITOLAK.', detail: 'Tiada job card dibuka.', field: 'Sebab (pilihan)', confirm: 'Tolak', danger: true, onConfirm(reason) { S.rejectEstimate(est.id, reason); ctx.rerender(); U.toast('Anggaran ditolak', 'ok'); } }); return true;
      case 'est-convert': confirm({ title: 'Tukar ke invois?', message: 'Semua item, diagram dan tandatangan disalin ke invois baharu.', detail: 'Anda tidak perlu menaip semula. Baki invois hanya dikira selepas ini.', confirm: 'Tukar ke invois', onConfirm() { const inv = S.convertEstimateToInvoice(est.id); if (inv) { ctx.route('#/invois/' + inv.id); U.toast(`${est.id} \u2192 ${inv.no}`, 'ok'); } } }); return true;
      default: return false;
    }
  }

  /* ---------- live inputs: totals update without re-rendering (keeps focus) ---------- */
  function handleInput(event) {
    const t = event.target, estId = ctx.state.estimateId;
    if (!estId) return false;
    if (t.dataset.itemField) {
      const row = t.closest('tr[data-item]'); if (!row) return true;
      S.updateEstimateItem(estId, row.dataset.item, { [t.dataset.itemField]: t.value });
      const est = S.estimateById(estId), item = est.items.find((i) => i.id === row.dataset.item);
      if (item) { const lineTotal = (Number(item.qty) || 0) * (Number(item.price) || 0); row.querySelectorAll('[data-amt]').forEach((cell) => { cell.textContent = cell.dataset.amt === item.category && lineTotal ? S.money(lineTotal).replace('RM ', '') : ''; }); }
      const box = document.getElementById('est-totals'); if (box) box.outerHTML = E.totalsBox ? E.totalsBox(est) : box.outerHTML;
      if (t.dataset.itemField === 'category') ctx.rerender();
      return true;
    }
    if (t.dataset.estField) {
      S.setEstimateField(estId, t.dataset.estField, t.value);
      if (t.dataset.estField === 'sstPercent') {
        /* Re-render only the totals box, then put the caret back in the SST field. */
        const box = document.getElementById('est-totals'), est = S.estimateById(estId);
        if (box && est) {
          const caret = t.selectionStart;
          box.outerHTML = E.totalsBox(est);
          const again = document.querySelector('[data-est-field="sstPercent"]');
          if (again) { again.focus({ preventScroll: true }); if (caret != null && again.setSelectionRange) { try { again.setSelectionRange(caret, caret); } catch (e) { /* number inputs */ } } }
        }
      }
      return true;
    }
    return false;
  }

  function handleClick(event) {
    const row = event.target.closest('[data-open-estimate]'); if (row) { ctx.route('#/anggaran/' + row.dataset.openEstimate); return true; }
    const tab = event.target.closest('[data-dg-view]');
    if (tab) { ctx.state.diagramView = tab.dataset.dgView; ctx.rerender(); return true; }
    if (event.target.closest('[data-dg-upload]')) { const view = ctx.state.diagramView || 'depan'; pickImage(1100, (url) => { S.setEstimateImage(ctx.state.estimateId, view, url); ctx.rerender(); U.toast('Gambar kereta diganti untuk pandangan ini', 'ok'); }); return true; }
    if (event.target.closest('[data-dg-reset]')) { S.setEstimateImage(ctx.state.estimateId, ctx.state.diagramView || 'depan', null); ctx.rerender(); U.toast('Kembali ke lakaran default', 'ok'); return true; }
    return false;
  }

  function init(context) { ctx = context; }
  global.EstimatesUI = { init, mountDiagram, handleAction, handleInput, handleClick, openNewEstimate };
})(window);

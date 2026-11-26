/* BJM-WORKSHOP — Anggaran Harga / Visual Damage Quotation (EST-xxxx).
   Laid out like the paper form: company box, customer lines, numbered table with colour columns,
   small car diagram bottom-left, totals bottom-right. An estimate is NOT an invoice and never counts as debt. */
(function (global) {
  'use strict';
  const S = global.Store, U = global.UI, D = global.Diagram;
  const esc = (v) => U.esc(v);
  const STATUS_CLASS = { draf: 'badge-neutral', menunggu: 'badge-warn', diluluskan: 'badge-ok', ditolak: 'badge-bad', ditukar: 'badge-info' };
  const CAT_ORDER = ['body', 'paint', 'parts', 'sublet'];
  const longDate = (v) => U.fmtDate(v, 'long');
  const isStaff = () => S.session().role !== 'customer';
  const canEdit = (est) => isStaff() && (est.status === 'draf' || est.status === 'menunggu');
  const lineTotal = (item) => (Number(item.qty) || 0) * (Number(item.price) || 0);

  function statusBadge(est) { return `<span class="badge ${STATUS_CLASS[est.status]}"><i class="bdot"></i>${esc(S.EST_STATUS[est.status])}</span>`; }
  function catDot(category) { return `<i class="cat-dot cat-${category}" title="${esc(S.EST_CATEGORIES[category].label)}"></i>`; }

  /* ---------- senarai ---------- */
  function listPage() {
    const rows = S.estimatesForSession();
    const open = rows.filter((e) => e.status === 'menunggu');
    const approved = rows.filter((e) => e.status === 'diluluskan' || e.status === 'ditukar');
    const sum = (list) => list.reduce((t, e) => t + S.estimateTotals(e).total, 0);
    const head = `<div class="page-head"><div class="grow"><h1 class="page-title">Anggaran harga</h1><p class="page-subtitle">Sebut harga sebelum kerja bermula. Bukan invois dan tidak dikira sebagai baki belum bayar.</p></div>${isStaff() ? `<div class="page-actions"><button class="btn btn-primary" data-action="new-estimate">${U.icon('plus')} Buat anggaran baru</button></div>` : ''}</div>`;
    const kpis = `<section class="kpi-grid"><article class="kpi"><div class="kpi-label"><span>Menunggu kelulusan</span><span class="kpi-icon">${U.icon('clock')}</span></div><div class="kpi-val">${open.length}</div><div class="kpi-foot">${S.moneyShort(sum(open))} nilai anggaran</div></article><article class="kpi"><div class="kpi-label"><span>Diluluskan</span><span class="kpi-icon">${U.icon('checkCircle')}</span></div><div class="kpi-val">${approved.length}</div><div class="kpi-foot">${S.moneyShort(sum(approved))} nilai anggaran</div></article></section>`;
    const table = rows.length ? `<div class="table-scroll"><table class="data-table"><thead><tr><th>Dokumen</th><th>Pelanggan / kenderaan</th><th>Dikeluarkan</th><th>Status</th><th>Anggaran</th><th></th></tr></thead><tbody>${rows.map((e) => `<tr data-open-estimate="${esc(e.id)}" tabindex="0" role="link" aria-label="Buka ${esc(e.id)}"><td class="cell-main mono">${esc(e.id)}</td><td><div class="cell-main">${esc(e.customer.name)}</div><div class="cell-sub">${esc(e.vehicle.plate)} \u00b7 ${esc(e.vehicle.make)} ${esc(e.vehicle.model)}</div></td><td>${longDate(e.createdAt)}</td><td>${statusBadge(e)}</td><td class="amount">${S.money(S.estimateTotals(e).total)}</td><td>${U.icon('chevronR')}</td></tr>`).join('')}</tbody></table></div>` : U.emptyState('Belum ada anggaran', 'Buat anggaran baharu untuk kenderaan yang baru diterima.', 'doc');
    return `<div>${head}${kpis}<section class="card card-flush section">${table}</section></div>`;
  }

  /* ---------- baris jadual ---------- */
  function amountCells(item) {
    const line = lineTotal(item);
    return CAT_ORDER.map((id) => `<td class="r mono amt amt-${id}" data-amt="${id}">${item.category === id && line ? S.money(line).replace('RM ', '') : ''}</td>`).join('');
  }
  function blankRow(n) { return `<tr class="blank"><td class="no">${n}</td><td></td><td></td><td></td><td></td><td></td><td></td>${CAT_ORDER.map((id) => `<td class="amt amt-${id}"></td>`).join('')}<td class="x"></td></tr>`; }

  function itemRow(est, item, index, editable) {
    const pin = item.pinId ? est.pins.find((p) => p.id === item.pinId) : null;
    const pinCell = pin ? `<span class="pin-chip">${D.pinNumber(est, pin)}</span>` : '';
    const no = `<td class="no">${index + 1}</td><td class="pin">${pinCell}</td>`;
    if (!editable) return `<tr data-item="${esc(item.id)}">${no}<td><strong>${esc(item.desc)}</strong></td><td>${esc(item.damageType)}</td><td>${esc(item.workType)}</td><td class="r mono">${item.qty}</td><td class="r mono">${S.money(item.price).replace('RM ', '')}</td>${amountCells(item)}<td class="x"></td></tr>`;
    const cats = CAT_ORDER.map((id) => `<option value="${id}" ${item.category === id ? 'selected' : ''}>${esc(S.EST_CATEGORIES[id].label)}</option>`).join('');
    return `<tr data-item="${esc(item.id)}">${no}<td><input class="cell-input" data-item-field="desc" value="${esc(item.desc)}" aria-label="Perihal baris ${index + 1}"><select class="cell-select" data-item-field="category" aria-label="Kategori baris ${index + 1}">${cats}</select></td><td><input class="cell-input" data-item-field="damageType" value="${esc(item.damageType)}" aria-label="Jenis rosak"></td><td><input class="cell-input" data-item-field="workType" value="${esc(item.workType)}" aria-label="Kerja"></td><td class="r"><input class="cell-input num" type="number" min="0" step="1" data-item-field="qty" value="${item.qty}" aria-label="Kuantiti"></td><td class="r"><input class="cell-input num" type="number" min="0" step="0.01" data-item-field="price" value="${item.price}" aria-label="Harga seunit"></td>${amountCells(item)}<td class="x"><button class="cell-del" data-action="est-remove-item" data-item="${esc(item.id)}" aria-label="Padam baris ${index + 1}">${U.icon('trash')}</button></td></tr>`;
  }

  function tableHead() {
    return `<thead><tr><th class="no">No</th><th class="pin">Pin</th><th>Perihal kerosakan</th><th>Jenis rosak</th><th>Kerja</th><th class="r">Qty</th><th class="r">Harga</th>${CAT_ORDER.map((id) => `<th class="r amt amt-${id}">${esc(S.EST_CATEGORIES[id].label.replace(' Labor', ''))}</th>`).join('')}<th class="x"></th></tr></thead>`;
  }

  function totalsBox(est) {
    const t = S.estimateTotals(est);
    const rows = CAT_ORDER.map((id) => `<div class="est-sum-row">${catDot(id)}<span class="grow">${esc(S.EST_CATEGORIES[id].label)}</span><span class="mono">${S.money(t[id])}</span></div>`).join('');
    const sst = canEdit(est) ? `<label class="est-sst">SST <input class="cell-input num" type="number" min="0" max="100" step="0.5" data-est-field="sstPercent" value="${t.pct}" aria-label="Peratus SST"> %</label>` : `SST ${t.pct}%`;
    return `<div class="est-totals" id="est-totals">${rows}<div class="est-sum-row is-sub"><span class="grow">Subtotal</span><span class="mono">${S.money(t.subtotal)}</span></div><div class="est-sum-row"><span class="grow">${sst}</span><span class="mono">${S.money(t.sst)}</span></div><div class="est-grand"><span>Anggaran jumlah</span><strong>${S.money(t.total)}</strong></div></div>`;
  }

  function signatureBlock(est, who, title, name, editable) {
    const data = who === 'customer' ? est.signatureCustomer : est.signatureOwner;
    const body = data ? `<img class="sig-img" src="${esc(data)}" alt="${esc(title)}">` : '';
    const tools = editable ? `<div class="sig-tools no-print"><button class="btn btn-outline btn-sm" data-action="est-sign" data-who="${who}">${U.icon('pen')} ${data ? 'Tandatangan semula' : 'Tandatangan'}</button>${data ? `<button class="btn btn-ghost btn-sm" data-action="est-sign-clear" data-who="${who}">Padam</button>` : ''}</div>` : '';
    return `<div class="sig-block"><div class="sig-box">${body}</div><div class="sig-line">${esc(title)}</div><div class="sig-name">${esc(name) || '\u00a0'}</div>${tools}</div>`;
  }

  /* ---------- borang ---------- */
  function line(label, content) { return `<div class="ln"><span>${label}</span><div>${content}</div></div>`; }

  function detailPage(id) {
    const est = S.estimateById(id);
    if (!est || (S.session().role === 'customer' && !S.estimatesForSession().some((e) => e.id === id))) return U.emptyState('Anggaran tidak ditemui', 'Pautan mungkin tidak lengkap atau anggaran telah dibuang.', 'doc', '<a class="btn btn-outline btn-sm" href="#/anggaran">Kembali ke senarai</a>');
    const staff = isStaff(), editable = canEdit(est), workshop = S.get().workshop;
    const view = (global.App && global.App.state.diagramView) || 'depan';
    const job = est.jobId ? S.jobById(est.jobId) : null;
    const f = (path, value, label, type) => editable ? `<input class="cell-input" type="${type || 'text'}" data-est-field="${path}" value="${esc(value)}" aria-label="${label}">` : `<span class="val">${esc(value) || '\u00a0'}</span>`;
    const actions = [];
    if (editable || (!staff && est.status === 'menunggu')) actions.push(`<button class="btn btn-ok-solid" data-action="est-approve" data-id="${esc(est.id)}">${U.icon('check')} Setuju &amp; mulakan kerja</button>`);
    if (staff && est.status === 'diluluskan') actions.unshift(`<button class="btn btn-primary" data-action="est-convert" data-id="${esc(est.id)}">${U.icon('receipt')} Tukar ke invois</button>`);
    if (staff && est.status === 'draf') actions.push(`<button class="btn btn-outline" data-action="est-send" data-id="${esc(est.id)}">Hantar kepada pelanggan</button>`);
    if (editable) actions.push(`<button class="btn btn-outline" data-action="est-save-draft" data-id="${esc(est.id)}">Simpan draf</button>`);
    if (editable || (!staff && est.status === 'menunggu')) actions.push(`<button class="btn btn-danger" data-action="est-reject" data-id="${esc(est.id)}">Tolak</button>`);
    const linked = est.invoiceId ? `<a class="badge badge-info" href="#/invois/${esc(est.invoiceId)}">${esc(est.id)} \u2192 ${esc(est.invoiceNo)}</a>` : (job ? `<a class="badge badge-neutral" href="#/kerja/${esc(job.id)}">Job ${esc(job.ref)}</a>` : '');
    const body = est.items.map((item, i) => itemRow(est, item, i, editable)).join('') + Array.from({ length: Math.max(0, 8 - est.items.length) }, (_, i) => blankRow(est.items.length + i + 1)).join('');
    const rejected = est.status === 'ditolak' ? `<div class="est-note is-reject"><strong>Anggaran ditolak.</strong> ${esc(est.rejectReason) || 'Tiada sebab dicatat.'}</div>` : '';
    return `<div class="est-doc" data-est-id="${esc(est.id)}">
      <div class="detail-head no-print"><div class="detail-identity"><button class="btn btn-icon btn-ghost" data-back aria-label="Kembali">${U.icon('chevronL')}</button><div><div class="row row-2 wrap"><h1 class="detail-title">${esc(est.id)}</h1>${statusBadge(est)}${linked}</div><p class="detail-meta">${esc(est.customer.name)} \u00b7 ${esc(est.vehicle.plate)}</p></div></div><div class="detail-actions"><button class="btn btn-outline" data-action="est-print" data-id="${esc(est.id)}">${U.icon('print')} Cetak / PDF</button></div></div>
      <section class="paper">
        <div class="paper-top"><div class="paper-co">${U.logo()}<div><strong>${esc(workshop.name)}</strong><span>${esc(workshop.address)}</span><span>${esc(workshop.phone)}</span></div></div><div class="paper-title"><h2>Anggaran harga</h2><span>Visual damage quotation</span><b>${esc(est.id)}</b></div></div>
        <div class="paper-lines">
          ${line('Nama', f('customer.name', est.customer.name, 'Nama pelanggan'))}${line('Telefon', f('customer.phone', est.customer.phone, 'Telefon'))}${line('Tarikh', `<span class="val">${longDate(est.createdAt)}</span>`)}
          ${line('No. plat', f('vehicle.plate', est.vehicle.plate, 'No plat'))}${line('Jenama', f('vehicle.make', est.vehicle.make, 'Jenama'))}${line('Model', f('vehicle.model', est.vehicle.model, 'Model'))}
          ${line('Warna', f('vehicle.colour', est.vehicle.colour, 'Warna'))}${line('No. chasis', f('vehicle.chassis', est.vehicle.chassis, 'No chasis'))}${line('Mileage (km)', f('vehicle.mileage', est.vehicle.mileage, 'Mileage'))}
          ${line('Sah sehingga', `<span class="val">${longDate(est.validUntil)}</span>`)}${line('Status', statusBadge(est))}
        </div>
        <div class="table-scroll"><table class="paper-table">${tableHead()}<tbody id="est-rows">${body}</tbody></table></div>
        ${editable ? `<button class="btn btn-outline btn-sm paper-add no-print" data-action="est-add-item" data-id="${esc(est.id)}">${U.icon('plus')} Tambah item manual</button>` : ''}
        <div class="paper-bottom"><div class="paper-diagram" id="est-diagram">${D.render(est, view, editable ? 'edit' : 'view')}</div><div class="paper-sum">${totalsBox(est)}<div class="est-note"><strong>Ini bukan invois.</strong> Anggaran harga sahaja. Harga akhir mungkin berubah jika ada kerosakan tambahan dijumpai semasa kerja. Kerja hanya dimulakan selepas pelanggan meluluskan anggaran ini.</div></div></div>
        ${rejected}
        <div class="paper-approve"><div class="paper-check"><span class="check ${est.decision === 'setuju' ? 'is-on' : ''}"><i class="check-box" aria-hidden="true">${est.decision === 'setuju' ? U.icon('check') : ''}</i>Setuju \u2014 sila teruskan kerja<span class="sr-only">${est.decision === 'setuju' ? ' (dipilih)' : ''}</span></span><span class="check ${est.decision === 'tidak' ? 'is-on' : ''}"><i class="check-box" aria-hidden="true">${est.decision === 'tidak' ? U.icon('check') : ''}</i>Tidak setuju<span class="sr-only">${est.decision === 'tidak' ? ' (dipilih)' : ''}</span></span></div><div class="paper-sigs">${signatureBlock(est, 'customer', 'Tandatangan pelanggan', est.customerSignName || est.customer.name, editable || (!staff && est.status === 'menunggu'))}${signatureBlock(est, 'owner', 'Tandatangan ' + workshop.name, est.ownerSignName, editable)}</div>${editable ? `<div class="paper-lines two">${line('Nama penuh', f('customerSignName', est.customerSignName, 'Nama penuh pelanggan'))}${line('Tarikh', f('signDate', est.signDate, 'Tarikh', 'date'))}</div>` : (est.signDate ? `<p class="small muted mt-3">Tarikh: ${longDate(est.signDate)}</p>` : '')}</div>
      </section>
      <div class="est-actions no-print">${actions.join('')}</div>
    </div>`;
  }

  /* ---------- cetakan: satu helaian A4 ---------- */
  function printHtml(est) {
    const w = S.get().workshop, t = S.estimateTotals(est);
    const views = ['depan', 'belakang', 'kiri', 'kanan'].map((v) => `<figure class="pr-view"><figcaption>${D.VIEW_LABELS[v]}</figcaption>${D.sceneHtml(est, v, 'print')}</figure>`).join('');
    const rows = est.items.map((i, n) => { const pin = i.pinId && est.pins.find((p) => p.id === i.pinId); const pinNote = pin && pin.note ? `<em>${esc(pin.note)}</em>` : ''; return `<tr><td>${n + 1}</td><td>${pin ? D.pinNumber(est, pin) : ''}</td><td><strong>${esc(i.desc)}</strong>${pinNote}</td><td>${esc(i.damageType)}</td><td>${esc(i.workType)}</td><td class="r">${i.qty}</td><td class="r">${S.money(i.price).replace('RM ', '')}</td>${CAT_ORDER.map((id) => `<td class="r">${i.category === id ? S.money(lineTotal(i)).replace('RM ', '') : ''}</td>`).join('')}</tr>`; }).join('')
      + Array.from({ length: Math.max(0, 11 - est.items.length) }, (_, k) => `<tr class="blank"><td>${est.items.length + k + 1}</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>`).join('');
    const sig = (data, name, title) => `<div class="pr-sig"><div class="pr-sig-box">${data ? `<img src="${esc(data)}" alt="">` : ''}</div><div class="pr-sig-line">${esc(title)}</div><div>${esc(name) || '\u00a0'}</div></div>`;
    return `<div class="pr-doc"><section class="pr-page">
      <div class="pr-top"><div class="pr-co">${U.logo()}<div><strong>${esc(w.name)}</strong><span>${esc(w.address)}</span><span>${esc(w.phone)}</span></div></div><div class="pr-title"><b>ANGGARAN HARGA</b><span>Visual Damage Quotation</span><i>${esc(est.id)}</i></div></div>
      <div class="pr-lines"><div><span>Nama</span>${esc(est.customer.name)}</div><div><span>Telefon</span>${esc(est.customer.phone)}</div><div><span>Tarikh</span>${longDate(est.createdAt)}</div><div><span>No. plat</span>${esc(est.vehicle.plate)}</div><div><span>Kenderaan</span>${esc(est.vehicle.make)} ${esc(est.vehicle.model)}</div><div><span>Warna</span>${esc(est.vehicle.colour)}</div><div><span>Chasis</span>${esc(est.vehicle.chassis)}</div><div><span>Mileage</span>${esc(est.vehicle.mileage)}</div><div><span>Sah sehingga</span>${longDate(est.validUntil)}</div></div>
      <table class="pr-table"><thead><tr><th>No</th><th>Pin</th><th>Perihal kerosakan</th><th>Jenis rosak</th><th>Kerja</th><th class="r">Qty</th><th class="r">Harga</th><th class="r c-body">Body</th><th class="r c-paint">Paint</th><th class="r c-parts">Parts</th><th class="r c-sublet">Sublet</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="pr-bottom"><div class="pr-left"><div class="pr-views">${views}</div><div class="pr-note"><strong>Ini bukan invois.</strong> Anggaran harga sahaja. Harga akhir mungkin berubah jika ada kerosakan tambahan dijumpai semasa kerja. Kerja hanya dimulakan selepas pelanggan meluluskan anggaran ini.</div></div>
      <table class="pr-sum">${CAT_ORDER.map((id) => `<tr><td>${esc(S.EST_CATEGORIES[id].label)}</td><td class="r">${S.money(t[id])}</td></tr>`).join('')}<tr><td>Subtotal</td><td class="r">${S.money(t.subtotal)}</td></tr><tr><td>SST ${t.pct}%</td><td class="r">${S.money(t.sst)}</td></tr><tr class="grand"><td>JUMLAH</td><td class="r">${S.money(t.total)}</td></tr></table></div>
      <div class="pr-approve"><div class="pr-check">${est.decision === 'setuju' ? '\u2611' : '\u2610'} Setuju \u2014 sila teruskan kerja &nbsp;&nbsp; ${est.decision === 'tidak' ? '\u2611' : '\u2610'} Tidak setuju</div><div class="pr-sigs">${sig(est.signatureCustomer, est.customerSignName || est.customer.name, 'Tandatangan pelanggan' + (est.signDate ? ' \u00b7 ' + longDate(est.signDate) : ''))}${sig(est.signatureOwner, est.ownerSignName, 'Tandatangan ' + w.name)}</div></div>
    </section></div>`;
  }

  global.Estimates = { listPage, detailPage, printHtml, statusBadge, catDot, totalsBox };
})(window);

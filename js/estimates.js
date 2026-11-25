/* BJM-WORKSHOP — Anggaran Harga / Visual Damage Quotation screens (EST-xxxx).
   An estimate is NOT an invoice: it never counts towards outstanding balance. */
(function (global) {
  'use strict';
  const S = global.Store, U = global.UI, D = global.Diagram;
  const esc = (v) => U.esc(v);
  const STATUS_CLASS = { draf: 'badge-neutral', menunggu: 'badge-warn', diluluskan: 'badge-ok', ditolak: 'badge-bad', ditukar: 'badge-info' };
  const CAT_ORDER = ['body', 'paint', 'parts', 'sublet'];
  const SEV_CLASS = { ringan: 'is-ok', sederhana: 'is-warn', teruk: 'is-bad' };
  const longDate = (v) => U.fmtDate(v, 'long');

  function statusBadge(est) { return `<span class="badge ${STATUS_CLASS[est.status]}"><i class="bdot"></i>${esc(S.EST_STATUS[est.status])}</span>`; }
  function catDot(category) { return `<i class="cat-dot cat-${category}" title="${esc(S.EST_CATEGORIES[category].label)}"></i>`; }
  const isStaff = () => S.session().role !== 'customer';
  const canEdit = (est) => isStaff() && (est.status === 'draf' || est.status === 'menunggu');

  function listPage() {
    const rows = S.estimatesForSession();
    const open = rows.filter((e) => e.status === 'menunggu');
    const approved = rows.filter((e) => e.status === 'diluluskan' || e.status === 'ditukar');
    const sum = (list) => list.reduce((t, e) => t + S.estimateTotals(e).total, 0);
    const head = `<div class="page-head"><div class="grow"><h1 class="page-title">Anggaran harga</h1><p class="page-subtitle">Sebut harga sebelum kerja bermula. Anggaran bukan invois dan tidak dikira sebagai baki belum bayar.</p></div>${isStaff() ? `<div class="page-actions"><button class="btn btn-primary" data-action="new-estimate">${U.icon('plus')} Buat anggaran baru</button></div>` : ''}</div>`;
    const kpis = `<section class="kpi-grid"><article class="kpi"><div class="kpi-label"><span>Menunggu kelulusan</span><span class="kpi-icon">${U.icon('clock')}</span></div><div class="kpi-val">${open.length}</div><div class="kpi-foot">${S.moneyShort(sum(open))} nilai anggaran</div></article><article class="kpi"><div class="kpi-label"><span>Diluluskan</span><span class="kpi-icon">${U.icon('checkCircle')}</span></div><div class="kpi-val">${approved.length}</div><div class="kpi-foot">${S.moneyShort(sum(approved))} nilai anggaran</div></article></section>`;
    const table = rows.length ? `<div class="table-scroll"><table class="data-table"><thead><tr><th>Dokumen</th><th>Pelanggan / kenderaan</th><th>Dikeluarkan</th><th>Status</th><th>Anggaran</th><th></th></tr></thead><tbody>${rows.map((e) => `<tr data-open-estimate="${esc(e.id)}" tabindex="0" role="link" aria-label="Buka ${esc(e.id)}"><td class="cell-main mono">${esc(e.id)}</td><td><div class="cell-main">${esc(e.customer.name)}</div><div class="cell-sub">${esc(e.vehicle.plate)} \u00b7 ${esc(e.vehicle.make)} ${esc(e.vehicle.model)}</div></td><td>${longDate(e.createdAt)}</td><td>${statusBadge(e)}</td><td class="amount">${S.money(S.estimateTotals(e).total)}</td><td>${U.icon('chevronR')}</td></tr>`).join('')}</tbody></table></div>` : U.emptyState('Belum ada anggaran', 'Buat anggaran baharu untuk kenderaan yang baru diterima.', 'doc');
    return `<div>${head}${kpis}<section class="card card-flush section">${table}</section></div>`;
  }

  function itemRow(est, item, index, editable) {
    const pin = item.pinId ? est.pins.find((p) => p.id === item.pinId) : null;
    const pinCell = pin ? `<span class="pin-chip">${D.pinNumber(est, pin)}</span>` : '<span class="dim">\u2014</span>';
    const line = (Number(item.qty) || 0) * (Number(item.price) || 0);
    if (!editable) return `<tr><td>${pinCell}</td><td><div class="row row-2">${catDot(item.category)}<strong>${esc(item.desc)}</strong></div></td><td>${esc(item.damageType) || '\u2014'}</td><td>${esc(item.workType) || '\u2014'}</td><td class="r mono">${item.qty}</td><td class="r mono">${S.money(item.price)}</td><td class="r mono strong">${S.money(line)}</td><td></td></tr>`;
    const cats = CAT_ORDER.map((id) => `<option value="${id}" ${item.category === id ? 'selected' : ''}>${esc(S.EST_CATEGORIES[id].label)}</option>`).join('');
    return `<tr data-item="${esc(item.id)}"><td>${pinCell}</td><td><div class="row row-2">${catDot(item.category)}<input class="input input-cell" data-item-field="desc" value="${esc(item.desc)}" aria-label="Perihal item ${index + 1}"></div><select class="select input-cell cat-select" data-item-field="category" aria-label="Kategori item ${index + 1}">${cats}</select></td><td><input class="input input-cell" data-item-field="damageType" value="${esc(item.damageType)}" aria-label="Jenis rosak"></td><td><input class="input input-cell" data-item-field="workType" value="${esc(item.workType)}" aria-label="Kerja"></td><td class="r"><input class="input input-cell input-num" type="number" min="0" step="1" data-item-field="qty" value="${item.qty}" aria-label="Kuantiti"></td><td class="r"><input class="input input-cell input-num" type="number" min="0" step="0.01" data-item-field="price" value="${item.price}" aria-label="Harga seunit"></td><td class="r mono strong" data-line="${esc(item.id)}">${S.money(line)}</td><td class="r"><button class="btn btn-icon btn-ghost text-bad" data-action="est-remove-item" data-item="${esc(item.id)}" aria-label="Padam item ${index + 1}">${U.icon('trash')}</button></td></tr>`;
  }

  function totalsBox(est) {
    const t = S.estimateTotals(est);
    const rows = CAT_ORDER.map((id) => `<div class="est-sum-row"><span>${catDot(id)}${esc(S.EST_CATEGORIES[id].label)}</span><span class="mono">${S.money(t[id])}</span></div>`).join('');
    const sst = canEdit(est) ? `<label class="est-sst">SST <input class="input input-cell input-num" type="number" min="0" max="100" step="0.5" data-est-field="sstPercent" value="${t.pct}" aria-label="Peratus SST"> %</label>` : `SST ${t.pct}%`;
    return `<div class="est-totals" id="est-totals">${rows}<div class="est-sum-row is-sub"><span>Subtotal</span><span class="mono">${S.money(t.subtotal)}</span></div><div class="est-sum-row"><span>${sst}</span><span class="mono">${S.money(t.sst)}</span></div><div class="est-grand"><span>Anggaran jumlah</span><strong>${S.money(t.total)}</strong></div></div>`;
  }

  function signatureBlock(est, who, title, name, editable) {
    const data = who === 'customer' ? est.signatureCustomer : est.signatureOwner;
    const body = data ? `<img class="sig-img" src="${esc(data)}" alt="Tandatangan ${esc(title)}">` : '<div class="sig-empty">Belum ditandatangani</div>';
    const tools = editable ? `<div class="row row-2 wrap mt-3"><button class="btn btn-outline btn-sm" data-action="est-sign" data-who="${who}">${U.icon('pen')} ${data ? 'Tandatangan semula' : 'Tandatangan'}</button>${data ? `<button class="btn btn-ghost btn-sm" data-action="est-sign-clear" data-who="${who}">Padam</button>` : ''}</div>` : '';
    return `<div class="sig-block"><span class="label">${esc(title)}</span><div class="sig-box">${body}</div><div class="sig-name">${esc(name) || '\u2014'}</div>${tools}</div>`;
  }

  function detailPage(id) {
    const est = S.estimateById(id);
    if (!est || (S.session().role === 'customer' && !S.estimatesForSession().some((e) => e.id === id))) return U.emptyState('Anggaran tidak ditemui', 'Pautan mungkin tidak lengkap atau anggaran telah dibuang.', 'doc', '<a class="btn btn-outline btn-sm" href="#/anggaran">Kembali ke senarai</a>');
    const staff = isStaff(), editable = canEdit(est), workshop = S.get().workshop;
    const view = (global.App && global.App.state.diagramView) || 'depan';
    const notes = est.pins.filter((p) => p.part);
    const job = est.jobId ? S.jobById(est.jobId) : null;
    const field = (path, label, value, type) => editable ? `<label class="est-field"><span class="label">${label}</span><input class="input input-cell" type="${type || 'text'}" data-est-field="${path}" value="${esc(value)}"></label>` : `<div class="est-field"><span class="label">${label}</span><div>${esc(value) || '\u2014'}</div></div>`;
    const actions = [];
    if (staff && est.status === 'draf') actions.push(`<button class="btn btn-outline" data-action="est-send" data-id="${esc(est.id)}">Hantar kepada pelanggan</button>`);
    if (editable || (!staff && est.status === 'menunggu')) actions.unshift(`<button class="btn btn-ok btn-ok-solid" data-action="est-approve" data-id="${esc(est.id)}">${U.icon('check')} Setuju &amp; mulakan kerja</button>`);
    if (editable || (!staff && est.status === 'menunggu')) actions.push(`<button class="btn btn-danger" data-action="est-reject" data-id="${esc(est.id)}">Tolak</button>`);
    if (staff && est.status === 'diluluskan') actions.unshift(`<button class="btn btn-primary" data-action="est-convert" data-id="${esc(est.id)}">${U.icon('receipt')} Tukar ke invois</button>`);
    const draftBtn = editable ? `<button class="btn btn-outline" data-action="est-save-draft" data-id="${esc(est.id)}">Simpan draf</button>` : '';
    const linked = est.invoiceId ? `<a class="badge badge-info" href="#/invois/${esc(est.invoiceId)}">${esc(est.id)} \u2192 ${esc(est.invoiceNo)}</a>` : (job ? `<a class="badge badge-neutral" href="#/kerja/${esc(job.id)}">Job ${esc(job.ref)}</a>` : '');
    const rows = est.items.length ? est.items.map((item, i) => itemRow(est, item, i, editable)).join('') : '<tr><td colspan="8"><div class="est-empty">Belum ada item. Letak pin pada diagram atau tambah item manual.</div></td></tr>';
    const decision = est.status === 'ditolak' ? `<div class="est-note is-reject"><strong>Anggaran ditolak.</strong> ${esc(est.rejectReason) || 'Tiada sebab dicatat.'}</div>` : '';
    return `<div class="est-doc" data-est-id="${esc(est.id)}">
      <div class="detail-head no-print"><div class="detail-identity"><button class="btn btn-icon btn-ghost" data-back aria-label="Kembali">${U.icon('chevronL')}</button><div><div class="row row-2 wrap"><h1 class="detail-title">${esc(est.id)}</h1>${statusBadge(est)}${linked}</div><p class="detail-meta">${esc(est.customer.name)} \u00b7 ${esc(est.vehicle.plate)}</p></div></div><div class="detail-actions"><button class="btn btn-outline" data-action="est-print" data-id="${esc(est.id)}">${U.icon('print')} Cetak / PDF</button></div></div>
      <section class="inv-sheet est-sheet">
        <div class="inv-header"><div><div class="row row-2">${U.logo()}<h2 class="h3">${esc(workshop.name)}</h2></div></div><div class="text-right"><h2 class="est-title">Anggaran harga<br><span>Visual damage quotation</span></h2><div class="inv-no mt-2">${esc(est.id)}</div></div></div>
        <div class="grid grid-2 mt-5"><div class="est-box"><span class="label">Dari</span><strong>${esc(workshop.name)}</strong><p class="small muted">${esc(workshop.address)}<br>${esc(workshop.phone)}</p></div><div class="est-box"><span class="label">Kepada</span>${staff && editable ? `<div class="est-grid">${field('customer.name', 'Nama', est.customer.name)}${field('customer.phone', 'Telefon', est.customer.phone)}</div>` : `<strong>${esc(est.customer.name)}</strong><p class="small muted">${esc(est.customer.phone)}</p>`}<div class="est-grid">${field('vehicle.plate', 'No. plat', est.vehicle.plate)}${field('vehicle.make', 'Jenama', est.vehicle.make)}${field('vehicle.model', 'Model', est.vehicle.model)}${field('vehicle.colour', 'Warna', est.vehicle.colour)}${field('vehicle.chassis', 'No. chasis', est.vehicle.chassis)}${field('vehicle.mileage', 'Mileage (km)', est.vehicle.mileage)}</div></div></div>
        <div class="est-meta"><div><span class="label">Tarikh dikeluarkan</span><strong>${longDate(est.createdAt)}</strong></div><div><span class="label">Sah sehingga</span><strong>${longDate(est.validUntil)}</strong></div><div>${statusBadge(est)}</div></div>
        <div class="est-section-title">Diagram kerosakan</div><div id="est-diagram">${D.render(est, view, editable ? 'edit' : 'view')}</div>
        <div class="est-section-title">Butiran kerja</div>
        <div class="table-scroll"><table class="inv-table est-table"><thead><tr><th>Pin</th><th>Perihal / part</th><th>Jenis rosak</th><th>Kerja</th><th class="r">Qty</th><th class="r">Harga seunit (RM)</th><th class="r">Jumlah (RM)</th><th></th></tr></thead><tbody id="est-rows">${rows}</tbody></table></div>
        ${editable ? `<button class="btn btn-outline btn-sm mt-3" data-action="est-add-item" data-id="${esc(est.id)}">${U.icon('plus')} Tambah item manual</button>` : ''}
        <div class="est-bottom"><div class="est-note"><strong>Ini bukan invois.</strong> Ini adalah anggaran harga sahaja. Harga akhir mungkin berubah jika ada kerosakan tambahan dijumpai semasa kerja. Kerja hanya akan dimulakan selepas pelanggan meluluskan anggaran ini.</div>${totalsBox(est)}</div>
        ${decision}
        <div class="est-section-title">Kelulusan</div>
        <div class="est-approval"><div class="est-choice"><label class="check ${est.decision === 'setuju' ? 'is-on' : ''}"><input type="checkbox" disabled ${est.decision === 'setuju' ? 'checked' : ''}> Setuju \u2014 sila teruskan kerja</label><label class="check ${est.decision === 'tidak' ? 'is-on' : ''}"><input type="checkbox" disabled ${est.decision === 'tidak' ? 'checked' : ''}> Tidak setuju</label></div><div class="est-sigs">${signatureBlock(est, 'customer', 'Tandatangan pelanggan', est.customerSignName || est.customer.name, editable || (!staff && est.status === 'menunggu'))}${signatureBlock(est, 'owner', `Tandatangan ${esc(workshop.name)}`, est.ownerSignName, editable)}</div>${editable ? `<div class="est-grid mt-3">${field('customerSignName', 'Nama penuh pelanggan', est.customerSignName)}${field('signDate', 'Tarikh', est.signDate, 'date')}</div>` : (est.signDate ? `<p class="small muted mt-3">Tarikh: ${longDate(est.signDate)}</p>` : '')}</div>
        ${notes.length ? '' : ''}
      </section>
      <div class="est-actions no-print">${actions.join('')}${draftBtn}</div>
    </div>`;
  }

  /** Print layout: two A4 pages. Page 1 = header, customer, 4-view diagram. Page 2 = items, totals, note, approval. */
  function printHtml(est) {
    const w = S.get().workshop, t = S.estimateTotals(est);
    const header = (page) => `<header class="pr-head"><div class="row row-2">${U.logo()}<div><strong>${esc(w.name)}</strong><div class="pr-sub">${esc(w.address)} \u00b7 ${esc(w.phone)}</div></div></div><div class="text-right"><div class="pr-title">ANGGARAN HARGA</div><div class="pr-sub">Visual Damage Quotation \u00b7 ${esc(est.id)} \u00b7 Muka ${page}/2</div></div></header>`;
    const views = ['depan', 'belakang', 'kiri', 'kanan'].map((v) => `<figure class="pr-view"><figcaption>${D.VIEW_LABELS[v]}</figcaption>${D.sceneHtml(est, v, 'print')}</figure>`).join('');
    const legend = est.pins.filter((p) => p.part).map((p) => `<li><span class="pin-chip">${D.pinNumber(est, p)}</span><span><strong>${esc(p.part)}</strong> \u2014 ${esc(p.damageType)}${p.workType ? ', ' + esc(p.workType) : ''}${p.note ? `<em> ${esc(p.note)}</em>` : ''}</span></li>`).join('');
    const items = est.items.map((i) => { const pin = i.pinId && est.pins.find((p) => p.id === i.pinId); return `<tr><td>${pin ? D.pinNumber(est, pin) : ''}</td><td>${esc(i.desc)}</td><td>${esc(i.damageType)}</td><td>${esc(i.workType)}</td><td class="r">${i.qty}</td><td class="r">${S.money(i.price)}</td><td class="r">${S.money(i.qty * i.price)}</td></tr>`; }).join('');
    const sig = (data, name, title) => `<div class="pr-sig"><div class="pr-sig-box">${data ? `<img src="${esc(data)}" alt="">` : ''}</div><div class="pr-sig-line">${esc(title)}</div><div>${esc(name) || ''}</div></div>`;
    return `<div class="pr-doc"><section class="pr-page">${header(1)}<div class="pr-info"><div><span>Pelanggan</span><strong>${esc(est.customer.name)}</strong><div>${esc(est.customer.phone)}</div></div><div><span>Kenderaan</span><strong>${esc(est.vehicle.plate)} \u2014 ${esc(est.vehicle.make)} ${esc(est.vehicle.model)}</strong><div>${esc(est.vehicle.colour)}${est.vehicle.mileage ? ' \u00b7 ' + esc(est.vehicle.mileage) + ' km' : ''}${est.vehicle.chassis ? ' \u00b7 ' + esc(est.vehicle.chassis) : ''}</div></div><div><span>Tarikh</span><strong>${longDate(est.createdAt)}</strong><div>Sah sehingga ${longDate(est.validUntil)}</div></div></div><div class="pr-views">${views}</div>${legend ? `<ol class="pr-legend">${legend}</ol>` : ''}</section>
      <section class="pr-page">${header(2)}<table class="pr-table"><thead><tr><th>Pin</th><th>Perihal / part</th><th>Jenis rosak</th><th>Kerja</th><th class="r">Qty</th><th class="r">Harga (RM)</th><th class="r">Jumlah (RM)</th></tr></thead><tbody>${items}</tbody></table>
      <div class="pr-bottom"><div class="pr-note"><strong>Ini bukan invois.</strong> Anggaran harga sahaja. Harga akhir mungkin berubah jika ada kerosakan tambahan dijumpai semasa kerja. Kerja hanya dimulakan selepas pelanggan meluluskan anggaran ini.</div><table class="pr-sum">${CAT_ORDER.map((id) => `<tr><td>${esc(S.EST_CATEGORIES[id].label)}</td><td class="r">${S.money(t[id])}</td></tr>`).join('')}<tr><td>Subtotal</td><td class="r">${S.money(t.subtotal)}</td></tr><tr><td>SST ${t.pct}%</td><td class="r">${S.money(t.sst)}</td></tr><tr class="grand"><td>Anggaran jumlah</td><td class="r">${S.money(t.total)}</td></tr></table></div>
      <div class="pr-approve"><div class="pr-check">${est.decision === 'setuju' ? '\u2611' : '\u2610'} Setuju \u2014 sila teruskan kerja &nbsp;&nbsp; ${est.decision === 'tidak' ? '\u2611' : '\u2610'} Tidak setuju</div><div class="pr-sigs">${sig(est.signatureCustomer, est.customerSignName || est.customer.name, 'Tandatangan pelanggan' + (est.signDate ? ' \u00b7 ' + longDate(est.signDate) : ''))}${sig(est.signatureOwner, est.ownerSignName, 'Tandatangan ' + w.name)}</div></div></section></div>`;
  }

  global.Estimates = { listPage, detailPage, printHtml, statusBadge, catDot, totalsBox };
})(window);

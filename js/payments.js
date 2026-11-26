/* BJM-WORKSHOP — QR bayaran untuk invois + pengesahan manual.
   The QR is built from the invoice itself: amount = baki semasa, reference = no. invois.
   Money is never recorded by scanning; a person approves the request (manual approve). */
(function (global) {
  'use strict';
  const S = global.Store, U = global.UI, QR = global.QR;
  const esc = (v) => U.esc(v);
  const isStaff = () => S.session().role !== 'customer';

  function payee() {
    const w = S.get().workshop;
    const proxy = String(w.duitnowId || '').replace(/\s+/g, '');
    /* 02 = mobile number, 03 = business registration, 01 = identity card. */
    const guess = /^0\d{9,10}$/.test(proxy) ? '02' : '03';
    return { name: w.duitnowName || w.name || 'BJM-WORKSHOP', city: w.city || 'Puchong', proxy, proxyType: w.duitnowType || guess };
  }
  function payloadFor(invoice) {
    const p = payee();
    return QR.paymentPayload({ name: p.name, city: p.city, amount: S.invoiceBalance(invoice), reference: invoice.no, proxy: p.proxy, proxyType: p.proxyType });
  }
  function configured() { return Boolean((S.get().workshop.duitnowId || '').trim()); }

  function qrCard(invoice) {
    const p = payee(), balance = S.invoiceBalance(invoice);
    const svg = QR.svg(payloadFor(invoice), { scale: 4, quiet: 4, dark: '#12161C', label: 'QR bayaran ' + invoice.no });
    return `<div class="pay-card ${configured() ? '' : 'is-demo'}">
      <div class="pay-card-top"><span class="pay-card-kicker">QR bayaran</span><strong class="pay-card-brand">${esc(p.name)}</strong></div>
      <div class="pay-card-qr">${svg}</div>
      <div class="pay-card-name">${esc(p.name.toUpperCase())}</div>
      <div class="pay-card-note">${configured() ? 'Malaysia National QR \u00b7 EMVCo' : 'Pratonton \u00b7 ID DuitNow belum ditetapkan'}</div>
      <div class="pay-card-foot"><span>${esc(invoice.no)}${p.proxy ? `<small class="pay-card-id">ID ${esc(p.proxy)}</small>` : ''}</span><strong>${S.money(balance)}</strong></div>
    </div>`;
  }

  function statusBadge(request) {
    const map = { pending: ['badge-warn', 'Menunggu pengesahan'], approved: ['badge-ok', 'Disahkan'], rejected: ['badge-bad', 'Ditolak'] };
    const [cls, label] = map[request.status] || map.pending;
    return `<span class="badge ${cls}"><i class="bdot"></i>${label}</span>`;
  }
  function methodLabel(method) { return { qr: 'QR / DuitNow', bank: 'Pindahan bank', tunai: 'Tunai', kad: 'Kad', duitnow: 'DuitNow' }[method] || method || 'QR'; }

  function requestRow(invoice, request) {
    const staff = isStaff();
    const when = U.fmtDate(request.at, 'long') + ' \u00b7 ' + U.fmtDate(request.at, 'time');
    const actions = staff && request.status === 'pending'
      ? `<div class="row row-2 wrap mt-3"><button class="btn btn-ok-solid btn-sm" data-action="pay-approve" data-id="${esc(invoice.id)}" data-req="${esc(request.id)}">${U.icon('check')} Sahkan bayaran</button><button class="btn btn-ghost btn-sm text-bad" data-action="pay-reject" data-id="${esc(invoice.id)}" data-req="${esc(request.id)}">Tolak</button></div>`
      : '';
    return `<article class="pay-req"><div class="row between wrap row-2"><div><strong class="small">${S.money(request.amount)}</strong><span class="tiny muted"> \u00b7 ${methodLabel(request.method)}</span></div>${statusBadge(request)}</div><div class="tiny muted mt-1">${when}${request.ref ? ' \u00b7 Ruj: ' + esc(request.ref) : ''}</div>${request.note ? `<p class="small mt-2">${esc(request.note)}</p>` : ''}${request.status === 'rejected' && request.rejectedReason ? `<p class="tiny text-bad mt-1">${esc(request.rejectedReason)}</p>` : ''}${actions}</article>`;
  }

  function panel(invoice) {
    const requests = S.paymentRequests(invoice), balance = S.invoiceBalance(invoice);
    const pending = requests.filter((r) => r.status === 'pending');
    const paid = (invoice.paid || 0) >= invoice.total - 0.01;
    return `<section class="pay-panel" aria-label="Bayaran QR">
      <div class="pay-panel-head"><div><h2 class="section-title">Bayaran</h2><p class="section-description">QR dijana automatik daripada baki invois ini.</p></div>${paid ? '<span class="badge badge-ok"><i class="bdot"></i>Sudah dibayar</span>' : `<strong class="pay-balance">${S.money(balance)}</strong>`}</div>
      <div class="pay-panel-grid">
        ${paid ? '' : `<div class="pay-preview">${qrCard(invoice)}</div>`}
        <div class="pay-actions">
          ${paid ? '<p class="small muted">Tiada baki. QR tidak diperlukan.</p>' : `<button class="btn btn-primary btn-block" data-action="qr-show" data-id="${esc(invoice.id)}">${U.icon('doc')} Tunjuk QR bayaran</button><button class="btn btn-outline btn-block mt-2" data-action="qr-share" data-id="${esc(invoice.id)}">${U.icon('share')} Kongsi QR</button>${isStaff() ? `<button class="btn btn-ghost btn-block mt-2" data-action="pay-request-open" data-id="${esc(invoice.id)}">${U.icon('plus')} Rekod bayaran diterima</button>` : `<button class="btn btn-ghost btn-block mt-2" data-action="pay-request-open">${U.icon('check')} Saya sudah bayar</button>`}`}
          ${!configured() ? `<p class="tiny text-warn mt-3">QR ini guna format EMVCo tetapi belum boleh dibayar. Tetapkan ID DuitNow bengkel dalam Settings \u2192 Workshop profile.</p>` : ''}
          <p class="tiny muted mt-3">Bayaran hanya direkod selepas disahkan secara manual.</p>
        </div>
      </div>
      ${requests.length ? `<div class="pay-reqs"><div class="row between mb-2"><h3 class="small strong">Permintaan bayaran</h3><span class="tiny muted">${requests.length} rekod</span></div>${pending.length ? `<p class="tiny text-warn mb-2">${pending.length} menunggu pengesahan anda.</p>` : ''}${requests.map((r) => requestRow(invoice, r)).join('')}</div>` : ''}
    </section>`;
  }

  /* ---------- sheets ---------- */
  function openShowQR(invoice) {
    const w = S.get().workshop, balance = S.invoiceBalance(invoice);
    U.sheet({
      title: 'QR bayaran', sub: `${invoice.no} \u00b7 ${S.money(balance)}`,
      body: `<div class="pay-show">${qrCard(invoice)}<div class="pay-show-meta"><div><span class="label">Bayar kepada</span><strong>${esc(payee().name)}</strong></div><div><span class="label">Jumlah</span><strong>${S.money(balance)}</strong></div><div><span class="label">Rujukan</span><strong class="mono">${esc(invoice.no)}</strong></div></div><p class="small muted">Buka aplikasi bank atau e-wallet, pilih DuitNow QR dan imbas kod ini. Selepas bayar, tekan \u201cSaya sudah bayar\u201d dan bengkel akan sahkan.</p><div class="field mt-3"><span class="label">String dalam QR (EMVCo)</span><code class="pay-payload" id="pay-payload">${esc(payloadFor(invoice))}</code><button type="button" class="btn btn-ghost btn-sm mt-2" data-act="qr-copy">Salin string</button></div>${!configured() ? `<p class="small text-warn">ID DuitNow bengkel belum ditetapkan, jadi kod ini belum boleh menerima bayaran sebenar. Tetapkan di Settings \u2192 Workshop profile (${esc(w.name)}).</p>` : ''}</div>`,
      foot: `<button class="btn btn-ghost" data-sheet-close>Tutup</button><button class="btn btn-outline" data-act="qr-download">Muat turun QR</button><button class="btn btn-primary" data-act="qr-send">Kongsi</button>`,
      onAct(action) {
        if (action === 'qr-download') downloadQR(invoice);
        if (action === 'qr-send') shareQR(invoice);
        if (action === 'qr-copy') copyText(payloadFor(invoice), 'String QR disalin');
      }
    });
  }

  function shareText(invoice) {
    const w = S.get().workshop, balance = S.invoiceBalance(invoice);
    return `${w.name}\n${invoice.no}\nJumlah perlu dibayar: ${S.money(balance)}\nBuka QR bayaran: ${global.location.origin}${global.location.pathname}#/invois/${invoice.id}\nSelepas bayar, tekan "Saya sudah bayar" supaya bengkel boleh sahkan.`;
  }
  function copyText(text, okMessage) {
    if (global.navigator && navigator.clipboard) { navigator.clipboard.writeText(text).then(() => U.toast(okMessage || 'Disalin', 'ok')).catch(() => U.toast('Tidak dapat salin', 'warn')); return; }
    U.toast('Pelayar tidak menyokong salin', 'warn');
  }

  /** Plain QR of just the DuitNow ID string (shareable ID, carries no amount). */
  function openIdQR() {
    const p = payee();
    if (!p.proxy) { U.toast('Tetapkan ID DuitNow dahulu', 'warn'); return; }
    const card = '<div class="pay-show"><div class="pay-card"><div class="pay-card-top"><span class="pay-card-kicker">ID DuitNow</span><strong class="pay-card-brand">' + esc(p.name) + '</strong></div><div class="pay-card-qr">' + QR.svg(p.proxy, { scale: 4, quiet: 4, dark: '#12161C', label: 'ID DuitNow' }) + '</div><div class="pay-card-name">' + esc(p.proxy) + '</div><div class="pay-card-note">Kod ini hanya mengandungi ID, bukan jumlah</div></div><div class="field mt-3"><span class="label">String dalam QR</span><code class="pay-payload">' + esc(p.proxy) + '</code></div><p class="small muted">Untuk menerima bayaran invois, guna QR pada invois kerana ia membawa jumlah, rujukan dan nama penerima.</p></div>';
    U.sheet({
      title: 'QR ID DuitNow', sub: p.name + ' \u00b7 ' + p.proxy, body: card,
      foot: '<button class="btn btn-ghost" data-sheet-close>Tutup</button><button class="btn btn-outline" data-act="copy-id">Salin ID</button><button class="btn btn-primary" data-act="share-id">Kongsi</button>',
      onAct(action) {
        if (action === 'copy-id') copyText(p.proxy, 'ID DuitNow disalin');
        if (action === 'share-id') { if (global.navigator && navigator.share) navigator.share({ title: 'DuitNow ' + p.name, text: p.proxy }).catch(() => {}); else copyText(p.proxy, 'ID DuitNow disalin'); }
      }
    });
  }

  function shareQR(invoice) {
    const text = shareText(invoice);
    if (global.navigator && navigator.share) { navigator.share({ title: invoice.no, text }).catch(() => {}); return; }
    if (global.navigator && navigator.clipboard) { navigator.clipboard.writeText(text).then(() => U.toast('Butiran bayaran disalin', 'ok')).catch(() => U.toast('Tidak dapat salin', 'warn')); return; }
    U.toast('Kongsi tidak disokong pada pelayar ini', 'warn');
  }
  function downloadQR(invoice) {
    try {
      const svg = QR.svg(payloadFor(invoice), { scale: 8, quiet: 4, label: invoice.no });
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `QR-${invoice.no}.svg`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      U.toast('QR dimuat turun', 'ok');
    } catch (e) { U.toast('Gagal menjana fail QR', 'bad'); }
  }

  function openRequest(invoice) {
    const balance = S.invoiceBalance(invoice), customer = !isStaff();
    const body = `<form class="form-grid" id="payreq-form" novalidate>
      <div class="field"><label class="label" for="pr-amount">Jumlah dibayar (RM)</label><div class="input-group"><span class="input-prefix">RM</span><input class="input mono" id="pr-amount" name="amount" type="number" min="0.01" step="0.01" inputmode="decimal" value="${balance.toFixed(2)}" required></div><p class="tiny muted">Baki semasa ${S.money(balance)}.</p></div>
      <div class="field"><label class="label" for="pr-method">Kaedah</label><select class="select" id="pr-method" name="method"><option value="qr">QR / DuitNow</option><option value="bank">Pindahan bank</option><option value="tunai">Tunai</option><option value="kad">Kad</option></select></div>
      <div class="field"><label class="label" for="pr-ref">No. rujukan transaksi (pilihan)</label><input class="input" id="pr-ref" name="reference" placeholder="Contoh: 123456789"></div>
      <div class="field"><label class="label" for="pr-note">Nota (pilihan)</label><textarea class="textarea" id="pr-note" name="note" placeholder="${customer ? 'Contoh: dibayar guna TnG eWallet' : 'Contoh: pelanggan tunjuk resit'}"></textarea></div>
    </form>`;
    U.sheet({
      title: customer ? 'Saya sudah bayar' : 'Rekod bayaran diterima', sub: `${invoice.no} \u00b7 ${S.money(balance)}`, body,
      foot: '<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-primary" data-act="payreq-save">Hantar untuk pengesahan</button>',
      onAct(action, data, el) {
        if (action !== 'payreq-save') return;
        const form = el.querySelector('#payreq-form');
        if (!global.Controls.validate(form)) return;
        const values = Object.fromEntries(new FormData(form).entries());
        const req = S.requestPayment(invoice.id, values);
        if (!req) { U.toast('Jumlah tidak sah', 'bad'); return; }
        U.closeSheet(); global.App.render(); U.toast('Dihantar. Bengkel akan sahkan bayaran.', 'ok');
      }
    });
  }

  function approve(invoiceId, reqId) {
    const invoice = S.get().invoices.find((i) => i.id === invoiceId);
    const req = invoice && (invoice.paymentRequests || []).find((r) => r.id === reqId);
    if (!req) return;
    U.sheet({
      title: 'Sahkan bayaran?', sub: `${S.money(req.amount)} \u00b7 ${invoice.no}`,
      body: `<div class="confirm-layout"><span class="confirm-icon">${U.icon('checkCircle')}</span><div><strong class="small">Bayaran ${S.money(req.amount)} akan direkodkan.</strong><p class="small muted mt-2">Baki invois akan berkurang dan status invois dikemas kini. Pastikan wang benar-benar diterima.</p></div></div>`,
      foot: '<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-primary" data-act="ok">Sahkan bayaran</button>',
      onAct(action) { if (action !== 'ok') return; S.approvePaymentRequest(invoiceId, reqId); U.closeSheet(); global.App.render(); U.toast('Bayaran disahkan', 'ok'); }
    });
  }
  function reject(invoiceId, reqId) {
    U.sheet({
      title: 'Tolak permintaan?', sub: 'Bayaran tidak akan direkodkan.',
      body: `<div class="confirm-layout"><span class="confirm-icon is-danger">${U.icon('alert')}</span><div><strong class="small">Permintaan ini akan ditandakan ditolak.</strong><p class="small muted mt-2">Baki invois tidak berubah.</p><textarea class="textarea mt-3" id="reject-note" placeholder="Sebab (pilihan)"></textarea></div></div>`,
      foot: '<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-danger" data-act="ok">Tolak</button>',
      onAct(action, data, el) { if (action !== 'ok') return; const note = el.querySelector('#reject-note').value; S.rejectPaymentRequest(invoiceId, reqId, note); U.closeSheet(); global.App.render(); U.toast('Permintaan ditolak', 'ok'); }
    });
  }

  /* ---------- delegated ---------- */
  function handleAction(name, invoiceId, node) {
    const invoice = S.get().invoices.find((i) => i.id === invoiceId);
    if (!invoice) return false;
    switch (name) {
      case 'qr-show': openShowQR(invoice); return true;
      case 'qr-share': shareQR(invoice); return true;
      case 'pay-request-open': openRequest(invoice); return true;
      case 'pay-approve': approve(invoice.id, node.dataset.req); return true;
      case 'pay-reject': reject(invoice.id, node.dataset.req); return true;
      default: return false;
    }
  }

  global.Payments = { panel, qrCard, payloadFor, configured, handleAction, openShowQR, openIdQR, shareQR, downloadQR, payee, shareText, copyText };
})(window);

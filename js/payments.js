/* BJM-WORKSHOP — Payment QR for invoice + manual approval.
   The QR is built from the invoice itself: amount = current balance, reference = invoice no.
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

  /* Source of the code on the card: our generated dynamic QR, the bank's own QR image, or the bank's own payload string. */
  function qrSource() {
    const w = S.get().workshop;
    if (w.qrMode === 'image' && w.qrImage) return { mode: 'image', image: w.qrImage };
    if (w.qrMode === 'payload' && w.qrPayload) return { mode: 'payload', payload: w.qrPayload };
    return { mode: 'auto' };
  }
  function emvParse(payload) {
    const out = {};
    let i = 0;
    while (i + 4 <= payload.length) {
      const tag = payload.slice(i, i + 2), len = Number(payload.slice(i + 2, i + 4));
      if (!Number.isFinite(len) || len < 0) return null;
      out[tag] = payload.slice(i + 4, i + 4 + len);
      i += 4 + len;
    }
    if (i !== payload.length) return null;
    return out;
  }
  function checkPayload(payload) {
    const text = String(payload || '').trim();
    if (!/^0002/.test(text)) return { ok: false, reason: 'Must start with 000201' };
    if (text.length < 20 || !/^[0-9A-Za-z .\-\\/]+$/.test(text)) return { ok: false, reason: 'Contains invalid characters' };
    const body = text.slice(0, -4), crc = text.slice(-4).toUpperCase();
    if (!/^[0-9A-F]{4}$/.test(crc)) return { ok: false, reason: 'Last 4 characters must be the CRC checksum' };
    if (!body.endsWith('6304')) return { ok: false, reason: "Missing tag 6304 before the checksum" };
    if (QR.crc16(body) !== crc) return { ok: false, reason: 'Checksum (CRC16) does not match — copy the full string again' };
    const tags = emvParse(text);
    if (!tags || tags['00'] !== '01') return { ok: false, reason: 'Not an EMVCo payload' };
    return { ok: true, tags, amount: tags['54'] || null, point: tags['01'] || '11' };
  }

  function qrCard(invoice) {
    const p = payee(), balance = S.invoiceBalance(invoice), source = qrSource();
    const svg = source.mode === 'image'
      ? `<img class="pay-card-img" src="${esc(source.image)}" alt="${'Payment QR ' + invoice.no}">`
      : QR.svg(source.mode === 'payload' ? source.payload : payloadFor(invoice), { scale: 4, quiet: 4, dark: '#12161C', label: 'Payment QR ' + invoice.no });
    return `<div class="pay-card ${configured() ? '' : 'is-demo'}">
      <div class="pay-card-top"><span class="pay-card-kicker">Payment QR</span><strong class="pay-card-brand">${esc(p.name)}</strong></div>
      <div class="pay-card-qr">${svg}</div>
      <div class="pay-card-name">${esc(p.name.toUpperCase())}</div>
      <div class="pay-card-note">${source.mode === 'auto' ? (configured() ? 'Malaysia National QR \u00b7 EMVCo' : 'Preview \u00b7 DuitNow ID not set yet') : 'Official bank QR'}</div>
      <div class="pay-card-foot"><span>${esc(invoice.no)}${p.proxy ? `<small class="pay-card-id">ID ${esc(p.proxy)}</small>` : ''}</span><strong>${S.money(balance)}</strong></div>
    </div>`;
  }

  function statusBadge(request) {
    const map = { pending: ['badge-warn', 'Awaiting approval'], approved: ['badge-ok', 'Approved'], rejected: ['badge-bad', 'Rejected'] };
    const [cls, label] = map[request.status] || map.pending;
    return `<span class="badge ${cls}"><i class="bdot"></i>${label}</span>`;
  }
  function methodLabel(method) { return { qr: 'QR / DuitNow', bank: 'Bank transfer', tunai: 'Cash', kad: 'Card', duitnow: 'DuitNow' }[method] || method || 'QR'; }

  function requestRow(invoice, request) {
    const staff = isStaff();
    const when = U.fmtDate(request.at, 'long') + ' \u00b7 ' + U.fmtDate(request.at, 'time');
    const actions = staff && request.status === 'pending'
      ? `<div class="row row-2 wrap mt-3"><button class="btn btn-ok-solid btn-sm" data-action="pay-approve" data-id="${esc(invoice.id)}" data-req="${esc(request.id)}">${U.icon('check')} Approve payment</button><button class="btn btn-ghost btn-sm text-bad" data-action="pay-reject" data-id="${esc(invoice.id)}" data-req="${esc(request.id)}">Reject</button></div>`
      : '';
    return `<article class="pay-req"><div class="row between wrap row-2"><div><strong class="small">${S.money(request.amount)}</strong><span class="tiny muted"> \u00b7 ${methodLabel(request.method)}</span></div>${statusBadge(request)}</div><div class="tiny muted mt-1">${when}${request.ref ? ' \u00b7 Ref: ' + esc(request.ref) : ''}</div>${request.note ? `<p class="small mt-2">${esc(request.note)}</p>` : ''}${request.status === 'rejected' && request.rejectedReason ? `<p class="tiny text-bad mt-1">${esc(request.rejectedReason)}</p>` : ''}${actions}</article>`;
  }

  function panel(invoice) {
    const requests = S.paymentRequests(invoice), balance = S.invoiceBalance(invoice);
    const pending = requests.filter((r) => r.status === 'pending');
    const paid = (invoice.paid || 0) >= invoice.total - 0.01;
    return `<section class="pay-panel" aria-label="Payment QR">
      <div class="pay-panel-head"><div><h2 class="section-title">Payment</h2><p class="section-description">QR generated automatically from this invoice's balance.</p></div>${paid ? '<span class="badge badge-ok"><i class="bdot"></i>Paid</span>' : `<strong class="pay-balance">${S.money(balance)}</strong>`}</div>
      <div class="pay-panel-grid">
        ${paid ? '' : `<div class="pay-preview">${qrCard(invoice)}</div>`}
        <div class="pay-actions">
          ${paid ? '<p class="small muted">No balance. No QR needed.</p>' : `<button class="btn btn-primary btn-block" data-action="qr-show" data-id="${esc(invoice.id)}">${U.icon('doc')} Show payment QR</button><button class="btn btn-outline btn-block mt-2" data-action="qr-share" data-id="${esc(invoice.id)}">${U.icon('share')} Share QR</button>${isStaff() ? `<button class="btn btn-ghost btn-block mt-2" data-action="pay-request-open" data-id="${esc(invoice.id)}">${U.icon('plus')} Record a payment received</button>` : `<button class="btn btn-ghost btn-block mt-2" data-action="pay-request-open">${U.icon('check')} I have paid</button>`}`}
          ${!configured() ? `<p class="tiny text-warn mt-3">This QR uses the EMVCo format but cannot be paid yet. Set the workshop DuitNow ID in Settings \u2192 Workshop profile.</p>` : ''}
          <p class="tiny muted mt-3">Payments are recorded only after manual approval.</p>
        </div>
      </div>
      ${requests.length ? `<div class="pay-reqs"><div class="row between mb-2"><h3 class="small strong">Payment requests</h3><span class="tiny muted">${requests.length} records</span></div>${pending.length ? `<p class="tiny text-warn mb-2">${pending.length} awaiting your approval.</p>` : ''}${requests.map((r) => requestRow(invoice, r)).join('')}</div>` : ''}
    </section>`;
  }

  /* ---------- sheets ---------- */
  function openShowQR(invoice) {
    const w = S.get().workshop, balance = S.invoiceBalance(invoice);
    U.sheet({
      title: 'Payment QR', sub: `${invoice.no} \u00b7 ${S.money(balance)}`,
      body: `<div class="pay-show">${qrCard(invoice)}<div class="pay-show-meta"><div><span class="label">Pay to</span><strong>${esc(payee().name)}</strong></div><div><span class="label">Total</span><strong>${S.money(balance)}</strong></div><div><span class="label">Reference</span><strong class="mono">${esc(invoice.no)}</strong></div></div><p class="small muted">Open your bank app or e-wallet, choose DuitNow QR and scan this code. After paying, tap \u201cI have paid\u201d and the workshop will confirm it.</p><div class="field mt-3"><span class="label">String inside the QR (EMVCo)</span><code class="pay-payload" id="pay-payload">${esc(payloadFor(invoice))}</code><button type="button" class="btn btn-ghost btn-sm mt-2" data-act="qr-copy">Copy string</button></div>${!configured() ? `<p class="small text-warn">The workshop DuitNow ID is not set yet, so this code cannot receive real payments. Set it in Settings \u2192 Workshop profile (${esc(w.name)}).</p>` : ''}</div>`,
      foot: `<button class="btn btn-ghost" data-sheet-close>Close</button><button class="btn btn-outline" data-act="qr-download">Download QR</button><button class="btn btn-primary" data-act="qr-send">Share</button>`,
      onAct(action) {
        if (action === 'qr-download') downloadQR(invoice);
        if (action === 'qr-send') shareQR(invoice);
        if (action === 'qr-copy') copyText(payloadFor(invoice), 'QR string copied');
      }
    });
  }

  function shareText(invoice) {
    const w = S.get().workshop, balance = S.invoiceBalance(invoice);
    return `${w.name}\n${invoice.no}\nAmount due: ${S.money(balance)}\nOpen the payment QR: ${global.location.origin}${global.location.pathname}#/invoice/${invoice.id}\nAfter paying, tap "I have paid" so the workshop can confirm it.`;
  }
  function copyText(text, okMessage) {
    if (global.navigator && navigator.clipboard) { navigator.clipboard.writeText(text).then(() => U.toast(okMessage || 'Copied', 'ok')).catch(() => U.toast('Could not copy', 'warn')); return; }
    U.toast('This browser cannot copy', 'warn');
  }

  /** Plain QR of just the DuitNow ID string (shareable ID, carries no amount). */
  function openIdQR() {
    const p = payee();
    if (!p.proxy) { U.toast('Set the DuitNow ID first', 'warn'); return; }
    const card = '<div class="pay-show"><div class="pay-card"><div class="pay-card-top"><span class="pay-card-kicker">DuitNow ID</span><strong class="pay-card-brand">' + esc(p.name) + '</strong></div><div class="pay-card-qr">' + QR.svg(p.proxy, { scale: 4, quiet: 4, dark: '#12161C', label: 'DuitNow ID' }) + '</div><div class="pay-card-name">' + esc(p.proxy) + '</div><div class="pay-card-note">This code holds the ID only, not an amount</div></div><div class="field mt-3"><span class="label">String inside the QR</span><code class="pay-payload">' + esc(p.proxy) + '</code></div><p class="small muted">To collect an invoice payment use the invoice QR, because it carries the amount, reference and payee name.</p></div>';
    U.sheet({
      title: 'DuitNow ID QR', sub: p.name + ' \u00b7 ' + p.proxy, body: card,
      foot: '<button class="btn btn-ghost" data-sheet-close>Close</button><button class="btn btn-outline" data-act="copy-id">Copy ID</button><button class="btn btn-primary" data-act="share-id">Share</button>',
      onAct(action) {
        if (action === 'copy-id') copyText(p.proxy, 'DuitNow ID copied');
        if (action === 'share-id') { if (global.navigator && navigator.share) navigator.share({ title: 'DuitNow ' + p.name, text: p.proxy }).catch(() => {}); else copyText(p.proxy, 'DuitNow ID copied'); }
      }
    });
  }

  /** Pick which code appears on invoices: generated, bank image, or bank payload. */
  function openQrSource() {
    const w = S.get().workshop, mode = w.qrMode || 'auto';
    const body = '<div class="stack stack-3">'
      + '<button type="button" class="list-item panel ' + (mode === 'auto' ? 'is-picked' : '') + '" data-mode="auto"><span class="kpi-icon">' + U.icon('bolt') + '</span><span class="grow"><span class="list-title">Generate from this invoice</span><span class="list-sub">Amount and reference are filled in automatically. Some banks reject QR codes made outside their app.</span></span>' + (mode === 'auto' ? U.icon('checkCircle') : '') + '</button>'
      + '<button type="button" class="list-item panel ' + (mode === 'image' ? 'is-picked' : '') + '" data-mode="image"><span class="kpi-icon">' + U.icon('camera') + '</span><span class="grow"><span class="list-title">Use my bank QR image</span><span class="list-sub">Screenshot your DuitNow QR from Maybank or any bank app. Always scannable; the customer types the amount.</span></span>' + (mode === 'image' ? U.icon('checkCircle') : '') + '</button>'
      + '<button type="button" class="list-item panel ' + (mode === 'payload' ? 'is-picked' : '') + '" data-mode="payload"><span class="kpi-icon">' + U.icon('doc') + '</span><span class="grow"><span class="list-title">Paste my bank QR string</span><span class="list-sub">The exact text your bank QR encodes. Checked with CRC before it is saved.</span></span>' + (mode === 'payload' ? U.icon('checkCircle') : '') + '</button>'
      + '</div><div class="stack stack-3 mt-4"><div class="field"><span class="label">Bank QR image</span><div class="row row-2 wrap">' + (w.qrImage ? '<img class="qr-thumb" src="' + esc(w.qrImage) + '" alt="Official bank QR">' : '<span class="small muted">No image yet</span>') + '<button type="button" class="btn btn-outline btn-sm" data-act="upload-qr">' + U.icon('camera') + ' Upload image</button>' + (w.qrImage ? '<button type="button" class="btn btn-ghost btn-sm" data-act="clear-qr-image">Remove</button>' : '') + '</div></div>'
      + '<div class="field"><label class="label" for="qr-payload">Bank QR string</label><textarea class="textarea mono" id="qr-payload" rows="3" placeholder="000201010211...6304ABCD">' + esc(w.qrPayload || '') + '</textarea><p class="tiny muted">Paste the whole string, including the last 4 CRC characters.</p></div></div><div id="qr-check" class="small mt-2"></div>';
    U.sheet({
      title: 'Payment QR source', sub: 'Choose what customers scan on an invoice.', body,
      foot: '<button class="btn btn-ghost" data-sheet-close>Close</button><button class="btn btn-primary" data-act="save-qr-source">Save</button>',
      onMount(el) {
        el.addEventListener('click', (event) => {
          const pick = event.target.closest('[data-mode]');
          if (!pick) return;
          el.dataset.mode = pick.dataset.mode;
          el.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('is-picked', b === pick));
        });
        el.addEventListener('input', (event) => {
          if (event.target.id !== 'qr-payload') return;
          const result = event.target.value.trim() ? checkPayload(event.target.value) : null;
          const box = el.querySelector('#qr-check');
          box.innerHTML = !result ? '' : result.ok
            ? '<span class="text-ok">Checksum OK' + (result.amount ? ' \u00b7 amount RM ' + esc(result.amount) : ' \u00b7 no amount inside, customer types it') + '</span>'
            : '<span class="text-bad">' + esc(result.reason) + '</span>';
        });
      },
      onAct(action, data, el) {
        if (action === 'upload-qr') {
          const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*';
          input.onchange = () => {
            const file = input.files && input.files[0]; if (!file) return;
            const reader = new FileReader();
            reader.onload = () => { const img = new Image(); img.onload = () => { const k = Math.min(1, 900 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const g = c.getContext('2d'); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); S.updateWorkshop({ qrImage: c.toDataURL('image/jpeg', 0.85), qrMode: 'image' }); U.closeSheet(); openQrSource(); U.toast('Bank QR image saved', 'ok'); }; img.src = reader.result; };
            reader.readAsDataURL(file);
          };
          input.click();
          return;
        }
        if (action === 'clear-qr-image') { S.updateWorkshop({ qrImage: '' }); U.closeSheet(); openQrSource(); return; }
        if (action !== 'save-qr-source') return;
        const mode = el.dataset.mode || S.get().workshop.qrMode || 'auto';
        const payload = (el.querySelector('#qr-payload').value || '').trim();
        if (mode === 'payload') {
          const result = checkPayload(payload);
          if (!result.ok) { U.toast(result.reason || 'Invalid QR string', 'bad'); return; }
        }
        if (mode === 'image' && !S.get().workshop.qrImage) { U.toast('Upload a bank QR image first', 'warn'); return; }
        S.updateWorkshop({ qrMode: mode, qrPayload: payload });
        U.closeSheet(); global.App.render(); U.toast(mode === 'auto' ? 'QR generated from each invoice' : 'Using your bank QR', 'ok');
      }
    });
  }

  function shareQR(invoice) {
    const text = shareText(invoice);
    if (global.navigator && navigator.share) { navigator.share({ title: invoice.no, text }).catch(() => {}); return; }
    if (global.navigator && navigator.clipboard) { navigator.clipboard.writeText(text).then(() => U.toast('Payment details copied', 'ok')).catch(() => U.toast('Could not copy', 'warn')); return; }
    U.toast('Sharing is not supported in this browser', 'warn');
  }
  function downloadQR(invoice) {
    try {
      const svg = QR.svg(payloadFor(invoice), { scale: 8, quiet: 4, label: invoice.no });
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `QR-${invoice.no}.svg`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      U.toast('QR downloaded', 'ok');
    } catch (e) { U.toast('Could not create the QR file', 'bad'); }
  }

  function openRequest(invoice) {
    const balance = S.invoiceBalance(invoice), customer = !isStaff();
    const body = `<form class="form-grid" id="payreq-form" novalidate>
      <div class="field"><label class="label" for="pr-amount">Amount paid (RM)</label><div class="input-group"><span class="input-prefix">RM</span><input class="input mono" id="pr-amount" name="amount" type="number" min="0.01" step="0.01" inputmode="decimal" value="${balance.toFixed(2)}" required></div><p class="tiny muted">Current balance ${S.money(balance)}.</p></div>
      <div class="field"><label class="label" for="pr-method">Method</label><select class="select" id="pr-method" name="method"><option value="qr">QR / DuitNow</option><option value="bank">Bank transfer</option><option value="tunai">Cash</option><option value="kad">Card</option></select></div>
      <div class="field"><label class="label" for="pr-ref">Transaction reference (optional)</label><input class="input" id="pr-ref" name="reference" placeholder="e.g. 123456789"></div>
      <div class="field"><label class="label" for="pr-note">Note (optional)</label><textarea class="textarea" id="pr-note" name="note" placeholder="${customer ? 'e.g. paid with TnG eWallet' : 'e.g. customer showed the receipt'}"></textarea></div>
    </form>`;
    U.sheet({
      title: customer ? 'I have paid' : 'Record a payment received', sub: `${invoice.no} \u00b7 ${S.money(balance)}`, body,
      foot: '<button class="btn btn-ghost" data-sheet-close>Cancel</button><button class="btn btn-primary" data-act="payreq-save">Send for approval</button>',
      onAct(action, data, el) {
        if (action !== 'payreq-save') return;
        const form = el.querySelector('#payreq-form');
        if (!global.Controls.validate(form)) return;
        const values = Object.fromEntries(new FormData(form).entries());
        const req = S.requestPayment(invoice.id, values);
        if (!req) { U.toast('Invalid amount', 'bad'); return; }
        U.closeSheet(); global.App.render(); U.toast('Sent. The workshop will confirm the payment.', 'ok');
      }
    });
  }

  function approve(invoiceId, reqId) {
    const invoice = S.get().invoices.find((i) => i.id === invoiceId);
    const req = invoice && (invoice.paymentRequests || []).find((r) => r.id === reqId);
    if (!req) return;
    U.sheet({
      title: 'Approve this payment?', sub: `${S.money(req.amount)} \u00b7 ${invoice.no}`,
      body: `<div class="confirm-layout"><span class="confirm-icon">${U.icon('checkCircle')}</span><div><strong class="small">Payment of ${S.money(req.amount)} will be recorded.</strong><p class="small muted mt-2">The invoice balance will go down and the invoice status will be updated. Make sure the money has actually arrived.</p></div></div>`,
      foot: '<button class="btn btn-ghost" data-sheet-close>Cancel</button><button class="btn btn-primary" data-act="ok">Approve payment</button>',
      onAct(action) { if (action !== 'ok') return; S.approvePaymentRequest(invoiceId, reqId); U.closeSheet(); global.App.render(); U.toast('Payment approved', 'ok'); }
    });
  }
  function reject(invoiceId, reqId) {
    U.sheet({
      title: 'Reject this request?', sub: 'The payment will not be recorded.',
      body: `<div class="confirm-layout"><span class="confirm-icon is-danger">${U.icon('alert')}</span><div><strong class="small">This request will be marked rejected.</strong><p class="small muted mt-2">The invoice balance does not change.</p><textarea class="textarea mt-3" id="reject-note" placeholder="Reason (optional)"></textarea></div></div>`,
      foot: '<button class="btn btn-ghost" data-sheet-close>Cancel</button><button class="btn btn-danger" data-act="ok">Reject</button>',
      onAct(action, data, el) { if (action !== 'ok') return; const note = el.querySelector('#reject-note').value; S.rejectPaymentRequest(invoiceId, reqId, note); U.closeSheet(); global.App.render(); U.toast('Request rejected', 'ok'); }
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

  global.Payments = { panel, qrCard, payloadFor, configured, handleAction, openShowQR, openIdQR, openQrSource, checkPayload, qrSource, shareQR, downloadQR, payee, shareText, copyText };
})(window);

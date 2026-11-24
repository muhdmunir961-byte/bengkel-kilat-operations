/* ==========================================================================
   app.js — router, shell, interactions
   ========================================================================== */
(function (global) {
  'use strict';
  const S = global.Store;
  const U = global.UI;
  const V = global.Views;

  const state = {
    route: '',
    search: '',
    invSearch: '',
    jobFilter: null,
    jobStage: null,
    history: false,
    invFilter: null,
    settingsTab: 'general',
    lastRoute: '#/'
  };
  let renderTimer = null;
  let deferredInstall = null;

  function parseHash() {
    let raw = window.location.hash || '#/';
    if (!raw.startsWith('#/')) raw = '#/' + raw.replace(/^#?\/?/, '');
    const [pathRaw, queryRaw] = raw.slice(2).split('?');
    const path = '/' + (pathRaw || '');
    const query = {};
    new URLSearchParams(queryRaw || '').forEach((v, k) => { query[k] = v; });
    return { raw, path: path.replace(/\/+/g, '/'), query };
  }

  function routeTo(href) {
    if (!href) return;
    if (href === '#') href = '#/';
    if (window.location.hash === href) {
      render();
    } else {
      window.location.hash = href.replace(/^#?\/?/, '#/');
    }
  }

  function titleFor(path) {
    if (path.startsWith('/kerja/')) return 'Detail job card';
    if (path === '/kerja') return 'Job card';
    if (path.startsWith('/invois/')) return 'Detail invois';
    if (path === '/invois') return 'Invois';
    if (path === '/kehadiran') return 'Kehadiran';
    if (path === '/feedback') return 'Maklum balas';
    if (path === '/tetapan') return 'Tetapan';
    return 'Papan pemuka';
  }

  function renderTopbar(parsed) {
    const session = S.session();
    const staff = S.staffById(session.staffId);
    const role = S.ROLES[session.role] || S.ROLES.owner;
    const isHome = parsed.path === '/' || parsed.path === '';
    const title = titleFor(parsed.path);
    const canSwitch = session.role !== 'customer' || true;
    document.getElementById('topbar').innerHTML = `
      ${!isHome && parsed.path.includes('/') && parsed.path !== '/kerja' && parsed.path !== '/invois' && parsed.path !== '/kehadiran' && parsed.path !== '/feedback' && parsed.path !== '/tetapan' ? `<button class="btn btn-icon btn-ghost" data-back aria-label="Kembali">${U.icon('chevronL')}</button>` : ''}
      <button class="brand" data-route="#/" aria-label="Papan pemuka Bengkel Kilat">
        <span class="brand-mark">${U.icon('car')}</span>
        <span class="brand-text"><span class="brand-name">${U.esc(S.get().workshop.name)}</span><span class="brand-sub">${isHome ? 'Body & Paint' : U.esc(title)}</span></span>
      </button>
      <span class="topbar-spacer"></span>
      <span class="hide-sm tiny dim">${staff ? U.esc(staff.name) : ''}</span>
      <button class="role-chip" data-action="role-switch" aria-label="Tukar role"><span class="dot"></span>${U.esc(role.short)}<span class="chev">${U.icon('chevronD')}</span></button>`;
  }

  function tabsForRole(role) {
    if (role === 'customer') return [
      ['/', 'home', 'Utama'],
      ['/kerja/' + S.session().customerJobId, 'jobs', 'Kereta'],
      ['/invois', 'invoice', 'Invois'],
      ['/tetapan?tab=account', 'user', 'Akaun']
    ];
    return [
      ['/', 'home', 'Utama'],
      ['/kerja', 'jobs', 'Job card'],
      ['/kehadiran', 'clock', 'Hadir'],
      ['/invois', 'invoice', 'Invois'],
      ['/tetapan', 'grid', 'Lagi']
    ];
  }

  function renderTabbar(parsed) {
    const role = S.session().role;
    const tabs = tabsForRole(role);
    const active = parsed.path.startsWith('/kerja') ? '/kerja' : parsed.path.startsWith('/invois') ? '/invois' : parsed.path.startsWith('/kehadiran') ? '/kehadiran' : parsed.path.startsWith('/tetapan') ? '/tetapan' : parsed.path.startsWith('/feedback') ? '/tetapan' : '/';
    document.getElementById('tabbar').innerHTML = `<div class="rail-brand"><span class="brand-mark">${U.icon('car')}</span><span><strong>${U.esc(S.get().workshop.name)}</strong><small>Operations workspace</small></span></div><div class="rail-label">Workspace</div>` + tabs.map(([path, ic, label]) => {
      const base = path.split('?')[0].replace(/\/\d+$/, '');
      const selected = base === active || (base === '/' && active === '/');
      const href = '#'+path;
      const badge = path === '/invois' && S.kpis().outstanding ? `<span class="tab-badge">!</span>` : '';
      return `<button class="tab ${selected ? 'is-active' : ''}" data-route="${U.esc(href)}" aria-current="${selected ? 'page' : 'false'}">${U.icon(ic)}<span>${U.esc(label)}</span>${badge}</button>`;
    }).join('');
  }

  function render() {
    const parsed = parseHash();
    const previous = state.route;
    state.route = parsed.raw;
    if (previous && previous !== parsed.raw) state.lastRoute = previous;

    // Customer access is intentionally narrow: one vehicle, one invoice, one account view.
    if (S.session().role === 'customer') {
      const ownJobPath = '/kerja/' + S.session().customerJobId;
      const allowed = parsed.path === '/' || parsed.path === '/invois' || parsed.path === ownJobPath || (parsed.path === '/tetapan' && parsed.query.tab === 'account');
      if (!allowed) {
        routeTo(parsed.path.startsWith('/invois/') ? '#/invois' : '#/');
        return;
      }
    }

    if (parsed.path === '/kerja') {
      state.history = parsed.query.history === '1';
      state.jobFilter = parsed.query.filter || null;
      state.jobStage = parsed.query.stage != null ? parsed.query.stage : null;
    }
    if (parsed.path === '/invois') state.invFilter = parsed.query.filter || null;
    if (parsed.path === '/tetapan') state.settingsTab = parsed.query.tab || 'general';

    renderTopbar(parsed);
    renderTabbar(parsed);
    const view = document.getElementById('view');
    let html;
    if (parsed.path === '/' || parsed.path === '') html = V.dashboard(S.session().role);
    else if (parsed.path === '/kerja') html = V.jobsPage({ search: state.search, filter: state.jobFilter, stage: state.jobStage, history: state.history });
    else if (parsed.path.startsWith('/kerja/')) html = V.jobDetail(parsed.path.split('/')[2]);
    else if (parsed.path === '/kehadiran') html = V.attendancePage();
    else if (parsed.path === '/invois') html = V.invoicesPage({ search: state.invSearch, filter: state.invFilter });
    else if (parsed.path.startsWith('/invois/')) html = V.invoiceDetail(parsed.path.split('/')[2]);
    else if (parsed.path === '/feedback') html = V.feedbackPage();
    else if (parsed.path === '/tetapan') html = V.settingsPage(state.settingsTab);
    else html = V.dashboard(S.session().role);
    view.innerHTML = html;
    view.classList.toggle('view-enter', previous !== parsed.raw);
    view.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function rerender(delay) {
    clearTimeout(renderTimer);
    if (delay) renderTimer = setTimeout(render, delay);
    else render();
  }

  function openRoleSheet() {
    const session = S.session();
    const body = `<div class="stack stack-2">${Object.entries(S.ROLES).map(([id, role]) => {
      const active = session.role === id;
      const staff = S.get().staff.find((x) => x.role === id);
      return `<button class="list-item panel ${active ? 'is-selected' : ''}" data-role-select="${id}" style="border:${active ? '1px solid var(--accent)' : ''};text-align:left">${U.avatar(staff ? staff.name : role.label, active ? 'avatar-accent' : '')}<span class="grow"><span class="list-title">${U.esc(role.label)} ${active ? '<span class="badge badge-accent">Aktif</span>' : ''}</span><span class="list-sub">${staff ? U.esc(staff.name) : 'Akses pelanggan'}</span></span>${active ? U.icon('checkCircle') : U.icon('chevronR')}</button>`;
    }).join('')}</div><div class="panel mt-5"><div class="row row-2"><span class="text-accent">${U.icon('info')}</span><span class="tiny muted">Role switcher ini untuk demo. Dalam versi produksi, akses akan datang daripada akaun pengguna sebenar.</span></div></div>`;
    U.sheet({ title: 'Tukar paparan role', sub: 'Lihat aplikasi dari perspektif yang berbeza.', body, onMount: (el) => {
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-role-select]');
        if (!b) return;
        const role = b.dataset.roleSelect;
        const staff = S.get().staff.find((x) => x.role === role) || S.get().staff.find((x) => x.role === 'admin');
        S.setSession({ role, staffId: staff ? staff.id : S.session().staffId });
        U.closeSheet();
        state.search = ''; state.invSearch = '';
        routeTo(role === 'customer' ? '#/' : '#/');
        U.toast(`Paparan ${S.ROLES[role].label} aktif`, 'ok');
      });
    }});
  }

  function openNewJobSheet() {
    const techs = S.get().staff.filter((x) => x.role === 'tech' && x.active);
    const body = `<form class="form-grid" id="new-job-form"><div class="field"><label class="label" for="new-customer">Nama pelanggan</label><input class="input" id="new-customer" name="customer" required placeholder="Contoh: Encik Amirul" autofocus></div><div class="field-row"><div class="field"><label class="label" for="new-plate">Nombor plat</label><input class="input mono" id="new-plate" name="plate" required placeholder="VXX 1234" autocapitalize="characters"></div><div class="field"><label class="label" for="new-phone">Telefon</label><input class="input" id="new-phone" name="phone" placeholder="01X-XXX XXXX" inputmode="tel"></div></div><div class="field-row"><div class="field"><label class="label" for="new-make">Jenama</label><input class="input" id="new-make" name="make" required placeholder="Toyota"></div><div class="field"><label class="label" for="new-model">Model</label><input class="input" id="new-model" name="model" required placeholder="Vios"></div></div><div class="field"><label class="label" for="new-colour">Warna</label><input class="input" id="new-colour" name="colour" placeholder="Pearl White"></div><div class="field"><label class="label" for="new-damage">Kerosakan / kerja diminta</label><textarea class="textarea" id="new-damage" name="damage" required placeholder="Contoh: bumper belakang retak, pintu kanan calar..."></textarea></div><div class="field"><label class="label" for="new-tech">PIC awal (pilihan)</label><select class="select" id="new-tech" name="techId"><option value="">Belum ditugaskan</option>${techs.map((t) => `<option value="${U.esc(t.id)}">${U.esc(t.name)} · ${U.esc(t.skills[0])}</option>`).join('')}</select></div></form>`;
    U.sheet({ title: 'Buka job card', sub: 'Rekod penerimaan kereta baharu.', body, foot: `<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-primary" data-act="save-new-job">${U.icon('check')} Simpan job</button>`, onAct: (act, data, el) => {
      if (act !== 'save-new-job') return;
      const form = el.querySelector('#new-job-form');
      if (!form.reportValidity()) return;
      const values = Object.fromEntries(new FormData(form).entries());
      const job = S.createJob(values);
      U.closeSheet();
      routeTo('#/kerja/' + job.id);
      U.toast(`Job ${job.ref} dibuka`, 'ok');
    }});
  }

  function openAssignSheet(jobId) {
    const job = S.jobById(jobId);
    const techs = S.get().staff.filter((x) => x.role === 'tech' && x.active);
    const body = `<div class="stack stack-2">${techs.map((t) => `<button class="list-item panel" data-assign-tech="${U.esc(t.id)}" style="text-align:left">${U.avatar(t.name, t.id === job.techId ? 'avatar-accent' : '')}<span class="grow"><span class="list-title">${U.esc(t.name)} ${t.id === job.techId ? '<span class="badge badge-accent">PIC semasa</span>' : ''}</span><span class="list-sub">${U.esc(t.skills.join(' · '))}</span></span><span class="mono tiny">${S.jobsForTech(t.id).length} job</span></button>`).join('')}<button class="list-item panel" data-assign-tech="" style="text-align:left"><div class="avatar">—</div><span class="grow"><span class="list-title">Buang tugasan</span><span class="list-sub">Job belum ada PIC</span></span></button></div>`;
    U.sheet({ title: 'Tugaskan PIC', sub: `${job.plate} · pilih seorang juruteknik`, body, onMount: (el) => el.addEventListener('click', (e) => { const b = e.target.closest('[data-assign-tech]'); if (!b) return; S.assignTech(jobId, b.dataset.assignTech || null); U.closeSheet(); rerender(); U.toast('PIC job dikemas kini', 'ok'); }) });
  }

  function openNoteSheet(jobId) {
    const job = S.jobById(jobId);
    const body = `<div class="field"><label class="label" for="job-note">Nota internal</label><textarea class="textarea" id="job-note" placeholder="Nota untuk pasukan...">${U.esc(job.notes || '')}</textarea></div>`;
    U.sheet({ title: 'Nota job card', sub: `${job.plate} · hanya untuk pasukan bengkel`, body, foot: `<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-primary" data-act="save-note">${U.icon('check')} Simpan nota</button>`, onAct: (act, d, el) => { if (act !== 'save-note') return; S.setNote(jobId, el.querySelector('#job-note').value.trim()); U.closeSheet(); rerender(); U.toast('Nota disimpan', 'ok'); } });
  }

  function openPhotoPicker(jobId) {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*'; input.capture = 'environment'; input.multiple = false;
    input.onchange = () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        S.addPhoto(jobId, { dataUrl: reader.result, kind: 'progress', label: 'Proses' });
        rerender(); U.toast('Gambar ditambah ke job card', 'ok');
      };
      reader.readAsDataURL(file);
    };
    input.click();
  }

  function openPaymentSheet(invId) {
    const inv = S.get().invoices.find((i) => i.id === invId);
    const balance = Math.max(0, inv.total - (inv.paid || 0));
    const body = `<div class="panel mb-4"><div class="row between"><span class="muted small">Baki semasa</span><span class="h3 text-warn">${S.money(balance)}</span></div></div><div class="form-grid"><div class="field"><label class="label" for="payment-amount">Jumlah bayaran</label><div class="input-group"><span class="input-prefix">RM</span><input class="input mono" id="payment-amount" type="number" min="0.01" max="${balance}" step="0.01" value="${balance.toFixed(2)}" inputmode="decimal"></div></div><div class="field"><label class="label" for="payment-method">Kaedah bayaran</label><select class="select" id="payment-method"><option value="bank">Pindahan bank</option><option value="tunai">Tunai</option><option value="kad">Kad</option><option value="duitnow">DuitNow QR</option></select></div></div>`;
    U.sheet({ title: 'Terima bayaran', sub: inv.no, body, foot: `<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-primary" data-act="save-payment">${U.icon('check')} Rekod bayaran</button>`, onAct: (act, d, el) => { if (act !== 'save-payment') return; const amount = Number(el.querySelector('#payment-amount').value); if (!amount || amount <= 0 || amount > balance + 0.01) { U.toast('Masukkan jumlah bayaran yang sah', 'bad'); return; } S.recordPayment(invId, amount, el.querySelector('#payment-method').value); U.closeSheet(); rerender(); U.toast(`Bayaran ${S.money(amount)} direkod`, 'ok'); } });
  }

  function openAddInvoiceItem(invId) {
    const body = `<form class="form-grid" id="item-form"><div class="field"><label class="label" for="item-name">Perihal item</label><input class="input" id="item-name" name="name" required placeholder="Contoh: Cat custom / panel pintu"></div><div class="field-row"><div class="field"><label class="label" for="item-qty">Kuantiti</label><input class="input mono" id="item-qty" type="number" name="qty" value="1" min="1" step="1"></div><div class="field"><label class="label" for="item-price">Harga seunit</label><div class="input-group"><span class="input-prefix">RM</span><input class="input mono" id="item-price" type="number" name="price" min="0" step="0.01" required></div></div></div><div class="field"><label class="label" for="item-kind">Jenis</label><select class="select" id="item-kind" name="kind"><option value="upah">Upah</option><option value="bahagian">Bahagian</option><option value="bahan">Bahan</option><option value="lain">Lain-lain</option></select></div></form>`;
    U.sheet({ title: 'Tambah item invois', body, foot: `<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-primary" data-act="save-item">${U.icon('check')} Tambah item</button>`, onAct: (act, d, el) => { if (act !== 'save-item') return; const f = el.querySelector('#item-form'); if (!f.reportValidity()) return; S.addInvoiceItem(invId, Object.fromEntries(new FormData(f).entries())); U.closeSheet(); rerender(); U.toast('Item invois ditambah', 'ok'); } });
  }

  function openFeedbackSheet(jobId) {
    let rating = 0;
    const tags = ['Kualiti cat', 'Kemasan rapi', 'Cepat siap', 'Harga berpatutan', 'Layanan mesra', 'Ambil masa lama'];
    const body = `<div class="stack stack-5"><div class="field"><label class="label">Rating keseluruhan</label><div class="rating-input" id="rating-input">${[1,2,3,4,5].map((n) => `<button type="button" data-rating="${n}" aria-label="${n} bintang">${U.icon('star')}</button>`).join('')}</div><div class="tiny dim" id="rating-label">Pilih 1 hingga 5 bintang</div></div><div class="field"><label class="label">Apa yang paling menonjol?</label><div class="pill-row">${tags.map((t) => `<button type="button" class="chip" data-feedback-tag="${U.esc(t)}">${U.esc(t)}</button>`).join('')}</div></div><div class="field"><label class="label" for="feedback-comment">Komen (pilihan)</label><textarea class="textarea" id="feedback-comment" placeholder="Ceritakan pengalaman anda..."></textarea></div></div>`;
    U.sheet({ title: 'Beri maklum balas', sub: 'Satu minit untuk bantu kami jadi lebih baik.', body, foot: `<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-primary" data-act="save-feedback">${U.icon('star')} Hantar rating</button>`, onMount: (el) => { el._tags = []; el.addEventListener('click', (e) => { const r = e.target.closest('[data-rating]'); if (r) { rating = Number(r.dataset.rating); el.querySelectorAll('[data-rating]').forEach((b) => b.classList.toggle('on', Number(b.dataset.rating) <= rating)); el.querySelector('#rating-label').textContent = `${rating}/5 · ${['', 'Perlu diperbaiki', 'Boleh diperbaiki', 'Memuaskan', 'Sangat baik', 'Cemerlang'][rating]}`; } const t = e.target.closest('[data-feedback-tag]'); if (t) { const val = t.dataset.feedbackTag; if (el._tags.includes(val)) el._tags = el._tags.filter((x) => x !== val); else el._tags.push(val); t.classList.toggle('is-active', el._tags.includes(val)); } }); }, onAct: (act, d, el) => { if (act !== 'save-feedback') return; if (!rating) { U.toast('Pilih rating dahulu', 'warn'); return; } const fb = S.addFeedback(jobId, rating, el._tags, el.querySelector('#feedback-comment').value.trim()); if (!fb) { U.toast('Rating ini sudah dihantar', 'warn'); return; } U.closeSheet(); rerender(); U.toast('Terima kasih untuk maklum balas anda', 'ok'); } });
  }

  function openWorkshopSheet() {
    const w = S.get().workshop;
    const body = `<form class="form-grid" id="workshop-form"><div class="field"><label class="label">Nama bengkel</label><input class="input" name="name" value="${U.esc(w.name)}" required></div><div class="field"><label class="label">Tagline</label><input class="input" name="tagline" value="${U.esc(w.tagline)}"></div><div class="field"><label class="label">Alamat</label><textarea class="textarea" name="address">${U.esc(w.address)}</textarea></div><div class="field-row"><div class="field"><label class="label">Telefon</label><input class="input" name="phone" value="${U.esc(w.phone)}"></div><div class="field"><label class="label">Email</label><input class="input" name="email" value="${U.esc(w.email)}"></div></div></form>`;
    U.sheet({ title: 'Profil bengkel', body, foot: `<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-primary" data-act="save-workshop">${U.icon('check')} Simpan</button>`, onAct: (act, d, el) => { if (act !== 'save-workshop') return; const f = el.querySelector('#workshop-form'); S.updateWorkshop(Object.fromEntries(new FormData(f).entries())); U.closeSheet(); rerender(); U.toast('Profil bengkel dikemas kini', 'ok'); } });
  }

  function openStaffSheet(staffId) {
    const existing = staffId ? S.staffById(staffId) : null;
    const body = `<form class="form-grid" id="staff-form"><div class="field"><label class="label">Nama penuh</label><input class="input" name="name" value="${U.esc(existing ? existing.name : '')}" required></div><div class="field-row"><div class="field"><label class="label">Peranan</label><select class="select" name="role">${Object.entries(S.ROLES).filter(([id]) => id !== 'customer').map(([id, r]) => `<option value="${id}" ${existing && existing.role === id ? 'selected' : ''}>${U.esc(r.label)}</option>`).join('')}</select></div><div class="field"><label class="label">Telefon</label><input class="input" name="phone" value="${U.esc(existing ? existing.phone : '')}"></div></div><div class="field"><label class="label">Kemahiran (pisahkan dengan koma)</label><input class="input" name="skills" value="${U.esc(existing ? existing.skills.join(', ') : '')}" placeholder="ketuk, spray"></div></form>`;
    U.sheet({ title: existing ? 'Edit staf' : 'Tambah staf', body, foot: `<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-primary" data-act="save-staff">${U.icon('check')} Simpan</button>`, onAct: (act, d, el) => { if (act !== 'save-staff') return; const f = el.querySelector('#staff-form'); if (!f.reportValidity()) return; const v = Object.fromEntries(new FormData(f).entries()); if (existing) { S.get().staff.find((x) => x.id === existing.id).name = v.name; S.get().staff.find((x) => x.id === existing.id).role = v.role; S.get().staff.find((x) => x.id === existing.id).phone = v.phone; S.get().staff.find((x) => x.id === existing.id).skills = v.skills.split(',').map((x) => x.trim()).filter(Boolean); S.save(); } else { S.get().staff.push({ id: S.uid('st'), name: v.name, role: v.role, phone: v.phone, skills: v.skills.split(',').map((x) => x.trim()).filter(Boolean), rate: 15, active: true, initials: U.initials(v.name) }); S.save(); } U.closeSheet(); rerender(); U.toast('Maklumat staf disimpan', 'ok'); } });
  }

  function printInvoice(invId) {
    const source = document.getElementById('invoice-sheet-' + invId);
    if (!source) return;
    const layer = document.getElementById('print-layer');
    layer.innerHTML = `<div class="print-sheet">${source.innerHTML}</div>`;
    window.print();
    setTimeout(() => { layer.innerHTML = ''; }, 1000);
  }

  function exportJson(name, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function exportCsv() {
    const rows = [['Tarikh', 'Pelanggan', 'Plat', 'Rating', 'Tag', 'Komen']];
    S.feedbackAll().forEach((f) => { const j = S.jobById(f.jobId); rows.push([U.fmtDate(f.createdAt, 'long'), j ? j.customer : '', j ? j.plate : '', f.rating, (f.tags || []).join('; '), f.comment]); });
    const csv = rows.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'maklum-balas-bengkel.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function themeSheet() {
    const current = S.get().settings.theme;
    const body = `<div class="stack stack-2">${[['auto', 'Ikut sistem', 'Gunakan tetapan telefon'], ['dark', 'Gelap', 'Kontras tinggi untuk lantai bengkel'], ['light', 'Cerah', 'Lebih jelas untuk kaunter']].map(([id, label, sub]) => `<button class="list-item panel" data-theme-set="${id}" style="text-align:left">${U.avatar(id === 'dark' ? '◐' : id === 'light' ? '☼' : 'A', current === id ? 'avatar-accent' : '')}<span class="grow"><span class="list-title">${label} ${current === id ? '<span class="badge badge-accent">Aktif</span>' : ''}</span><span class="list-sub">${sub}</span></span>${U.icon(current === id ? 'checkCircle' : 'chevronR')}</button>`).join('')}</div>`;
    U.sheet({ title: 'Tema paparan', body, onMount: (el) => el.addEventListener('click', (e) => { const b = e.target.closest('[data-theme-set]'); if (!b) return; const theme = b.dataset.themeSet; S.setSetting('theme', theme); applyTheme(); U.closeSheet(); rerender(); U.toast(`Tema ${theme} dipilih`, 'ok'); }) });
  }

  function applyTheme() {
    const theme = S.get().settings.theme || 'auto';
    document.documentElement.dataset.theme = theme;
  }

  function handleClick(e) {
    const route = e.target.closest('[data-route]');
    if (route) { e.preventDefault(); routeTo(route.dataset.route); return; }
    const job = e.target.closest('[data-open-job]');
    if (job) { routeTo('#/kerja/' + job.dataset.openJob); return; }
    const inv = e.target.closest('[data-open-invoice]');
    if (inv) { routeTo('#/invois/' + inv.dataset.openInvoice); return; }
    if (e.target.closest('[data-back]')) { e.preventDefault(); routeTo(state.lastRoute && state.lastRoute !== state.route ? state.lastRoute : '#/kerja'); return; }

    const jf = e.target.closest('[data-job-filter]');
    if (jf) { state.jobStage = null; routeTo(jf.dataset.jobFilter === 'attention' ? '#/kerja?filter=attention' : '#/kerja'); return; }
    const js = e.target.closest('[data-job-stage]');
    if (js) { routeTo('#/kerja?stage=' + js.dataset.jobStage); return; }
    const inf = e.target.closest('[data-invoice-filter]');
    if (inf) { routeTo(inf.dataset.invoiceFilter === 'unpaid' ? '#/invois?filter=unpaid' : '#/invois'); return; }
    const st = e.target.closest('[data-settings-tab]');
    if (st) { routeTo('#/tetapan?tab=' + st.dataset.settingsTab); return; }

    const action = e.target.closest('[data-action]');
    if (!action) return;
    const a = action.dataset.action;
    const id = action.dataset.id;
    switch (a) {
      case 'role-switch': openRoleSheet(); break;
      case 'new-job': openNewJobSheet(); break;
      case 'advance-stage': {
        const j = S.jobById(id);
        if (j && j.stage >= 8) { U.toast('Job ini sudah selesai', 'warn'); break; }
        S.advanceStage(id); rerender(); U.toast(j && j.stage + 1 >= 8 ? 'Job ditanda siap diserah' : 'Fasa seterusnya dimulakan', 'ok'); break;
      }
      case 'assign-tech': { const current = parseHash().path.split('/')[2]; openAssignSheet(current); break; }
      case 'edit-note': { const current = parseHash().path.split('/')[2]; openNoteSheet(current); break; }
      case 'add-photo': openPhotoPicker(id || parseHash().path.split('/')[2]); break;
      case 'record-payment': openPaymentSheet(id); break;
      case 'add-invoice-item': openAddInvoiceItem(id); break;
      case 'remove-invoice-item': if (window.confirm('Buang item ini daripada invois?')) { S.removeInvoiceItem(id, action.dataset.item); rerender(); U.toast('Item dibuang', 'ok'); } break;
      case 'print-invoice': printInvoice(id); break;
      case 'share-invoice': shareInvoice(id); break;
      case 'clock-in': S.clockIn(S.session().staffId); rerender(); U.toast('Clock in direkod dengan lokasi bengkel', 'ok'); break;
      case 'clock-out': S.clockOut(S.session().staffId); rerender(); U.toast('Clock out direkod', 'ok'); break;
      case 'attendance-report': U.toast('Laporan kehadiran demo sedia dimuat turun', 'ok'); exportJson('laporan-kehadiran.json', S.get().attendance); break;
      case 'attendance-all': U.sheet({ title: 'Rekod kehadiran', sub: '30 hari terakhir', body: `<div class="list">${S.get().attendance.slice().sort((x,y) => y.date.localeCompare(x.date)).slice(0, 30).map((r) => { const st = S.staffById(r.staffId); return `<div class="list-item"><div class="avatar avatar-sm">${U.initials(st ? st.name : '?')}</div><div class="grow"><div class="list-title">${U.esc(st ? st.name : '')}</div><div class="list-sub">${U.fmtDate(r.date, 'long')}</div></div><div class="mono tiny">${r.clockIn || '—'} – ${r.clockOut || '—'}</div></div>`; }).join('')}</div>` }); break;
      case 'feedback-export': exportCsv(); U.toast('CSV maklum balas dimuat turun', 'ok'); break;
      case 'leave-feedback': openFeedbackSheet(id); break;
      case 'edit-workshop': openWorkshopSheet(); break;
      case 'theme': themeSheet(); break;
      case 'notifications': S.setSetting('notifications', !S.get().settings.notifications); rerender(); U.toast(S.get().settings.notifications ? 'Notifikasi dihidupkan' : 'Notifikasi dimatikan', 'ok'); break;
      case 'reset-demo': if (window.confirm('Reset semua data demo kepada keadaan asal?')) { S.reset(); state.search = ''; state.invSearch = ''; routeTo('#/'); U.toast('Data demo telah direset', 'ok'); } break;
      case 'export-data': exportJson('bengkel-kilat-data.json', S.get()); U.toast('Data JSON dimuat turun', 'ok'); break;
      case 'install-app': if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; } else U.toast('Gunakan menu pelayar → Tambah ke skrin utama', 'ok'); break;
      case 'add-staff': openStaffSheet(); break;
      case 'edit-staff': openStaffSheet(id); break;
      case 'logout': S.setSession({ role: 'owner', staffId: 'st_owner' }); routeTo('#/'); U.toast('Kembali ke demo owner', 'ok'); break;
      case 'job-filters': U.sheet({ title: 'Tapis job card', body: `<div class="stack stack-2"><button class="list-item panel" data-route="#/kerja?filter=attention" style="text-align:left"><span class="avatar avatar-accent">${U.icon('alert')}</span><span class="grow"><span class="list-title">Perlu perhatian</span><span class="list-sub">Lewat atau dalam bilik sembur</span></span>${U.icon('chevronR')}</button><button class="list-item panel" data-route="#/kerja?history=1" style="text-align:left"><span class="avatar">${U.icon('checkCircle')}</span><span class="grow"><span class="list-title">Job selesai</span><span class="list-sub">Lihat sejarah serahan</span></span>${U.icon('chevronR')}</button></div>` }); break;
      default: break;
    }
  }

  function shareInvoice(invId) {
    const inv = S.get().invoices.find((i) => i.id === invId); const job = S.jobById(inv.jobId); const balance = Math.max(0, inv.total - (inv.paid || 0));
    const text = `${S.get().workshop.name}\nInvois ${inv.no} untuk ${job ? job.plate : ''}\nJumlah: ${S.money(inv.total)}\nBaki: ${S.money(balance)}\nTerima kasih.`;
    if (navigator.share) navigator.share({ title: inv.no, text }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => U.toast('Ringkasan invois disalin', 'ok'));
    else U.toast(text, 'ok');
  }

  function handleInput(e) {
    if (e.target.id === 'job-search') { state.search = e.target.value; rerender(250); }
    if (e.target.id === 'invoice-search') { state.invSearch = e.target.value; rerender(250); }
    if (e.target.id === 'role-select') { const role = e.target.value; const staff = S.get().staff.find((x) => x.role === role); S.setSession({ role, staffId: staff ? staff.id : S.session().staffId }); routeTo('#/'); U.toast(`Paparan ${S.ROLES[role].label} aktif`, 'ok'); }
  }

  function init() {
    S.load();
    applyTheme();
    window.addEventListener('hashchange', render);
    document.addEventListener('click', handleClick);
    document.addEventListener('input', handleInput);
    window.addEventListener('scroll', () => document.getElementById('topbar').classList.toggle('is-scrolled', window.scrollY > 4), { passive: true });
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
    render();
  }

  global.App = { init, render, routeTo, state };
  document.addEventListener('DOMContentLoaded', init);
})(window);

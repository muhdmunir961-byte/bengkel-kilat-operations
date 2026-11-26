/* Bengkel Kilat — router, application shell and interactions. */
(function (global) {
  'use strict';
  const S = global.Store, U = global.UI, V = global.Views;
  const APP_VERSION = '2026.3';
  const state = { route: '', search: '', invSearch: '', jobFilter: null, jobStage: null, jobView: 'board', detailTab: 'details', history: false, invFilter: null, settingsTab: 'general', lastRoute: '#/', loginRole: 'owner' };
  let renderTimer = null, deferredInstall = null, searchTimer = null;

  function parseHash() {
    let raw = window.location.hash || '#/';
    if (!raw.startsWith('#/')) raw = '#/' + raw.replace(/^#?\/?/, '');
    const [pathRaw, queryRaw] = raw.slice(2).split('?');
    const query = {};
    new URLSearchParams(queryRaw || '').forEach((value, key) => { query[key] = value; });
    return { raw, path: ('/' + (pathRaw || '')).replace(/\/+/g, '/'), query };
  }
  function routeTo(href) {
    if (!href) return;
    if (href === '#') href = '#/';
    if (window.location.hash === href) render();
    else window.location.hash = href.replace(/^#?\/?/, '#/');
  }
  function titleFor(path) {
    if (path.startsWith('/kerja/')) return 'Job details';
    if (path === '/kerja') return 'Job board';
    if (path.startsWith('/invois/')) return 'Invoice details';
    if (path === '/invois') return 'Invoices';
    if (path === '/kehadiran') return 'Attendance';
    if (path === '/feedback') return 'Feedback';
    if (path.startsWith('/anggaran/')) return 'Anggaran';
    if (path === '/anggaran') return 'Anggaran harga';
    if (path === '/tetapan') return 'Settings';
    return 'Overview';
  }
  function currentSection(path) {
    if (path.startsWith('/kerja')) return '/kerja';
    if (path.startsWith('/invois')) return '/invois';
    if (path.startsWith('/kehadiran')) return '/kehadiran';
    if (path.startsWith('/feedback')) return '/feedback';
    if (path.startsWith('/tetapan')) return '/tetapan';
    return '/';
  }
  function navigation() {
    const session = S.session();
    const board = (p) => p.path === '/kerja' ? p.query.view !== 'list' && p.query.history !== '1' : p.path.startsWith('/kerja/');
    if (session.role === 'customer') return [{ title: 'Kenderaan saya', items: [
      { href: '#/', icon: 'home', label: 'Overview', match: (p) => p.path === '/' },
      { href: '#/kerja/' + session.customerJobId, icon: 'car', label: 'My vehicle', match: (p) => p.path.startsWith('/kerja') },
      { href: '#/anggaran', icon: 'doc', label: 'Anggaran', match: (p) => p.path.startsWith('/anggaran') },
      { href: '#/invois', icon: 'invoice', label: 'Invoices', match: (p) => p.path.startsWith('/invois') },
      { href: '#/feedback', icon: 'star', label: 'Feedback', match: (p) => p.path === '/feedback' }
    ] }];
    const finance = session.role === 'tech' ? [] : [{ title: 'Kewangan', items: [
      { href: '#/invois', icon: 'invoice', label: 'Invoices', count: 'unpaid', match: (p) => p.path.startsWith('/invois') }
    ] }];
    return [
      { title: 'Operasi', items: [
        { href: '#/', icon: 'home', label: 'Overview', match: (p) => p.path === '/' },
        { href: '#/anggaran', icon: 'doc', label: 'Anggaran', count: 'estOpen', match: (p) => p.path.startsWith('/anggaran') },
        { href: '#/kerja', icon: 'grid', label: 'Job Board', count: 'active', match: board },
        { href: '#/kerja?view=list', icon: 'jobs', label: 'Job Cards', match: (p) => p.path === '/kerja' && p.query.view === 'list' && p.query.history !== '1' },
        { href: '#/kerja?history=1&view=list', icon: 'checkCircle', label: 'Completed', count: 'done', match: (p) => p.path === '/kerja' && p.query.history === '1' }
      ] }
    ].concat(finance, [{ title: 'Pasukan', items: [
      { href: '#/kehadiran', icon: 'clock', label: 'Attendance', match: (p) => p.path === '/kehadiran' },
      { href: '#/tetapan?tab=staff', icon: 'users', label: 'Team', match: (p) => p.path === '/tetapan' && p.query.tab === 'staff' },
      { href: '#/feedback', icon: 'star', label: 'Feedback', match: (p) => p.path === '/feedback' }
    ] }]);
  }
  function renderSidebar(parsed) {
    const session = S.session(), role = session.role, job = S.jobById(session.customerJobId);
    const person = role === 'customer' ? { name: job ? job.customer : 'Pelanggan', photoDataUrl: null } : S.staffById(session.staffId);
    const counts = { estOpen: S.estimates().filter((e) => e.status === 'menunggu').length, active: S.activeJobs().length, done: S.closedJobs().length, unpaid: S.get().invoices.filter((invoice) => invoice.status !== 'paid').length };
    const groups = navigation().map((group) => '<section class="sidebar-section"><h2 class="sidebar-label">' + U.esc(group.title) + '</h2><div class="sidebar-nav">' + group.items.map((item) => { const on = item.match(parsed); return '<button class="sidebar-item ' + (on ? 'is-active' : '') + '" data-route="' + item.href + '" aria-current="' + (on ? 'page' : 'false') + '">' + U.icon(item.icon) + '<span>' + U.esc(item.label) + '</span>' + (item.count ? '<span class="sidebar-count">' + counts[item.count] + '</span>' : '') + '</button>'; }).join('') + '</div></section>').join('');
    const settingsOn = parsed.path === '/tetapan' && parsed.query.tab !== 'staff';
    document.getElementById('workspace-sidebar').innerHTML = '<button class="workspace-identity" data-route="#/" aria-label="BJM-WORKSHOP overview">' + U.logo() + '<span class="workspace-name"><span class="brand-name">' + U.esc(S.get().workshop.name) + '</span><span class="brand-caption">' + (role === 'customer' ? 'Portal pelanggan' : 'Operations workspace') + '</span></span></button>'
      + (role !== 'customer' ? '<button class="btn btn-primary btn-block sidebar-new" data-action="new-job">' + U.icon('plus') + ' New job</button>' : '')
      + groups
      + '<div class="sidebar-spacer"></div>'
      + '<button class="sidebar-item ' + (settingsOn ? 'is-active' : '') + '" data-route="#/tetapan" aria-current="' + (settingsOn ? 'page' : 'false') + '">' + U.icon('settings') + '<span>Settings</span></button>'
      + '<button class="sidebar-user" data-route="#/tetapan?tab=account" aria-label="Profil saya">' + U.avatar(person ? person.name : 'Pengguna', 'avatar-sm', person && person.photoDataUrl) + '<span class="grow"><span class="sidebar-user-name">' + U.esc(person ? person.name : 'Pengguna') + '</span><span class="sidebar-user-role">' + U.esc(S.ROLES[role].label) + '</span></span></button>';
  }
  function renderTopbar(parsed) {
    const session = S.session(), customerJob = S.jobById(session.customerJobId), staff = session.role === 'customer' ? { name: customerJob ? customerJob.customer : 'Pelanggan', photoDataUrl: null } : S.staffById(session.staffId), title = titleFor(parsed.path);
    const brand = S.get().workshop.name || 'BJM-WORKSHOP';
    document.getElementById('topbar').innerHTML = `<button class="mobile-brand" data-route="#/" aria-label="${U.esc(brand)} overview">${U.logo()}<span class="brand-name">${U.esc(brand)}</span></button><div class="topbar-breadcrumb"><span>${U.esc(brand)}</span>${U.icon('chevronR')}<strong>${U.esc(title)}</strong></div><span class="topbar-spacer"></span><form class="global-search" id="global-search-form" role="search">${U.icon('search')}<input class="input" id="global-search" value="${U.esc(state.search)}" placeholder="Search jobs, plates, customers…" aria-label="Global search"></form><div class="topbar-actions"><button class="topbar-icon mobile-topbar-action" data-action="global-search" aria-label="Search">${U.icon('search')}</button><button class="topbar-icon" data-action="show-notifications" aria-label="Notifications">${U.icon('bell')}${S.get().settings.notifications && S.kpis().overdue ? '<span class="notification-dot"></span>' : ''}</button><button class="topbar-icon mobile-topbar-action" data-route="#/tetapan?tab=account" aria-label="Akaun saya">${U.icon('user')}</button><button class="topbar-avatar hide-sm" data-route="#/tetapan?tab=account" aria-label="Akaun ${U.esc(staff ? staff.name : '')}">${U.avatar(staff ? staff.name : 'Pengguna', 'avatar-sm', staff && staff.photoDataUrl)}</button></div>`;
  }
  function renderTabbar(parsed) {
    const role = S.session().role, section = currentSection(parsed.path);
    const items = role === 'customer' ? [['/', 'home', 'Overview'], ['/kerja/' + S.session().customerJobId, 'jobs', 'My vehicle'], ['/invois', 'invoice', 'Invoices'], ['/tetapan', 'user', 'Account']] : [['/', 'home', 'Overview'], ['/kerja', 'grid', 'Jobs'], ['/kehadiran', 'clock', 'Attendance'], ['/invois', 'invoice', 'Invoices'], ['/tetapan', 'settings', 'More']];
    document.getElementById('tabbar').innerHTML = items.map(([path, icon, label]) => { const selected = section === path || (path === '/' && section === '/') || (path === '/tetapan' && section === '/feedback'); return `<button class="tab ${selected ? 'is-active' : ''}" data-route="#${path}" aria-current="${selected ? 'page' : 'false'}">${U.icon(icon)}<span>${U.esc(label)}</span></button>`; }).join('');
  }
  function renderLoggedOut(parsed) {
    document.querySelector('.app').classList.add('is-logged-out');
    document.getElementById('workspace-sidebar').innerHTML = '';
    document.getElementById('topbar').innerHTML = '';
    document.getElementById('tabbar').innerHTML = '';
    const view = document.getElementById('view');
    view.innerHTML = V.loginPage(state.loginRole);
    view.classList.toggle('view-enter', state.route !== parsed.raw);
    state.route = parsed.raw;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  function render() {
    const parsed = parseHash(), previous = state.route;
    if (!S.session().authenticated) { renderLoggedOut(parsed); return; }
    document.querySelector('.app').classList.remove('is-logged-out');
    state.route = parsed.raw;
    if (previous && previous !== parsed.raw) state.lastRoute = previous;
    if (S.session().role === 'customer') {
      const ownJob = '/kerja/' + S.session().customerJobId;
      const ownInvoice = S.get().invoices.filter((invoice) => invoice.jobId === S.session().customerJobId).map((invoice) => '/invois/' + invoice.id);
      const allowed = parsed.path === '/' || parsed.path === '/invois' || ownInvoice.includes(parsed.path) || parsed.path === ownJob || parsed.path === '/feedback' || parsed.path === '/tetapan' || parsed.path === '/anggaran' || parsed.path.startsWith('/anggaran/');
      if (!allowed) { routeTo('#/'); return; }
    }
    if (parsed.path === '/kerja') {
      clearTimeout(renderTimer);
      state.history = parsed.query.history === '1';
      state.jobFilter = parsed.query.filter || null;
      state.jobDoc = parsed.query.doc === 'est' || parsed.query.doc === 'inv' ? parsed.query.doc : null;
      state.jobStage = parsed.query.stage != null ? parsed.query.stage : null;
      state.jobView = parsed.query.view === 'list' ? 'list' : 'board';
    }
    if (parsed.path.startsWith('/kerja/')) state.detailTab = parsed.query.tab || 'details';
    if (parsed.path === '/invois') state.invFilter = parsed.query.filter || null;
    if (parsed.path === '/tetapan') state.settingsTab = parsed.query.tab || 'general';
    renderSidebar(parsed); renderTopbar(parsed); renderTabbar(parsed);
    let html;
    if (parsed.path === '/' || parsed.path === '') html = V.dashboard(S.session().role);
    else if (parsed.path === '/kerja') html = V.jobsPage({ search: state.search, doc: state.jobDoc, filter: state.jobFilter, stage: state.jobStage, history: state.history, view: state.jobView });
    else if (parsed.path.startsWith('/kerja/')) html = V.jobDetail(parsed.path.split('/')[2], state.detailTab);
    else if (parsed.path === '/kehadiran') html = V.attendancePage();
    else if (parsed.path === '/invois') html = V.invoicesPage({ search: state.invSearch, filter: state.invFilter });
    else if (parsed.path.startsWith('/invois/')) html = V.invoiceDetail(parsed.path.split('/')[2]);
    else if (parsed.path === '/anggaran') { state.estimateId = null; html = global.Estimates.listPage(); }
    else if (parsed.path.startsWith('/anggaran/')) { state.estimateId = parsed.path.split('/')[2]; if (previous !== parsed.raw) state.diagramView = 'depan'; html = global.Estimates.detailPage(state.estimateId); }
    else if (parsed.path === '/feedback') html = V.feedbackPage();
    else if (parsed.path === '/tetapan') html = V.settingsPage(state.settingsTab);
    else html = V.dashboard(S.session().role);
    const active = document.activeElement, activeId = active && active.id, selection = active && typeof active.selectionStart === 'number' ? [active.selectionStart, active.selectionEnd] : null;
    const view = document.getElementById('view');
    view.innerHTML = html;
    if (state.estimateId) global.EstimatesUI.mountDiagram();
    view.classList.toggle('view-enter', previous !== parsed.raw);
    if (previous === parsed.raw && activeId && document.getElementById(activeId)) {
      const next = document.getElementById(activeId); next.focus({ preventScroll: true });
      if (selection && next.setSelectionRange) next.setSelectionRange(selection[0], selection[1]);
    }
    if (previous !== parsed.raw) { window.scrollTo({ top: 0, behavior: 'auto' }); if (!activeId) view.focus({ preventScroll: true }); }
  }
  function rerender(delay) { clearTimeout(renderTimer); if (delay) renderTimer = setTimeout(render, delay); else render(); }

  function confirmSheet(options) {
    U.sheet({
      title: options.title,
      sub: options.sub || 'Semak semula sebelum meneruskan.',
      body: `<div class="confirm-layout"><span class="confirm-icon ${options.danger ? 'is-danger' : ''}">${U.icon(options.danger ? 'alert' : 'checkCircle')}</span><div><strong class="small">${U.esc(options.message || options.title)}</strong><p class="small muted mt-2">${U.esc(options.detail || 'Tindakan ini akan disimpan serta-merta.')}</p></div></div>`,
      foot: `<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn ${options.danger ? 'btn-danger' : 'btn-primary'}" data-act="confirm-action">${U.esc(options.confirm || 'Ya, teruskan')}</button>`,
      onAct(action) { if (action === 'confirm-action') { U.closeSheet(); options.onConfirm(); } }
    });
  }
  function completeLogin(role) {
    const staff = S.get().staff.find((member) => member.role === role && member.active !== false);
    if (role === 'customer' && !S.get().jobs.length) { U.toast('Belum ada kenderaan pelanggan. Log masuk sebagai Pemilik dahulu.', 'warn'); return; }
    if (role !== 'customer' && !staff) { U.toast('Belum ada staf untuk peranan ini. Log masuk sebagai Pemilik dan tambah di Team.', 'warn'); return; }
    S.setSession({ authenticated: true, role, staffId: role === 'customer' ? '' : staff.id, customerJobId: role === 'customer' ? (S.session().customerJobId && S.jobById(S.session().customerJobId) ? S.session().customerJobId : (S.activeJobs()[0] || S.get().jobs[0]).id) : S.session().customerJobId });
    state.search = ''; state.invSearch = '';
    routeTo('#/');
    U.toast(`Selamat datang, ${S.ROLES[role].short}`, 'ok');
  }
  function openProfilePhotoPicker() {
    const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*';
    input.onchange = () => { const file = input.files && input.files[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => { S.updateStaff(S.session().staffId, { photoDataUrl: reader.result }); rerender(); U.toast('Foto profil dikemas kini', 'ok'); }; reader.readAsDataURL(file); };
    input.click();
  }

  function openRoleSheet() {
    const session = S.session();
    const body = `<div class="stack stack-2">${Object.entries(S.ROLES).map(([id, role]) => { const staff = S.get().staff.find((member) => member.role === id), active = session.role === id; return `<button class="list-item panel" data-role-select="${id}">${U.avatar(staff ? staff.name : role.label, active ? 'avatar-accent' : '', staff && staff.photoDataUrl)}<span class="grow"><span class="list-title">${U.esc(role.label)} ${active ? '<span class="badge badge-accent">Aktif</span>' : ''}</span><span class="list-sub">${staff ? U.esc(staff.name) : 'Akses pelanggan'}</span></span>${U.icon(active ? 'checkCircle' : 'chevronR')}</button>`; }).join('')}</div><p class="small muted mt-4">Penukar peranan ini untuk demonstrasi akses aplikasi.</p>`;
    U.sheet({ title: 'Tukar paparan role', sub: 'Lihat aplikasi daripada perspektif berbeza.', body, onMount(el) { el.addEventListener('click', (event) => { const button = event.target.closest('[data-role-select]'); if (!button) return; const role = button.dataset.roleSelect, staff = S.get().staff.find((member) => member.role === role) || S.get().staff.find((member) => member.role === 'admin'); S.setSession({ role, staffId: staff ? staff.id : S.session().staffId }); U.closeSheet(); state.search = ''; state.invSearch = ''; routeTo('#/'); U.toast(`Paparan ${S.ROLES[role].label} aktif`, 'ok'); }); } });
  }
  function openNewJobSheet() {
    const techs = S.get().staff.filter((member) => member.role === 'tech' && member.active);
    const body = `<form class="form-grid" id="new-job-form"><div class="field"><label class="label" for="new-customer">Nama pelanggan</label><input class="input" id="new-customer" name="customer" required placeholder="Contoh: Encik Amirul"></div><div class="field-row"><div class="field"><label class="label" for="new-plate">Nombor plat</label><input class="input mono" id="new-plate" name="plate" required placeholder="VXX 1234" autocapitalize="characters"></div><div class="field"><label class="label" for="new-phone">Telefon</label><input class="input" id="new-phone" name="phone" placeholder="01X-XXX XXXX" inputmode="tel"></div></div><div class="field-row"><div class="field"><label class="label" for="new-make">Jenama</label><input class="input" id="new-make" name="make" required placeholder="Toyota"></div><div class="field"><label class="label" for="new-model">Model</label><input class="input" id="new-model" name="model" required placeholder="Vios"></div></div><div class="field"><label class="label" for="new-colour">Warna</label><input class="input" id="new-colour" name="colour" placeholder="Pearl White"></div><div class="field"><label class="label" for="new-damage">Kerosakan / kerja diminta</label><textarea class="textarea" id="new-damage" name="damage" required placeholder="Contoh: bumper belakang retak, pintu kanan calar…"></textarea></div><div class="field"><label class="label" for="new-tech">PIC awal (pilihan)</label><select class="select" id="new-tech" name="techId"><option value="">Belum ditugaskan</option>${techs.map((tech) => `<option value="${U.esc(tech.id)}">${U.esc(tech.name)} · ${U.esc(tech.skills[0])}</option>`).join('')}</select></div></form>`;
    U.sheet({ title: 'Buka job card', sub: 'Rekod penerimaan kenderaan baharu.', body, foot: '<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-primary" data-act="save-new-job">Simpan job</button>', onAct(action, data, element) { if (action !== 'save-new-job') return; const form = element.querySelector('#new-job-form'); if (!global.Controls.validate(form)) return; const job = S.createJob(Object.fromEntries(new FormData(form).entries())); U.closeSheet(); routeTo('#/kerja/' + job.id); U.toast(`Job ${job.ref} dibuka`, 'ok'); } });
  }
  function openAssignSheet(jobId) {
    const job = S.jobById(jobId); if (!job) return;
    const techs = S.get().staff.filter((member) => member.role === 'tech' && member.active);
    const body = `<div class="stack stack-2">${techs.map((tech) => `<button class="list-item panel" data-assign-tech="${U.esc(tech.id)}">${U.avatar(tech.name, tech.id === job.techId ? 'avatar-accent' : '')}<span class="grow"><span class="list-title">${U.esc(tech.name)}</span><span class="list-sub">${U.esc(tech.skills.join(' · '))}</span></span><span class="mono tiny">${S.jobsForTech(tech.id).length} job</span></button>`).join('')}<button class="list-item panel" data-assign-tech=""><div class="avatar">—</div><span class="grow"><span class="list-title">Buang tugasan</span><span class="list-sub">Job belum ada PIC</span></span></button></div>`;
    U.sheet({ title: 'Tugaskan juruteknik', sub: `${job.plate} · pilih seorang PIC`, body, onMount(element) { element.addEventListener('click', (event) => { const button = event.target.closest('[data-assign-tech]'); if (!button) return; S.assignTech(jobId, button.dataset.assignTech || null); U.closeSheet(); rerender(); U.toast('PIC job dikemas kini', 'ok'); }); } });
  }
  function openNoteSheet(jobId) {
    const job = S.jobById(jobId); if (!job) return;
    U.sheet({ title: 'Nota job card', sub: `${job.plate} · untuk pasukan bengkel`, body: `<div class="field"><label class="label" for="job-note">Nota internal</label><textarea class="textarea" id="job-note" placeholder="Nota untuk pasukan…">${U.esc(job.notes || '')}</textarea></div>`, foot: '<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-primary" data-act="save-note">Simpan nota</button>', onAct(action, data, element) { if (action !== 'save-note') return; S.setNote(jobId, element.querySelector('#job-note').value.trim()); U.closeSheet(); rerender(); U.toast('Nota disimpan', 'ok'); } });
  }
  function openPhotoPicker(jobId) {
    if (!S.jobById(jobId)) return;
    const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.capture = 'environment';
    input.onchange = () => { const file = input.files && input.files[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => { S.addPhoto(jobId, { dataUrl: reader.result, kind: 'progress', label: 'Proses' }); rerender(); U.toast('Gambar ditambah ke job card', 'ok'); }; reader.readAsDataURL(file); };
    input.click();
  }
  function openPaymentSheet(invoiceId) {
    const invoice = S.get().invoices.find((item) => item.id === invoiceId); if (!invoice) return;
    const balance = Math.max(0, invoice.total - (invoice.paid || 0));
    const body = `<div class="panel mb-4"><div class="row between"><span class="muted small">Baki semasa</span><span class="h3 text-warn">${S.money(balance)}</span></div></div><div class="form-grid"><div class="field"><label class="label" for="payment-amount">Jumlah bayaran</label><div class="input-group"><span class="input-prefix">RM</span><input class="input mono" id="payment-amount" type="number" min="0.01" max="${balance}" step="0.01" value="${balance.toFixed(2)}" inputmode="decimal"></div></div><div class="field"><label class="label" for="payment-method">Kaedah bayaran</label><select class="select" id="payment-method"><option value="bank">Pindahan bank</option><option value="tunai">Tunai</option><option value="kad">Kad</option><option value="duitnow">DuitNow QR</option></select></div></div>`;
    U.sheet({ title: 'Terima bayaran', sub: invoice.no, body, foot: '<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-primary" data-act="save-payment">Rekod bayaran</button>', onAct(action, data, element) { if (action !== 'save-payment') return; const amount = Number(element.querySelector('#payment-amount').value); if (!amount || amount <= 0 || amount > balance + .01) { U.toast('Masukkan jumlah bayaran yang sah', 'bad'); return; } S.recordPayment(invoiceId, amount, element.querySelector('#payment-method').value); U.closeSheet(); rerender(); U.toast(`Bayaran ${S.money(amount)} direkod`, 'ok'); } });
  }
  function openAddInvoiceItem(invoiceId) {
    const body = `<form class="form-grid" id="item-form"><div class="field"><label class="label" for="item-name">Perihal item</label><input class="input" id="item-name" name="name" required placeholder="Contoh: Cat custom / panel pintu"></div><div class="field-row"><div class="field"><label class="label" for="item-qty">Kuantiti</label><input class="input mono" id="item-qty" type="number" name="qty" value="1" min="1" step="1"></div><div class="field"><label class="label" for="item-price">Harga seunit</label><div class="input-group"><span class="input-prefix">RM</span><input class="input mono" id="item-price" type="number" name="price" min="0" step="0.01" required></div></div></div><div class="field"><label class="label" for="item-kind">Jenis</label><select class="select" id="item-kind" name="kind"><option value="upah">Upah</option><option value="bahagian">Bahagian</option><option value="bahan">Bahan</option><option value="lain">Lain-lain</option></select></div></form>`;
    U.sheet({ title: 'Tambah item invois', body, foot: '<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-primary" data-act="save-item">Tambah item</button>', onAct(action, data, element) { if (action !== 'save-item') return; const form = element.querySelector('#item-form'); if (!global.Controls.validate(form)) return; S.addInvoiceItem(invoiceId, Object.fromEntries(new FormData(form).entries())); U.closeSheet(); rerender(); U.toast('Item invois ditambah', 'ok'); } });
  }
  function openFeedbackSheet(jobId) {
    let rating = 0;
    const tags = ['Kualiti cat', 'Kemasan rapi', 'Cepat siap', 'Harga berpatutan', 'Layanan mesra', 'Ambil masa lama'];
    const body = `<div class="stack stack-5"><div class="field"><label class="label">Rating keseluruhan</label><div class="rating-input">${[1,2,3,4,5].map((value) => `<button type="button" data-rating="${value}" aria-label="${value} bintang">${U.icon('star')}</button>`).join('')}</div><div class="tiny dim" id="rating-label">Pilih 1 hingga 5 bintang</div></div><div class="field"><label class="label">Apa yang paling menonjol?</label><div class="pill-row">${tags.map((tag) => `<button type="button" class="chip" data-feedback-tag="${U.esc(tag)}">${U.esc(tag)}</button>`).join('')}</div></div><div class="field"><label class="label" for="feedback-comment">Komen (pilihan)</label><textarea class="textarea" id="feedback-comment" placeholder="Ceritakan pengalaman anda…"></textarea></div></div>`;
    U.sheet({ title: 'Beri maklum balas', sub: 'Satu minit untuk membantu kami menambah baik.', body, foot: '<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-primary" data-act="save-feedback">Hantar rating</button>', onMount(element) { element._tags = []; element.addEventListener('click', (event) => { const star = event.target.closest('[data-rating]'); if (star) { rating = Number(star.dataset.rating); element.querySelectorAll('[data-rating]').forEach((button) => button.classList.toggle('on', Number(button.dataset.rating) <= rating)); element.querySelector('#rating-label').textContent = `${rating}/5`; } const tag = event.target.closest('[data-feedback-tag]'); if (tag) { const value = tag.dataset.feedbackTag; element._tags = element._tags.includes(value) ? element._tags.filter((item) => item !== value) : element._tags.concat(value); tag.classList.toggle('is-active', element._tags.includes(value)); } }); }, onAct(action, data, element) { if (action !== 'save-feedback') return; if (!rating) { U.toast('Pilih rating dahulu', 'warn'); return; } const feedback = S.addFeedback(jobId, rating, element._tags, element.querySelector('#feedback-comment').value.trim()); if (!feedback) { U.toast('Rating ini sudah dihantar', 'warn'); return; } U.closeSheet(); rerender(); U.toast('Terima kasih untuk maklum balas anda', 'ok'); } });
  }
  function openWorkshopSheet() {
    const workshop = S.get().workshop;
    const body = `<form class="form-grid" id="workshop-form"><div class="field"><label class="label">Nama bengkel</label><input class="input" name="name" value="${U.esc(workshop.name)}" required></div><div class="field"><label class="label">Tagline</label><input class="input" name="tagline" value="${U.esc(workshop.tagline)}"></div><div class="field"><label class="label">Alamat</label><textarea class="textarea" name="address">${U.esc(workshop.address)}</textarea></div><div class="field-row"><div class="field"><label class="label">Telefon</label><input class="input" name="phone" value="${U.esc(workshop.phone)}"></div><div class="field"><label class="label">Email</label><input class="input" name="email" value="${U.esc(workshop.email)}"></div></div><div class="field-row"><div class="field"><label class="label">Nama akaun DuitNow</label><input class="input" name="duitnowName" value="${U.esc(workshop.duitnowName || '')}" placeholder="Nama seperti di bank"></div><div class="field"><label class="label">ID DuitNow (telefon / no. pendaftaran)</label><input class="input mono" name="duitnowId" value="${U.esc(workshop.duitnowId || '')}" placeholder="Contoh: 9988000652588"></div><div class="field"><label class="label">Jenis ID</label><select class="select" name="duitnowType"><option value="03" ${workshop.duitnowType === '03' ? 'selected' : ''}>No. pendaftaran perniagaan</option><option value="02" ${workshop.duitnowType === '02' ? 'selected' : ''}>Nombor telefon</option><option value="01" ${workshop.duitnowType === '01' ? 'selected' : ''}>Nombor kad pengenalan</option></select></div></div><div class="field"><label class="label">Bandar untuk QR</label><input class="input" name="city" value="${U.esc(workshop.city || 'Puchong')}"></div><p class="small muted">ID ini dimasukkan ke dalam QR bayaran setiap invois. Tanpa ID, QR hanya pratonton dan tidak boleh menerima bayaran.</p></form>`;
    U.sheet({ title: 'Profil bengkel', body, foot: '<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-primary" data-act="save-workshop">Simpan</button>', onAct(action, data, element) { if (action !== 'save-workshop') return; S.updateWorkshop(Object.fromEntries(new FormData(element.querySelector('#workshop-form')).entries())); U.closeSheet(); rerender(); U.toast('Profil bengkel dikemas kini', 'ok'); } });
  }
  function openStaffSheet(staffId) {
    const existing = staffId ? S.staffById(staffId) : null;
    const body = `<form class="form-grid" id="staff-form"><div class="field"><label class="label">Nama penuh</label><input class="input" name="name" value="${U.esc(existing ? existing.name : '')}" required></div><div class="field-row"><div class="field"><label class="label">Peranan</label><select class="select" name="role">${Object.entries(S.ROLES).filter(([id]) => id !== 'customer').map(([id, role]) => `<option value="${id}" ${existing && existing.role === id ? 'selected' : ''}>${U.esc(role.label)}</option>`).join('')}</select></div><div class="field"><label class="label">Telefon</label><input class="input" name="phone" value="${U.esc(existing ? existing.phone : '')}"></div></div><div class="field"><label class="label">Kemahiran (pisahkan dengan koma)</label><input class="input" name="skills" value="${U.esc(existing ? existing.skills.join(', ') : '')}" placeholder="ketuk, spray"></div></form>`;
    U.sheet({ title: existing ? 'Edit staf' : 'Tambah staf', body, foot: '<button class="btn btn-ghost" data-sheet-close>Batal</button><button class="btn btn-primary" data-act="save-staff">Simpan</button>', onAct(action, data, element) { if (action !== 'save-staff') return; const form = element.querySelector('#staff-form'); if (!global.Controls.validate(form)) return; const values = Object.fromEntries(new FormData(form).entries()); if (existing) { const member = S.get().staff.find((item) => item.id === existing.id); Object.assign(member, { name: values.name, role: values.role, phone: values.phone, skills: values.skills.split(',').map((skill) => skill.trim()).filter(Boolean) }); S.save(); } else { S.get().staff.push({ id: S.uid('st'), name: values.name, role: values.role, phone: values.phone, skills: values.skills.split(',').map((skill) => skill.trim()).filter(Boolean), rate: 15, active: true, initials: U.initials(values.name) }); S.save(); } U.closeSheet(); rerender(); U.toast('Maklumat staf disimpan', 'ok'); } });
  }
  function themeSheet() {
    const current = S.get().settings.theme;
    const options = [['light', 'Light', 'Ruang kerja cerah (lalai baharu)'], ['dark', 'Dark', 'Pilihan gelap selepas migrasi'], ['auto', 'Ikut sistem', 'Gunakan tetapan peranti']];
    U.sheet({ title: 'Tema paparan', sub: 'Pilihan baharu anda akan disimpan.', body: `<div class="stack stack-2">${options.map(([id, label, sub]) => `<button class="list-item panel" data-theme-set="${id}">${U.avatar(id === 'dark' ? 'D' : id === 'light' ? 'L' : 'A', current === id ? 'avatar-accent' : '')}<span class="grow"><span class="list-title">${label} ${current === id ? '<span class="badge badge-accent">Aktif</span>' : ''}</span><span class="list-sub">${sub}</span></span>${U.icon(current === id ? 'checkCircle' : 'chevronR')}</button>`).join('')}</div>`, onMount(element) { element.addEventListener('click', (event) => { const button = event.target.closest('[data-theme-set]'); if (!button) return; S.setSetting('theme', button.dataset.themeSet); applyTheme(); U.closeSheet(); rerender(); U.toast(`Tema ${button.dataset.themeSet} dipilih`, 'ok'); }); } });
  }
  function applyTheme() {
    const settings = S.get().settings;
    const choice = settings && settings.version >= S.SETTINGS_VERSION ? settings.theme : 'light';
    const theme = choice === 'auto' ? (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : choice;
    document.documentElement.dataset.theme = ['light', 'dark'].includes(theme) ? theme : 'light';
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = document.documentElement.dataset.theme === 'dark' ? '#111827' : '#0B2E59';
  }
  function openNotifications() {
    const overdue = S.activeJobs().filter(S.isOverdue), unpaid = S.get().invoices.filter((invoice) => invoice.status !== 'paid'), pendingPay = S.pendingPaymentCount();
    U.sheet({ title: 'Notifications', sub: 'Perkara yang memerlukan perhatian.', body: `<div class="stack stack-3">${overdue.length ? `<div><h3 class="section-title mb-3">Job lewat</h3><div class="card card-flush list">${overdue.slice(0, 5).map((job) => `<button class="list-item" data-open-job="${U.esc(job.id)}"><span class="kpi-icon text-warn">${U.icon('alert')}</span><span class="grow"><span class="list-title">${U.esc(job.plate)}</span><span class="list-sub">${U.esc(job.customer)}</span></span>${U.icon('chevronR')}</button>`).join('')}</div></div>` : ''}${pendingPay ? `<button class="list-item panel" data-route="#/invois?filter=unpaid"><span class="kpi-icon text-warn">${U.icon('checkCircle')}</span><span class="grow"><span class="list-title">${pendingPay} bayaran menunggu pengesahan</span><span class="list-sub">Sahkan dalam invois berkenaan</span></span>${U.icon('chevronR')}</button>` : ''}<button class="list-item panel" data-route="#/invois?filter=unpaid"><span class="kpi-icon">${U.icon('receipt')}</span><span class="grow"><span class="list-title">Pending payments</span><span class="list-sub">${unpaid.length} invois masih mempunyai baki</span></span>${U.icon('chevronR')}</button>${!overdue.length && !unpaid.length ? U.emptyState('Semua terkawal', 'Tiada notifikasi baharu.', 'checkCircle') : ''}</div>` });
  }
  function searchResults(query) {
    const q = String(query || '').toLowerCase();
    const jobs = S.get().jobs.filter((job) => !q || [job.ref, job.plate, job.customer, job.make, job.model].join(' ').toLowerCase().includes(q)).slice(0, 7);
    return jobs.length ? jobs.map((job) => `<button class="list-item" data-open-job="${U.esc(job.id)}"><span class="kpi-icon">${U.icon('car')}</span><span class="grow"><span class="list-title">${U.esc(job.ref)} <span class="plate">${U.esc(job.plate)}</span></span><span class="list-sub">${U.esc(job.customer)} · ${U.esc(job.make)} ${U.esc(job.model)}</span></span>${U.icon('chevronR')}</button>`).join('') : U.emptyState('Tiada padanan', 'Cuba nombor plat, pelanggan atau rujukan lain.', 'search');
  }
  function openGlobalSearch() {
    U.sheet({ title: 'Global search', sub: 'Cari job, plat atau pelanggan.', body: `<div class="input-group mb-3">${U.icon('search')}<input class="input" id="quick-search" placeholder="Taip carian…" autocomplete="off"></div><div class="card card-flush list quick-search-dialog" id="quick-search-results">${searchResults('')}</div>`, onMount(element) { element.querySelector('#quick-search').addEventListener('input', (event) => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { element.querySelector('#quick-search-results').innerHTML = searchResults(event.target.value); }, 100); }); } });
  }
  function printInvoice(invoiceId) {
    const source = document.getElementById('invoice-sheet-' + invoiceId); if (!source) return;
    const layer = document.getElementById('print-layer'); layer.innerHTML = `<div class="print-sheet">${source.innerHTML}</div>`; window.print(); setTimeout(() => { layer.innerHTML = ''; }, 1000);
  }
  function downloadBlob(name, content, type) { const blob = new Blob([content], { type }), anchor = document.createElement('a'); anchor.href = URL.createObjectURL(blob); anchor.download = name; anchor.click(); setTimeout(() => URL.revokeObjectURL(anchor.href), 1000); }
  function exportJson(name, data) { downloadBlob(name, JSON.stringify(data, null, 2), 'application/json'); }
  function exportCsv() {
    const rows = [['Tarikh', 'Pelanggan', 'Plat', 'Rating', 'Tag', 'Komen']];
    S.feedbackAll().forEach((feedback) => { const job = S.jobById(feedback.jobId); rows.push([U.fmtDate(feedback.createdAt, 'long'), job ? job.customer : '', job ? job.plate : '', feedback.rating, (feedback.tags || []).join('; '), feedback.comment]); });
    downloadBlob('maklum-balas-bengkel.csv', rows.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv;charset=utf-8');
  }
  function shareInvoice(invoiceId) {
    const invoice = S.get().invoices.find((item) => item.id === invoiceId), job = S.jobById(invoice.jobId), balance = Math.max(0, invoice.total - (invoice.paid || 0));
    const text = `${S.get().workshop.name}\nInvois ${invoice.no} untuk ${job ? job.plate : ''}\nJumlah: ${S.money(invoice.total)}\nBaki: ${S.money(balance)}\nTerima kasih.`;
    if (navigator.share) navigator.share({ title: invoice.no, text }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => U.toast('Ringkasan invois disalin', 'ok'));
    else U.toast(text, 'ok');
  }
  function jobQuery() { return `?view=${state.jobView}${state.history ? '&history=1' : ''}${state.jobDoc ? '&doc=' + state.jobDoc : ''}`; }

  function handleClick(event) {
    const route = event.target.closest('[data-route]');
    if (route) { event.preventDefault(); U.closeSheet(); routeTo(route.dataset.route); return; }
    const job = event.target.closest('[data-open-job]'); if (job) { U.closeSheet(); routeTo('#/kerja/' + job.dataset.openJob); return; }
    if (global.EstimatesUI.handleClick(event)) return;
    const invoice = event.target.closest('[data-open-invoice]'); if (invoice) { U.closeSheet(); routeTo('#/invois/' + invoice.dataset.openInvoice); return; }
    if (event.target.closest('[data-back]')) { event.preventDefault(); const current = parseHash(); routeTo(current.path.startsWith('/invois/') ? '#/invois' : current.path.startsWith('/kerja/') ? '#/kerja' : state.lastRoute || '#/'); return; }
    const docTab = event.target.closest('[data-doc-tab]'); if (docTab) { clearTimeout(renderTimer); const id = docTab.dataset.docTab; routeTo(id === 'done' ? '#/kerja?history=1&view=list' : `#/kerja?view=${state.jobView}${id === 'all' ? '' : '&doc=' + id}`); return; }
    const filter = event.target.closest('[data-job-filter]'); if (filter) { clearTimeout(renderTimer); const value = filter.dataset.jobFilter; routeTo(`#/kerja${jobQuery()}${value === 'all' ? '' : `&filter=${value}`}`); return; }
    const view = event.target.closest('[data-job-view]'); if (view) { routeTo(`#/kerja?view=${view.dataset.jobView}${state.history ? '&history=1' : ''}`); return; }
    const invoiceFilter = event.target.closest('[data-invoice-filter]'); if (invoiceFilter) { routeTo(invoiceFilter.dataset.invoiceFilter === 'unpaid' ? '#/invois?filter=unpaid' : '#/invois'); return; }
    const settings = event.target.closest('[data-settings-tab]'); if (settings) { routeTo('#/tetapan?tab=' + settings.dataset.settingsTab); return; }
    const tab = event.target.closest('[data-job-tab]'); if (tab) { const jobId = parseHash().path.split('/')[2]; routeTo('#/kerja/' + jobId + '?tab=' + tab.dataset.jobTab); return; }
    const loginRole = event.target.closest('[data-login-role]'); if (loginRole) { state.loginRole = loginRole.dataset.loginRole; rerender(); return; }
    const action = event.target.closest('[data-action]'); if (!action) return;
    const name = action.dataset.action, id = action.dataset.id;
    if (global.Payments && global.Payments.handleAction(name, id, action)) return;
    if (global.EstimatesUI.handleAction(name, id, action)) return;
    switch (name) {
      case 'role-switch': openRoleSheet(); break;
      case 'new-job': openNewJobSheet(); break;
      case 'advance-stage': { const current = S.jobById(id); if (!current || current.stage >= 8) { U.toast('Job ini sudah selesai', 'warn'); break; } S.advanceStage(id); rerender(); U.toast(current.stage + 1 >= 8 ? 'Job siap diserahkan' : 'Fasa seterusnya dimulakan', 'ok'); break; }
      case 'move-board-stage': { const select = document.getElementById('board-stage-' + id); if (select) { S.setStage(id, Number(select.value)); rerender(); U.toast('Fasa job dikemas kini', 'ok'); } break; }
      case 'apply-detail-stage': { const select = document.getElementById('detail-stage-select'); if (select) { S.setStage(id, Number(select.value)); rerender(); U.toast('Fasa job dikemas kini', 'ok'); } break; }
      case 'assign-tech': openAssignSheet(id || parseHash().path.split('/')[2]); break;
      case 'edit-note': openNoteSheet(id || parseHash().path.split('/')[2]); break;
      case 'add-photo': openPhotoPicker(id || parseHash().path.split('/')[2]); break;
      case 'add-comment': { const input = document.getElementById('job-comment'); if (!input || !input.value.trim()) { U.toast('Tulis komen dahulu', 'warn'); break; } S.addComment(id, input.value); rerender(); U.toast('Komen ditambah', 'ok'); break; }
      case 'record-payment': openPaymentSheet(id); break;
      case 'add-invoice-item': openAddInvoiceItem(id); break;
      case 'remove-invoice-item': confirmSheet({ title: 'Buang item invois?', message: 'Item ini akan dikeluarkan daripada invois.', detail: 'Jumlah invois akan dikira semula selepas item dibuang.', confirm: 'Buang item', danger: true, onConfirm() { S.removeInvoiceItem(id, action.dataset.item); rerender(); U.toast('Item dibuang', 'ok'); } }); break;
      case 'print-invoice': printInvoice(id); break;
      case 'share-invoice': shareInvoice(id); break;
      case 'clock-in': confirmSheet({ title: 'Clock in sekarang?', message: 'Masa masuk dan lokasi bengkel akan direkod.', detail: 'Gunakan peranti di premis bengkel supaya rekod kehadiran kemas.', confirm: 'Clock in', onConfirm() { S.clockIn(S.session().staffId); rerender(); U.toast('Clock in direkod dengan lokasi bengkel', 'ok'); } }); break;
      case 'clock-out': confirmSheet({ title: 'Clock out sekarang?', message: 'Masa keluar anda akan direkod.', detail: 'Pastikan kerja dan kemas kini job sudah disimpan sebelum keluar.', confirm: 'Clock out', onConfirm() { S.clockOut(S.session().staffId); rerender(); U.toast('Clock out direkod', 'ok'); } }); break;
      case 'attendance-report': exportJson('laporan-kehadiran.json', S.get().attendance); U.toast('Laporan kehadiran dimuat turun', 'ok'); break;
      case 'attendance-all': U.sheet({ title: 'Rekod kehadiran', sub: '30 rekod terakhir', body: `<div class="list">${S.get().attendance.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30).map((record) => { const staff = S.staffById(record.staffId); return `<div class="list-item">${U.avatar(staff ? staff.name : '?', 'avatar-sm')}<div class="grow"><div class="list-title">${U.esc(staff ? staff.name : '')}</div><div class="list-sub">${U.fmtDate(record.date, 'long')}</div></div><span class="mono tiny">${record.clockIn || '—'} – ${record.clockOut || '—'}</span></div>`; }).join('')}</div>` }); break;
      case 'feedback-export': exportCsv(); U.toast('CSV maklum balas dimuat turun', 'ok'); break;
      case 'leave-feedback': openFeedbackSheet(id); break;
      case 'edit-workshop': openWorkshopSheet(); break;
      case 'duitnow-qr': global.Payments.openIdQR(); break;
      case 'theme': themeSheet(); break;
      case 'notifications': S.setSetting('notifications', !S.get().settings.notifications); rerender(); U.toast(S.get().settings.notifications ? 'Notifikasi dihidupkan' : 'Notifikasi dimatikan', 'ok'); break;
      case 'show-notifications': openNotifications(); break;
      case 'global-search': openGlobalSearch(); break;
      case 'clear-data': confirmSheet({ title: 'Kosongkan semua data?', message: 'Semua job, invois, anggaran, kehadiran, maklum balas dan gambar akan dipadam.', detail: 'Profil bengkel dikekalkan. Tindakan ini tidak boleh dibatalkan, jadi eksport JSON dahulu jika perlu.', confirm: 'Kosongkan semua', danger: true, onConfirm() { S.clearAll(); state.search = ''; state.invSearch = ''; routeTo('#/'); render(); U.toast('Semua data dikosongkan', 'ok'); } }); break;
      case 'load-demo': confirmSheet({ title: 'Muat data demo?', message: 'Data semasa akan diganti dengan data contoh.', detail: 'Gunakan hanya untuk demonstrasi. Eksport JSON dahulu jika ada data sebenar.', confirm: 'Muat data demo', danger: true, onConfirm() { S.loadDemo(); state.search = ''; state.invSearch = ''; routeTo('#/'); render(); U.toast('Data demo dimuat', 'ok'); } }); break;
      case 'reset-demo': confirmSheet({ title: 'Reset data demo?', message: 'Semua perubahan demo akan dibuang.', detail: 'Data asal bengkel akan dimuat semula dan anda perlu login semula.', confirm: 'Reset demo', danger: true, onConfirm() { S.reset(); state.search = ''; state.invSearch = ''; applyTheme(); routeTo('#/'); U.toast('Data demo telah direset', 'ok'); } }); break;
      case 'export-data': exportJson('bengkel-kilat-data.json', S.get()); U.toast('Data JSON dimuat turun', 'ok'); break;
      case 'install-app': if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; } else U.toast('Gunakan menu pelayar → Tambah ke skrin utama', 'ok'); break;
      case 'add-staff': openStaffSheet(); break;
      case 'edit-staff': openStaffSheet(id); break;
      case 'logout': confirmSheet({ title: 'Log keluar?', message: 'Sesi semasa akan ditutup.', detail: 'Anda perlu memilih peranan dan memasukkan PIN untuk masuk semula.', confirm: 'Log keluar', onConfirm() { S.setSession({ authenticated: false }); routeTo('#/'); } }); break;
      case 'upload-profile-photo': openProfilePhotoPicker(); break;
      case 'job-filters': U.sheet({ title: 'Quick filters', body: `<div class="stack stack-2"><button class="list-item panel" data-route="#/kerja?filter=attention"><span class="kpi-icon text-warn">${U.icon('alert')}</span><span class="grow"><span class="list-title">Perlu perhatian</span><span class="list-sub">Lewat atau dalam bilik sembur</span></span>${U.icon('chevronR')}</button><button class="list-item panel" data-route="#/kerja?history=1&view=list"><span class="kpi-icon">${U.icon('checkCircle')}</span><span class="grow"><span class="list-title">Completed jobs</span><span class="list-sub">Lihat sejarah serahan</span></span>${U.icon('chevronR')}</button></div>` }); break;
      default: break;
    }
  }
  function handleInput(event) {
    if (global.EstimatesUI.handleInput(event)) return;
    const value = String(event.target.value);
    if (event.target.id === 'job-search' || event.target.id === 'sidebar-job-search') { state.search = value; if (parseHash().path !== '/kerja') routeTo('#/kerja'); else if (!value.trim()) rerender(); else rerender(180); }
    if (event.target.id === 'invoice-search') { state.invSearch = value; rerender(180); }
    if (event.target.id === 'role-select') { const role = event.target.value, staff = S.get().staff.find((member) => member.role === role); S.setSession({ role, staffId: staff ? staff.id : S.session().staffId }); routeTo('#/'); U.toast(`Paparan ${S.ROLES[role].label} aktif`, 'ok'); }
  }
  function handleSubmit(event) {
    if (event.target.id === 'login-form') { event.preventDefault(); const role = state.loginRole || 'owner', pin = event.target.querySelector('#login-pin').value.trim(); const pins = { owner: '2468', admin: '1357', tech: '1111', customer: '0000' }; if (pin !== pins[role]) { U.toast('PIN tidak sepadan untuk peranan ini', 'bad'); return; } completeLogin(role); }
    if (event.target.id === 'global-search-form') { event.preventDefault(); state.search = document.getElementById('global-search').value.trim(); routeTo('#/kerja'); }
    if (event.target.id === 'comment-form') { event.preventDefault(); const input = event.target.querySelector('#job-comment'); if (input && input.value.trim()) { S.addComment(event.target.dataset.jobId, input.value); rerender(); U.toast('Komen ditambah', 'ok'); } }
  }
  function handleKeydown(event) {
    if (event.key === 'Escape') U.closeSheet();
    if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('tr[data-open-job], tr[data-open-invoice], tr[data-open-estimate]')) { event.preventDefault(); event.target.click(); }
  }
  /* Smooth refresh: fade the shell, reload, and come back to the same route. Never while a dialog or text field is in use. */
  function smoothReload() {
    const reloadKey = 'bjm-workshop:reloaded:' + APP_VERSION;
    if (sessionStorage.getItem(reloadKey)) return;
    const busy = document.querySelector('.sheet.is-open') || (document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName));
    if (busy) { setTimeout(smoothReload, 4000); return; }
    sessionStorage.setItem(reloadKey, '1');
    const app = document.querySelector('.app'); if (app) app.classList.add('is-refreshing');
    setTimeout(() => window.location.reload(), 220);
  }
  function checkForUpdate() {
    if (!/^https?:$/.test(window.location.protocol) || !navigator.onLine) return;
    fetch('./index.html?check=' + Date.now(), { cache: 'no-store' }).then((response) => response.ok ? response.text() : '').then((html) => {
      const match = /data-app-version="([^"]+)"/.exec(html);
      if (match && match[1] !== APP_VERSION) {
        const registration = navigator.serviceWorker && navigator.serviceWorker.getRegistration ? navigator.serviceWorker.getRegistration() : null;
        Promise.resolve(registration).then((reg) => reg && reg.update()).catch(() => {}).then(smoothReload);
      }
    }).catch(() => {});
  }
  function registerServiceWorker() {
    if (!/^https?:$/.test(window.location.protocol)) return;
    if ('serviceWorker' in navigator) {
      let hadController = Boolean(navigator.serviceWorker.controller);
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController) return;
        hadController = false;
        smoothReload();
      });
      /* controllerchange also fires on first claim; that is not an update reload. */
      navigator.serviceWorker.register('./sw.js?v=' + APP_VERSION, { updateViaCache: 'none' }).then((registration) => registration.update()).catch(() => {});
    }
    setInterval(checkForUpdate, 60000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkForUpdate(); });
    window.addEventListener('online', checkForUpdate);
  }
  function init() {
    S.load(); applyTheme();
    global.EstimatesUI.init({ rerender, route: routeTo, state });
    window.addEventListener('hashchange', render);
    document.addEventListener('click', handleClick);
    document.addEventListener('input', handleInput);
    document.addEventListener('submit', handleSubmit);
    document.addEventListener('keydown', handleKeydown);
    window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); deferredInstall = event; });
    if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (S.get().settings.theme === 'auto') applyTheme(); });
    render(); registerServiceWorker();
  }
  global.App = { init, render, routeTo, state, applyTheme, APP_VERSION };
  document.addEventListener('DOMContentLoaded', init);
})(window);

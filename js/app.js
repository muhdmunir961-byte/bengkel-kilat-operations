/* BJM-WORKSHOP — router, application shell and interactions. */
(function (global) {
  'use strict';
  const S = global.Store, U = global.UI, V = global.Views;
  const APP_VERSION = '2026.4';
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
    if (path.startsWith('/work/')) return 'Job details';
    if (path === '/work') return 'Job board';
    if (path.startsWith('/invoice/')) return 'Invoice details';
    if (path === '/invoice') return 'Invoices';
    if (path === '/attendance') return 'Attendance';
    if (path === '/feedback') return 'Feedback';
    if (path.startsWith('/estimate/')) return 'Estimate';
    if (path === '/estimate') return 'Estimate';
    if (path === '/settings') return 'Settings';
    return 'Overview';
  }
  function currentSection(path) {
    if (path.startsWith('/work')) return '/work';
    if (path.startsWith('/invoice')) return '/invoice';
    if (path.startsWith('/attendance')) return '/attendance';
    if (path.startsWith('/feedback')) return '/feedback';
    if (path.startsWith('/settings')) return '/settings';
    return '/';
  }
  function navigation() {
    const session = S.session();
    const board = (p) => p.path === '/work' ? p.query.view !== 'list' && p.query.history !== '1' : p.path.startsWith('/work/');
    if (session.role === 'customer') return [{ title: 'My vehicle', items: [
      { href: '#/', icon: 'home', label: 'Overview', match: (p) => p.path === '/' },
      { href: '#/work/' + session.customerJobId, icon: 'car', label: 'My vehicle', match: (p) => p.path.startsWith('/work') },
      { href: '#/estimate', icon: 'doc', label: 'Estimate', match: (p) => p.path.startsWith('/estimate') },
      { href: '#/invoice', icon: 'invoice', label: 'Invoices', match: (p) => p.path.startsWith('/invoice') },
      { href: '#/feedback', icon: 'star', label: 'Feedback', match: (p) => p.path === '/feedback' }
    ] }];
    const finance = session.role === 'tech' ? [] : [{ title: 'Finance', items: [
      { href: '#/invoice', icon: 'invoice', label: 'Invoices', count: 'unpaid', match: (p) => p.path.startsWith('/invoice') }
    ] }];
    return [
      { title: 'Operations', items: [
        { href: '#/', icon: 'home', label: 'Overview', match: (p) => p.path === '/' },
        { href: '#/estimate', icon: 'doc', label: 'Estimate', count: 'estOpen', match: (p) => p.path.startsWith('/estimate') },
        { href: '#/work', icon: 'grid', label: 'Job Board', count: 'active', match: board },
        { href: '#/work?view=list', icon: 'jobs', label: 'Job Cards', match: (p) => p.path === '/work' && p.query.view === 'list' && p.query.history !== '1' },
        { href: '#/work?history=1&view=list', icon: 'checkCircle', label: 'Completed', count: 'done', match: (p) => p.path === '/work' && p.query.history === '1' }
      ] }
    ].concat(finance, [{ title: 'Team', items: [
      { href: '#/attendance', icon: 'clock', label: 'Attendance', match: (p) => p.path === '/attendance' },
      { href: '#/settings?tab=staff', icon: 'users', label: 'Team', match: (p) => p.path === '/settings' && p.query.tab === 'staff' },
      { href: '#/feedback', icon: 'star', label: 'Feedback', match: (p) => p.path === '/feedback' }
    ] }]);
  }
  function renderSidebar(parsed) {
    const session = S.session(), role = session.role, job = S.jobById(session.customerJobId);
    const person = role === 'customer' ? { name: job ? job.customer : 'Customer', photoDataUrl: null } : S.staffById(session.staffId);
    const counts = { estOpen: S.estimates().filter((e) => e.status === 'menunggu').length, active: S.activeJobs().length, done: S.closedJobs().length, unpaid: S.get().invoices.filter((invoice) => invoice.status !== 'paid').length };
    const groups = navigation().map((group) => '<section class="sidebar-section"><h2 class="sidebar-label">' + U.esc(group.title) + '</h2><div class="sidebar-nav">' + group.items.map((item) => { const on = item.match(parsed); return '<button class="sidebar-item ' + (on ? 'is-active' : '') + '" data-route="' + item.href + '" aria-current="' + (on ? 'page' : 'false') + '">' + U.icon(item.icon) + '<span>' + U.esc(item.label) + '</span>' + (item.count ? '<span class="sidebar-count">' + counts[item.count] + '</span>' : '') + '</button>'; }).join('') + '</div></section>').join('');
    const settingsOn = parsed.path === '/settings' && parsed.query.tab !== 'staff';
    document.getElementById('workspace-sidebar').innerHTML = '<button class="workspace-identity" data-route="#/" aria-label="BJM-WORKSHOP overview">' + U.logo() + '<span class="workspace-name"><span class="brand-name">' + U.esc(S.get().workshop.name) + '</span><span class="brand-caption">' + (role === 'customer' ? 'Customer portal' : 'Operations workspace') + '</span></span></button>'
      + (role !== 'customer' ? '<button class="btn btn-primary btn-block sidebar-new" data-action="new-job">' + U.icon('plus') + ' New job</button>' : '')
      + groups
      + '<div class="sidebar-spacer"></div>'
      + '<button class="sidebar-item ' + (settingsOn ? 'is-active' : '') + '" data-route="#/settings" aria-current="' + (settingsOn ? 'page' : 'false') + '">' + U.icon('settings') + '<span>Settings</span></button>'
      + '<button class="sidebar-user" data-route="#/settings?tab=account" aria-label="My profile">' + U.avatar(person ? person.name : 'User', 'avatar-sm', person && person.photoDataUrl) + '<span class="grow"><span class="sidebar-user-name">' + U.esc(person ? person.name : 'User') + '</span><span class="sidebar-user-role">' + U.esc(S.ROLES[role].label) + '</span></span></button>';
  }
  function renderTopbar(parsed) {
    const session = S.session(), customerJob = S.jobById(session.customerJobId), staff = session.role === 'customer' ? { name: customerJob ? customerJob.customer : 'Customer', photoDataUrl: null } : S.staffById(session.staffId), title = titleFor(parsed.path);
    const brand = S.get().workshop.name || 'BJM-WORKSHOP';
    document.getElementById('topbar').innerHTML = `<button class="mobile-brand" data-route="#/" aria-label="${U.esc(brand)} overview">${U.logo()}<span class="brand-name">${U.esc(brand)}</span></button><div class="topbar-breadcrumb"><span>${U.esc(brand)}</span>${U.icon('chevronR')}<strong>${U.esc(title)}</strong></div><span class="topbar-spacer"></span><form class="global-search" id="global-search-form" role="search">${U.icon('search')}<input class="input" id="global-search" value="${U.esc(state.search)}" placeholder="Search jobs, plates, customers…" aria-label="Global search"></form><div class="topbar-actions"><button class="topbar-icon mobile-topbar-action" data-action="global-search" aria-label="Search">${U.icon('search')}</button><button class="topbar-icon" data-action="show-notifications" aria-label="Notifications">${U.icon('bell')}${S.get().settings.notifications && S.kpis().overdue ? '<span class="notification-dot"></span>' : ''}</button><button class="topbar-icon mobile-topbar-action" data-route="#/settings?tab=account" aria-label="My account">${U.icon('user')}</button><button class="topbar-avatar hide-sm" data-route="#/settings?tab=account" aria-label="Account ${U.esc(staff ? staff.name : '')}">${U.avatar(staff ? staff.name : 'User', 'avatar-sm', staff && staff.photoDataUrl)}</button></div>`;
  }
  function renderTabbar(parsed) {
    const role = S.session().role, section = currentSection(parsed.path);
    const items = role === 'customer' ? [['/', 'home', 'Overview'], ['/work/' + S.session().customerJobId, 'jobs', 'My vehicle'], ['/invoice', 'invoice', 'Invoices'], ['/settings', 'user', 'Account']] : [['/', 'home', 'Overview'], ['/work', 'grid', 'Jobs'], ['/attendance', 'clock', 'Attendance'], ['/invoice', 'invoice', 'Invoices'], ['/settings', 'settings', 'More']];
    document.getElementById('tabbar').innerHTML = items.map(([path, icon, label]) => { const selected = section === path || (path === '/' && section === '/') || (path === '/settings' && section === '/feedback'); return `<button class="tab ${selected ? 'is-active' : ''}" data-route="#${path}" aria-current="${selected ? 'page' : 'false'}">${U.icon(icon)}<span>${U.esc(label)}</span></button>`; }).join('');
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
      const ownJob = '/work/' + S.session().customerJobId;
      const ownInvoice = S.get().invoices.filter((invoice) => invoice.jobId === S.session().customerJobId).map((invoice) => '/invoice/' + invoice.id);
      const allowed = parsed.path === '/' || parsed.path === '/invoice' || ownInvoice.includes(parsed.path) || parsed.path === ownJob || parsed.path === '/feedback' || parsed.path === '/settings' || parsed.path === '/estimate' || parsed.path.startsWith('/estimate/');
      if (!allowed) { routeTo('#/'); return; }
    }
    if (parsed.path === '/work') {
      clearTimeout(renderTimer);
      state.history = parsed.query.history === '1';
      state.jobFilter = parsed.query.filter || null;
      state.jobDoc = parsed.query.doc === 'est' || parsed.query.doc === 'inv' ? parsed.query.doc : null;
      state.jobStage = parsed.query.stage != null ? parsed.query.stage : null;
      state.jobView = parsed.query.view === 'list' ? 'list' : 'board';
    }
    if (parsed.path.startsWith('/work/')) state.detailTab = parsed.query.tab || 'details';
    if (parsed.path === '/invoice') state.invFilter = parsed.query.filter || null;
    if (parsed.path === '/settings') state.settingsTab = parsed.query.tab || 'general';
    renderSidebar(parsed); renderTopbar(parsed); renderTabbar(parsed);
    let html;
    if (parsed.path === '/' || parsed.path === '') html = V.dashboard(S.session().role);
    else if (parsed.path === '/work') html = V.jobsPage({ search: state.search, doc: state.jobDoc, filter: state.jobFilter, stage: state.jobStage, history: state.history, view: state.jobView });
    else if (parsed.path.startsWith('/work/')) html = V.jobDetail(parsed.path.split('/')[2], state.detailTab);
    else if (parsed.path === '/attendance') html = V.attendancePage();
    else if (parsed.path === '/invoice') html = V.invoicesPage({ search: state.invSearch, filter: state.invFilter });
    else if (parsed.path.startsWith('/invoice/')) html = V.invoiceDetail(parsed.path.split('/')[2]);
    else if (parsed.path === '/estimate') { state.estimateId = null; html = global.Estimates.listPage(); }
    else if (parsed.path.startsWith('/estimate/')) { state.estimateId = parsed.path.split('/')[2]; if (previous !== parsed.raw) state.diagramView = 'depan'; html = global.Estimates.detailPage(state.estimateId); }
    else if (parsed.path === '/feedback') html = V.feedbackPage();
    else if (parsed.path === '/settings') html = V.settingsPage(state.settingsTab);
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
      sub: options.sub || 'Check before continuing.',
      body: `<div class="confirm-layout"><span class="confirm-icon ${options.danger ? 'is-danger' : ''}">${U.icon(options.danger ? 'alert' : 'checkCircle')}</span><div><strong class="small">${U.esc(options.message || options.title)}</strong><p class="small muted mt-2">${U.esc(options.detail || 'This is saved immediately.')}</p></div></div>`,
      foot: `<button class="btn btn-ghost" data-sheet-close>Cancel</button><button class="btn ${options.danger ? 'btn-danger' : 'btn-primary'}" data-act="confirm-action">${U.esc(options.confirm || 'Yes, continue')}</button>`,
      onAct(action) { if (action === 'confirm-action') { U.closeSheet(); options.onConfirm(); } }
    });
  }
  function completeLogin(role) {
    const staff = S.get().staff.find((member) => member.role === role && member.active !== false);
    if (role === 'customer' && !S.get().jobs.length) { U.toast('No customer vehicle yet. Sign in as Owner first.', 'warn'); return; }
    if (role !== 'customer' && !staff) { U.toast('No staff for this role yet. Sign in as Owner and add them in Team.', 'warn'); return; }
    S.setSession({ authenticated: true, role, staffId: role === 'customer' ? '' : staff.id, customerJobId: role === 'customer' ? (S.session().customerJobId && S.jobById(S.session().customerJobId) ? S.session().customerJobId : (S.activeJobs()[0] || S.get().jobs[0]).id) : S.session().customerJobId });
    state.search = ''; state.invSearch = '';
    routeTo('#/');
    U.toast(`Welcome, ${S.ROLES[role].short}`, 'ok');
  }
  function openProfilePhotoPicker() {
    const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*';
    input.onchange = () => { const file = input.files && input.files[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => { S.updateStaff(S.session().staffId, { photoDataUrl: reader.result }); rerender(); U.toast('Profile photo updated', 'ok'); }; reader.readAsDataURL(file); };
    input.click();
  }

  function openRoleSheet() {
    const session = S.session();
    const body = `<div class="stack stack-2">${Object.entries(S.ROLES).map(([id, role]) => { const staff = S.get().staff.find((member) => member.role === id), active = session.role === id; return `<button class="list-item panel" data-role-select="${id}">${U.avatar(staff ? staff.name : role.label, active ? 'avatar-accent' : '', staff && staff.photoDataUrl)}<span class="grow"><span class="list-title">${U.esc(role.label)} ${active ? '<span class="badge badge-accent">Active</span>' : ''}</span><span class="list-sub">${staff ? U.esc(staff.name) : 'Customer access'}</span></span>${U.icon(active ? 'checkCircle' : 'chevronR')}</button>`; }).join('')}</div><p class="small muted mt-4">This role switcher demonstrates access in the app.</p>`;
    U.sheet({ title: 'Switch role', sub: 'View the app from a different role.', body, onMount(el) { el.addEventListener('click', (event) => { const button = event.target.closest('[data-role-select]'); if (!button) return; const role = button.dataset.roleSelect, staff = S.get().staff.find((member) => member.role === role) || S.get().staff.find((member) => member.role === 'admin'); S.setSession({ role, staffId: staff ? staff.id : S.session().staffId }); U.closeSheet(); state.search = ''; state.invSearch = ''; routeTo('#/'); U.toast(`Now viewing as ${S.ROLES[role].label}`, 'ok'); }); } });
  }
  function openNewJobSheet() {
    const techs = S.get().staff.filter((member) => member.role === 'tech' && member.active);
    const body = `<form class="form-grid" id="new-job-form"><div class="field"><label class="label" for="new-customer">Customer name</label><input class="input" id="new-customer" name="customer" required placeholder="e.g. Mr Amirul"></div><div class="field-row"><div class="field"><label class="label" for="new-plate">Plate number</label><input class="input mono" id="new-plate" name="plate" required placeholder="VXX 1234" autocapitalize="characters"></div><div class="field"><label class="label" for="new-phone">Phone</label><input class="input" id="new-phone" name="phone" placeholder="01X-XXX XXXX" inputmode="tel"></div></div><div class="field-row"><div class="field"><label class="label" for="new-make">Make</label><input class="input" id="new-make" name="make" required placeholder="Toyota"></div><div class="field"><label class="label" for="new-model">Model</label><input class="input" id="new-model" name="model" required placeholder="Vios"></div></div><div class="field"><label class="label" for="new-colour">Colour</label><input class="input" id="new-colour" name="colour" placeholder="Pearl White"></div><div class="field"><label class="label" for="new-damage">Damage / work requested</label><textarea class="textarea" id="new-damage" name="damage" required placeholder="e.g. cracked rear bumper, scratched right door…"></textarea></div><div class="field"><label class="label" for="new-tech">Initial PIC (optional)</label><select class="select" id="new-tech" name="techId"><option value="">Unassigned</option>${techs.map((tech) => `<option value="${U.esc(tech.id)}">${U.esc(tech.name)} · ${U.esc(tech.skills[0])}</option>`).join('')}</select></div></form>`;
    U.sheet({ title: 'Open a job card', sub: 'Record a newly received vehicle.', body, foot: '<button class="btn btn-ghost" data-sheet-close>Cancel</button><button class="btn btn-primary" data-act="save-new-job">Save job</button>', onAct(action, data, element) { if (action !== 'save-new-job') return; const form = element.querySelector('#new-job-form'); if (!global.Controls.validate(form)) return; const job = S.createJob(Object.fromEntries(new FormData(form).entries())); U.closeSheet(); routeTo('#/work/' + job.id); U.toast(`Job ${job.ref} opened`, 'ok'); } });
  }
  function openAssignSheet(jobId) {
    const job = S.jobById(jobId); if (!job) return;
    const techs = S.get().staff.filter((member) => member.role === 'tech' && member.active);
    const body = `<div class="stack stack-2">${techs.map((tech) => `<button class="list-item panel" data-assign-tech="${U.esc(tech.id)}">${U.avatar(tech.name, tech.id === job.techId ? 'avatar-accent' : '')}<span class="grow"><span class="list-title">${U.esc(tech.name)}</span><span class="list-sub">${U.esc(tech.skills.join(' · '))}</span></span><span class="mono tiny">${S.jobsForTech(tech.id).length} job</span></button>`).join('')}<button class="list-item panel" data-assign-tech=""><div class="avatar">—</div><span class="grow"><span class="list-title">Clear assignment</span><span class="list-sub">No PIC on this job</span></span></button></div>`;
    U.sheet({ title: 'Assign a technician', sub: `${job.plate} · pick one PIC`, body, onMount(element) { element.addEventListener('click', (event) => { const button = event.target.closest('[data-assign-tech]'); if (!button) return; S.assignTech(jobId, button.dataset.assignTech || null); U.closeSheet(); rerender(); U.toast('Job PIC updated', 'ok'); }); } });
  }
  function openNoteSheet(jobId) {
    const job = S.jobById(jobId); if (!job) return;
    U.sheet({ title: 'Job card note', sub: `${job.plate} · for the workshop team`, body: `<div class="field"><label class="label" for="job-note">Internal note</label><textarea class="textarea" id="job-note" placeholder="Note for the team…">${U.esc(job.notes || '')}</textarea></div>`, foot: '<button class="btn btn-ghost" data-sheet-close>Cancel</button><button class="btn btn-primary" data-act="save-note">Save note</button>', onAct(action, data, element) { if (action !== 'save-note') return; S.setNote(jobId, element.querySelector('#job-note').value.trim()); U.closeSheet(); rerender(); U.toast('Note saved', 'ok'); } });
  }
  function openPhotoPicker(jobId) {
    if (!S.jobById(jobId)) return;
    const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.capture = 'environment';
    input.onchange = () => { const file = input.files && input.files[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => { S.addPhoto(jobId, { dataUrl: reader.result, kind: 'progress', label: 'Progress' }); rerender(); U.toast('Photo added to the job card', 'ok'); }; reader.readAsDataURL(file); };
    input.click();
  }
  function openPaymentSheet(invoiceId) {
    const invoice = S.get().invoices.find((item) => item.id === invoiceId); if (!invoice) return;
    const balance = Math.max(0, invoice.total - (invoice.paid || 0));
    const body = `<div class="panel mb-4"><div class="row between"><span class="muted small">Current balance</span><span class="h3 text-warn">${S.money(balance)}</span></div></div><div class="form-grid"><div class="field"><label class="label" for="payment-amount">Payment amount</label><div class="input-group"><span class="input-prefix">RM</span><input class="input mono" id="payment-amount" type="number" min="0.01" max="${balance}" step="0.01" value="${balance.toFixed(2)}" inputmode="decimal"></div></div><div class="field"><label class="label" for="payment-method">Payment method</label><select class="select" id="payment-method"><option value="bank">Bank transfer</option><option value="tunai">Cash</option><option value="kad">Card</option><option value="duitnow">DuitNow QR</option></select></div></div>`;
    U.sheet({ title: 'Take payment', sub: invoice.no, body, foot: '<button class="btn btn-ghost" data-sheet-close>Cancel</button><button class="btn btn-primary" data-act="save-payment">Record payment</button>', onAct(action, data, element) { if (action !== 'save-payment') return; const amount = Number(element.querySelector('#payment-amount').value); if (!amount || amount <= 0 || amount > balance + .01) { U.toast('Enter a valid payment amount', 'bad'); return; } S.recordPayment(invoiceId, amount, element.querySelector('#payment-method').value); U.closeSheet(); rerender(); U.toast(`Payment ${S.money(amount)} recorded`, 'ok'); } });
  }
  function openAddInvoiceItem(invoiceId) {
    const body = `<form class="form-grid" id="item-form"><div class="field"><label class="label" for="item-name">Item description</label><input class="input" id="item-name" name="name" required placeholder="e.g. Custom paint / door panel"></div><div class="field-row"><div class="field"><label class="label" for="item-qty">Quantity</label><input class="input mono" id="item-qty" type="number" name="qty" value="1" min="1" step="1"></div><div class="field"><label class="label" for="item-price">Unit price</label><div class="input-group"><span class="input-prefix">RM</span><input class="input mono" id="item-price" type="number" name="price" min="0" step="0.01" required></div></div></div><div class="field"><label class="label" for="item-kind">Type</label><select class="select" id="item-kind" name="kind"><option value="labour">Labour</option><option value="parts">Part</option><option value="material">Material</option><option value="lain">Other</option></select></div></form>`;
    U.sheet({ title: 'Add invoice item', body, foot: '<button class="btn btn-ghost" data-sheet-close>Cancel</button><button class="btn btn-primary" data-act="save-item">Add item</button>', onAct(action, data, element) { if (action !== 'save-item') return; const form = element.querySelector('#item-form'); if (!global.Controls.validate(form)) return; S.addInvoiceItem(invoiceId, Object.fromEntries(new FormData(form).entries())); U.closeSheet(); rerender(); U.toast('Invoice item added', 'ok'); } });
  }
  function openFeedbackSheet(jobId) {
    let rating = 0;
    const tags = ['Paint quality', 'Tidy finishing', 'Finished quickly', 'Fair price', 'Friendly service', 'Took too long'];
    const body = `<div class="stack stack-5"><div class="field"><label class="label">Overall rating</label><div class="rating-input">${[1,2,3,4,5].map((value) => `<button type="button" data-rating="${value}" aria-label="${value} stars">${U.icon('star')}</button>`).join('')}</div><div class="tiny dim" id="rating-label">Pick 1 to 5 stars</div></div><div class="field"><label class="label">What stood out?</label><div class="pill-row">${tags.map((tag) => `<button type="button" class="chip" data-feedback-tag="${U.esc(tag)}">${U.esc(tag)}</button>`).join('')}</div></div><div class="field"><label class="label" for="feedback-comment">Comment (optional)</label><textarea class="textarea" id="feedback-comment" placeholder="Tell us about your experience…"></textarea></div></div>`;
    U.sheet({ title: 'Leave feedback', sub: 'One minute to help us improve.', body, foot: '<button class="btn btn-ghost" data-sheet-close>Cancel</button><button class="btn btn-primary" data-act="save-feedback">Send rating</button>', onMount(element) { element._tags = []; element.addEventListener('click', (event) => { const star = event.target.closest('[data-rating]'); if (star) { rating = Number(star.dataset.rating); element.querySelectorAll('[data-rating]').forEach((button) => button.classList.toggle('on', Number(button.dataset.rating) <= rating)); element.querySelector('#rating-label').textContent = `${rating}/5`; } const tag = event.target.closest('[data-feedback-tag]'); if (tag) { const value = tag.dataset.feedbackTag; element._tags = element._tags.includes(value) ? element._tags.filter((item) => item !== value) : element._tags.concat(value); tag.classList.toggle('is-active', element._tags.includes(value)); } }); }, onAct(action, data, element) { if (action !== 'save-feedback') return; if (!rating) { U.toast('Pick a rating first', 'warn'); return; } const feedback = S.addFeedback(jobId, rating, element._tags, element.querySelector('#feedback-comment').value.trim()); if (!feedback) { U.toast('This rating was already sent', 'warn'); return; } U.closeSheet(); rerender(); U.toast('Thank you for your feedback', 'ok'); } });
  }
  function openWorkshopSheet() {
    const workshop = S.get().workshop;
    const body = `<form class="form-grid" id="workshop-form"><div class="field"><label class="label">Workshop name</label><input class="input" name="name" value="${U.esc(workshop.name)}" required></div><div class="field"><label class="label">Tagline</label><input class="input" name="tagline" value="${U.esc(workshop.tagline)}"></div><div class="field"><label class="label">Address</label><textarea class="textarea" name="address">${U.esc(workshop.address)}</textarea></div><div class="field-row"><div class="field"><label class="label">Phone</label><input class="input" name="phone" value="${U.esc(workshop.phone)}"></div><div class="field"><label class="label">Email</label><input class="input" name="email" value="${U.esc(workshop.email)}"></div></div><div class="field-row"><div class="field"><label class="label">DuitNow account name</label><input class="input" name="duitnowName" value="${U.esc(workshop.duitnowName || '')}" placeholder="Name as shown at the bank"></div><div class="field"><label class="label">DuitNow ID (phone / registration no.)</label><input class="input mono" name="duitnowId" value="${U.esc(workshop.duitnowId || '')}" placeholder="e.g. 9988000652588"></div><div class="field"><label class="label">ID type</label><select class="select" name="duitnowType"><option value="03" ${workshop.duitnowType === '03' ? 'selected' : ''}>Business registration number</option><option value="02" ${workshop.duitnowType === '02' ? 'selected' : ''}>Mobile number</option><option value="01" ${workshop.duitnowType === '01' ? 'selected' : ''}>Identity card number</option></select></div></div><div class="field"><label class="label">City for the QR</label><input class="input" name="city" value="${U.esc(workshop.city || 'Puchong')}"></div><p class="small muted">This ID is added to the payment QR on every invoice. Without an ID, the QR is preview only and cannot accept payment.</p></form>`;
    U.sheet({ title: 'Workshop profile', body, foot: '<button class="btn btn-ghost" data-sheet-close>Cancel</button><button class="btn btn-primary" data-act="save-workshop">Save</button>', onAct(action, data, element) { if (action !== 'save-workshop') return; S.updateWorkshop(Object.fromEntries(new FormData(element.querySelector('#workshop-form')).entries())); U.closeSheet(); rerender(); U.toast('Workshop profile updated', 'ok'); } });
  }
  function openStaffSheet(staffId) {
    const existing = staffId ? S.staffById(staffId) : null;
    const body = `<form class="form-grid" id="staff-form"><div class="field"><label class="label">Full name</label><input class="input" name="name" value="${U.esc(existing ? existing.name : '')}" required></div><div class="field-row"><div class="field"><label class="label">Role</label><select class="select" name="role">${Object.entries(S.ROLES).filter(([id]) => id !== 'customer').map(([id, role]) => `<option value="${id}" ${existing && existing.role === id ? 'selected' : ''}>${U.esc(role.label)}</option>`).join('')}</select></div><div class="field"><label class="label">Phone</label><input class="input" name="phone" value="${U.esc(existing ? existing.phone : '')}"></div></div><div class="field"><label class="label">Skills (comma separated)</label><input class="input" name="skills" value="${U.esc(existing ? existing.skills.join(', ') : '')}" placeholder="panel beating, spray"></div></form>`;
    U.sheet({ title: existing ? 'Edit staff' : 'Add staff', body, foot: '<button class="btn btn-ghost" data-sheet-close>Cancel</button><button class="btn btn-primary" data-act="save-staff">Save</button>', onAct(action, data, element) { if (action !== 'save-staff') return; const form = element.querySelector('#staff-form'); if (!global.Controls.validate(form)) return; const values = Object.fromEntries(new FormData(form).entries()); if (existing) { const member = S.get().staff.find((item) => item.id === existing.id); Object.assign(member, { name: values.name, role: values.role, phone: values.phone, skills: values.skills.split(',').map((skill) => skill.trim()).filter(Boolean) }); S.save(); } else { S.get().staff.push({ id: S.uid('st'), name: values.name, role: values.role, phone: values.phone, skills: values.skills.split(',').map((skill) => skill.trim()).filter(Boolean), rate: 15, active: true, initials: U.initials(values.name) }); S.save(); } U.closeSheet(); rerender(); U.toast('Staff details saved', 'ok'); } });
  }
  function themeSheet() {
    const current = S.get().settings.theme;
    const options = [['light', 'Light', 'Bright workspace (new default)'], ['dark', 'Dark', 'Dark workspace'], ['auto', 'Follow system', 'Use the device setting']];
    U.sheet({ title: 'Appearance theme', sub: 'Your new choice is saved.', body: `<div class="stack stack-2">${options.map(([id, label, sub]) => `<button class="list-item panel" data-theme-set="${id}">${U.avatar(id === 'dark' ? 'D' : id === 'light' ? 'L' : 'A', current === id ? 'avatar-accent' : '')}<span class="grow"><span class="list-title">${label} ${current === id ? '<span class="badge badge-accent">Active</span>' : ''}</span><span class="list-sub">${sub}</span></span>${U.icon(current === id ? 'checkCircle' : 'chevronR')}</button>`).join('')}</div>`, onMount(element) { element.addEventListener('click', (event) => { const button = event.target.closest('[data-theme-set]'); if (!button) return; S.setSetting('theme', button.dataset.themeSet); applyTheme(); U.closeSheet(); rerender(); U.toast(`Theme set to ${button.dataset.themeSet}`, 'ok'); }); } });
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
    U.sheet({ title: 'Notifications', sub: 'Things that need attention.', body: `<div class="stack stack-3">${overdue.length ? `<div><h3 class="section-title mb-3">Overdue jobs</h3><div class="card card-flush list">${overdue.slice(0, 5).map((job) => `<button class="list-item" data-open-job="${U.esc(job.id)}"><span class="kpi-icon text-warn">${U.icon('alert')}</span><span class="grow"><span class="list-title">${U.esc(job.plate)}</span><span class="list-sub">${U.esc(job.customer)}</span></span>${U.icon('chevronR')}</button>`).join('')}</div></div>` : ''}${pendingPay ? `<button class="list-item panel" data-route="#/invoice?filter=unpaid"><span class="kpi-icon text-warn">${U.icon('checkCircle')}</span><span class="grow"><span class="list-title">${pendingPay} payments awaiting approval</span><span class="list-sub">Approve them in the invoice</span></span>${U.icon('chevronR')}</button>` : ''}<button class="list-item panel" data-route="#/invoice?filter=unpaid"><span class="kpi-icon">${U.icon('receipt')}</span><span class="grow"><span class="list-title">Pending payments</span><span class="list-sub">${unpaid.length} invoices still have a balance</span></span>${U.icon('chevronR')}</button>${!overdue.length && !unpaid.length ? U.emptyState('All clear', 'No new notifications.', 'checkCircle') : ''}</div>` });
  }
  function searchResults(query) {
    const q = String(query || '').toLowerCase();
    const jobs = S.get().jobs.filter((job) => !q || [job.ref, job.plate, job.customer, job.make, job.model].join(' ').toLowerCase().includes(q)).slice(0, 7);
    return jobs.length ? jobs.map((job) => `<button class="list-item" data-open-job="${U.esc(job.id)}"><span class="kpi-icon">${U.icon('car')}</span><span class="grow"><span class="list-title">${U.esc(job.ref)} <span class="plate">${U.esc(job.plate)}</span></span><span class="list-sub">${U.esc(job.customer)} · ${U.esc(job.make)} ${U.esc(job.model)}</span></span>${U.icon('chevronR')}</button>`).join('') : U.emptyState('No matches', 'Try a plate number, customer or another reference.', 'search');
  }
  function openGlobalSearch() {
    U.sheet({ title: 'Global search', sub: 'Search job, plate or customer.', body: `<div class="input-group mb-3">${U.icon('search')}<input class="input" id="quick-search" placeholder="Type to search…" autocomplete="off"></div><div class="card card-flush list quick-search-dialog" id="quick-search-results">${searchResults('')}</div>`, onMount(element) { element.querySelector('#quick-search').addEventListener('input', (event) => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { element.querySelector('#quick-search-results').innerHTML = searchResults(event.target.value); }, 100); }); } });
  }
  function printInvoice(invoiceId) {
    const source = document.getElementById('invoice-sheet-' + invoiceId); if (!source) return;
    const layer = document.getElementById('print-layer'); layer.innerHTML = `<div class="print-sheet">${source.innerHTML}</div>`; window.print(); setTimeout(() => { layer.innerHTML = ''; }, 1000);
  }
  function downloadBlob(name, content, type) { const blob = new Blob([content], { type }), anchor = document.createElement('a'); anchor.href = URL.createObjectURL(blob); anchor.download = name; anchor.click(); setTimeout(() => URL.revokeObjectURL(anchor.href), 1000); }
  function exportJson(name, data) { downloadBlob(name, JSON.stringify(data, null, 2), 'application/json'); }
  function exportCsv() {
    const rows = [['Date', 'Customer', 'Plate', 'Rating', 'Tag', 'Comment']];
    S.feedbackAll().forEach((feedback) => { const job = S.jobById(feedback.jobId); rows.push([U.fmtDate(feedback.createdAt, 'long'), job ? job.customer : '', job ? job.plate : '', feedback.rating, (feedback.tags || []).join('; '), feedback.comment]); });
    downloadBlob('maklum-balas-bengkel.csv', rows.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv;charset=utf-8');
  }
  function shareInvoice(invoiceId) {
    const invoice = S.get().invoices.find((item) => item.id === invoiceId), job = S.jobById(invoice.jobId), balance = Math.max(0, invoice.total - (invoice.paid || 0));
    const text = `${S.get().workshop.name}\nInvoice ${invoice.no} for ${job ? job.plate : ''}\nTotal: ${S.money(invoice.total)}\nBalance: ${S.money(balance)}\nThank you.`;
    if (navigator.share) navigator.share({ title: invoice.no, text }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => U.toast('Invoice summary copied', 'ok'));
    else U.toast(text, 'ok');
  }
  function jobQuery() { return `?view=${state.jobView}${state.history ? '&history=1' : ''}${state.jobDoc ? '&doc=' + state.jobDoc : ''}`; }

  function handleClick(event) {
    const route = event.target.closest('[data-route]');
    if (route) { event.preventDefault(); U.closeSheet(); routeTo(route.dataset.route); return; }
    const job = event.target.closest('[data-open-job]'); if (job) { U.closeSheet(); routeTo('#/work/' + job.dataset.openJob); return; }
    if (global.EstimatesUI.handleClick(event)) return;
    const invoice = event.target.closest('[data-open-invoice]'); if (invoice) { U.closeSheet(); routeTo('#/invoice/' + invoice.dataset.openInvoice); return; }
    if (event.target.closest('[data-back]')) { event.preventDefault(); const current = parseHash(); routeTo(current.path.startsWith('/invoice/') ? '#/invoice' : current.path.startsWith('/work/') ? '#/work' : state.lastRoute || '#/'); return; }
    const docTab = event.target.closest('[data-doc-tab]'); if (docTab) { clearTimeout(renderTimer); const id = docTab.dataset.docTab; routeTo(id === 'done' ? '#/work?history=1&view=list' : `#/work?view=${state.jobView}${id === 'all' ? '' : '&doc=' + id}`); return; }
    const filter = event.target.closest('[data-job-filter]'); if (filter) { clearTimeout(renderTimer); const value = filter.dataset.jobFilter; routeTo(`#/work${jobQuery()}${value === 'all' ? '' : `&filter=${value}`}`); return; }
    const view = event.target.closest('[data-job-view]'); if (view) { routeTo(`#/work?view=${view.dataset.jobView}${state.history ? '&history=1' : ''}`); return; }
    const invoiceFilter = event.target.closest('[data-invoice-filter]'); if (invoiceFilter) { routeTo(invoiceFilter.dataset.invoiceFilter === 'unpaid' ? '#/invoice?filter=unpaid' : '#/invoice'); return; }
    const settings = event.target.closest('[data-settings-tab]'); if (settings) { routeTo('#/settings?tab=' + settings.dataset.settingsTab); return; }
    const tab = event.target.closest('[data-job-tab]'); if (tab) { const jobId = parseHash().path.split('/')[2]; routeTo('#/work/' + jobId + '?tab=' + tab.dataset.jobTab); return; }
    const loginRole = event.target.closest('[data-login-role]'); if (loginRole) { state.loginRole = loginRole.dataset.loginRole; rerender(); return; }
    const action = event.target.closest('[data-action]'); if (!action) return;
    const name = action.dataset.action, id = action.dataset.id;
    if (global.Payments && global.Payments.handleAction(name, id, action)) return;
    if (global.EstimatesUI.handleAction(name, id, action)) return;
    switch (name) {
      case 'role-switch': openRoleSheet(); break;
      case 'new-job': openNewJobSheet(); break;
      case 'advance-stage': { const current = S.jobById(id); if (!current || current.stage >= 8) { U.toast('This job is already finished', 'warn'); break; } S.advanceStage(id); rerender(); U.toast(current.stage + 1 >= 8 ? 'Job ready for handover' : 'Next stage started', 'ok'); break; }
      case 'move-board-stage': { const select = document.getElementById('board-stage-' + id); if (select) { S.setStage(id, Number(select.value)); rerender(); U.toast('Job stage updated', 'ok'); } break; }
      case 'apply-detail-stage': { const select = document.getElementById('detail-stage-select'); if (select) { S.setStage(id, Number(select.value)); rerender(); U.toast('Job stage updated', 'ok'); } break; }
      case 'assign-tech': openAssignSheet(id || parseHash().path.split('/')[2]); break;
      case 'edit-note': openNoteSheet(id || parseHash().path.split('/')[2]); break;
      case 'add-photo': openPhotoPicker(id || parseHash().path.split('/')[2]); break;
      case 'add-comment': { const input = document.getElementById('job-comment'); if (!input || !input.value.trim()) { U.toast('Write a comment first', 'warn'); break; } S.addComment(id, input.value); rerender(); U.toast('Comment added', 'ok'); break; }
      case 'record-payment': openPaymentSheet(id); break;
      case 'add-invoice-item': openAddInvoiceItem(id); break;
      case 'remove-invoice-item': confirmSheet({ title: 'Remove this invoice item?', message: 'This item will be removed from the invoice.', detail: 'The invoice total will be recalculated.', confirm: 'Remove item', danger: true, onConfirm() { S.removeInvoiceItem(id, action.dataset.item); rerender(); U.toast('Item removed', 'ok'); } }); break;
      case 'print-invoice': printInvoice(id); break;
      case 'share-invoice': shareInvoice(id); break;
      case 'clock-in': confirmSheet({ title: 'Clock in now?', message: 'The time and workshop location will be recorded.', detail: 'Use a device at the workshop so the record stays clean.', confirm: 'Clock in', onConfirm() { S.clockIn(S.session().staffId); rerender(); U.toast('Clocked in with workshop location', 'ok'); } }); break;
      case 'clock-out': confirmSheet({ title: 'Clock out now?', message: 'Your clock-out time will be recorded.', detail: 'Make sure work and job updates are saved before you leave.', confirm: 'Clock out', onConfirm() { S.clockOut(S.session().staffId); rerender(); U.toast('Clocked out', 'ok'); } }); break;
      case 'attendance-report': exportJson('laporan-attendance.json', S.get().attendance); U.toast('Attendance report downloaded', 'ok'); break;
      case 'attendance-all': U.sheet({ title: 'Attendance records', sub: 'Last 30 records', body: `<div class="list">${S.get().attendance.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30).map((record) => { const staff = S.staffById(record.staffId); return `<div class="list-item">${U.avatar(staff ? staff.name : '?', 'avatar-sm')}<div class="grow"><div class="list-title">${U.esc(staff ? staff.name : '')}</div><div class="list-sub">${U.fmtDate(record.date, 'long')}</div></div><span class="mono tiny">${record.clockIn || '—'} – ${record.clockOut || '—'}</span></div>`; }).join('')}</div>` }); break;
      case 'feedback-export': exportCsv(); U.toast('Feedback CSV downloaded', 'ok'); break;
      case 'leave-feedback': openFeedbackSheet(id); break;
      case 'edit-workshop': openWorkshopSheet(); break;
      case 'qr-source': global.Payments.openQrSource(); break;
      case 'duitnow-qr': global.Payments.openIdQR(); break;
      case 'theme': themeSheet(); break;
      case 'notifications': S.setSetting('notifications', !S.get().settings.notifications); rerender(); U.toast(S.get().settings.notifications ? 'Notifications on' : 'Notifications off', 'ok'); break;
      case 'show-notifications': openNotifications(); break;
      case 'global-search': openGlobalSearch(); break;
      case 'clear-data': confirmSheet({ title: 'Clear all data?', message: 'All jobs, invoices, estimates, attendance, feedback and photos will be deleted.', detail: 'The workshop profile is kept. This cannot be undone, so export JSON first if needed.', confirm: 'Clear everything', danger: true, onConfirm() { S.clearAll(); state.search = ''; state.invSearch = ''; routeTo('#/'); render(); U.toast('All data cleared', 'ok'); } }); break;
      case 'load-demo': confirmSheet({ title: 'Load demo data?', message: 'Current data will be replaced with sample data.', detail: 'Demo only. Export JSON first if you have real data.', confirm: 'Load demo data', danger: true, onConfirm() { S.loadDemo(); state.search = ''; state.invSearch = ''; routeTo('#/'); render(); U.toast('Demo data loaded', 'ok'); } }); break;
      case 'reset-demo': confirmSheet({ title: 'Reset demo data?', message: 'All demo changes will be removed.', detail: 'The original workshop data will be loaded again and you will need to sign in again.', confirm: 'Reset demo', danger: true, onConfirm() { S.reset(); state.search = ''; state.invSearch = ''; applyTheme(); routeTo('#/'); U.toast('Demo data reset', 'ok'); } }); break;
      case 'export-data': exportJson('bengkel-kilat-data.json', S.get()); U.toast('JSON data downloaded', 'ok'); break;
      case 'install-app': if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; } else U.toast('Use the browser menu → Add to home screen', 'ok'); break;
      case 'add-staff': openStaffSheet(); break;
      case 'edit-staff': openStaffSheet(id); break;
      case 'logout': confirmSheet({ title: 'Sign out?', message: 'Your session will be closed.', detail: 'You will need to pick a role and enter its PIN to come back.', confirm: 'Sign out', onConfirm() { S.setSession({ authenticated: false }); routeTo('#/'); } }); break;
      case 'upload-profile-photo': openProfilePhotoPicker(); break;
      case 'job-filters': U.sheet({ title: 'Quick filters', body: `<div class="stack stack-2"><button class="list-item panel" data-route="#/work?filter=attention"><span class="kpi-icon text-warn">${U.icon('alert')}</span><span class="grow"><span class="list-title">Needs attention</span><span class="list-sub">Overdue or in the spray booth</span></span>${U.icon('chevronR')}</button><button class="list-item panel" data-route="#/work?history=1&view=list"><span class="kpi-icon">${U.icon('checkCircle')}</span><span class="grow"><span class="list-title">Completed jobs</span><span class="list-sub">See handover history</span></span>${U.icon('chevronR')}</button></div>` }); break;
      default: break;
    }
  }
  function handleInput(event) {
    if (global.EstimatesUI.handleInput(event)) return;
    const value = String(event.target.value);
    if (event.target.id === 'job-search' || event.target.id === 'sidebar-job-search') { state.search = value; if (parseHash().path !== '/work') routeTo('#/work'); else if (!value.trim()) rerender(); else rerender(180); }
    if (event.target.id === 'invoice-search') { state.invSearch = value; rerender(180); }
    if (event.target.id === 'role-select') { const role = event.target.value, staff = S.get().staff.find((member) => member.role === role); S.setSession({ role, staffId: staff ? staff.id : S.session().staffId }); routeTo('#/'); U.toast(`Now viewing as ${S.ROLES[role].label}`, 'ok'); }
  }
  function handleSubmit(event) {
    if (event.target.id === 'login-form') { event.preventDefault(); const role = state.loginRole || 'owner', pin = event.target.querySelector('#login-pin').value.trim(); const pins = { owner: '2468', admin: '1357', tech: '1111', customer: '0000' }; if (pin !== pins[role]) { U.toast('This PIN does not match the role', 'bad'); return; } completeLogin(role); }
    if (event.target.id === 'global-search-form') { event.preventDefault(); state.search = document.getElementById('global-search').value.trim(); routeTo('#/work'); }
    if (event.target.id === 'comment-form') { event.preventDefault(); const input = event.target.querySelector('#job-comment'); if (input && input.value.trim()) { S.addComment(event.target.dataset.jobId, input.value); rerender(); U.toast('Comment added', 'ok'); } }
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

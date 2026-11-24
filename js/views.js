/* ==========================================================================
   views.js — app screens
   ========================================================================== */
(function (global) {
  'use strict';
  const S = global.Store;
  const U = global.UI;

  function pageHead(eyebrow, title, sub, actions) {
    return `<div class="row between wrap row-3 mb-4">
      <div class="grow">
        ${eyebrow ? `<div class="eyebrow mb-2">${U.esc(eyebrow)}</div>` : ''}
        <h1 class="h1">${U.esc(title)}</h1>
        ${sub ? `<p class="muted mt-2 measure">${U.esc(sub)}</p>` : ''}
      </div>
      ${actions || ''}
    </div>`;
  }

  function kpiTile(label, value, foot, cls, iconName) {
    return `<div class="kpi ${cls || ''}">
      <div class="kpi-label">${iconName ? U.icon(iconName) : ''}${U.esc(label)}</div>
      <div class="kpi-val">${value}</div>
      ${foot ? `<div class="kpi-foot">${foot}</div>` : ''}
    </div>`;
  }

  function jobListItem(job, compact) {
    const tech = job.techId ? S.staffById(job.techId) : null;
    const stage = S.stageInfo(job.stage);
    const inv = S.invoiceByJob(job.id);
    const progress = Math.round((job.stage / (S.STAGES.length - 1)) * 100);
    return `<button class="list-item job-row" data-open-job="${U.esc(job.id)}">
      <div class="avatar ${job.closedAt ? '' : job.stage >= 6 ? 'avatar-accent' : ''}">${U.icon('car')}</div>
      <div class="grow" style="min-width:0">
        <div class="row between row-2">
          <div class="list-title truncate"><span class="plate">${U.esc(job.plate)}</span> <span class="hide-sm">${U.esc(job.make)} ${U.esc(job.model)}</span></div>
          ${U.stageBadge(job)}
        </div>
        <div class="list-sub truncate mt-2">${U.esc(job.customer)} · ${U.esc(job.damage || 'Tiada nota kerosakan')}</div>
        ${compact ? '' : `<div class="row row-3 mt-2">
          <div class="rail grow" title="${U.esc(stage.label)}">${S.STAGES.map((_, i) => `<i class="${i < job.stage ? 'done' : i === job.stage ? 'now' : ''}"></i>`).join('')}</div>
          <span class="tiny dim nowrap">${progress}%</span>
        </div>`}
      </div>
      <div class="list-chev">${U.icon('chevronR')}</div>
    </button>`;
  }

  function dashboard(role) {
    if (role === 'customer') return customerHome();
    const k = S.kpis();
    const jobs = S.activeJobs();
    const recent = [...jobs].sort((a, b) => new Date(b.receivedAt) - new Date(a.receivedAt)).slice(0, 5);
    const revenue = S.revenueByMonth(6);
    const tech = S.techLoad();
    const stageCounts = S.stageCounts();
    const activity = jobs.flatMap((job) => (job.stageLog || []).map((event) => ({ ...event, job }))).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 5);
    const photoCount = S.get().photos.length;
    const sessionStaff = S.staffById(S.session().staffId) || S.get().staff[0];
    const today = S.attendanceFor(sessionStaff.id, S.todayKey());
    const greeting = new Date().getHours() < 12 ? 'Selamat pagi' : new Date().getHours() < 18 ? 'Selamat petang' : 'Selamat malam';
    const currentMonth = new Date().toLocaleDateString('ms-MY', { month: 'long', year: 'numeric' });

    return `<div class="stack stack-7">
      <section class="card-hero">
        <div class="pos-rel" style="z-index:1">
          <div class="row between row-3">
            <div>
              <div class="eyebrow">${U.esc(currentMonth)} · operasi harian</div>
              <h1 class="h1 mt-2">${greeting}, ${U.esc((sessionStaff.name || '').split(' ')[0])}.</h1>
              <p class="lead mt-3 measure">${k.active} kereta sedang bergerak dalam bengkel${k.overdue ? `, <span class="text-warn">${k.overdue} perlu perhatian</span>` : ''}.</p>
            </div>
            <div class="hide-sm">${U.ring(Math.min(k.active, 9), 9, 72, `${k.active}`)}</div>
          </div>
          <div class="row wrap row-2 mt-5">
            <button class="btn btn-primary" data-route="#/kerja"><span>${U.icon('jobs')}</span> Lihat job card</button>
            <button class="btn btn-outline" data-action="new-job"><span>${U.icon('plus')}</span> Job baru</button>
          </div>
        </div>
      </section>

      <section class="kpi-grid">
        ${kpiTile('Dalam bengkel', k.active, k.overdue ? `<span class="trend trend-down">${U.icon('alert')} ${k.overdue} lewat</span>` : '<span class="trend trend-up">● jadual terkawal</span>', k.overdue ? 'kpi-bad' : 'kpi-accent', 'car')}
        ${kpiTile('Hasil diterima', S.moneyShort(k.revenue), `<span class="trend trend-up">${U.icon('arrowUp')} bulan ini</span>`, 'kpi-ok', 'chart')}
        ${kpiTile('Baki belum bayar', S.moneyShort(k.outstanding), k.outstanding ? '<span class="text-warn">perlu follow-up</span>' : 'semua selesai', k.outstanding ? 'kpi-bad' : '', 'receipt')}
        ${kpiTile('Rating pelanggan', k.avgRating.toFixed(1), `${U.stars(k.avgRating, 12)} · ${k.feedbackCount} ulasan`, '', 'star')}
      </section>

      <section class="section">
        <div class="section-head"><h2 class="section-title">Tindakan hari ini</h2><span class="eyebrow">${U.fmtDate(new Date(), 'dow')}</span></div>
        <div class="grid grid-2 grid-md-4">
          <button class="panel row row-3" data-route="#/kehadiran" style="text-align:left"><span class="avatar avatar-accent">${U.icon('clock')}</span><span class="grow"><span class="strong">${today && today.clockIn ? 'Sudah clock in' : 'Clock in sekarang'}</span><span class="list-sub">${today && today.clockIn ? `${today.clockIn}${today.clockOut ? ` – ${today.clockOut}` : ' · sedang kerja'}` : 'Rekod GPS bengkel'}</span></span>${U.icon('chevronR')}</button>
          <button class="panel row row-3" data-route="#/kerja?filter=attention" style="text-align:left"><span class="avatar">${U.icon('alert')}</span><span class="grow"><span class="strong">${k.overdue + k.inBooth} perhatian</span><span class="list-sub">Lewat / dalam bilik sembur</span></span>${U.icon('chevronR')}</button>
          <button class="panel row row-3" data-route="#/invois?filter=unpaid" style="text-align:left"><span class="avatar">${U.icon('receipt')}</span><span class="grow"><span class="strong">${S.moneyShort(k.outstanding)} perlu kutip</span><span class="list-sub">Buka senarai invois</span></span>${U.icon('chevronR')}</button>
          <button class="panel row row-3" data-route="#/feedback" style="text-align:left"><span class="avatar">${U.icon('star')}</span><span class="grow"><span class="strong">${k.avgRating.toFixed(1)} rating</span><span class="list-sub">${k.feedbackCount} ulasan pelanggan</span></span>${U.icon('chevronR')}</button>
        </div>
      </section>

      <section class="section">
        <div class="section-head"><h2 class="section-title">Aliran kerja</h2><a class="section-link" href="#/kerja">Semua job ${U.icon('chevronR')}</a></div>
        <div class="card card-pad">
          <div class="row between mb-4"><div><div class="h4">Kereta mengikut fasa</div><div class="tiny dim mt-2">${jobs.length} kerja aktif sekarang</div></div><span class="badge badge-neutral">Live</span></div>
          <div class="grid grid-3" style="gap:8px">
            ${stageCounts.filter((s) => s.count || [0,1,2,3,4,5,6,7,8].includes(s.index)).map((st) => `<button data-route="#/kerja?stage=${st.index}" class="panel" style="padding:10px 8px;text-align:left;min-width:0"><div class="row between"><span class="tiny dim truncate">${U.esc(st.short)}</span><span class="mono tiny">${st.count}</span></div>${U.meter(st.count, Math.max(3, jobs.length / 2), st.index === 4 ? 'meter-warn' : '')}</button>`).join('')}
          </div>
        </div>
      </section>

      <section class="section grid grid-md-2">
        <div class="card card-pad-lg">
          <div class="section-head"><div><h2 class="section-title">Hasil diterima</h2><div class="tiny dim mt-2">6 bulan terakhir</div></div><span class="text-ok">${U.icon('arrowUp')}</span></div>
          ${U.barChart(revenue, { short: true, accentLast: true })}
          <div class="row between mt-2"><span class="tiny dim">${revenue[0] ? revenue[0].label : ''}</span><span class="tiny dim">${revenue[revenue.length - 1] ? revenue[revenue.length - 1].label : ''}</span></div>
        </div>
        <div class="card card-pad-lg">
          <div class="section-head"><div><h2 class="section-title">Beban juruteknik</h2><div class="tiny dim mt-2">Job aktif ikut PIC</div></div><a class="section-link" href="#/tetapan?tab=staff">Lihat ${U.icon('chevronR')}</a></div>
          <div class="stack stack-2 mt-3">
            ${tech.slice(0, 4).map((t) => `<div class="bar-row"><div class="bar-label">${U.avatar(t.name, 'avatar-sm')}<span class="truncate">${U.esc(t.name)}</span></div><span class="bar-val">${t.load}</span><div style="grid-column:1/-1">${U.meter(t.load, Math.max(4, ...tech.map(x => x.load)), t.load >= 4 ? 'meter-warn' : '')}</div></div>`).join('')}
          </div>
        </div>
      </section>

      <section class="section grid grid-md-2">
        <div class="card card-pad-lg">
          <div class="section-head"><div><h2 class="section-title">Activity feed</h2><div class="tiny dim mt-2">Perubahan terkini dalam bengkel</div></div><span class="badge badge-info">Live</span></div>
          <div class="activity-feed mt-3">${activity.map((event) => { const person = S.staffById(event.by); return `<button class="activity-item" data-open-job="${U.esc(event.job.id)}"><span class="activity-dot"></span><span class="grow"><span class="strong">${U.esc(S.stageInfo(event.stage).label)}</span><span class="list-sub">${U.esc(event.job.plate)} · ${person ? U.esc(person.name.split(' ')[0]) : 'Sistem'}</span></span><time class="tiny dim">${U.fmtDate(event.at, 'short')}</time></button>`; }).join('')}</div>
        </div>
        <div class="card card-pad-lg">
          <div class="section-head"><div><h2 class="section-title">Storage overview</h2><div class="tiny dim mt-2">Dokumen dan gambar job card</div></div>${U.icon('folder')}</div>
          <div class="storage-ring mt-4"><div><strong>${Math.min(99, Math.max(12, Math.round(photoCount / Math.max(1, jobs.length * 4) * 100)))}%</strong><span>digunakan</span></div></div>
          <div class="row between mt-4"><span class="list-sub">${photoCount} gambar disimpan</span><span class="mono tiny">R2 / local</span></div>
          <div class="meter mt-3"><i style="width:${Math.min(99, Math.max(12, Math.round(photoCount / Math.max(1, jobs.length * 4) * 100)))}%"></i></div>
        </div>
      </section>

      <section class="section">
        <div class="section-head"><h2 class="section-title">Job terkini</h2><a class="section-link" href="#/kerja">Lihat semua ${U.icon('chevronR')}</a></div>
        <div class="card card-flush list">${recent.length ? recent.map((j) => jobListItem(j)).join('') : U.emptyState('Tiada job aktif', 'Buka job card pertama anda.', 'jobs', '<button class="btn btn-primary btn-sm" data-action="new-job">Buka job</button>')}</div>
      </section>
    </div>`;
  }

  function jobsPage(opts) {
    opts = opts || {};
    const all = opts.history ? S.closedJobs() : S.activeJobs();
    const search = (opts.search || '').toLowerCase();
    let jobs = all.filter((j) => {
      const hit = !search || [j.plate, j.customer, j.make, j.model, j.ref].join(' ').toLowerCase().includes(search);
      if (!hit) return false;
      if (opts.stage != null && String(j.stage) !== String(opts.stage)) return false;
      if (opts.filter === 'attention' && !(S.isOverdue(j) || j.stage === 4 || j.stage === 5)) return false;
      return true;
    });
    const countLabel = opts.history ? `${jobs.length} rekod selesai` : `${jobs.length} daripada ${all.length} job aktif`;
    const filterButtons = opts.history ? '' : `<div class="chipbar">
      <button class="chip ${!opts.filter && opts.stage == null ? 'is-active' : ''}" data-job-filter="all">Semua <span class="count">${S.activeJobs().length}</span></button>
      <button class="chip ${opts.filter === 'attention' ? 'is-active' : ''}" data-job-filter="attention">Perhatian <span class="count">${S.kpis().overdue + S.kpis().inBooth}</span></button>
      ${[0,1,2,3,4,5,6,7].map((i) => `<button class="chip ${String(opts.stage) === String(i) ? 'is-active' : ''}" data-job-stage="${i}">${U.esc(S.STAGES[i].short)} <span class="count">${S.stageCounts()[i].count}</span></button>`).join('')}
    </div>`;
    return `<div class="stack stack-6">
      ${pageHead(opts.history ? 'sejarah operasi' : 'operasi / job card', opts.history ? 'Job selesai' : 'Job card', opts.history ? 'Rekod kereta yang sudah diserahkan kepada pelanggan.' : 'Setiap kereta bergerak dengan PIC, fasa, gambar dan baki bayaran.', `<button class="btn btn-primary" data-action="new-job">${U.icon('plus')} <span class="hide-sm">Job baru</span></button>`)}
      <div class="row row-3">
        <div class="input-group grow">${U.icon('search')}<input class="input" id="job-search" value="${U.esc(opts.search || '')}" placeholder="Cari nombor plat, pelanggan atau rujukan..." autocomplete="off"></div>
        <button class="btn btn-icon btn-outline" data-action="job-filters" aria-label="Tapis">${U.icon('grid')}</button>
      </div>
      ${filterButtons}
      <div class="row between"><span class="tiny dim">${countLabel}</span><button class="btn btn-ghost btn-sm" data-route="${opts.history ? '#/kerja' : '#/kerja?history=1'}">${opts.history ? 'Lihat aktif' : 'Lihat sejarah'} ${U.icon('chevronR')}</button></div>
      <div class="card card-flush list">${jobs.length ? jobs.map((j) => jobListItem(j)).join('') : U.emptyState('Tiada job ditemui', search ? 'Cuba kata carian yang lain.' : 'Buka job card untuk mula merekod kereta.', 'search', '<button class="btn btn-primary btn-sm" data-action="new-job">Buka job baru</button>')}</div>
    </div>`;
  }

  function jobDetail(jobId) {
    const job = S.jobById(jobId);
    if (!job) return `<div class="empty">Job tidak ditemui</div>`;
    const tech = job.techId ? S.staffById(job.techId) : null;
    const inv = S.invoiceByJob(job.id);
    const photos = S.photosFor(job.id);
    const fb = S.feedbackFor(job.id);
    const days = S.daysInShop(job);
    const due = U.daysUntil(job.dueAt);
    const current = S.stageInfo(job.stage);
    const role = S.session().role;
    const customer = role === 'customer';
    const lastLog = job.stageLog[job.stageLog.length - 1];

    return `<div class="stack stack-6">
      <div class="row row-3">
        <button class="btn btn-icon btn-ghost" data-back aria-label="Kembali">${U.icon('chevronL')}</button>
        <div class="grow"><div class="eyebrow">${U.esc(job.ref)} · ${U.esc(U.fmtDate(job.receivedAt, 'long'))}</div><div class="h2 mt-2">${U.esc(job.make)} ${U.esc(job.model)}</div></div>
        ${U.stageBadge(job)}
      </div>

      <section class="card-hero">
        <div class="pos-rel" style="z-index:1">
          <div class="row between row-3"><span class="plate plate-lg">${U.esc(job.plate)}</span><span class="eyebrow">${days} hari di bengkel</span></div>
          <div class="row row-3 mt-4"><div class="avatar avatar-lg" style="background:${U.esc(job.colourHex || '#6b7178')}22;color:${U.esc(job.colourHex || '#6b7178')}">${U.icon('car')}</div><div><div class="h3">${U.esc(job.colour)}</div><div class="muted small">${U.esc(job.customer)} · ${U.esc(job.phone)}</div></div></div>
          <div class="row wrap row-2 mt-5"><span class="badge ${due < 0 ? 'badge-bad' : due <= 2 ? 'badge-warn' : 'badge-info'}"><i class="bdot"></i>${job.closedAt ? `Diserah ${U.fmtDate(job.closedAt)}` : due < 0 ? `${Math.abs(due)} hari lewat` : `Sasaran ${U.fmtDate(job.dueAt)}`}</span>${job.insurer ? `<span class="badge badge-neutral"><i class="bdot"></i>${U.esc(job.insurer)}</span>` : ''}</div>
        </div>
      </section>

      <section class="section" style="margin-top:0">
        <div class="row between mb-3"><h2 class="section-title">Kemajuan kerja</h2><span class="mono tiny dim">${Math.round((job.stage / 8) * 100)}%</span></div>
        <div class="card card-pad-lg">
          <div class="pipeline">
            ${S.STAGES.map((st, i) => {
              const log = job.stageLog.find((l) => l.stage === st.id);
              const isDone = i < job.stage, isCurrent = i === job.stage;
              const who = log && S.staffById(log.by);
              return `<div class="stage ${isDone ? 'is-done' : isCurrent ? 'is-current' : 'is-todo'}"><div class="stage-dot">${isDone ? U.icon('check') : i + 1}</div><div class="stage-body"><div class="stage-name">${U.esc(st.label)} ${isCurrent ? '<span class="badge badge-accent">Sekarang</span>' : ''}</div><div class="stage-meta">${log ? `${U.fmtDate(log.at, 'long')} · ${who ? U.esc(who.name) : 'Sistem'}` : U.esc(st.desc)}</div></div></div>`;
            }).join('')}
          </div>
          ${!customer && !job.closedAt ? `<div class="divider"></div><button class="btn btn-primary btn-block" data-action="advance-stage" data-id="${U.esc(job.id)}">${U.icon('check')} Tandakan “${U.esc(S.STAGES[Math.min(8, job.stage + 1)].short)}” selesai</button>` : ''}
        </div>
      </section>

      <section class="grid grid-md-2">
        <div class="stack stack-4">
          <div class="section-head"><h2 class="section-title">Butiran kerosakan</h2>${!customer ? `<button class="btn btn-ghost btn-sm" data-action="edit-note">${U.icon('pen')} Edit</button>` : ''}</div>
          <div class="panel"><div class="row row-3"><span class="avatar">${U.icon('wrench')}</span><div class="grow"><div class="strong">${U.esc(job.damage || 'Belum direkod')}</div><div class="list-sub">Nota pemeriksaan awal</div></div></div>${job.notes ? `<div class="divider"></div><p class="small muted">${U.esc(job.notes)}</p>` : ''}</div>
          <div class="row between"><h3 class="section-title">PIC kerja</h3>${!customer ? `<button class="btn btn-ghost btn-sm" data-action="assign-tech">${U.icon('pen')} Tukar</button>` : ''}</div>
          <div class="panel row row-3">${tech ? U.avatar(tech.name, 'avatar-accent') : '<div class="avatar">?</div>'}<div class="grow"><div class="strong">${tech ? U.esc(tech.name) : 'Belum ditugaskan'}</div><div class="list-sub">${tech ? U.esc(tech.skills.join(' · ')) : 'Pilih juruteknik'}</div></div></div>
        </div>
        <div class="stack stack-4">
          <div class="row between"><h2 class="section-title">Gambar kerja</h2><span class="tiny dim">${photos.length} keping</span></div>
          <div class="photo-grid">${photos.map((p) => `<div class="photo-tile"><img src="${Photos.src(p, job)}" alt="${U.esc(p.label)} ${U.esc(job.plate)}"><span class="ph-label">${U.esc(p.label)}</span></div>`).join('')}${!customer ? `<button class="photo-tile photo-add" data-action="add-photo" data-id="${U.esc(job.id)}">${U.icon('camera')}<span>Tambah</span></button>` : ''}</div>
          ${!photos.length ? U.emptyState('Tiada gambar lagi', 'Ambil gambar sebelum, semasa dan selepas kerja.', 'camera', !customer ? '<button class="btn btn-outline btn-sm" data-action="add-photo">Ambil gambar</button>' : '') : ''}
        </div>
      </section>

      <section class="grid grid-md-2">
        <div class="stack stack-4">
          <div class="row between"><h2 class="section-title">Invois</h2><a class="section-link" href="#/invois/${U.esc(inv.id)}">Buka ${U.icon('chevronR')}</a></div>
          <div class="panel"><div class="row between"><div><div class="mono">${U.esc(inv.no)}</div><div class="list-sub mt-2">${U.statusBadge(inv.status)}</div></div><div class="text-right"><div class="h3">${S.money(inv.total)}</div><div class="list-sub">Baki ${S.money(Math.max(0, inv.total - inv.paid))}</div></div></div></div>
        </div>
        <div class="stack stack-4">
          <div class="row between"><h2 class="section-title">Maklum balas</h2>${!fb && job.closedAt && customer ? `<button class="btn btn-primary btn-sm" data-action="leave-feedback" data-id="${U.esc(job.id)}">Beri rating</button>` : ''}</div>
          ${fb ? `<div class="panel"><div class="row between"><div>${U.stars(fb.rating)}<div class="tiny dim mt-2">${U.fmtDate(fb.createdAt, 'long')}</div></div><span class="badge badge-neutral">${fb.rating}/5</span></div><p class="small muted mt-3">“${U.esc(fb.comment)}”</p><div class="pill-row mt-3">${fb.tags.map((t) => `<span class="tag">${U.esc(t)}</span>`).join('')}</div></div>` : `<div class="panel row row-3"><span class="avatar">${U.icon('star')}</span><div class="grow"><div class="strong">Belum ada ulasan</div><div class="list-sub">Akan muncul selepas kereta diserah</div></div></div>`}
        </div>
      </section>

      <section class="section"><div class="section-head"><h2 class="section-title">Aktiviti</h2><span class="eyebrow">${U.esc(current.short)}</span></div><div class="card card-pad-lg timeline">${job.stageLog.slice().reverse().slice(0, 6).map((l, idx) => { const st = S.STAGES.find((x) => x.id === l.stage); const by = S.staffById(l.by); return `<div class="tl-item ${idx === 0 ? 'accent' : ''}"><div class="tl-dot"></div><div class="tl-body"><div class="tl-text"><span class="strong">${U.esc(st ? st.label : l.stage)}</span> ${by ? `oleh ${U.esc(by.name)}` : ''}</div><div class="tl-time">${U.fmtDate(l.at, 'long')} · ${U.fmtDate(l.at, 'time')}</div>${l.note ? `<div class="tiny muted mt-2">${U.esc(l.note)}</div>` : ''}</div></div>`; }).join('')}</div></section>
    </div>`;
  }

  function attendancePage() {
    const session = S.session();
    const me = S.staffById(session.staffId) || S.get().staff[0];
    const today = S.attendanceFor(me.id, S.todayKey());
    const summary = S.attendanceSummary(me.id, 30);
    const rows = S.get().attendance.filter((a) => a.staffId === me.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const start = new Date(first); start.setDate(1 - first.getDay());
    const cells = Array.from({ length: 42 }, (_, i) => {
      const d = S.addDays(start, i);
      const key = S.dateKey(d);
      const row = S.attendanceFor(me.id, key);
      const inMonth = d.getMonth() === now.getMonth();
      const future = d > now;
      return `<div class="cal-cell ${!inMonth ? 'is-future' : ''} ${future ? 'is-future' : row ? row.late ? 'lvl-late' : 'lvl-3' : d.getDay() === 0 ? 'lvl-off' : ''} ${key === S.todayKey() ? 'is-today' : ''}" title="${U.fmtDate(d, 'long')}">${d.getDate()}</div>`;
    }).join('');
    const role = session.role;
    return `<div class="stack stack-6">
      ${pageHead('hr / kehadiran', 'Kehadiran', 'Rekod masuk, keluar dan lokasi staf tanpa buku punch card.', `<button class="btn btn-outline" data-action="attendance-report">${U.icon('download')} <span class="hide-sm">Laporan</span></button>`)}
      <section class="card-hero"><div class="pos-rel" style="z-index:1"><div class="row row-4"><div class="avatar avatar-lg avatar-accent">${U.esc(me.initials || U.initials(me.name))}</div><div class="grow"><div class="eyebrow">${U.fmtDate(now, 'dow')}</div><div class="h2 mt-2">${U.esc(me.name)}</div><div class="muted small mt-2">${U.esc(S.ROLES[me.role].label)} · ${today && today.clockIn ? 'Sedang bekerja' : 'Belum clock in'}</div></div>${today && today.clockIn && !today.clockOut ? '<span class="badge badge-ok"><i class="bdot"></i>Aktif</span>' : ''}</div><div class="row wrap row-2 mt-5">${today && today.clockIn && !today.clockOut ? `<button class="btn btn-primary btn-lg grow" data-action="clock-out">${U.icon('logout')} Clock out</button>` : `<button class="btn btn-primary btn-lg grow" data-action="clock-in">${U.icon('clock')} Clock in</button>`}${today && today.clockOut ? `<button class="btn btn-ok btn-lg grow" disabled>${U.icon('check')} ${today.clockIn} – ${today.clockOut}</button>` : ''}</div><div class="row row-2 mt-3"><span class="tiny dim">${today && today.gps ? U.icon('pin') : U.icon('info')} ${today && today.gps ? U.esc(today.gps) : 'GPS akan direkod ketika clock in'}</span></div></div></section>
      <section class="kpi-grid">${kpiTile('Hadir 30 hari', summary.present, `${summary.late} kali lewat`, summary.late > 3 ? 'kpi-bad' : 'kpi-ok', 'checkCircle')}${kpiTile('Jam kerja', summary.hours.toFixed(1), 'jam direkod', '', 'clock')}${kpiTile('Purata sehari', summary.present ? (summary.hours / summary.present).toFixed(1) : '0', 'jam / hari', '', 'chart')}${kpiTile('Status', today && today.clockIn ? 'Hadir' : '—', today && today.clockIn ? 'hari ini' : 'belum masuk', today && today.clockIn ? 'kpi-ok' : '', 'user')}</section>
      <section class="section grid grid-md-2"><div class="card card-pad-lg"><div class="row between mb-4"><div><h2 class="section-title">${U.MONTHS_MS[now.getMonth()]} ${now.getFullYear()}</h2><div class="tiny dim mt-2">Ketuk tarikh untuk lihat butiran</div></div><span class="badge badge-neutral">${summary.present} hari</span></div><div class="cal">${U.DOW_SHORT.map((d) => `<div class="cal-dow">${d.slice(0, 2)}</div>`).join('')}${cells}</div><div class="row wrap row-3 mt-4"><span class="tiny dim"><i style="display:inline-block;width:9px;height:9px;border-radius:3px;background:var(--ok);margin-right:4px"></i>Hadir</span><span class="tiny dim"><i style="display:inline-block;width:9px;height:9px;border-radius:3px;background:var(--warn-soft);border:1px solid var(--warn);margin-right:4px"></i>Lewat</span><span class="tiny dim"><i style="display:inline-block;width:9px;height:9px;border-radius:3px;background:var(--surface-2);margin-right:4px"></i>Cuti</span></div></div><div class="card card-pad-lg"><div class="section-head"><h2 class="section-title">Rekod terkini</h2><button class="section-link" data-action="attendance-all">Semua ${U.icon('chevronR')}</button></div><div class="list" style="margin-inline:-16px">${rows.map((a) => `<div class="list-item"><div class="avatar avatar-sm ${a.late ? '' : 'avatar-accent'}">${a.late ? U.icon('alert') : U.icon('check')}</div><div class="grow"><div class="list-title">${U.fmtDate(a.date, 'dow')}</div><div class="list-sub">${a.gps || 'Lokasi bengkel'}</div></div><div class="text-right"><div class="mono small ${a.late ? 'text-warn' : ''}">${a.clockIn || '—'} – ${a.clockOut || '—'}</div><div class="tiny dim">${a.late ? 'Lewat' : 'Lengkap'}</div></div></div>`).join('')}</div></div></section>
      ${role === 'owner' || role === 'admin' ? `<section class="section"><div class="section-head"><h2 class="section-title">Pasukan hari ini</h2><a class="section-link" href="#/tetapan?tab=staff">Urus staf ${U.icon('chevronR')}</a></div><div class="card card-flush list">${S.get().staff.filter((x) => x.active).map((st) => { const a = S.attendanceFor(st.id, S.todayKey()); return `<div class="list-item">${U.avatar(st.name, a && a.clockIn ? 'avatar-accent' : '')}<div class="grow"><div class="list-title">${U.esc(st.name)}</div><div class="list-sub">${U.esc(S.ROLES[st.role].label)}</div></div>${a && a.clockIn ? `<span class="badge ${a.clockOut ? 'badge-neutral' : 'badge-ok'}"><i class="bdot"></i>${a.clockOut ? 'Selesai' : 'Hadir'} · ${a.clockIn}</span>` : '<span class="badge badge-neutral">Belum masuk</span>'}</div>`; }).join('')}</div></section>` : ''}
    </div>`;
  }

  function invoicesPage(opts) {
    opts = opts || {};
    const role = S.session().role;
    let rows = S.get().invoices.slice().sort((a, b) => new Date(b.issuedAt) - new Date(a.issuedAt));
    if (role === 'customer') rows = rows.filter((i) => i.jobId === S.session().customerJobId);
    if (opts.filter === 'unpaid') rows = rows.filter((i) => i.status !== 'paid');
    if (opts.search) { const q = opts.search.toLowerCase(); rows = rows.filter((i) => { const j = S.jobById(i.jobId); return [i.no, j && j.plate, j && j.customer].join(' ').toLowerCase().includes(q); }); }
    const totals = rows.reduce((o, i) => { o.total += i.total; o.paid += i.paid || 0; o.balance += Math.max(0, i.total - (i.paid || 0)); return o; }, { total: 0, paid: 0, balance: 0 });
    return `<div class="stack stack-6">
      ${pageHead('kewangan', role === 'customer' ? 'Invois saya' : 'Invois', role === 'customer' ? 'Lihat jumlah kerja dan status bayaran kereta anda.' : 'Jumlah kerja, bayaran deposit dan baki untuk setiap job card.', role === 'customer' ? '' : `<button class="btn btn-outline" data-action="new-invoice">${U.icon('plus')} <span class="hide-sm">Item invois</span></button>`)}
      <section class="kpi-grid">${kpiTile('Jumlah invois', rows.length, `${rows.filter((i) => i.status === 'paid').length} berbayar`, '', 'receipt')}${kpiTile('Jumlah nilai', S.moneyShort(totals.total), 'sebelum bayaran', '', 'chart')}${kpiTile('Sudah terima', S.moneyShort(totals.paid), `${totals.total ? Math.round(totals.paid / totals.total * 100) : 0}% daripada jumlah`, 'kpi-ok', 'checkCircle')}${kpiTile('Baki', S.moneyShort(totals.balance), totals.balance ? 'perlu kutip' : 'tiada baki', totals.balance ? 'kpi-bad' : 'kpi-ok', 'alert')}</section>
      <div class="row row-3"><div class="input-group grow">${U.icon('search')}<input class="input" id="invoice-search" value="${U.esc(opts.search || '')}" placeholder="Cari invois, plat atau pelanggan..."></div><div class="segmented" style="min-width:142px"><button class="${!opts.filter ? 'is-active' : ''}" data-invoice-filter="all">Semua</button><button class="${opts.filter === 'unpaid' ? 'is-active' : ''}" data-invoice-filter="unpaid">Baki</button></div></div>
      <div class="card card-flush list">${rows.length ? rows.map((inv) => invoiceListItem(inv)).join('') : U.emptyState('Tiada invois', 'Invois akan muncul selepas job card dibuka.', 'receipt')}</div>
    </div>`;
  }

  function invoiceListItem(inv) {
    const job = S.jobById(inv.jobId);
    const balance = Math.max(0, inv.total - (inv.paid || 0));
    return `<button class="list-item" data-open-invoice="${U.esc(inv.id)}"><div class="avatar ${inv.status === 'paid' ? 'avatar-accent' : ''}">${U.icon('receipt')}</div><div class="grow"><div class="row row-2"><span class="list-title">${U.esc(inv.no)}</span>${U.statusBadge(inv.status)}</div><div class="list-sub mt-2"><span class="plate">${U.esc(job ? job.plate : '—')}</span> · ${U.esc(job ? job.customer : '')}</div></div><div class="text-right"><div class="strong">${S.money(inv.total)}</div><div class="tiny ${balance ? 'text-warn' : 'text-ok'}">${balance ? `Baki ${S.money(balance)}` : 'Selesai'}</div></div><div class="list-chev">${U.icon('chevronR')}</div></button>`;
  }

  function invoiceDetail(invId) {
    const inv = S.get().invoices.find((i) => i.id === invId);
    if (!inv) return U.emptyState('Invois tidak ditemui', '', 'receipt');
    const job = S.jobById(inv.jobId);
    const sub = S.invoiceSubtotal(inv), disc = inv.discount || 0, tax = Math.max(0, (sub - disc) * (inv.taxRate || 0)), balance = Math.max(0, inv.total - (inv.paid || 0));
    const customer = S.session().role === 'customer';
    return `<div class="stack stack-6">
      <div class="row row-3"><button class="btn btn-icon btn-ghost" data-back>${U.icon('chevronL')}</button><div class="grow"><div class="eyebrow">Kewangan</div><div class="h2 mt-2">${U.esc(inv.no)}</div></div>${U.statusBadge(inv.status)}</div>
      <div class="row wrap row-2">${!customer ? `<button class="btn btn-primary" data-action="record-payment" data-id="${U.esc(inv.id)}">${U.icon('check')} Terima bayaran</button>` : ''}<button class="btn btn-outline" data-action="print-invoice" data-id="${U.esc(inv.id)}">${U.icon('print')} Cetak / PDF</button><button class="btn btn-ghost btn-icon" data-action="share-invoice" data-id="${U.esc(inv.id)}" aria-label="Kongsi">${U.icon('share')}</button></div>
      <section class="inv-sheet" id="invoice-sheet-${U.esc(inv.id)}"><div class="inv-header"><div><div class="row row-2"><div class="brand-mark" style="width:28px;height:28px;border-radius:8px">${U.icon('car')}</div><div class="h3">${U.esc(S.get().workshop.name)}</div></div><div class="tiny dim mt-3">${U.esc(S.get().workshop.tagline)}<br>${U.esc(S.get().workshop.address)}<br>${U.esc(S.get().workshop.phone)}</div></div><div class="text-right"><div class="eyebrow">INVOIS</div><div class="inv-no mt-2">${U.esc(inv.no)}</div><div class="tiny dim mt-2">Tarikh ${U.fmtDate(inv.issuedAt, 'long')}<br>Jatuh tempo ${U.fmtDate(inv.dueAt, 'long')}</div></div></div><div class="divider"></div><div class="grid grid-2"><div><div class="label">Kepada</div><div class="strong mt-2">${U.esc(job ? job.customer : '')}</div><div class="small muted mt-1">${U.esc(job ? job.phone : '')}</div></div><div><div class="label">Kenderaan</div><div class="row row-2 mt-2"><span class="plate">${U.esc(job ? job.plate : '')}</span><span class="small muted">${U.esc(job ? `${job.make} ${job.model}` : '')}</span></div></div></div><div class="table-wrap mt-5"><table class="inv-table"><thead><tr><th>Perihal</th><th class="r">Qty</th><th class="r">Harga</th><th class="r">Jumlah</th></tr></thead><tbody>${inv.items.map((it) => `<tr><td><div class="inv-item-name">${U.esc(it.name)}</div><div class="inv-item-kind">${U.esc(it.kind)}</div></td><td class="r mono">${it.qty}</td><td class="r mono">${S.money(it.price)}</td><td class="r mono">${S.money(it.qty * it.price)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="3" class="r">Subtotal</td><td class="r mono">${S.money(sub)}</td></tr>${disc ? `<tr><td colspan="3" class="r">Diskaun</td><td class="r mono text-ok">− ${S.money(disc)}</td></tr>` : ''}<tr><td colspan="3" class="r">SST ${(inv.taxRate * 100).toFixed(0)}%</td><td class="r mono">${S.money(tax)}</td></tr><tr class="total"><td colspan="3" class="r">Jumlah perlu dibayar</td><td class="r">${S.money(inv.total)}</td></tr></tfoot></table></div><div class="divider"></div><div class="row between"><div><div class="label">Bayaran diterima</div><div class="h3 mt-2 text-ok">${S.money(inv.paid || 0)}</div><div class="tiny dim mt-1">${inv.method ? U.esc(inv.method) : '—'}</div></div><div class="text-right"><div class="label">Baki</div><div class="h3 mt-2 ${balance ? 'text-warn' : 'text-ok'}">${S.money(balance)}</div>${U.statusBadge(inv.status)}</div></div><div class="divider"></div><div class="tiny dim">Terima kasih kerana memilih ${U.esc(S.get().workshop.name)}. Sila simpan invois ini sebagai rujukan.</div></section>
      ${!customer ? `<section class="section"><div class="section-head"><h2 class="section-title">Item invois</h2><button class="btn btn-outline btn-sm" data-action="add-invoice-item" data-id="${U.esc(inv.id)}">${U.icon('plus')} Tambah item</button></div><div class="card card-flush list">${inv.items.map((it) => `<div class="list-item"><div class="grow"><div class="list-title">${U.esc(it.name)}</div><div class="list-sub">${it.qty} × ${S.money(it.price)}</div></div><span class="mono small">${S.money(it.qty * it.price)}</span><button class="btn btn-icon btn-ghost text-bad" data-action="remove-invoice-item" data-id="${U.esc(inv.id)}" data-item="${U.esc(it.id)}" aria-label="Buang">${U.icon('trash')}</button></div>`).join('')}</div></section>` : ''}
    </div>`;
  }

  function feedbackPage() {
    const all = S.feedbackAll();
    const k = S.kpis();
    const breakdown = S.ratingBreakdown();
    const tags = S.tagFrequency();
    return `<div class="stack stack-6">
      ${pageHead('suara pelanggan', 'Maklum balas', 'Baca pengalaman pelanggan dan cari pola yang boleh memperbaiki operasi.', `<button class="btn btn-outline" data-action="feedback-export">${U.icon('download')} <span class="hide-sm">Export</span></button>`)}
      <section class="card-hero"><div class="pos-rel" style="z-index:1"><div class="row row-4"><div class="text-accent" style="font-family:var(--font-display);font-size:3.25rem;font-weight:700;line-height:1">${k.avgRating.toFixed(1)}</div><div><div>${U.stars(k.avgRating, 20)}</div><div class="muted small mt-2">daripada 5 · ${k.feedbackCount} ulasan disahkan</div></div></div><div class="grid grid-2 mt-5">${[5,4,3,2,1].map((n) => `<div class="row row-2"><span class="mono tiny" style="width:10px">${n}</span><div class="grow">${U.meter(breakdown[n - 1], Math.max(...breakdown, 1), n >= 4 ? 'meter-ok' : n === 3 ? 'meter-warn' : 'meter-bad')}</div><span class="mono tiny dim">${breakdown[n - 1]}</span></div>`).join('')}</div></div></section>
      <section class="section grid grid-md-2"><div class="card card-pad-lg"><div class="section-head"><h2 class="section-title">Tag paling kerap</h2><span class="eyebrow">insight</span></div><div class="stack stack-3 mt-3">${tags.length ? tags.map(([t, n]) => `<div class="bar-row"><div class="bar-label"><span class="tag">${U.esc(t)}</span></div><span class="bar-val">${n}</span><div style="grid-column:1/-1">${U.meter(n, tags[0][1], n === tags[0][1] ? 'meter-ok' : '')}</div></div>`).join('') : '<div class="muted small">Belum ada data tag.</div>'}</div></div><div class="card card-pad-lg"><div class="section-head"><h2 class="section-title">Cadangan operasi</h2><span class="text-accent">${U.icon('sparkle')}</span></div><div class="stack stack-4 mt-3"><div class="panel"><div class="strong small">Jaga kekuatan semasa</div><div class="tiny muted mt-2">Kualiti cat dan kemasan rapi paling banyak disebut pelanggan.</div></div><div class="panel"><div class="strong small">Kurangkan masa menunggu</div><div class="tiny muted mt-2">Jadikan status bilik sembur dan tarikh siap lebih jelas dalam WhatsApp.</div></div></div></div></section>
      <section class="section"><div class="section-head"><h2 class="section-title">Ulasan terkini</h2><span class="eyebrow">terbaharu</span></div><div class="stack stack-3">${all.length ? all.map((fb) => { const j = S.jobById(fb.jobId); return `<article class="card card-pad-lg"><div class="row between"><div class="row row-3">${U.avatar(j ? j.customer : 'Pelanggan', 'avatar-accent')}<div><div class="strong">${U.esc(j ? j.customer : 'Pelanggan')}</div><div class="tiny dim mt-1">${U.esc(j ? j.plate : '')} · ${U.fmtDate(fb.createdAt, 'long')}</div></div></div><div class="text-right">${U.stars(fb.rating)}<div class="tiny dim mt-1">${fb.rating}/5</div></div></div><p class="muted small mt-4">“${U.esc(fb.comment)}”</p><div class="pill-row mt-3">${fb.tags.map((t) => `<span class="tag">${U.esc(t)}</span>`).join('')}</div></article>`; }).join('') : U.emptyState('Belum ada maklum balas', 'Rating pelanggan akan muncul selepas job selesai.', 'star')}</div></section>
    </div>`;
  }

  function customerHome() {
    const session = S.session();
    const job = S.jobById(session.customerJobId) || S.activeJobs()[0];
    if (!job) return U.emptyState('Tiada kenderaan', 'Hubungi bengkel untuk semak status.', 'car');
    const inv = S.invoiceByJob(job.id), fb = S.feedbackFor(job.id);
    const stage = S.stageInfo(job.stage);
    const due = U.daysUntil(job.dueAt);
    return `<div class="stack stack-6"><section class="card-hero"><div class="pos-rel" style="z-index:1"><div class="eyebrow">Selamat datang ke ${U.esc(S.get().workshop.name)}</div><h1 class="h1 mt-2">Status kereta anda</h1><div class="row row-3 mt-5"><div class="avatar avatar-lg avatar-accent">${U.icon('car')}</div><div class="grow"><div class="plate plate-lg">${U.esc(job.plate)}</div><div class="strong mt-2">${U.esc(job.make)} ${U.esc(job.model)} · ${U.esc(job.colour)}</div></div></div><div class="row wrap row-2 mt-5"><span class="badge badge-accent"><i class="bdot"></i>${U.esc(stage.label)}</span><span class="badge ${due < 0 ? 'badge-bad' : 'badge-info'}"><i class="bdot"></i>${due < 0 ? `${Math.abs(due)} hari lewat` : `Sasaran ${U.fmtDate(job.dueAt)}`}</span></div></div></section><section class="card card-pad-lg"><div class="row between"><div><div class="eyebrow">Kemajuan</div><div class="h2 mt-2">${U.esc(stage.short)}</div></div>${U.ring(job.stage, 8, 70, `${Math.round(job.stage / 8 * 100)}%`)}</div><div class="rail mt-5">${S.STAGES.map((_, i) => `<i class="${i < job.stage ? 'done' : i === job.stage ? 'now' : ''}"></i>`).join('')}</div><p class="muted small mt-4">${U.esc(stage.desc)}. Kami akan kemas kini status apabila fasa seterusnya bermula.</p></section><section class="grid grid-2"><a class="panel" href="#/kerja/${U.esc(job.id)}"><span class="avatar avatar-accent">${U.icon('jobs')}</span><span class="strong small" style="display:block;margin-top:10px">Lihat detail kerja</span><span class="list-sub">Gambar dan aktiviti</span></a><a class="panel" href="#/invois/${U.esc(inv.id)}"><span class="avatar">${U.icon('receipt')}</span><span class="strong small" style="display:block;margin-top:10px">Invois & bayaran</span><span class="list-sub">${inv.status === 'paid' ? 'Selesai' : `Baki ${S.money(inv.total - inv.paid)}`}</span></a></section>${job.closedAt && !fb ? `<section class="card card-pad-lg"><div class="row row-3"><span class="avatar avatar-accent">${U.icon('star')}</span><div class="grow"><div class="h3">Bagaimana pengalaman anda?</div><div class="muted small mt-2">Maklum balas anda membantu kami jadi lebih baik.</div></div></div><button class="btn btn-primary btn-block mt-4" data-action="leave-feedback" data-id="${U.esc(job.id)}">Beri rating sekarang</button></section>` : ''}<section class="section"><div class="section-head"><h2 class="section-title">Hubungi bengkel</h2></div><div class="panel row row-3"><span class="avatar">${U.icon('phone')}</span><div class="grow"><div class="strong">${U.esc(S.get().workshop.phone)}</div><div class="list-sub">${U.esc(S.get().workshop.hours)}</div></div><a class="btn btn-outline btn-sm" href="tel:${U.esc(S.get().workshop.phone)}">Panggil</a></div></section></div>`;
  }

  function settingsPage(tab) {
    const s = S.get(), session = S.session(), staff = S.staffById(session.staffId);
    const activeTab = tab || 'general';
    return `<div class="stack stack-6">${pageHead('ruang kawalan', 'Tetapan', 'Urus profil bengkel, staf, tema dan demo role.', '')}<div class="chipbar"><button class="chip ${activeTab === 'general' ? 'is-active' : ''}" data-settings-tab="general">Bengkel</button><button class="chip ${activeTab === 'staff' ? 'is-active' : ''}" data-settings-tab="staff">Staf</button><button class="chip ${activeTab === 'account' ? 'is-active' : ''}" data-settings-tab="account">Akaun</button></div>${activeTab === 'staff' ? staffSettings() : activeTab === 'account' ? accountSettings(staff) : generalSettings(s)}</div>`;
  }

  function generalSettings(s) {
    return `<section class="stack stack-4"><div class="card card-flush list"><button class="list-item" data-action="edit-workshop"><span class="avatar avatar-accent">${U.icon('wrench')}</span><span class="grow"><span class="list-title">Profil bengkel</span><span class="list-sub">${U.esc(s.workshop.name)} · ${U.esc(s.workshop.phone)}</span></span>${U.icon('chevronR')}</button><button class="list-item" data-action="theme"><span class="avatar">${U.icon('palette')}</span><span class="grow"><span class="list-title">Tema paparan</span><span class="list-sub">${U.esc(s.settings.theme)} · gelap, cerah atau ikut sistem</span></span>${U.icon('chevronR')}</button><button class="list-item" data-action="notifications"><span class="avatar">${U.icon('bolt')}</span><span class="grow"><span class="list-title">Notifikasi operasi</span><span class="list-sub">Peringatan job lewat dan baki invois</span></span><span class="switch" aria-checked="${s.settings.notifications ? 'true' : 'false'}" style="width:auto"><span class="switch-track"></span></span></button><button class="list-item" data-route="#/feedback"><span class="avatar">${U.icon('star')}</span><span class="grow"><span class="list-title">Maklum balas pelanggan</span><span class="list-sub">Rating, komen dan insight operasi</span></span>${U.icon('chevronR')}</button></div><div class="card card-pad-lg"><div class="eyebrow">Penyimpanan demo</div><div class="h3 mt-2">Data disimpan pada peranti ini</div><p class="muted small mt-2">Versi demo menggunakan localStorage supaya boleh berjalan offline. Backend Neon + R2 boleh dipasang tanpa mengubah skrin ini.</p><div class="row wrap row-2 mt-4"><button class="btn btn-outline btn-sm" data-action="reset-demo">${U.icon('refresh')} Reset data demo</button><button class="btn btn-ghost btn-sm" data-action="export-data">${U.icon('download')} Export JSON</button></div></div><div class="card card-pad-lg"><div class="row row-3"><span class="avatar avatar-accent">${U.icon('shield')}</span><div><div class="strong">PWA sedia dipasang</div><div class="tiny muted mt-1">Tambah ke home screen telefon untuk akses pantas.</div></div></div><button class="btn btn-primary btn-block mt-4" data-action="install-app">Pasang aplikasi</button></div></section>`;
  }

  function staffSettings() {
    const staff = S.get().staff;
    return `<section class="stack stack-4"><div class="row between"><div><div class="h3">Pasukan bengkel</div><div class="muted small mt-2">${staff.filter((s) => s.active).length} staf aktif · 4 peranan akses</div></div><button class="btn btn-primary btn-sm" data-action="add-staff">${U.icon('plus')} Tambah</button></div><div class="card card-flush list">${staff.map((st) => `<button class="list-item" data-action="edit-staff" data-id="${U.esc(st.id)}">${U.avatar(st.name, st.role === 'owner' ? 'avatar-accent' : '')}<span class="grow"><span class="list-title">${U.esc(st.name)} ${st.id === S.session().staffId ? '<span class="badge badge-neutral">Anda</span>' : ''}</span><span class="list-sub">${U.esc(S.ROLES[st.role].label)} · ${U.esc(st.phone)}</span></span><span class="text-right"><span class="mono tiny">${st.rate ? `RM ${st.rate}/j` : 'Admin'}</span><span class="list-sub">${st.active ? 'Aktif' : 'Tidak aktif'}</span></span>${U.icon('chevronR')}</button>`).join('')}</div></section>`;
  }

  function accountSettings(staff) {
    return `<section class="stack stack-4"><div class="card card-pad-lg"><div class="row row-3">${U.avatar(staff ? staff.name : 'Akaun', 'avatar-lg avatar-accent')}<div><div class="h3">${U.esc(staff ? staff.name : 'Akaun')}</div><div class="muted small mt-2">${staff ? U.esc(S.ROLES[staff.role].label) : ''}</div></div></div><div class="divider"></div><div class="field"><label class="label">Tukar peranan demo</label><select class="select" id="role-select">${Object.entries(S.ROLES).map(([id, r]) => `<option value="${id}" ${S.session().role === id ? 'selected' : ''}>${U.esc(r.label)}</option>`).join('')}</select><div class="tiny dim">Role switcher ini hanya untuk demonstrasi aliran akses.</div></div></div><button class="btn btn-danger btn-block" data-action="logout">${U.icon('logout')} Keluar demo</button></section>`;
  }

  global.Views = { dashboard, jobsPage, jobDetail, attendancePage, invoicesPage, invoiceDetail, feedbackPage, customerHome, settingsPage };
})(window);

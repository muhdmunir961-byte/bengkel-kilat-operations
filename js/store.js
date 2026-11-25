/* ==========================================================================
   store.js — data layer
   localStorage-backed repository. One adapter so a Neon/R2 API can replace it.
   ========================================================================== */
(function (global) {
  'use strict';

  const KEY = 'bengkel-kilat:v1';
  const SETTINGS_VERSION = 2;
  const STAGES = [
    { id: 'terima', label: 'Terima Kereta', short: 'Terima', desc: 'Kunci diterima, bodi diperiksa, anggaran awal' },
    { id: 'periksa', label: 'Periksa & Anggaran', short: 'Periksa', desc: 'Buka panel, senarai kerosakan, kelulusan insurans' },
    { id: 'ketuk', label: 'Ketuk Badan', short: 'Ketuk', desc: 'Panel diketuk, ditarik, dirapatkan' },
    { id: 'prep', label: 'Gosok & Prep', short: 'Prep', desc: 'Dempul, gosok, masker, primer' },
    { id: 'cat', label: 'Bilik Sembur', short: 'Cat', desc: 'Sembur warna, clear coat, bakar' },
    { id: 'gilap', label: 'Gilap & Polish', short: 'Gilap', desc: 'Buff, buang habuk, semak keseragaman' },
    { id: 'qc', label: 'Pemeriksaan QC', short: 'QC', desc: 'Panel gap, warna, kecacatan, senarai touch-up' },
    { id: 'siap', label: 'Siap & Cuci', short: 'Siap', desc: 'Cuci, vacuum, kemas, sedia untuk pelanggan' },
    { id: 'serah', label: 'Serah Kunci', short: 'Serah', desc: 'Pelanggan ambil kereta, bayar baki, maklum balas' }
  ];
  const STAGE_IDS = STAGES.map((s) => s.id);

  const ROLES = {
    owner: { label: 'Pemilik', short: 'Owner' },
    admin: { label: 'Admin Kaunter', short: 'Admin' },
    tech: { label: 'Juruteknik', short: 'Teknik' },
    customer: { label: 'Pelanggan', short: 'Pelanggan' }
  };

  // ---------- helpers ----------
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dateKey = (d) => iso(d);
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const daysBetween = (a, b) => Math.round((startOfDay(new Date(b)) - startOfDay(new Date(a))) / 86400000);

  function uid(prefix) {
    return prefix + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
  }

  function money(n) {
    const v = Math.round((Number(n) || 0) * 100) / 100;
    return 'RM ' + v.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function moneyShort(n) {
    const v = Number(n) || 0;
    if (Math.abs(v) >= 1000) return 'RM ' + (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1) + 'k';
    return 'RM ' + v.toFixed(0);
  }

  // ---------- seed ----------
  function seed() {
    const now = new Date();
    const today = startOfDay(now);
    const staff = [
      { id: 'st_owner', name: 'Hairul Anuar', role: 'owner', phone: '012-338 4410', rate: 0, skills: ['urus niaga', 'QC'], active: true, initials: 'HA' },
      { id: 'st_admin', name: 'Nur Aisyah', role: 'admin', phone: '017-902 1187', rate: 12, skills: ['kaunter', 'invois'], active: true, initials: 'NA' },
      { id: 'st_tech1', name: 'Rosli Bakar', role: 'tech', phone: '019-441 2280', rate: 18, skills: ['ketuk', 'panel', 'spray'], active: true, initials: 'RB' },
      { id: 'st_tech2', name: 'Faizal Rahman', role: 'tech', phone: '011-2244 9081', rate: 17, skills: ['spray', 'colour match'], active: true, initials: 'FR' },
      { id: 'st_tech3', name: 'Vijay Kumar', role: 'tech', phone: '016-778 3320', rate: 16, skills: ['prep', 'gosok', 'masking'], active: true, initials: 'VK' },
      { id: 'st_tech4', name: 'Ah Meng Tan', role: 'tech', phone: '012-661 7742', rate: 16, skills: ['gilap', 'buff', 'detail'], active: true, initials: 'AT' },
      { id: 'st_tech5', name: 'Hafiz Zulkifli', role: 'tech', phone: '018-229 5510', rate: 15, skills: ['ketuk', 'towing'], active: true, initials: 'HZ' }
    ];

    const cars = [
      ['WQK 8821', 'Toyota', 'Hilux Revo', 'Pearl White', 'En. Shamsul Bahri', '012-441 8820', 'panel pintu kanan, bumper depan'],
      ['VBR 3391', 'Honda', 'City', 'Modern Steel', 'Puan Lee Mei Ching', '016-882 4471', 'bumper belakang, bonet'],
      ['WA 7742 B', 'Perodua', 'Myvi', 'Lagoon Blue', 'Encik Danial Hakim', '019-330 2214', 'bumbung kemek, cermin sisi'],
      ['JQT 5510', 'Proton', 'X70', 'Jet Grey', 'Puan Aishah Mohd', '017-778 9920', 'pintu belakang kanan, fender'],
      ['BKM 9922', 'Mazda', 'CX-5', 'Soul Red', 'Mr. Kevin Ong', '012-990 3311', 'bumper depan, lampu kiri'],
      ['WSE 1180', 'Nissan', 'Almera', 'Brilliant Silver', 'Encik Rizal Idris', '013-442 7780', 'fender depan kiri, cermin'],
      ['VCT 6604', 'Toyota', 'Vios', 'Attitude Black', 'Puan Siti Hajar', '018-221 4400', 'pintu pemandu, side skirt'],
      ['WUP 2287', 'Perodua', 'Axia', 'Sunrise Orange', 'Encik Azman Yusof', '016-331 7720', 'bumper belakang, tailgate'],
      ['JRS 4419', 'Honda', 'Civic', 'Platinum White', 'Ms. Sarah Lim', '017-448 2201', 'bumbung, a-pillar'],
      ['WQL 8830', 'Isuzu', 'D-Max', 'Sapphire Blue', 'Encik Faiz Ramli', '019-772 3340', 'bumper depan, grille'],
      ['BPD 7712', 'Mercedes', 'C200', 'Obsidian Black', 'Dato\' Kamal Shah', '012-338 9900', 'pintu belakang kiri, quarter panel'],
      ['WXY 3319', 'Toyota', 'Camry', 'Celestial Silver', 'Encik Lim Chee Kong', '011-224 7781', 'bonet depan, fender kanan']
    ];

    const jobs = [];
    const feedback = [];
    const invoices = [];
    const photos = [];
    const partsPool = [
      ['Bumper depan Toyota Hilux', 'bahagian', 1180],
      ['Panel pintu kanan', 'bahagian', 890],
      ['Cat warna Pearl White (1L)', 'bahan', 240],
      ['Clear coat 2K (1L)', 'bahan', 180],
      ['Dempul poliester (2kg)', 'bahan', 85],
      ['Lampu depan kiri', 'bahagian', 640],
      ['Cermin sisi elektrik', 'bahagian', 420],
      ['Klip trim & rivet set', 'kecil', 45]
    ];
    let invCounter = 2401;

    // 12 jobs spread across stages, ages, and people
    const plan = [
      { stage: 8, age: 26, closedAge: -3, tech: 'st_tech1', feedback: 5 },
      { stage: 8, age: 31, closedAge: -6, tech: 'st_tech2', feedback: 4 },
      { stage: 8, age: 22, closedAge: -10, tech: 'st_tech3', feedback: 5 },
      { stage: 8, age: 19, closedAge: -14, tech: 'st_tech4', feedback: 3 },
      { stage: 5, age: 9, tech: 'st_tech2' },
      { stage: 4, age: 7, tech: 'st_tech4' },
      { stage: 3, age: 6, tech: 'st_tech3' },
      { stage: 2, age: 4, tech: 'st_tech1' },
      { stage: 1, age: 2, tech: 'st_tech5' },
      { stage: 0, age: 0, tech: null },
      { stage: 6, age: 12, tech: 'st_tech2' },
      { stage: 7, age: 15, tech: 'st_tech4' }
    ];

    plan.forEach((p, i) => {
      const c = cars[i % cars.length];
      const received = addDays(today, -p.age);
      const openedAt = new Date(received);
      openedAt.setHours(9 + (i % 5), 15 + (i % 40), 0, 0);

      const stageLog = [];
      let cursor = new Date(openedAt);
      for (let s = 0; s <= p.stage; s++) {
        const dur = s === 0 ? 0 : (2 + ((i + s) % 5)) * 86400000 / 3;
        stageLog.push({
          stage: STAGE_IDS[s],
          at: new Date(cursor).toISOString(),
          by: s === 0 ? 'st_admin' : (p.tech || 'st_tech1'),
          note: s === p.stage ? '' : STAGES[s].desc
        });
        cursor = new Date(cursor.getTime() + dur);
        if (cursor > now) cursor = new Date(now.getTime());
      }

      const job = {
        id: 'job_' + (1000 + i),
        ref: 'BK-24' + pad(i + 1),
        plate: c[0],
        make: c[1],
        model: c[2],
        colour: c[3],
        colourHex: colourToHex(c[3]),
        customer: c[4],
        phone: c[5],
        damage: c[6],
        stage: p.stage,
        receivedAt: received.toISOString(),
        dueAt: addDays(received, 14).toISOString(),
        closedAt: p.closedAge != null ? addDays(today, p.closedAge).toISOString() : null,
        techId: p.tech,
        insurer: i % 4 === 0 ? 'Amanah Insurans' : null,
        claimNo: i % 4 === 0 ? 'AI-24-' + (5200 + i) : null,
        notes: '',
        parts: [],
        gallery: []
      };

      // parts roughly half the jobs
      if (i % 2 === 0) {
        const a = partsPool[i % partsPool.length];
        const b = partsPool[(i + 3) % partsPool.length];
        job.parts.push({ id: uid('p'), name: a[0], kind: a[1], qty: 1, price: a[2] });
        job.parts.push({ id: uid('p'), name: b[0], kind: b[1], qty: i % 3 === 0 ? 2 : 1, price: b[2] });
      }
      job.stageLog = stageLog;
      job.labourHours = 6 + ((i * 3) % 26);

      jobs.push(job);

      // invoice
      const base = 780 + ((i * 137) % 900);
      const items = [{ id: uid('it'), name: 'Upah kerja badan & cat', kind: 'upah', qty: job.labourHours, price: 45 }];
      job.parts.forEach((pt) => items.push({ id: uid('it'), name: pt.name, kind: pt.kind, qty: pt.qty, price: pt.price }));
      if (!job.parts.length) items.push({ id: uid('it'), name: 'Bahan cat & clear coat', kind: 'bahan', qty: 1, price: base });

      const paidFull = p.stage === 8;
      const deposit = Math.round(base * 0.3);
      const inv = {
        id: 'inv_' + (2000 + i),
        no: 'INV-' + (invCounter++),
        jobId: job.id,
        issuedAt: addDays(received, 1).toISOString(),
        dueAt: addDays(received, 21).toISOString(),
        items,
        labourHours: job.labourHours,
        ratePerHour: 45,
        discount: i % 5 === 0 ? 80 : 0,
        taxRate: 0.06,
        depositPaid: paidFull ? deposit : (i % 2 === 0 ? deposit : 0),
        paid: paidFull ? null : (i % 2 === 0 ? deposit : 0),
        status: paidFull ? 'paid' : (i % 2 === 0 ? 'partial' : 'unpaid'),
        method: i % 3 === 0 ? 'bank' : (i % 3 === 1 ? 'tunai' : 'kad')
      };
      inv.total = invoiceTotal(inv);
      if (paidFull) inv.paid = inv.total;
      else inv.paid = inv.depositPaid;
      invoices.push(inv);

      // photos
      const photoCount = 2 + (i % 3);
      for (let k = 0; k < photoCount; k++) {
        photos.push({
          id: uid('ph'),
          jobId: job.id,
          kind: k === 0 ? 'before' : (k === photoCount - 1 ? 'after' : 'progress'),
          label: k === 0 ? 'Sebelum' : (k === photoCount - 1 ? 'Selepas' : 'Proses'),
          at: new Date(received.getTime() + k * 86400000).toISOString(),
          seed: (i * 7 + k * 13) % 360,
          tone: i % 4
        });
      }

      if (p.feedback) {
        const tags = p.feedback === 5
          ? ['Kualiti cat', 'Kemasan rapi', 'Cepat siap']
          : p.feedback === 4 ? ['Kualiti cat', 'Harga berpatutan'] : ['Ambil masa lama'];
        feedback.push({
          id: uid('fb'),
          jobId: job.id,
          rating: p.feedback,
          tags,
          comment: p.feedback === 5
            ? 'Kerja kemas, warna sama betul dengan bodi asal. Boleh datang balik kalau ada masalah lain.'
            : p.feedback === 4
              ? 'Hasil memuaskan, cuma kena tunggu beberapa hari lebih dari tarikh dijanjikan.'
              : 'Cat ok tetapi kena tunggu lama. Harap boleh perbaiki tempoh siap.',
          createdAt: addDays(today, p.closedAge || -2).toISOString(),
          by: 'pelanggan'
        });
      }
    });

    // attendance: last 45 days, weekdays, for each active staff
    const attendance = [];
    for (let d = 44; d >= 0; d--) {
      const day = addDays(today, -d);
      const dow = day.getDay();
      if (dow === 0) continue; // Sunday off, Saturday half day
      staff.forEach((st, si) => {
        if (si === 0 && dow !== 6) return; // owner only comes Saturday sometimes
        const late = (d + si) % 11 === 0;
        const absent = (d * 3 + si) % 37 === 0;
        if (absent) return;
        const inH = late ? 9 : 8;
        const inM = late ? 12 + (si * 3) % 20 : (si * 4) % 22;
        const outH = dow === 6 ? 13 : 17 + (si % 2);
        const outM = dow === 6 ? 30 : 30 + (si * 7) % 25;
        attendance.push({
          id: uid('at'),
          staffId: st.id,
          date: dateKey(day),
          clockIn: `${pad(inH)}:${pad(inM)}`,
          clockOut: d === 0 && new Date().getHours() < 18 ? null : `${pad(outH)}:${pad(outM)}`,
          late,
          gps: '3.0738° N, 101.5183° E',
          note: late ? 'Traffic di Jalan Klang Lama' : ''
        });
      });
    }

    // today's open shift for the "me" technician
    return {
      version: 1,
      settingsVersion: SETTINGS_VERSION,
      createdAt: new Date().toISOString(),
      workshop: {
        name: 'BJM-WORKSHOP',
        tagline: 'Body & Paint Specialist',
        address: 'Lot 12, Jalan Perindustrian 4, 47100 Puchong, Selangor',
        phone: '03-8065 4412',
        email: 'admin@bjm-workshop.my',
        sst: 'W10-1808-32000184',
        bank: 'Maybank 5140 8822 3311',
        hours: 'Isnin–Sabtu · 8:30 pagi – 6:00 petang'
      },
      staff,
      jobs,
      invoices,
      attendance,
      feedback,
      photos,
      session: { staffId: 'st_owner', role: 'owner', customerJobId: jobs[4].id, authenticated: false },
      settings: { theme: 'light', notifications: true, sstEnabled: true, version: SETTINGS_VERSION }
    };
  }

  function colourToHex(name) {
    const n = (name || '').toLowerCase();
    if (n.includes('white') || n.includes('pearl') || n.includes('silver')) return '#D9DDE2';
    if (n.includes('black') || n.includes('obsidian')) return '#1B1D21';
    if (n.includes('blue') || n.includes('steel')) return '#3E5C7E';
    if (n.includes('red')) return '#9C2430';
    if (n.includes('grey') || n.includes('gray')) return '#6B7178';
    if (n.includes('orange')) return '#D9713A';
    return '#8A929B';
  }

  function invoiceSubtotal(inv) {
    const items = (inv.items || []).reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.price) || 0), 0);
    return items;
  }
  function invoiceTotal(inv) {
    const sub = invoiceSubtotal(inv);
    const afterDiscount = Math.max(0, sub - (Number(inv.discount) || 0));
    const tax = afterDiscount * (Number(inv.taxRate) || 0);
    return Math.round((afterDiscount + tax) * 100) / 100;
  }

  // ---------- persistence ----------
  let state = null;

  function load() {
    if (state) return state;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 1 && Array.isArray(parsed.jobs)) {
          state = parsed;
          migrateSettings(state);
          return state;
        }
      }
    } catch (e) { /* corrupt or unavailable — reseed */ }
    state = seed();
    save();
    return state;
  }

  function migrateSettings(data) {
    if (!data.settings) data.settings = {};
    const settings = data.settings;
    const previousVersion = Number(settings.version || data.settingsVersion || 1);
    if (previousVersion < SETTINGS_VERSION) {
      /* One-time migration: do not resurrect the legacy dark/auto workshop UI. */
      settings.theme = 'light';
    }
    if (!['light', 'dark', 'auto'].includes(settings.theme)) settings.theme = 'light';
    if (data.workshop && /^(Bengkel Kilat|BJM WORKSHOP)$/.test(data.workshop.name)) data.workshop.name = 'BJM-WORKSHOP';
    if (!data.session) data.session = { staffId: 'st_owner', role: 'owner', customerJobId: (data.jobs[4] || data.jobs[0] || {}).id };
    if (typeof data.session.authenticated !== 'boolean') data.session.authenticated = false;
    settings.version = SETTINGS_VERSION;
    data.settingsVersion = SETTINGS_VERSION;
    save();
    return settings;
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('store: unable to persist', e);
    }
  }

  function reset() {
    state = seed();
    save();
    return state;
  }

  function transact(fn) {
    const out = fn(state);
    save();
    return out;
  }

  // ---------- selectors ----------
  const get = () => load();

  const staffById = (id) => get().staff.find((s) => s.id === id) || null;
  const jobById = (id) => get().jobs.find((j) => j.id === id) || null;
  const invoiceByJob = (jobId) => get().invoices.find((i) => i.jobId === jobId) || null;
  const photosFor = (jobId) => get().photos.filter((p) => p.jobId === jobId).sort((a, b) => new Date(a.at) - new Date(b.at));
  const feedbackFor = (jobId) => get().feedback.find((f) => f.jobId === jobId) || null;
  const feedbackAll = () => get().feedback.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const activeJobs = () => get().jobs.filter((j) => !j.closedAt);
  const closedJobs = () => get().jobs.filter((j) => j.closedAt).sort((a, b) => new Date(b.closedAt) - new Date(a.closedAt));

  const jobsForTech = (staffId) => get().jobs.filter((j) => !j.closedAt && j.techId === staffId);

  function stageInfo(idx) { return STAGES[Math.max(0, Math.min(STAGES.length - 1, idx))] || STAGES[0]; }

  function daysInShop(job) {
    const end = job.closedAt ? new Date(job.closedAt) : new Date();
    return Math.max(0, daysBetween(new Date(job.receivedAt), end));
  }

  function isOverdue(job) {
    if (job.closedAt) return false;
    return startOfDay(new Date()) > startOfDay(new Date(job.dueAt));
  }

  function attendanceFor(staffId, dateStr) {
    return get().attendance.find((a) => a.staffId === staffId && a.date === dateStr) || null;
  }
  function attendanceOn(dateStr) {
    return get().attendance.filter((a) => a.date === dateStr);
  }

  function todayKey() { return dateKey(new Date()); }

  // ---------- KPIs ----------
  function kpis() {
    const all = get().jobs;
    const active = all.filter((j) => !j.closedAt);
    const closed = all.filter((j) => j.closedAt);
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthInvoices = get().invoices.filter((i) => new Date(i.issuedAt) >= monthStart);
    const revenue = monthInvoices.reduce((s, i) => s + (i.paid || 0), 0);
    const outstanding = get().invoices.reduce((s, i) => s + Math.max(0, (i.total || 0) - (i.paid || 0)), 0);

    const turnarounds = closed
      .map((j) => daysBetween(new Date(j.receivedAt), new Date(j.closedAt)))
      .filter((n) => n >= 0);
    const avgTurn = turnarounds.length ? turnarounds.reduce((a, b) => a + b, 0) / turnarounds.length : 0;

    const fb = get().feedback;
    const avgRating = fb.length ? fb.reduce((s, f) => s + f.rating, 0) / fb.length : 0;
    const overdue = active.filter(isOverdue).length;
    const inBooth = all.filter((j) => !j.closedAt && (j.stage === 4 || j.stage === 5)).length;

    return {
      active: active.length,
      overdue,
      avgTurn: Math.round(avgTurn * 10) / 10,
      revenue: Math.round(revenue),
      outstanding: Math.round(outstanding),
      avgRating: Math.round(avgRating * 10) / 10,
      feedbackCount: fb.length,
      inBooth,
      closed: closed.length,
      staff: get().staff.length,
      todayIn: attendanceOn(todayKey()).length
    };
  }

  function stageCounts() {
    const jobs = activeJobs();
    return STAGES.map((s, i) => ({
      ...s,
      index: i,
      count: jobs.filter((j) => j.stage === i).length,
      jobs: jobs.filter((j) => j.stage === i)
    }));
  }

  function techLoad() {
    const active = activeJobs();
    const out = {};
    active.forEach((j) => {
      if (!j.techId) return;
      out[j.techId] = (out[j.techId] || 0) + 1;
    });
    return get().staff
      .filter((s) => s.role === 'tech')
      .map((s) => ({ ...s, load: out[s.id] || 0 }))
      .sort((a, b) => b.load - a.load);
  }

  function revenueByMonth(months) {
    const out = [];
    const now = new Date();
    for (let m = months - 1; m >= 0; m--) {
      const start = new Date(now.getFullYear(), now.getMonth() - m, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - m + 1, 1);
      const sum = get().invoices
        .filter((i) => {
          const d = new Date(i.issuedAt);
          return d >= start && d < end;
        })
        .reduce((s, i) => s + (i.paid || 0), 0);
      out.push({
        label: start.toLocaleDateString('ms-MY', { month: 'short' }),
        value: Math.round(sum),
        key: `${start.getFullYear()}-${pad(start.getMonth() + 1)}`
      });
    }
    return out;
  }

  function ratingBreakdown() {
    const fb = get().feedback;
    const counts = [0, 0, 0, 0, 0];
    fb.forEach((f) => { counts[Math.max(1, Math.min(5, f.rating)) - 1]++; });
    return counts;
  }

  function tagFrequency() {
    const map = {};
    get().feedback.forEach((f) => (f.tags || []).forEach((t) => { map[t] = (map[t] || 0) + 1; }));
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }

  function attendanceSummary(staffId, days) {
    const since = addDays(startOfDay(new Date()), -(days - 1));
    const rows = get().attendance.filter((a) => (!staffId || a.staffId === staffId) && new Date(a.date) >= since);
    let present = 0, late = 0, hours = 0;
    rows.forEach((a) => {
      present++;
      if (a.late) late++;
      if (a.clockIn && a.clockOut) {
        const [ih, im] = a.clockIn.split(':').map(Number);
        const [oh, om] = a.clockOut.split(':').map(Number);
        hours += Math.max(0, (oh * 60 + om - (ih * 60 + im)) / 60);
      }
    });
    return { present, late, hours: Math.round(hours * 10) / 10, rows };
  }

  // ---------- mutations ----------
  const api = {
    STAGES, STAGE_IDS, ROLES,
    money, moneyShort, invoiceSubtotal, invoiceTotal,
    dateKey, addDays, daysBetween, startOfDay, uid,
    load, save, reset,
    get, SETTINGS_VERSION, migrateSettings,
    staffById, jobById, invoiceByJob, photosFor, feedbackFor, feedbackAll,
    activeJobs, closedJobs, jobsForTech, stageInfo, daysInShop, isOverdue,
    attendanceFor, attendanceOn, todayKey,
    kpis, stageCounts, techLoad, revenueByMonth, ratingBreakdown, tagFrequency, attendanceSummary,

    setSession(patch) {
      return transact((s) => { Object.assign(s.session, patch); return s.session; });
    },
    session() { return get().session; },

    advanceStage(jobId, note) {
      return transact((s) => {
        const job = s.jobs.find((j) => j.id === jobId);
        if (!job || job.stage >= STAGES.length - 1) return job;
        job.stage += 1;
        job.stageLog.push({
          stage: STAGE_IDS[job.stage],
          at: new Date().toISOString(),
          by: s.session.staffId,
          note: note || ''
        });
        if (job.stage === 8) job.closedAt = new Date().toISOString();
        return job;
      });
    },

    setStage(jobId, stage) {
      return transact((s) => {
        const job = s.jobs.find((j) => j.id === jobId);
        if (!job) return job;
        const nextStage = Math.max(0, Math.min(STAGES.length - 1, Number(stage)));
        if (job.stage === nextStage) return job;
        job.stage = nextStage;
        job.stageLog.push({ stage: STAGE_IDS[job.stage], at: new Date().toISOString(), by: s.session.staffId, note: 'Fasa dikemas kini melalui papan kerja' });
        if (job.stage === 8 && !job.closedAt) job.closedAt = new Date().toISOString();
        if (job.stage < 8) job.closedAt = null;
        return job;
      });
    },

    assignTech(jobId, staffId) {
      return transact((s) => {
        const job = s.jobs.find((j) => j.id === jobId);
        if (job) job.techId = staffId;
        return job;
      });
    },

    setNote(jobId, note) {
      return transact((s) => {
        const job = s.jobs.find((j) => j.id === jobId);
        if (job) job.notes = note;
        return job;
      });
    },

    addComment(jobId, comment) {
      return transact((s) => {
        const job = s.jobs.find((j) => j.id === jobId);
        if (!job || !String(comment || '').trim()) return null;
        if (!Array.isArray(job.comments)) job.comments = [];
        const item = { id: uid('cm'), text: String(comment).trim(), at: new Date().toISOString(), by: s.session.staffId };
        job.comments.push(item);
        return item;
      });
    },

    addPart(jobId, part) {
      return transact((s) => {
        const job = s.jobs.find((j) => j.id === jobId);
        if (!job) return null;
        const p = { id: uid('p'), name: part.name, kind: part.kind || 'bahagian', qty: Number(part.qty) || 1, price: Number(part.price) || 0 };
        job.parts.push(p);
        const inv = s.invoices.find((i) => i.jobId === jobId);
        if (inv) {
          inv.items.push({ id: uid('it'), name: p.name, kind: p.kind, qty: p.qty, price: p.price });
          inv.total = invoiceTotal(inv);
        }
        return p;
      });
    },

    removePart(jobId, partId) {
      return transact((s) => {
        const job = s.jobs.find((j) => j.id === jobId);
        if (!job) return;
        const part = job.parts.find((p) => p.id === partId);
        job.parts = job.parts.filter((p) => p.id !== partId);
        const inv = s.invoices.find((i) => i.jobId === jobId);
        if (inv && part) {
          inv.items = inv.items.filter((it) => !(it.name === part.name && it.qty === part.qty));
          inv.total = invoiceTotal(inv);
        }
      });
    },

    addPhoto(jobId, photo) {
      return transact((s) => {
        const p = { id: uid('ph'), jobId, kind: photo.kind || 'progress', label: photo.label || 'Proses', at: new Date().toISOString(), seed: photo.seed || Math.floor(Math.random() * 360), tone: photo.tone || 0, dataUrl: photo.dataUrl || null };
        s.photos.push(p);
        return p;
      });
    },

    removePhoto(photoId) {
      return transact((s) => { s.photos = s.photos.filter((p) => p.id !== photoId); });
    },

    addInvoiceItem(invId, item) {
      return transact((s) => {
        const inv = s.invoices.find((i) => i.id === invId);
        if (!inv) return null;
        const it = { id: uid('it'), name: item.name, kind: item.kind || 'upah', qty: Number(item.qty) || 1, price: Number(item.price) || 0 };
        inv.items.push(it);
        inv.total = invoiceTotal(inv);
        if (inv.status === 'paid') inv.paid = inv.total;
        return it;
      });
    },

    removeInvoiceItem(invId, itemId) {
      return transact((s) => {
        const inv = s.invoices.find((i) => i.id === invId);
        if (!inv) return;
        inv.items = inv.items.filter((it) => it.id !== itemId);
        inv.total = invoiceTotal(inv);
      });
    },

    setDiscount(invId, value) {
      return transact((s) => {
        const inv = s.invoices.find((i) => i.id === invId);
        if (!inv) return;
        inv.discount = Math.max(0, Number(value) || 0);
        inv.total = invoiceTotal(inv);
      });
    },

    recordPayment(invId, amount, method) {
      return transact((s) => {
        const inv = s.invoices.find((i) => i.id === invId);
        if (!inv) return null;
        inv.paid = Math.round(((inv.paid || 0) + Number(amount)) * 100) / 100;
        inv.method = method || inv.method;
        inv.total = invoiceTotal(inv);
        inv.status = inv.paid >= inv.total - 0.01 ? 'paid' : (inv.paid > 0 ? 'partial' : 'unpaid');
        return inv;
      });
    },

    clockIn(staffId) {
      const key = todayKey();
      const now = new Date();
      const hh = pad(now.getHours()), mm = pad(now.getMinutes());
      return transact((s) => {
        const existing = s.attendance.find((a) => a.staffId === staffId && a.date === key);
        if (existing) { existing.clockIn = `${hh}:${mm}`; existing.clockOut = null; return existing; }
        const row = { id: uid('at'), staffId, date: key, clockIn: `${hh}:${mm}`, clockOut: null, late: now.getHours() >= 9, gps: 'Lokasi bengkel', note: '' };
        s.attendance.push(row);
        return row;
      });
    },

    clockOut(staffId) {
      const key = todayKey();
      const now = new Date();
      return transact((s) => {
        let row = s.attendance.find((a) => a.staffId === staffId && a.date === key);
        if (!row) {
          row = { id: uid('at'), staffId, date: key, clockIn: '', clockOut: null, late: false, gps: 'Lokasi bengkel', note: '' };
          s.attendance.push(row);
        }
        row.clockOut = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
        return row;
      });
    },

    addFeedback(jobId, rating, tags, comment) {
      return transact((s) => {
        if (s.feedback.some((f) => f.jobId === jobId)) return null;
        const fb = { id: uid('fb'), jobId, rating, tags: tags || [], comment: comment || '', createdAt: new Date().toISOString(), by: 'pelanggan' };
        s.feedback.push(fb);
        return fb;
      });
    },

    createJob(data) {
      return transact((s) => {
        const seq = s.jobs.length + 1;
        const job = {
          id: uid('job'),
          ref: 'BK-24' + pad(seq),
          plate: data.plate.toUpperCase(),
          make: data.make, model: data.model,
          colour: data.colour || 'Tidak dinyatakan',
          colourHex: colourToHex(data.colour),
          customer: data.customer, phone: data.phone || '',
          damage: data.damage || '',
          stage: 0,
          receivedAt: new Date().toISOString(),
          dueAt: addDays(new Date(), 14).toISOString(),
          closedAt: null,
          techId: data.techId || null,
          insurer: null, claimNo: null,
          notes: '',
          parts: [],
          stageLog: [{ stage: 'terima', at: new Date().toISOString(), by: s.session.staffId, note: 'Job card dibuka' }],
          labourHours: 0
        };
        s.jobs.push(job);
        const inv = {
          id: uid('inv'),
          no: 'INV-' + Math.floor(2400 + Math.random() * 500),
          jobId: job.id,
          issuedAt: new Date().toISOString(),
          dueAt: addDays(new Date(), 21).toISOString(),
          items: [{ id: uid('it'), name: 'Upah kerja badan & cat', kind: 'upah', qty: 1, price: 0 }],
          labourHours: 0, ratePerHour: 45, discount: 0, taxRate: 0.06,
          depositPaid: 0, paid: 0, status: 'unpaid', method: 'bank', total: 0
        };
        s.invoices.push(inv);
        return job;
      });
    },

    updateWorkshop(patch) {
      return transact((s) => { Object.assign(s.workshop, patch); return s.workshop; });
    },

    updateStaff(staffId, patch) {
      return transact((s) => {
        const member = s.staff.find((item) => item.id === staffId);
        if (member) Object.assign(member, patch);
        return member;
      });
    },

    setSetting(key, value) {
      return transact((s) => { s.settings[key] = value; return s.settings; });
    }
  };

  global.Store = api;
})(window);

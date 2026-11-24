import { neon } from '@neondatabase/serverless';

const STAGES = ['terima', 'periksa', 'ketuk', 'prep', 'cat', 'gilap', 'qc', 'siap', 'serah'];
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-User-Id'
};

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', ...extra } });
}
function fail(message, status = 400) { return json({ error: message }, status); }
function route(path, pattern) {
  const a = path.split('/').filter(Boolean), b = pattern.split('/').filter(Boolean);
  if (a.length !== b.length) return null;
  const params = {};
  for (let i = 0; i < b.length; i++) {
    if (b[i].startsWith(':')) params[b[i].slice(1)] = decodeURIComponent(a[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}

function db(env) {
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL secret is not configured');
  return neon(env.DATABASE_URL);
}

async function getActor(request, sql) {
  const id = request.headers.get('X-User-Id');
  if (!id) return null;
  const rows = await sql`select id, name, role::text, active from users where id = ${id} and active = true limit 1`;
  return rows[0] || null;
}
function canWrite(actor) { return actor && ['owner', 'admin'].includes(actor.role); }
function canOperate(actor) { return actor && ['owner', 'admin', 'tech'].includes(actor.role); }
function actorOwnsCustomer(actor, customerId) { return actor && actor.role === 'customer' && actor.id === customerId; }

async function listJobs(sql) {
  return sql`select * from job_card_list order by status = 'open' desc, received_at desc limit 250`;
}
async function getJob(sql, id) {
  const rows = await sql`select * from job_card_list where id = ${id} limit 1`;
  if (!rows[0]) return null;
  const [events, photos, invoice] = await Promise.all([
    sql`select e.*, u.name as by_name from job_stage_events e left join users u on u.id = e.by_user_id where e.job_id = ${id} order by e.created_at asc`,
    sql`select id, kind, label, object_key, content_type, byte_size, created_at from job_photos where job_id = ${id} order by created_at asc`,
    sql`select i.*, coalesce(json_agg(json_build_object('id', ii.id, 'name', ii.name, 'kind', ii.kind, 'qty', ii.qty, 'price', ii.unit_price)) filter (where ii.id is not null), '[]') as items from invoices i left join invoice_items ii on ii.invoice_id = i.id where i.job_id = ${id} group by i.id limit 1`
  ]);
  return { ...rows[0], stage_log: events, photos: photos.map((p) => ({ ...p, url: `/media/${encodeURIComponent(p.object_key)}` })), invoice: invoice[0] || null };
}

async function createJob(request, sql, actor) {
  if (!canWrite(actor)) return fail('Owner atau admin diperlukan', 403);
  const body = await request.json();
  for (const key of ['customer', 'plate', 'make', 'model', 'damage']) if (!body[key]) return fail(`${key} diperlukan`);
  const customer = await sql`insert into customers(name, phone) values (${body.customer}, ${body.phone || null}) returning id`;
  const vehicle = await sql`insert into vehicles(customer_id, plate, make, model, colour, colour_hex) values (${customer[0].id}, upper(${body.plate}), ${body.make}, ${body.model}, ${body.colour || null}, ${body.colourHex || null}) returning id`;
  const refRows = await sql`select 'BK-' || to_char(now(), 'YY') || lpad((count(*) + 1)::text, 4, '0') as ref from jobs`;
  const job = await sql`insert into jobs(ref, vehicle_id, assigned_tech_id, damage, due_at, created_by) values (${refRows[0].ref}, ${vehicle[0].id}, ${body.techId || null}, ${body.damage}, now() + interval '14 days', ${actor.id}) returning *`;
  await sql`insert into job_stage_events(job_id, stage, by_user_id, note) values (${job[0].id}, 0, ${actor.id}, 'Job card dibuka')`;
  const no = await sql`select 'INV-' || lpad((count(*) + 2401)::text, 4, '0') as no from invoices`;
  const inv = await sql`insert into invoices(job_id, invoice_no, due_at) values (${job[0].id}, ${no[0].no}, now() + interval '21 days') returning *`;
  await sql`insert into invoice_items(invoice_id, name, kind, qty, unit_price) values (${inv[0].id}, 'Upah kerja badan & cat', 'upah', 1, 0)`;
  return json(await getJob(sql, job[0].id), 201);
}

async function advanceStage(request, sql, actor, id) {
  if (!canOperate(actor)) return fail('Akses operasi diperlukan', 403);
  const body = await request.json().catch(() => ({}));
  const rows = await sql`select id, stage, status from jobs where id = ${id} limit 1`;
  if (!rows[0]) return fail('Job tidak ditemui', 404);
  const next = body.stage == null ? Math.min(8, rows[0].stage + 1) : Math.max(0, Math.min(8, Number(body.stage)));
  const status = next === 8 ? 'closed' : 'open';
  const closed = next === 8 ? new Date().toISOString() : null;
  await sql`update jobs set stage = ${next}, status = ${status}::job_status, closed_at = ${closed}, updated_at = now() where id = ${id}`;
  await sql`insert into job_stage_events(job_id, stage, by_user_id, note) values (${id}, ${next}, ${actor.id}, ${body.note || null})`;
  return json(await getJob(sql, id));
}

async function uploadPhoto(request, sql, bucket, actor, id) {
  if (!canOperate(actor)) return fail('Akses operasi diperlukan', 403);
  const job = await sql`select id from jobs where id = ${id} limit 1`;
  if (!job[0]) return fail('Job tidak ditemui', 404);
  const form = await request.formData();
  const file = form.get('file');
  if (!file || typeof file.stream !== 'function') return fail('Medan file diperlukan');
  if (!file.type.startsWith('image/')) return fail('Fail mesti imej');
  if (file.size > 8 * 1024 * 1024) return fail('Imej maksimum 8MB');
  const kind = ['before', 'progress', 'after'].includes(form.get('kind')) ? form.get('kind') : 'progress';
  const key = `jobs/${id}/${crypto.randomUUID()}-${file.name.replace(/[^a-z0-9._-]/gi, '_')}`;
  await bucket.put(key, file.stream(), { httpMetadata: { contentType: file.type } });
  const rows = await sql`insert into job_photos(job_id, kind, label, object_key, content_type, byte_size, created_by) values (${id}, ${kind}::photo_kind, ${form.get('label') || kind}, ${key}, ${file.type}, ${file.size}, ${actor.id}) returning id, kind, label, object_key, content_type, byte_size, created_at`;
  return json({ ...rows[0], url: `/media/${encodeURIComponent(key)}` }, 201);
}

async function media(request, bucket, key) {
  const object = await bucket.get(key);
  if (!object) return fail('Media tidak ditemui', 404);
  const headers = new Headers(CORS);
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('Cache-Control', 'private, max-age=3600');
  return new Response(object.body, { headers });
}

async function listInvoices(sql, actor) {
  const rows = await sql`select i.*, j.ref, v.plate, v.make, v.model, c.id as customer_id, c.name as customer, c.phone, coalesce((select sum(p.amount) from payments p where p.invoice_id = i.id), 0)::numeric(12,2) as paid, coalesce((select json_agg(json_build_object('id', ii.id, 'name', ii.name, 'kind', ii.kind, 'qty', ii.qty, 'price', ii.unit_price)) from invoice_items ii where ii.invoice_id = i.id), '[]') as items from invoices i join jobs j on j.id = i.job_id join vehicles v on v.id = j.vehicle_id join customers c on c.id = v.customer_id order by i.issued_at desc limit 250`;
  if (actor?.role === 'customer') return rows.filter((row) => row.customer_id === actor.id);
  return rows;
}

async function recordPayment(request, sql, actor, id) {
  if (!canWrite(actor)) return fail('Owner atau admin diperlukan', 403);
  const body = await request.json();
  const amount = Number(body.amount);
  if (!amount || amount <= 0) return fail('Jumlah bayaran tidak sah');
  const rows = await sql`insert into payments(invoice_id, amount, method, received_by) values (${id}, ${amount}, ${body.method || 'bank'}, ${actor.id}) returning *`;
  await sql`update invoices set status = case when (select coalesce(sum(p.amount), 0) from payments p where p.invoice_id = ${id}) >= (select greatest(0, sum(ii.qty * ii.unit_price) - i.discount) * (1 + i.tax_rate) from invoices i join invoice_items ii on ii.invoice_id = i.id where i.id = ${id}) then 'paid'::payment_status when (select coalesce(sum(p.amount), 0) from payments p where p.invoice_id = ${id}) > 0 then 'partial'::payment_status else 'unpaid'::payment_status end where id = ${id}`;
  return json(rows[0], 201);
}

async function feedback(request, sql, actor) {
  if (!actor) return fail('Log masuk diperlukan', 401);
  const body = await request.json();
  const rating = Number(body.rating);
  if (!body.jobId || rating < 1 || rating > 5) return fail('Job dan rating 1–5 diperlukan');
  if (actor.role === 'customer') {
    const owns = await sql`select j.id from jobs j join vehicles v on v.id = j.vehicle_id join customers c on c.id = v.customer_id where j.id = ${body.jobId} and c.user_id = ${actor.id} limit 1`;
    if (!owns[0]) return fail('Anda tidak boleh memberi rating untuk job ini', 403);
  }
  const rows = await sql`insert into feedback(job_id, customer_id, rating, tags, comment) values (${body.jobId}, ${actor.role === 'customer' ? actor.id : null}, ${rating}, ${body.tags || []}, ${body.comment || null}) returning *`;
  return json(rows[0], 201);
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/media/')) return media(request, env.PHOTOS, decodeURIComponent(url.pathname.slice('/media/'.length)));
      const sql = db(env);
      const actor = await getActor(request, sql);
      if (url.pathname === '/api/health') return json({ ok: true, service: 'bengkel-kilat-api', time: new Date().toISOString() });
      if (url.pathname === '/api/jobs' && request.method === 'GET') return json(await listJobs(sql));
      if (url.pathname === '/api/jobs' && request.method === 'POST') return createJob(request, sql, actor);
      const jobParams = route(url.pathname, '/api/jobs/:id');
      if (jobParams && request.method === 'GET') {
        const job = await getJob(sql, jobParams.id);
        return job ? json(job) : fail('Job tidak ditemui', 404);
      }
      const stageParams = route(url.pathname, '/api/jobs/:id/stage');
      if (stageParams && request.method === 'PATCH') return advanceStage(request, sql, actor, stageParams.id);
      const photoParams = route(url.pathname, '/api/jobs/:id/photos');
      if (photoParams && request.method === 'POST') return uploadPhoto(request, sql, env.PHOTOS, actor, photoParams.id);
      if (url.pathname === '/api/invoices' && request.method === 'GET') return json(await listInvoices(sql, actor));
      const paymentParams = route(url.pathname, '/api/invoices/:id/payments');
      if (paymentParams && request.method === 'POST') return recordPayment(request, sql, actor, paymentParams.id);
      if (url.pathname === '/api/feedback' && request.method === 'POST') return feedback(request, sql, actor);
      return fail('Route tidak ditemui', 404);
    } catch (error) {
      console.error(error);
      return fail('Ralat pelayan', 500);
    }
  }
};

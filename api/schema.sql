-- Bengkel Kilat production schema
-- Target: Neon Postgres. Run once with psql or the Neon SQL editor.

create extension if not exists pgcrypto;

create type user_role as enum ('owner', 'admin', 'tech', 'customer');
create type job_status as enum ('open', 'closed', 'cancelled');
create type payment_status as enum ('unpaid', 'partial', 'paid');
create type photo_kind as enum ('before', 'progress', 'after');

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null,
  phone text,
  role user_role not null default 'customer',
  initials text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists staff_profiles (
  user_id uuid primary key references users(id) on delete cascade,
  hourly_rate numeric(10,2) not null default 0,
  skills text[] not null default '{}'
);

create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete set null,
  name text not null,
  phone text,
  email text,
  created_at timestamptz not null default now()
);

create table if not exists vehicles (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id) on delete cascade,
  plate text not null unique,
  make text not null,
  model text not null,
  colour text,
  colour_hex text,
  created_at timestamptz not null default now()
);

create table if not exists jobs (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,
  vehicle_id uuid not null references vehicles(id) on delete restrict,
  assigned_tech_id uuid references users(id) on delete set null,
  stage smallint not null default 0 check (stage between 0 and 8),
  status job_status not null default 'open',
  damage text,
  notes text,
  insurer text,
  claim_no text,
  received_at timestamptz not null default now(),
  due_at timestamptz,
  closed_at timestamptz,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists job_stage_events (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references jobs(id) on delete cascade,
  stage smallint not null check (stage between 0 and 8),
  by_user_id uuid references users(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists job_photos (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references jobs(id) on delete cascade,
  kind photo_kind not null default 'progress',
  label text,
  object_key text not null unique,
  content_type text not null default 'image/jpeg',
  byte_size integer,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists invoices (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null unique references jobs(id) on delete cascade,
  invoice_no text not null unique,
  issued_at timestamptz not null default now(),
  due_at timestamptz,
  discount numeric(12,2) not null default 0,
  tax_rate numeric(5,4) not null default 0.06,
  status payment_status not null default 'unpaid',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references invoices(id) on delete cascade,
  name text not null,
  kind text not null default 'upah',
  qty numeric(10,2) not null default 1,
  unit_price numeric(12,2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references invoices(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'bank',
  received_by uuid references users(id) on delete set null,
  received_at timestamptz not null default now()
);

create table if not exists attendance (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references users(id) on delete cascade,
  work_date date not null,
  clock_in timestamptz,
  clock_out timestamptz,
  late boolean not null default false,
  gps_lat numeric(9,6),
  gps_lng numeric(9,6),
  note text,
  unique (staff_id, work_date)
);

create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null unique references jobs(id) on delete cascade,
  customer_id uuid references customers(id) on delete set null,
  rating smallint not null check (rating between 1 and 5),
  tags text[] not null default '{}',
  comment text,
  created_at timestamptz not null default now()
);

create index if not exists jobs_stage_status_idx on jobs(stage, status);
create index if not exists jobs_received_at_idx on jobs(received_at desc);
create index if not exists job_events_job_idx on job_stage_events(job_id, created_at desc);
create index if not exists photos_job_idx on job_photos(job_id, created_at desc);
create index if not exists attendance_date_idx on attendance(work_date desc);
create index if not exists feedback_created_idx on feedback(created_at desc);

create or replace function set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists jobs_updated_at on jobs;
create trigger jobs_updated_at before update on jobs for each row execute function set_updated_at();
drop trigger if exists invoices_updated_at on invoices;
create trigger invoices_updated_at before update on invoices for each row execute function set_updated_at();

-- Useful read model for the app's job-card list.
create or replace view job_card_list as
select
  j.id, j.ref, j.stage, j.status, j.damage, j.notes, j.received_at, j.due_at, j.closed_at,
  v.plate, v.make, v.model, v.colour, v.colour_hex,
  c.id as customer_id, c.name as customer, c.phone,
  u.id as tech_id, u.name as tech_name,
  coalesce(sum(ii.qty * ii.unit_price), 0)::numeric(12,2) as invoice_subtotal,
  coalesce((select sum(p.amount) from payments p where p.invoice_id = i.id), 0)::numeric(12,2) as paid,
  i.invoice_no
from jobs j
join vehicles v on v.id = j.vehicle_id
join customers c on c.id = v.customer_id
left join users u on u.id = j.assigned_tech_id
left join invoices i on i.job_id = j.id
left join invoice_items ii on ii.invoice_id = i.id
group by j.id, v.id, c.id, u.id, i.id;

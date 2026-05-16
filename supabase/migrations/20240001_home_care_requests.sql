-- ── home_care_requests ──────────────────────────────────────────────────────
-- Stores home care support requests submitted via the become-a-member page.
-- No auth required — public INSERT only.

create table if not exists home_care_requests (
  id                   uuid primary key default gen_random_uuid(),
  full_name            text        not null,
  phone                text        not null,
  email                text        not null,
  patient_location     text        not null,
  support_type         text        not null,
  preferred_start_date date        not null,
  duration             text        not null,
  setting              text        not null check (setting in ('home', 'hospital')),
  description          text        not null,
  status               text        not null default 'pending'
                                   check (status in ('pending', 'reviewed', 'assigned', 'closed')),
  notes                text,                              -- internal staff notes
  created_at           timestamptz not null default now()
);

-- Indexes
create index if not exists home_care_requests_status_idx     on home_care_requests (status);
create index if not exists home_care_requests_created_at_idx on home_care_requests (created_at desc);

-- RLS
alter table home_care_requests enable row level security;

-- Public can INSERT (no auth required)
create policy "Public can submit home care requests"
  on home_care_requests
  for insert
  to anon
  with check (true);

-- Only service role (backend) can SELECT / UPDATE
-- (Authenticated staff with service_role key bypass RLS automatically)

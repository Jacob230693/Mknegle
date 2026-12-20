-- Kør denne i Supabase SQL Editor for at slå "Frigiv tid" til
create table if not exists openings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  day date not null,
  start_min int not null check (start_min >= 0 and start_min < 1440),
  end_min int not null check (end_min > start_min and end_min <= 1440)
);
create index if not exists openings_day on openings(day);
alter table openings enable row level security;
grant select, insert, update, delete on table openings to service_role;

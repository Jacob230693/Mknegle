-- Kør hele denne fil i Supabase: SQL Editor -> New query -> indsæt -> Run
create extension if not exists btree_gist;

create table if not exists bookings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  day date not null,
  start_min int not null check (start_min >= 0 and start_min < 1440),
  dur_min int not null check (dur_min > 0),
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled','expired')),
  treatment text not null,
  choice jsonb,
  price int not null,
  deposit_paid int not null default 0,
  pay_method text,
  stripe_session text,
  name text not null,
  phone text not null,
  email text,
  note text,
  manual boolean not null default false,
  -- Samme tid kan aldrig bookes to gange (gælder ventende og bekræftede bookinger)
  constraint no_overlap exclude using gist (
    day with =,
    int4range(start_min, start_min + dur_min) with &&
  ) where (status in ('pending','confirmed'))
);
create index if not exists bookings_day on bookings(day);

-- Ingen adgang direkte fra browseren. Kun serveren (med service-nøglen) må læse og skrive.
alter table bookings enable row level security;

-- Giv serveren adgang til tabellen (nyere Supabase-projekter gør det ikke automatisk)
grant usage on schema public to service_role;
grant select, insert, update, delete on table bookings to service_role;

-- Tider Mette selv frigiver ud over de faste åbningstider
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

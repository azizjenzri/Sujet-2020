-- Écume: Supabase schema. Run in the Supabase SQL editor.
-- The app works without Supabase (in-memory store); set SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY to use this.
-- Server routes use the service role and enforce user_id themselves; the RLS policies below are for the day
-- the client talks to Supabase directly with Supabase Auth (auth.uid()).

create table if not exists spots (
  id text primary key,
  name text not null,
  city text not null,
  lat double precision not null,
  lon double precision not null
);

create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,                      -- pseudonymous device id today, auth.uid() later
  spot_id text not null references spots(id),
  activity text not null default 'surf' check (activity in ('surf','kite','bodyboard','swim','other')),
  start_at timestamptz not null,
  end_at timestamptz,
  duration_min int generated always as (case when end_at is null then null
    else greatest(0, round(extract(epoch from (end_at - start_at)) / 60)::int) end) stored,
  source text not null default 'live' check (source in ('live','manual','voice')),
  conditions jsonb,                           -- swell, wind, water temp, rain48h frozen at start
  rain_alert boolean not null default false,
  synthetic boolean not null default false,
  observation jsonb,                          -- validated Surfrider sheet (see lib/types.ts Observation)
  ai_confidence jsonb,
  created_at timestamptz not null default now()
);
create index if not exists sessions_user_idx on sessions(user_id);
create index if not exists sessions_spot_start_idx on sessions(spot_id, start_at);

create table if not exists health_reports (
  session_id uuid primary key references sessions(id) on delete cascade,
  symptoms text[] not null,
  answered_at timestamptz not null default now()
);

-- Analyst views: no user_id, no free-text notes.
create or replace view v_sessions_analyst as
  select s.id, s.spot_id, sp.city, s.activity, s.start_at, s.duration_min, s.rain_alert, s.synthetic,
         s.conditions, s.observation - 'notes' as observation, h.symptoms
  from sessions s join spots sp on sp.id = s.spot_id left join health_reports h on h.session_id = s.id
  where s.end_at is not null;

create or replace view v_exposure_monthly as
  select spot_id, date_trunc('month', start_at) as month, sum(duration_min) / 60.0 as hours, count(*) as sessions
  from sessions where end_at is not null group by 1, 2;

alter table sessions enable row level security;
alter table health_reports enable row level security;
create policy "own sessions" on sessions for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);
create policy "own health" on health_reports for all
  using (exists (select 1 from sessions s where s.id = session_id and s.user_id = auth.uid()::text));

-- SonicTwin Initial Schema, RLS Policies, and Search RPC
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- 1. Cities (GeoNames cities1000)
create table if not exists public.cities (
  geoname_id integer primary key,
  name text not null,
  country_code char(2) not null,
  admin1 text,
  lat double precision not null,
  lng double precision not null,
  population integer not null default 0
);

create index if not exists idx_cities_name_trgm
  on public.cities using gin (name gin_trgm_ops);
create index if not exists idx_cities_population
  on public.cities (population desc);

-- 2. Profiles
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references auth.users(id) on delete cascade,
  username text unique not null check (char_length(username) between 3 and 20),
  wrapped_year integer not null default 2026,
  age integer not null check (age between 18 and 99),
  zodiac text not null,
  listen_time text not null,
  join_year integer not null check (join_year between 2006 and 2026),
  join_month integer not null check (join_month between 1 and 12),
  city_id integer not null references public.cities(geoname_id),
  lat double precision not null,
  lng double precision not null,
  country_code char(2) not null,
  top_genre text,
  top_artists text[] not null default '{}',
  searchable boolean not null default true,
  age_confirmed_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_wrapped_searchable
  on public.profiles (wrapped_year, searchable) where searchable = true;

-- 3. Contacts (strictly separated so RLS protects handles until accepted)
create table if not exists public.contacts (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  type text not null check (type in ('instagram', 'discord', 'telegram', 'x', 'email')),
  value text not null check (char_length(value) between 1 and 80),
  updated_at timestamptz not null default now()
);

-- 4. Connections
create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  target_id uuid not null references public.profiles(id) on delete cascade,
  message text not null default '' check (char_length(message) <= 200),
  shared_artists_count integer check (shared_artists_count between 0 and 100),
  gifted_song text check (char_length(gifted_song) <= 100),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'blocked')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (requester_id, target_id),
  check (requester_id <> target_id)
);

create index if not exists idx_connections_target on public.connections (target_id, status);
create index if not exists idx_connections_requester on public.connections (requester_id, status);

-- 5. Saved Searches ("Notify me when my twin joins")
create table if not exists public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  criteria jsonb not null,
  notify_email boolean not null default true,
  last_notified_at timestamptz,
  created_at timestamptz not null default now()
);

-- 6. Reports
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reported_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('fake_profile', 'harassment', 'underage', 'spam', 'other')),
  details text not null default '' check (char_length(details) <= 500),
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  created_at timestamptz not null default now()
);

-- 7. Search Log (rate limiting without storing raw search criteria)
create table if not exists public.search_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  result_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_search_log_user_time
  on public.search_log (user_id, created_at desc);

-- Enable RLS on all tables
alter table public.cities enable row level security;
alter table public.profiles enable row level security;
alter table public.contacts enable row level security;
alter table public.connections enable row level security;
alter table public.saved_searches enable row level security;
alter table public.reports enable row level security;
alter table public.search_log enable row level security;

-- RLS Policies
create policy "Cities are readable by everyone"
  on public.cities for select using (true);

create policy "Users can view their own profile only"
  on public.profiles for select using (auth.uid() = user_id);

create policy "Users can insert their own profile"
  on public.profiles for insert with check (auth.uid() = user_id);

create policy "Users can update their own profile"
  on public.profiles for update using (auth.uid() = user_id);

create policy "Users can delete their own profile"
  on public.profiles for delete using (auth.uid() = user_id);

create policy "Owner can manage own contact"
  on public.contacts for all
  using (
    exists (
      select 1 from public.profiles p
      where p.id = contacts.profile_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = contacts.profile_id and p.user_id = auth.uid()
    )
  );

create policy "Accepted connections can view each other's contact"
  on public.contacts for select
  using (
    exists (
      select 1
      from public.connections c
      join public.profiles me on me.user_id = auth.uid()
      where c.status = 'accepted'
        and (
          (c.requester_id = me.id and c.target_id = contacts.profile_id)
          or (c.target_id = me.id and c.requester_id = contacts.profile_id)
        )
    )
  );

create policy "Users can view connections they are part of"
  on public.connections for select
  using (
    exists (
      select 1 from public.profiles me
      where me.user_id = auth.uid()
        and (me.id = connections.requester_id or me.id = connections.target_id)
    )
  );

create policy "Users can create connection requests from their own profile"
  on public.connections for insert
  with check (
    exists (
      select 1 from public.profiles me
      where me.user_id = auth.uid() and me.id = connections.requester_id
    )
    and not exists (
      select 1 from public.connections b
      where b.status = 'blocked'
        and (
          (b.requester_id = connections.requester_id and b.target_id = connections.target_id)
          or (b.requester_id = connections.target_id and b.target_id = connections.requester_id)
        )
    )
  );

create policy "Only target can respond to connection request"
  on public.connections for update
  using (
    exists (
      select 1 from public.profiles me
      where me.user_id = auth.uid() and me.id = connections.target_id
    )
  );

create policy "Users manage their own saved searches"
  on public.saved_searches for all
  using (
    exists (
      select 1 from public.profiles me
      where me.user_id = auth.uid() and me.id = saved_searches.profile_id
    )
  )
  with check (
    exists (
      select 1 from public.profiles me
      where me.user_id = auth.uid() and me.id = saved_searches.profile_id
    )
  );

create policy "Users can file reports"
  on public.reports for insert
  with check (
    exists (
      select 1 from public.profiles me
      where me.user_id = auth.uid() and me.id = reports.reporter_id
    )
  );

create policy "Users can view their own reports"
  on public.reports for select
  using (
    exists (
      select 1 from public.profiles me
      where me.user_id = auth.uid() and me.id = reports.reporter_id
    )
  );

create policy "Users can log and read own searches"
  on public.search_log for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Helper: Haversine distance in km
create or replace function public.haversine_km(
  lat1 double precision,
  lng1 double precision,
  lat2 double precision,
  lng2 double precision
) returns double precision
language sql
immutable
as $$
  select 6371.0 * 2.0 * asin(
    sqrt(
      power(sin(radians(lat2 - lat1) / 2.0), 2) +
      cos(radians(lat1)) * cos(radians(lat2)) *
      power(sin(radians(lng2 - lng1) / 2.0), 2)
    )
  );
$$;

-- Security Definer Search RPC: Never exposes unmatched fields
create or replace function public.search_profiles(
  p_city_lat double precision default null,
  p_city_lng double precision default null,
  p_city_country_code text default null,
  p_age integer default null,
  p_zodiac text default null,
  p_listen_time text default null,
  p_join_year integer default null,
  p_join_month integer default null,
  p_top_genre text default null,
  p_top_artists text[] default '{}',
  p_loose_mode boolean default false
)
returns table (
  id uuid,
  username text,
  score double precision,
  label text,
  matched_fields text[],
  distance_km integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_profile_id uuid;
  v_provided_count integer := 0;
  v_has_city boolean := (p_city_lat is not null and p_city_lng is not null and p_city_country_code is not null);
  v_has_join boolean := (p_join_year is not null and p_join_month is not null);
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select pr.id into v_caller_profile_id
  from public.profiles pr
  where pr.user_id = auth.uid();

  if v_caller_profile_id is null then
    raise exception 'Complete your profile before searching';
  end if;

  if v_has_city then v_provided_count := v_provided_count + 1; end if;
  if p_age is not null then v_provided_count := v_provided_count + 1; end if;
  if p_zodiac is not null then v_provided_count := v_provided_count + 1; end if;
  if p_listen_time is not null then v_provided_count := v_provided_count + 1; end if;
  if v_has_join then v_provided_count := v_provided_count + 1; end if;

  if v_provided_count < 3 or (not v_has_city and not v_has_join) then
    raise exception 'Minimum search criteria not met';
  end if;

  return query
  with candidates as (
    select
      p.id,
      p.username,
      case when v_has_city then round(public.haversine_km(p_city_lat, p_city_lng, p.lat, p.lng))::integer else null end as dist_km,
      -- Earned / Possible calculation
      (
        case when v_has_join then
          case
            when p.join_year = p_join_year and p.join_month = p_join_month then 4.0
            when p_loose_mode and p.join_year = p_join_year then 1.6
            else 0.0
          end
        else 0.0 end
        +
        case when v_has_city then
          case
            when public.haversine_km(p_city_lat, p_city_lng, p.lat, p.lng) <= 25.0 then 4.0
            when public.haversine_km(p_city_lat, p_city_lng, p.lat, p.lng) <= 100.0 then 2.0
            when lower(p.country_code) = lower(p_city_country_code) then 1.0
            else 0.0
          end
        else 0.0 end
        +
        case when p_age is not null then
          case
            when p.age = p_age then 2.0
            when abs(p.age - p_age) = 1 then 1.0
            else 0.0
          end
        else 0.0 end
        +
        case when p_zodiac is not null and lower(p.zodiac) = lower(p_zodiac) then 1.0 else 0.0 end
        +
        case when p_listen_time is not null and lower(p.listen_time) = lower(p_listen_time) then 1.0 else 0.0 end
        +
        case when p_top_genre is not null and p.top_genre is not null and lower(p.top_genre) = lower(p_top_genre) then 2.0 else 0.0 end
        +
        coalesce((
          select least(2.0, count(*) * 0.5)
          from unnest(p.top_artists) a
          where lower(a) = any(select lower(x) from unnest(p_top_artists) x)
        ), 0.0)
      ) as earned,
      (
        (case when v_has_join then 4.0 else 0.0 end)
        + (case when v_has_city then 4.0 else 0.0 end)
        + (case when p_age is not null then 2.0 else 0.0 end)
        + (case when p_zodiac is not null then 1.0 else 0.0 end)
        + (case when p_listen_time is not null then 1.0 else 0.0 end)
        + (case when p_top_genre is not null and p.top_genre is not null and lower(p.top_genre) = lower(p_top_genre) then 2.0 else 0.0 end)
        + coalesce((
          select case when count(*) > 0 then least(2.0, count(*) * 0.5) else 0.0 end
          from unnest(p.top_artists) a
          where lower(a) = any(select lower(x) from unnest(p_top_artists) x)
        ), 0.0)
      ) as possible,
      array_remove(array[
        case when v_has_city and (
          public.haversine_km(p_city_lat, p_city_lng, p.lat, p.lng) <= 100.0
          or lower(p.country_code) = lower(p_city_country_code)
        ) then 'city' else null end,
        case when p_age is not null and abs(p.age - p_age) <= 1 then 'age' else null end,
        case when p_zodiac is not null and lower(p.zodiac) = lower(p_zodiac) then 'zodiac' else null end,
        case when p_listen_time is not null and lower(p.listen_time) = lower(p_listen_time) then 'listen_time' else null end,
        case when v_has_join and p.join_year = p_join_year and p.join_month = p_join_month then 'join_date' else null end,
        case when p_top_genre is not null and p.top_genre is not null and lower(p.top_genre) = lower(p_top_genre) then 'top_genre' else null end,
        case when exists (
          select 1 from unnest(p.top_artists) a
          where lower(a) = any(select lower(x) from unnest(p_top_artists) x)
        ) then 'top_artists' else null end
      ], null) as matched
    from public.profiles p
    where p.searchable = true
      and p.wrapped_year = 2026
      and p.id <> v_caller_profile_id
      and not exists (
        select 1 from public.connections b
        where b.status = 'blocked'
          and (
            (b.requester_id = v_caller_profile_id and b.target_id = p.id)
            or (b.requester_id = p.id and b.target_id = v_caller_profile_id)
          )
      )
      -- Strict filters when loose mode is off
      and (p_loose_mode or not v_has_join or (p.join_year = p_join_year and p.join_month = p_join_month))
      and (p_loose_mode or not v_has_city or lower(p.country_code) = lower(p_city_country_code))
      and (p_loose_mode or p_age is null or abs(p.age - p_age) <= 1)
      and (p_loose_mode or p_zodiac is null or lower(p.zodiac) = lower(p_zodiac))
      and (p_loose_mode or p_listen_time is null or lower(p.listen_time) = lower(p_listen_time))
  )
  select
    c.id,
    c.username,
    round((c.earned / nullif(c.possible, 0))::numeric, 4)::double precision as score,
    case
      when (c.earned / nullif(c.possible, 0)) >= 0.85 and cardinality(c.matched) >= 4 then 'Strong'
      else 'Possible'
    end as label,
    c.matched as matched_fields,
    c.dist_km as distance_km
  from candidates c
  where c.possible > 0
    and (c.earned / c.possible) >= 0.6
  order by score desc, cardinality(c.matched) desc
  limit 20;
end;
$$;

-- Public aggregate stats (zero PII)
create or replace function public.get_public_stats()
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'total_profiles', (select count(*) from public.profiles where searchable = true),
    'total_countries', (select count(distinct country_code) from public.profiles where searchable = true),
    'total_connections', (select count(*) from public.connections where status = 'accepted')
  );
$$;

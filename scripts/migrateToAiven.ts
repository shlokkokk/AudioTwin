/**
 * Creates AudioTwin schema + functions on Aiven Postgres and copies all live data
 * from Supabase + cities1000.txt. Safe & idempotent (ON CONFLICT DO NOTHING).
 *
 * Usage: npx tsx scripts/migrateToAiven.ts
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { Pool } from "pg";
import { createClient } from "@supabase/supabase-js";

if (fs.existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}

const DATABASE_URL = process.env.DATABASE_URL?.trim();
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

if (!DATABASE_URL || !SUPABASE_URL || !SERVICE_KEY) {
  console.error("Missing DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL, or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const cleanUrl = DATABASE_URL.replace(/([?&])sslmode=[^&]+&?/i, "$1").replace(/[?&]$/, "");

const pool = new Pool({
  connectionString: cleanUrl,
  ssl: { rejectUnauthorized: false },
  max: 4,
});

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const SCHEMA_SQL = `
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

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
create index if not exists idx_cities_country_pop
  on public.cities (country_code, population desc);

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null,
  username text unique not null check (char_length(username) between 3 and 20),
  wrapped_year integer not null default 2026,
  age integer not null check (age between 18 and 99),
  zodiac text not null,
  listen_time text,
  join_year integer check (join_year between 2006 and 2026),
  join_month integer check (join_month between 1 and 12),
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

create table if not exists public.contacts (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  type text not null check (type in ('instagram', 'discord', 'telegram', 'x', 'email')),
  value text not null check (char_length(value) between 1 and 80),
  updated_at timestamptz not null default now()
);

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

create table if not exists public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  criteria jsonb not null,
  notify_email boolean not null default true,
  last_notified_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reported_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('fake_profile', 'harassment', 'underage', 'spam', 'other')),
  details text not null default '' check (char_length(details) <= 500),
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  created_at timestamptz not null default now()
);

create table if not exists public.search_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  result_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_search_log_user_time
  on public.search_log (user_id, created_at desc);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_push_subscriptions_user_id
  on public.push_subscriptions (user_id);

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

create or replace function public.search_profiles(
  p_caller_user_id uuid,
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
  profile_id uuid,
  username text,
  score double precision,
  label text,
  matched_fields text[],
  distance_km integer
)
language plpgsql
set search_path = public
as $$
declare
  v_caller_profile_id uuid;
  v_provided_count integer := 0;
  v_has_city boolean := (p_city_lat is not null and p_city_lng is not null and p_city_country_code is not null);
  v_has_join boolean := (p_join_year is not null and p_join_month is not null);
begin
  if p_caller_user_id is null then
    raise exception 'Authentication required';
  end if;

  select pr.id into v_caller_profile_id
  from public.profiles pr
  where pr.user_id = p_caller_user_id;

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
      (
        case when v_has_join and p.join_year is not null and p.join_month is not null then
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
        case when p_listen_time is not null and p.listen_time is not null and lower(p.listen_time) = lower(p_listen_time) then 1.0 else 0.0 end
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
        (case when v_has_join and p.join_year is not null and p.join_month is not null then 4.0 else 0.0 end)
        + (case when v_has_city then 4.0 else 0.0 end)
        + (case when p_age is not null then 2.0 else 0.0 end)
        + (case when p_zodiac is not null then 1.0 else 0.0 end)
        + (case when p_listen_time is not null and p.listen_time is not null then 1.0 else 0.0 end)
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
        case when p_listen_time is not null and p.listen_time is not null and lower(p.listen_time) = lower(p_listen_time) then 'listen_time' else null end,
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
      and (p_loose_mode or not v_has_join or p.join_year is null or p.join_month is null or (p.join_year = p_join_year and p.join_month = p_join_month))
      and (p_loose_mode or not v_has_city or lower(p.country_code) = lower(p_city_country_code))
      and (p_loose_mode or p_age is null or abs(p.age - p_age) <= 1)
      and (p_loose_mode or p_zodiac is null or lower(p.zodiac) = lower(p_zodiac))
      and (p_loose_mode or p_listen_time is null or p.listen_time is null or lower(p.listen_time) = lower(p_listen_time))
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

create or replace function public.get_public_stats()
returns jsonb
language sql
set search_path = public
as $$
  select jsonb_build_object(
    'total_profiles', (select count(*) from public.profiles where searchable = true),
    'total_countries', (select count(distinct country_code) from public.profiles where searchable = true),
    'total_connections', (select count(*) from public.connections where status = 'accepted')
  );
$$;
`;

async function fetchAllFromSupabase<T extends Record<string, unknown>>(table: string): Promise<T[]> {
  const all: T[] = [];
  const pageSize = 1000;
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .range(from, from + pageSize - 1);
    if (error) throw new Error(`Supabase fetch ${table} failed: ${error.message}`);
    const rows = (data ?? []) as T[];
    all.push(...rows);
    if (rows.length < pageSize) break;
    from += pageSize;
  }
  return all;
}

async function importCitiesIfNeeded() {
  const { rows: countRows } = await pool.query<{ count: string }>("select count(*) from public.cities");
  const existing = Number(countRows[0]?.count ?? 0);
  if (existing >= 170000) {
    console.log(`Cities already populated (${existing} rows), skipping.`);
    return;
  }

  const filePath = path.resolve(process.cwd(), "supabase/seed/cities1000.txt");
  const rl = readline.createInterface({
    input: fs.createReadStream(filePath, { encoding: "utf8" }),
    crlfDelay: Infinity,
  });

  let batch: Array<[number, string, string, string | null, number, number, number]> = [];
  let total = 0;

  const flush = async () => {
    if (batch.length === 0) return;
    const values: unknown[] = [];
    const placeholders: string[] = [];
    batch.forEach((r, idx) => {
      const base = idx * 7;
      placeholders.push(
        `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7})`
      );
      values.push(...r);
    });
    await pool.query(
      `insert into public.cities (geoname_id, name, country_code, admin1, lat, lng, population)
       values ${placeholders.join(",")}
       on conflict (geoname_id) do nothing`,
      values
    );
    total += batch.length;
    batch = [];
    if (total % 25000 === 0) console.log(`Imported ${total} cities...`);
  };

  for await (const line of rl) {
    if (!line.trim()) continue;
    const cols = line.split("\t");
    if (cols.length < 15) continue;
    const id = Number(cols[0]);
    const name = cols[1]?.trim();
    const lat = Number(cols[4]);
    const lng = Number(cols[5]);
    const cc = cols[8]?.trim().toUpperCase();
    const admin1 = cols[10]?.trim() || null;
    const pop = Number(cols[14]) || 0;
    if (!id || !name || !cc || Number.isNaN(lat) || Number.isNaN(lng)) continue;

    batch.push([id, name, cc, admin1, lat, lng, pop]);
    if (batch.length >= 2500) await flush();
  }
  await flush();
  console.log(`Cities import complete (${total} rows processed).`);
}

async function copyTable(
  table: string,
  columns: string[],
  conflictTarget: string
) {
  const rows = await fetchAllFromSupabase(table);
  console.log(`Fetched ${rows.length} rows from Supabase ${table}`);
  if (rows.length === 0) return;

  const chunkSize = 200;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const values: unknown[] = [];
    const placeholders: string[] = [];

    chunk.forEach((row, rIdx) => {
      const base = rIdx * columns.length;
      const rowPlaceholders = columns.map((_, cIdx) => `$${base + cIdx + 1}`);
      placeholders.push(`(${rowPlaceholders.join(",")})`);
      for (const col of columns) {
        const val = row[col];
        values.push(col === "criteria" && val !== null ? JSON.stringify(val) : val ?? null);
      }
    });

    await pool.query(
      `insert into public.${table} (${columns.join(",")})
       values ${placeholders.join(",")}
       on conflict (${conflictTarget}) do nothing`,
      values
    );
  }
}

async function main() {
  console.log("Applying schema on Aiven Postgres...");
  await pool.query(SCHEMA_SQL);
  console.log("Schema applied.");

  await importCitiesIfNeeded();

  await copyTable(
    "profiles",
    [
      "id",
      "user_id",
      "username",
      "wrapped_year",
      "age",
      "zodiac",
      "listen_time",
      "join_year",
      "join_month",
      "city_id",
      "lat",
      "lng",
      "country_code",
      "top_genre",
      "top_artists",
      "searchable",
      "age_confirmed_at",
      "created_at",
      "updated_at",
    ],
    "id"
  );

  await copyTable("contacts", ["profile_id", "type", "value", "updated_at"], "profile_id");
  await copyTable(
    "connections",
    [
      "id",
      "requester_id",
      "target_id",
      "message",
      "shared_artists_count",
      "gifted_song",
      "status",
      "created_at",
      "responded_at",
    ],
    "id"
  );
  await copyTable(
    "saved_searches",
    ["id", "profile_id", "criteria", "notify_email", "last_notified_at", "created_at"],
    "id"
  );
  await copyTable(
    "reports",
    ["id", "reporter_id", "reported_id", "reason", "details", "status", "created_at"],
    "id"
  );
  await copyTable("search_log", ["id", "user_id", "result_count", "created_at"], "id");
  await copyTable(
    "push_subscriptions",
    ["id", "user_id", "endpoint", "p256dh", "auth", "created_at", "updated_at"],
    "endpoint"
  );

  const summary = await pool.query(`
    select
      (select count(*) from public.cities) as cities,
      (select count(*) from public.profiles) as profiles,
      (select count(*) from public.contacts) as contacts,
      (select count(*) from public.connections) as connections,
      (select count(*) from public.saved_searches) as saved_searches,
      (select count(*) from public.push_subscriptions) as push_subscriptions
  `);
  console.log("Aiven migration summary:", summary.rows[0]);
  await pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await pool.end().catch(() => {});
  process.exit(1);
});

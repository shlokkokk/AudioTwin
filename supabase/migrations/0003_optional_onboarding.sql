-- Allow users to skip join_year, join_month, or listen_time if they don't know their own
alter table public.profiles
  alter column join_year drop not null,
  alter column join_month drop not null,
  alter column listen_time drop not null;

-- Update search_profiles so candidates who left join_date or listen_time NULL
-- are NOT eliminated in strict mode (they are scored on the fields they provided)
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
      -- Strict filters when loose mode is off (NULL on candidate is NOT eliminated)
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

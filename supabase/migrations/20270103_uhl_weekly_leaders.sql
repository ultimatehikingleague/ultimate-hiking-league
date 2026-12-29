-- Match the four title rankings on the next regular weekly snapshot.
create or replace function uhl_weekly_rankings_private.refresh(observed_at timestamptz default clock_timestamp(), initialize boolean default false)
returns boolean language plpgsql set search_path = '' as $$
declare
  berlin_time timestamp := observed_at at time zone 'Europe/Berlin';
  week_date date := date_trunc('week', berlin_time)::date;
  ranking_year integer := extract(year from berlin_time);
  season_divisions boolean := ranking_year >= 2027;
begin
  -- With the scheduler in GMT, one of the two Sunday UTC slots is Monday
  -- midnight in Berlin; the other is a no-op, including after a DST change.
  if not initialize and (extract(isodow from berlin_time) <> 1
     or extract(hour from berlin_time) <> 0) then
    return false;
  end if;
  perform pg_advisory_xact_lock(476203, 2);
  if exists (select 1 from uhl_weekly_rankings_private.reference r where r.starts_on >= week_date) then
    return false;
  end if;

  delete from uhl_weekly_rankings_private.positions;
  insert into uhl_weekly_rankings_private.positions(hiker_id, all_time, division, division_rank, skyscraper)
  with eligible as materialized (
    select h.id, h.division::text as division, coalesce(h.total_km, 0)::float8 as lifetime,
      (case when season_divisions then coalesce(s.season_km, 0) else coalesce(h.total_km, 0) end)::float8 as division_km,
      coalesce(s.season_elevation_gain, 0)::float8 as elevation
    from public.hikers h left join public.hiker_season_stats s
      on s.hiker_id = h.id and s.season_year = ranking_year
    where h.profile_status = 'active'
  ),
  lifetime_ranks as (
    select id, row_number() over (order by lifetime desc, id)::integer as rank
    from eligible where lifetime > 0
  ),
  division_ranks as (
    select id, case when division_km>0 and division_km=max(division_km) over(partition by division) then 1 else row_number() over (partition by division order by division_km desc, id)::integer end as rank
    from eligible where division in ('platinum','gold','silver') and (season_divisions or division_km > 0)
  ),
  altitude_ranks as (
    select id, case when elevation=max(elevation) over() then 1 else row_number() over (order by elevation desc, id)::integer end as rank
    from eligible where elevation >= 1500
  )
  select e.id, l.rank, e.division, d.rank, a.rank from eligible e
  left join lifetime_ranks l using(id) left join division_ranks d using(id) left join altitude_ranks a using(id)
  where l.rank is not null or d.rank is not null or a.rank is not null;

  insert into uhl_weekly_rankings_private.reference(singleton, starts_on, season_year, initialized_at)
    values (true, week_date, ranking_year, case when initialize then observed_at end)
    on conflict (singleton) do update set starts_on = excluded.starts_on,
      season_year = excluded.season_year, initialized_at = excluded.initialized_at;
  return true;
end $$;

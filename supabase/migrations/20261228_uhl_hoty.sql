-- HOTY v1. Keep this ruleset for its seasons when adding later versions.
create schema if not exists uhl_hoty;
revoke all on schema uhl_hoty from public, anon, authenticated;

create function uhl_hoty.curve(x numeric, knots numeric[], points numeric[])
returns numeric language sql immutable strict parallel safe set search_path='' as $$
  select case when x <= knots[1] then points[1]
    when x >= knots[cardinality(knots)] then points[cardinality(points)]
    else (select points[i] + (x-knots[i])*(points[i+1]-points[i])/(knots[i+1]-knots[i])
          from generate_subscripts(knots,1) i where x >= knots[i] and x < knots[i+1]) end
$$;

-- One immutable source for the public tables, simulator and actual results.
create function public.uhl_hoty_rules()
returns jsonb language sql immutable set search_path='' as $$
 select '[
 [[0,10,20,30,40,50,60,75,100,120,150],[0,10,20,25,30,35,38,42,46,48,50]],
 [[0,3,3.5,4,4.5,5,5.5,6,6.5,7],[0,5,8,11,14,17,20,22,24,25]],
 [[0,250,500,750,1000,1500,2000,2500,3000],[0,5,9,12,15,19,22,24,25]]
 ]'::jsonb
$$;

create function uhl_hoty.points(km numeric, pace numeric, gain numeric)
returns table(a numeric,b numeric,c numeric,total numeric)
language sql immutable strict set search_path='' as $$
 with components as (
  select array_agg(uhl_hoty.curve((array[km,pace,gain])[i],
    array(select jsonb_array_elements_text(t->0)::numeric),
    array(select jsonb_array_elements_text(t->1)::numeric)) order by i) p
  from jsonb_array_elements(public.uhl_hoty_rules()) with ordinality as curves(t,i)
 )
 select p[1],p[2],p[3],round(p[1]+p[2]+p[3],2) from components
$$;

create function public.uhl_hoty_calculate(km numeric,gain numeric,pace numeric default null,
  actual numeric default null,minutes integer default null)
returns jsonb language sql immutable security definer set search_path='' as $$
 select jsonb_build_object('parts',array[a,b,c],'points',total,'annual',total*12,'speed',v)
 from (select case when pace is null then actual*3600/nullif(minutes::numeric*60,0) else pace end v) speed
 cross join lateral uhl_hoty.points(km,v,gain)
 where km>=0 and gain>=0 and v>=0 and greatest(km,gain,v)<'Infinity'::numeric
   and ((pace is not null and actual is null and minutes is null)
         or (pace is null and actual>=0 and minutes>0))
$$;

grant execute on function public.uhl_hoty_rules(),public.uhl_hoty_calculate(numeric,numeric,numeric,numeric,integer) to anon,authenticated;

create view uhl_hoty.season_input as select * from public.records;

-- Reduce by edition before selecting twelve. Never use a display name to break a sporting tie.
create function uhl_hoty.results_v1(y integer)
returns table (hiker bigint, edition bigint, record_id bigint, day date, distance numeric,
               speed numeric, ascent numeric, score numeric, slot bigint)
language sql stable set search_path='' as $$
  with inputs as (
    select r.hiker_id, r.event_master_id, r.id, r.activity_date,
           d.distance_km::numeric km, r.distance_km::numeric actual, r.elevation_gain::numeric gain,
           elapsed.seconds
    from uhl_hoty.season_input r
    join public.events_master m on m.id=r.event_master_id
    join public.event_distances d on d.id=r.event_distance_id and d.event_id=m.id
    cross join lateral (
      select regexp_match(btrim(r.time_text),'^([0-9]{1,6}):([0-5]?[0-9])(?::([0-5]?[0-9]))?$') parts
    ) parsed
    cross join lateral (
      select parts[1]::numeric*3600 + parts[2]::numeric*60 + coalesce(parts[3]::numeric,0) seconds
    ) elapsed
    where r.activity_date >= make_date(y,1,1) and r.activity_date < make_date(y+1,1,1)
      and r.activity_date <= (now() at time zone 'Europe/Berlin')::date
      and r.verified is true and r.record_status in ('verified_admin_submission','verified_elapsed')
      and r.is_public is not false and coalesce(r.record_type::text,'') in ('','official_event')
      and lower(btrim(coalesce(r.record_source,''))) not in ('private','privat')
      and d.distance_km>0 and d.distance_km::numeric<'Infinity'::numeric
      and r.distance_km>0 and r.distance_km::numeric<'Infinity'::numeric
      and r.elevation_gain>=0 and r.elevation_gain::numeric<'Infinity'::numeric
      and elapsed.seconds>0
  ), components as (
    select hiker_id,event_master_id,id,activity_date,points.*
    from inputs cross join lateral uhl_hoty.points(km,actual*3600/nullif(seconds,0),gain) points
  ), best as (
    select distinct on (hiker_id,event_master_id) *
    from components order by hiker_id,event_master_id,total desc,id
  )
  select hiker_id::bigint,event_master_id::bigint,id::bigint,activity_date::date,a,b,c,total,
         row_number() over(partition by hiker_id order by total desc,activity_date,id)
  from best
$$;
revoke all on all functions in schema uhl_hoty from public, anon, authenticated;

-- One consistent read, including the profile breakdown. No caller-supplied scores or cutoff date.
create function public.uhl_hoty(p_year integer, p_hiker bigint default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if p_year is null or p_year < 2027 or p_year > extract(year from now() at time zone 'Europe/Berlin') then
    return '[]'::jsonb;
  end if;
  return (
    with selected as materialized (
      select * from uhl_hoty.results_v1(p_year) where slot<=12
    ), totals as (
      select hiker,sum(score) points,count(*) entries from selected group by hiker
    ), ranked as (
      select t.*,h.display_name,h.country,rank() over(order by t.points desc) position
      from totals t join public.hikers h on h.id=t.hiker
      join auth.users u on u.id=h.claimed_by_user_id
      where h.profile_status='active' and h.claimed_profile is true and u.deleted_at is null
        and (u.banned_until is null or u.banned_until<=now())
        and not exists (select 1 from public.user_bans b
          where b.email_hash=encode(sha256(convert_to(lower(btrim(u.email)),'UTF8')),'hex'))
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',hiker,'name',display_name,'country',country,'rank',position,'points',points,'count',entries,
      'events',case when p_hiker is not null then (
        select jsonb_agg(jsonb_build_object('id',s.edition,'title',m.title,'date',s.day,
          'distance',s.distance,'speed',s.speed,'ascent',s.ascent,'points',s.score) order by s.slot)
        from selected s join public.events_master m on m.id=s.edition where s.hiker=r.hiker
      ) end
    ) order by position,lower(display_name),hiker),'[]'::jsonb)
    from ranked r where p_hiker is null or hiker=p_hiker
  );
end $$;
revoke all on function public.uhl_hoty(integer,bigint) from public;
grant execute on function public.uhl_hoty(integer,bigint) to anon,authenticated;

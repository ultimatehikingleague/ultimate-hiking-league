-- H5. Calendar boundaries in Berlin time. Preserve the H1 scoring and correction paths.
begin;
set local lock_timeout='4s';

-- Capture changes from the submission cutoff until the actual snapshot, including delays.
create or replace function uhl_hoty.review_year() returns integer language sql stable set search_path='' as $$
 select y from (select coalesce(max(season),2025)+1 y from uhl_hoty.closed) q
 where statement_timestamp()>=make_timestamptz(y,12,31,23,0,0,'Europe/Berlin')
$$;

-- Season 2026 includes earlier kilometres. Corrections can move a record into or out of a year.
create function uhl_hoty.pending_review(y integer) returns boolean language sql stable set search_path='' as $$
 with bounds as (
   select case when y=2026 then '-infinity'::date else make_date(y,1,1) end lo,
     make_date(y+1,1,1) hi, make_timestamptz(y,12,31,23,0,0,'Europe/Berlin') deadline
 )
 select exists (
    select from public.record_submissions s cross join bounds b
    left join public.events_master e on e.id=s.event_master_id
    where s.status='pending' and s.created_at<b.deadline
      and (coalesce(s.activity_date,e.event_date::date) is null
       or coalesce(s.activity_date,e.event_date::date)>=b.lo and coalesce(s.activity_date,e.event_date::date)<b.hi)
 ) or exists (
    select from public.record_corrections c join public.records r on r.id=c.record_id
    left join uhl_hoty.receipts t on t.record_id=r.id cross join bounds b
    where c.status='pending' and c.created_at<b.deadline and coalesce(t.received,r.created_at)<b.deadline
      and ((r.activity_date>=b.lo and r.activity_date<b.hi) or (c.activity_date>=b.lo and c.activity_date<b.hi))
 )
$$;
revoke all on function uhl_hoty.pending_review(integer) from public,anon,authenticated;

create or replace function uhl_hoty.close_due() returns void language plpgsql security definer set search_path='' as $$
declare yr int; last_year int:=extract(year from (statement_timestamp() at time zone 'Europe/Berlin') - interval '18 hours')::int-1;
begin
 if last_year<2026 or exists(select from uhl_hoty.closed where season=last_year) then return; end if;
 perform pg_advisory_xact_lock(72027,1);
 for yr in select generate_series(coalesce(max(season),2025)+1,last_year) from uhl_hoty.closed loop
   -- Never skip an open year. The archive is sequential.
   if uhl_hoty.pending_review(yr) then return; end if;
   insert into uhl_hoty.closed
   with details as materialized (
     select s.hiker,jsonb_agg(jsonb_build_object('record',s.record_id,'id',s.edition,'title',m.title,'date',s.day,
       'distance',s.distance,'speed',s.speed,'ascent',s.ascent,'points',s.score) order by s.slot) events
     from uhl_hoty.results_v1(yr) s join public.events_master m on m.id=s.edition
     where yr>=2027 and s.slot<=12 group by s.hiker
   )
   select yr,make_timestamptz(yr+1,1,1,18,0,0,'Europe/Berlin'),statement_timestamp(),
     coalesce(jsonb_agg((item-'name'-'country') || jsonb_build_object('events',d.events)
       order by ord),'[]'::jsonb)
   from jsonb_array_elements(uhl_hoty.live(yr,null)) with ordinality as x(item,ord)
   join details d on d.hiker=(item->>'id')::bigint
   on conflict do nothing;
   if found then
     insert into uhl_hoty.annual
     select yr,hiker_id,round(sum(distance_km)::numeric,2),round(sum(coalesce(elevation_gain,0))::numeric,0),count(*)
     from uhl_hoty.season_input where verified and activity_date>=make_date(yr,1,1)
       and activity_date<make_date(yr+1,1,1) group by hiker_id;
     insert into uhl_hoty.annual_positions(season,hiker_id,distance_rank,division,division_rank,ascent_rank,inaugural_km)
     with inaugural as (
       select r.hiker_id,sum(r.distance_km) km
       from uhl_hoty.season_input r left join uhl_hoty.receipts t on t.record_id=r.id
       where yr=2026 and r.verified and r.activity_date<date '2027-01-01'
         and coalesce(t.received,r.created_at)<make_timestamptz(2026,12,31,23,0,0,'Europe/Berlin')
       group by r.hiker_id
     ), eligible as (
       select h.id,case when d.hiker_id is null then h.division::text else d.division end division,
         coalesce(a.km,0) km,coalesce(a.gain,0) gain,
         case when yr=2026 then coalesce(i.km,0) else coalesce(a.km,0) end division_km
       from public.hikers h left join uhl_hoty.annual a on a.hiker_id=h.id and a.season=yr
       left join uhl_hoty.review_divisions d on d.season=yr and d.hiker_id=h.id
       left join inaugural i on i.hiker_id=h.id
       where h.profile_status='active'
     )
     select yr,id,
       case when km>0 then row_number() over(order by km desc,id) end,
       division,case when division in ('platinum','gold','silver') and (yr>=2027 or division_km>0)
         then case when division_km>0 and division_km=max(division_km) over(partition by division)
           then 1 else row_number() over(partition by division order by division_km desc,id) end end,
       case when gain>=1500 then case when gain=max(gain) over() then 1 else row_number() over(order by gain desc,id) end end,
       case when yr=2026 then division_km end
     from eligible where km>0 or gain>=1500 or
       ((yr>=2027 or division_km>0) and division in ('platinum','gold','silver'));
     delete from uhl_hoty.review_divisions where season=yr;
   end if;
 end loop;
end $$;

-- Retry immediately on a decision. The hourly safety net also covers concurrent decisions and downtime.
create trigger uhl_submission_close after update of status or delete on public.record_submissions
 for each statement execute function uhl_hoty.guard();
create trigger uhl_correction_close after update of status or delete on public.record_corrections
 for each statement execute function uhl_hoty.guard();

-- Only the finalized flag, no review data or internal counts.
create function public.uhl_season_closed(p_year integer) returns boolean
 language sql stable security definer set search_path='' as $$
 select exists(select from uhl_hoty.closed where season=p_year)
$$;
revoke all on function public.uhl_season_closed(integer) from public;
grant execute on function public.uhl_season_closed(integer) to anon,authenticated;

-- Scheduler
do $job$
declare j bigint;
begin
 if current_setting('cron.timezone') not in ('GMT','UTC','Etc/UTC','Etc/GMT') then raise exception 'Unexpected scheduler timezone'; end if;
 select jobid into strict j from cron.job where jobname='uhl-annual-close' and active
 and schedule='0 23 7 1 *' and command='select uhl_hoty.close_due();';
 perform cron.alter_job(j, schedule := '0 * * * *');
end $job$;
commit;

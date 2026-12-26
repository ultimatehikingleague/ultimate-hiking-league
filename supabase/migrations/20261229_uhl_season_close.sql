-- Only server receipt times participate. No changes to records' distance,
-- personal totals, verification status or All Time aggregation.
-- This transient reference is consumed by the BEFORE trigger. Do not expose
-- the submission identifier on public records.
alter table public.records add column season_submission_id bigint;
create table uhl_hoty.receipts(
  record_id bigint primary key references public.records(id) on delete cascade deferrable initially deferred,
  received timestamptz not null, submission_id bigint unique
);
create function uhl_hoty.stamp_submission() returns trigger language plpgsql set search_path='' as $$
begin
  new.created_at:=case when tg_op='INSERT' then statement_timestamp() else old.created_at end;
  return new;
end $$;
create trigger uhl_stamp_submission before insert or update of created_at on public.record_submissions
for each row execute function uhl_hoty.stamp_submission();

create function uhl_hoty.receipt() returns trigger language plpgsql security definer set search_path='' as $$
declare stamp timestamptz:=statement_timestamp();
begin
  if tg_op='INSERT' then
    if new.season_submission_id is not null then
      select s.created_at into strict stamp from public.record_submissions s
      where s.id=new.season_submission_id and s.hiker_id=new.hiker_id and s.status='pending'
        and exists(select from public.admin_users a where a.user_id=auth.uid());
    end if;
    insert into uhl_hoty.receipts values(new.id,stamp,new.season_submission_id);
  end if;
  new.season_submission_id:=null;
  return new;
end $$;
create trigger uhl_season_receipt before insert or update of season_submission_id on public.records
for each row execute function uhl_hoty.receipt();

-- Existing approved event submissions already carry the verified provenance link.
insert into uhl_hoty.receipts
select r.id,coalesce(s.created_at,r.created_at),s.id from public.records r
left join uhl_reviews_private.self_submitted_records l on l.record_id=r.id
left join public.record_submissions s on s.id=l.submission_id
where r.activity_date>=date '2026-01-01';

-- Follow the existing guarded Garmin function patch pattern. Abort on schema drift.
do $patch$
declare src text; patched text;
begin
 src:=pg_get_functiondef('public.approve_garmin_event_submission(bigint,bigint,bigint,numeric,text)'::regprocedure);
 patched:=replace(src,'insert into public.records (','insert into public.records (season_submission_id,');
 if src=patched then raise exception 'Unexpected Garmin insert'; end if;
 src:=replace(patched,'submission.hiker_id, p_event_master_id, p_event_distance_id, true, submission.distance_km',
 'submission.id, submission.hiker_id, p_event_master_id, p_event_distance_id, true, submission.distance_km');
 if src=patched then raise exception 'Unexpected Garmin values'; end if;
 execute src;
end $patch$;

create or replace view uhl_hoty.season_input as
select r.* from public.records r left join uhl_hoty.receipts t on t.record_id=r.id
where r.activity_date<date '2026-01-01' or coalesce(t.received,r.created_at)<make_timestamptz(extract(year from r.activity_date)::int,12,31,23,0,0,'Europe/Berlin');

-- Private immutable per-year cut. No names, contact details or complete activities.
create table uhl_hoty.closed(
 season integer primary key check(season>=2026),
 cutoff timestamptz not null, captured_at timestamptz not null, standings jsonb not null
);
-- Retain the cutoff division and rank numbers, even when a later personal
-- record changes a hiker's current division. No 2026 HOTY rows are generated.
create table uhl_hoty.annual_positions(
 season integer references uhl_hoty.closed(season),hiker_id bigint,
 distance_rank bigint,division text,division_rank bigint,ascent_rank bigint,
 primary key(season,hiker_id)
);
create table uhl_hoty.annual(
 season integer references uhl_hoty.closed(season), hiker_id bigint, km numeric, gain numeric,
 n bigint, primary key(season,hiker_id)
);
alter function public.uhl_hoty(integer,bigint) set schema uhl_hoty;
alter function uhl_hoty.uhl_hoty(integer,bigint) rename to live;
create function uhl_hoty.close_due() returns void language plpgsql security definer set search_path='' as $$
declare yr int; last_year int:=extract(year from (statement_timestamp() at time zone 'Europe/Berlin') - interval '7 days')::int-1;
begin
 if last_year<2026 or exists(select from uhl_hoty.closed where season=last_year) then return; end if;
 perform pg_advisory_xact_lock(72027,1);
 for yr in select generate_series(coalesce(max(season),2025)+1,last_year) from uhl_hoty.closed loop
   insert into uhl_hoty.closed
   with details as materialized (
     select s.hiker,jsonb_agg(jsonb_build_object('record',s.record_id,'id',s.edition,'title',m.title,'date',s.day,
       'distance',s.distance,'speed',s.speed,'ascent',s.ascent,'points',s.score) order by s.slot) events
     from uhl_hoty.results_v1(yr) s join public.events_master m on m.id=s.edition
     where yr>=2027 and s.slot<=12 group by s.hiker
   )
   select yr,make_timestamptz(yr+1,1,8,0,0,0,'Europe/Berlin'),statement_timestamp(),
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
     insert into uhl_hoty.annual_positions
     with eligible as (
       select h.id,h.division::text division,coalesce(a.km,0) km,coalesce(a.gain,0) gain
       from public.hikers h left join uhl_hoty.annual a on a.hiker_id=h.id and a.season=yr
       where h.profile_status='active'
     )
     select yr,id,
       case when km>0 then row_number() over(order by km desc,id) end,
       division,case when yr>=2027 and division in ('platinum','gold','silver')
         then row_number() over(partition by division order by km desc,id) end,
       case when gain>=1500 then row_number() over(order by gain desc,id) end
     from eligible where km>0 or gain>=1500 or (yr>=2027 and division in ('platinum','gold','silver'));
   end if;
 end loop;
end $$;

-- First read or BEFORE the first relevant write after midnight, even with no traffic.
create function uhl_hoty.guard() returns trigger language plpgsql security definer set search_path='' as $$
begin perform uhl_hoty.close_due(); return null; end $$;
do $guard$
declare rel text;
begin
 foreach rel in array array['records','hikers','events_master','event_distances','user_bans'] loop
  execute format('create trigger uhl_season_guard before insert or update or delete on public.%I for each statement execute function uhl_hoty.guard()',rel);
 end loop;
end $guard$;
create trigger uhl_season_guard before update of banned_until,deleted_at,email or delete on auth.users
for each statement execute function uhl_hoty.guard();

-- Retain the original formula and field types.
-- Keep the existing security_invoker setting. Only the aggregate projection
-- is readable through the public view, never receipt IDs or the archive.
create view uhl_hoty.season_totals as
select r.hiker_id,extract(year from activity_date)::integer season_year,
 round(sum(distance_km),2) season_km,round(sum(coalesce(elevation_gain,0)),0) season_elevation_gain,count(*) season_records
from uhl_hoty.season_input r
where verified=true and activity_date>=date '2026-01-01'
 and not exists(select from uhl_hoty.closed c where c.season=extract(year from r.activity_date))
group by r.hiker_id,extract(year from activity_date)
union all select hiker_id,season,km,gain,n from uhl_hoty.annual;

create or replace view public.hiker_season_stats with(security_invoker=true) as
select * from uhl_hoty.season_totals;

create function public.uhl_hoty(p_year integer,p_hiker bigint default null)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare y int:=extract(year from statement_timestamp() at time zone 'Europe/Berlin');
begin
 if p_year is null or p_year<2027 or p_year>y then return '[]'::jsonb; end if;
 perform uhl_hoty.close_due();
 if not exists(select from uhl_hoty.closed where season=p_year) then return uhl_hoty.live(p_year,p_hiker); end if;
 -- Visibility may change. Never rerank or promote the next hiker into a vacated position.
 return (select coalesce(jsonb_agg((case when p_hiker is null then item-'events' else
    jsonb_set(item,'{events}',(select jsonb_agg(ev-'record' order by idx)
      from jsonb_array_elements(item->'events') with ordinality as e(ev,idx))) end)
  || jsonb_build_object('name',h.display_name,'country',h.country) order by ord),'[]'::jsonb)
  from uhl_hoty.closed c cross join lateral jsonb_array_elements(c.standings) with ordinality x(item,ord)
  join public.hikers h on h.id=(item->>'id')::bigint
  join auth.users u on u.id=h.claimed_by_user_id
  where c.season=p_year and (p_hiker is null or h.id=p_hiker)
    and h.profile_status='active' and h.claimed_profile and u.deleted_at is null
    and (u.banned_until is null or u.banned_until<=statement_timestamp())
    and not exists(select from public.user_bans b where b.email_hash=encode(sha256(convert_to(lower(btrim(u.email)),'UTF8')),'hex')));
end $$;
revoke all on all tables in schema uhl_hoty from public,anon,authenticated;
revoke all on all functions in schema uhl_hoty from public,anon,authenticated;
revoke all on function public.uhl_hoty(integer,bigint) from public;
grant execute on function public.uhl_hoty(integer,bigint) to anon,authenticated;
grant select on uhl_hoty.season_totals to anon,authenticated;

-- A one-use authorization is issued only by the database owner after evidence
-- review. The specified administrator must redeem it with their own JWT.
create table uhl_hoty.authorizations(
 id bigint generated always as identity primary key,
 season integer not null references uhl_hoty.closed,
 hiker bigint not null, record_id bigint not null, administrator text not null,
 category text not null check(category in ('fraud','administrative','technical')),
 evidence text not null check(length(btrim(evidence))>0),
 reason text not null check(length(btrim(reason))>0),
 expected jsonb not null, replacement jsonb not null,
 issued_by text not null default session_user, issued_at timestamptz not null default clock_timestamp()
);
create table uhl_hoty.corrections(
 authorization_id bigint primary key references uhl_hoty.authorizations,
 season int not null, hiker bigint not null, record_id bigint not null,
 administrator text not null, reason text not null, evidence text not null, category text not null,
 previous jsonb not null, corrected jsonb not null, applied_at timestamptz not null default clock_timestamp()
);
revoke all on uhl_hoty.authorizations,uhl_hoty.corrections from public,anon,authenticated;
create function uhl_hoty.snapshot(y int) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('hoty',c.standings,
 'annual',(select coalesce(jsonb_agg(to_jsonb(a) order by hiker_id),'[]') from uhl_hoty.annual a where season=y),
 'positions',(select coalesce(jsonb_agg(to_jsonb(a) order by hiker_id),'[]') from uhl_hoty.annual_positions a where season=y))
 from uhl_hoty.closed c where season=y
$$;
revoke all on function uhl_hoty.snapshot(int) from public,anon,authenticated;

create function public.uhl_apply_season_correction(p_authorization bigint)
returns void language plpgsql security definer set search_path='' as $$
declare a uhl_hoty.authorizations%rowtype; prior jsonb; result jsonb; y int;
begin
 select * into strict a from uhl_hoty.authorizations
 where id=p_authorization and administrator=auth.uid()::text
 and exists(select from public.admin_users where user_id=auth.uid()) for update;
 y:=a.season;
 perform 1 from uhl_hoty.closed where season=y for update;
 prior:=uhl_hoty.snapshot(y);
 if prior is distinct from a.expected or prior=a.replacement or
    exists(select from uhl_hoty.corrections where authorization_id=a.id) then
   raise exception 'Stale or consumed authorization';
 end if;
 -- Only the explicitly reviewed archive delta. No reads from mutable results.
 update uhl_hoty.closed set standings=a.replacement->'hoty' where season=y;
 delete from uhl_hoty.annual where season=y;
 insert into uhl_hoty.annual select * from jsonb_populate_recordset(null::uhl_hoty.annual,a.replacement->'annual') where season=y;
 delete from uhl_hoty.annual_positions where season=y;
 insert into uhl_hoty.annual_positions select * from jsonb_populate_recordset(null::uhl_hoty.annual_positions,a.replacement->'positions') where season=y;
 result:=uhl_hoty.snapshot(y);
 if result is distinct from a.replacement or (y<2027 and result->'hoty'<>'[]'::jsonb) then
   raise exception 'Invalid season replacement';
 end if;
 insert into uhl_hoty.corrections(authorization_id,season,hiker,record_id,administrator,reason,evidence,category,previous,corrected)
 values(a.id,y,a.hiker,a.record_id,auth.uid()::text,a.reason,a.evidence,a.category,prior,result);
end $$;
revoke all on function public.uhl_apply_season_correction(bigint) from public,anon;
grant execute on function public.uhl_apply_season_correction(bigint) to authenticated;

-- H1. Deploy before the first receipt cutoff. Never reconstruct a missed
-- division boundary from a later live profile.
begin;
do $preflight$
begin
 if exists(select from uhl_hoty.closed) or
    (statement_timestamp() >= make_timestamptz(2026,12,31,23,0,0,'Europe/Berlin')
     and exists(select from public.hikers)) then
   raise exception 'Historical division boundary requires a reviewed snapshot';
 end if;
 if exists(select from public.records where activity_date >= date '2027-01-01') then
   raise exception 'Review future records before enabling the 2026 division boundary';
 end if;
end $preflight$;

-- Only the inaugural division ranking needs an extra metric. Annual.km
-- remains the rounded season-only total used by all other annual consumers.
alter table uhl_hoty.annual_positions add column inaugural_km numeric,
 add constraint inaugural_metric check (
   case when season=2026 then division_rank is null or (inaugural_km is not null and inaugural_km>0)
        else inaugural_km is null end);
-- A season/hiker has one positions row. Different hikers may share first.
create index uhl_division_winners on uhl_hoty.annual_positions(season,division) where division_rank=1;
create index uhl_ascent_winners on uhl_hoty.annual_positions(season) where ascent_rank=1;

-- Sparse working state only for affected hikers. Copy before the existing
-- live stats triggers can move a hiker. Unchanged profiles need no copy.
create table uhl_hoty.review_divisions(
 season int not null, hiker_id bigint not null, division text,
 primary key(season,hiker_id)
);
create function uhl_hoty.review_year() returns integer language sql stable set search_path='' as $$
 with t as (select statement_timestamp() at time zone 'Europe/Berlin' as ts)
 select extract(year from ts + interval '1 hour')::int-1 from t
 where ts >= date_trunc('year',ts + interval '1 hour') - interval '1 hour'
   and ts < date_trunc('year',ts + interval '1 hour') + interval '7 days'
$$;

-- Protect against prematurely recorded next-year activities, too. The
-- original statement guard still closes due years before any row changes.
create function uhl_hoty.capture_division() returns trigger
language plpgsql security definer set search_path='' as $$
declare y int:=uhl_hoty.review_year();
begin
 if tg_table_name='hikers' then
   if y>=2026 and old.division is distinct from new.division then
     insert into uhl_hoty.review_divisions values(y,old.id,old.division::text)
       on conflict do nothing;
   end if;
 else
   if y is null then
     if tg_op='DELETE' then return old; end if;
     y:=extract(year from statement_timestamp() at time zone 'Europe/Berlin')::int;
     if new.activity_date is null or new.activity_date<make_date(y+1,1,1) then return new; end if;
   end if;
   if y>=2026 then
     insert into uhl_hoty.review_divisions
       select y,id,division::text from public.hikers where id in (new.hiker_id,old.hiker_id)
       on conflict do nothing;
   end if;
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
create trigger uhl_capture_division before update on public.hikers
 for each row execute function uhl_hoty.capture_division();
create trigger uhl_capture_division before insert or update or delete on public.records
 for each row execute function uhl_hoty.capture_division();

-- Same single-step transition as calculate_hiker_division. Never run the
-- live function against the January profile or store copies of activities.
create function uhl_hoty.review_step(d text, recent text[]) returns text
language sql immutable set search_path='' as $$
 select case
   when d='silver' and cardinality(recent)>=3 and recent[1:3] <@ array['gold','platinum'] then 'gold'
   when d='gold' and recent[1:3]=array['platinum','platinum','platinum'] then 'platinum'
   when d='gold' and recent=array['silver','silver','silver','silver','silver'] then 'silver'
   when d='platinum' and cardinality(recent)=5 and recent <@ array['gold','silver'] then 'gold'
   else d end
$$;

create function uhl_hoty.review_record() returns trigger
language plpgsql security definer set search_path='' as $$
declare y int:=uhl_hoty.review_year(); h bigint; stamp timestamptz;
begin
 if y is null then
   y:=extract(year from statement_timestamp() at time zone 'Europe/Berlin')::int;
   if not exists(select from uhl_hoty.review_divisions
                 where season=y and hiker_id in (old.hiker_id,new.hiker_id)) then return null; end if;
 end if;
 if y<2026 then return null; end if;
 select received into stamp from uhl_hoty.receipts where record_id=coalesce(new.id,old.id);
 if coalesce(stamp,new.created_at,old.created_at)>=make_timestamptz(y,12,31,23,0,0,'Europe/Berlin')
   then return null; end if;
 for h in select distinct v.hiker from (values
   (old.hiker_id,old.activity_date,old.verified),
   (new.hiker_id,new.activity_date,new.verified)
 ) v(hiker,day,verified) where v.verified and v.day>=make_date(y,1,1) and v.day<make_date(y+1,1,1)
 loop
   update uhl_hoty.review_divisions d set division=uhl_hoty.review_step(d.division,array(
     select r.division::text from uhl_hoty.season_input r
     where r.hiker_id=h and r.activity_date<make_date(y+1,1,1)
       and r.division is not null and r.verified and r.record_status like 'verified%'
       and r.avg_speed is not null and (r.event_master_id is not null or r.event_id is not null)
     order by r.activity_date desc,r.id desc limit 5
   )) where d.season=y and d.hiker_id=h;
 end loop;
 return null;
end $$;
create trigger uhl_review_record after insert or update or delete on public.records
 for each row execute function uhl_hoty.review_record();

create or replace function uhl_hoty.close_due() returns void language plpgsql security definer set search_path='' as $$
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

-- The persisted result is the award. Existing snapshot(), authorizations
-- and corrections include inaugural_km through to_jsonb(annual_positions).
create view uhl_hoty.year_titles as
 select p.season,p.hiker_id,t.competition,t.winning_value,t.unit,c.cutoff,c.captured_at
 from uhl_hoty.annual_positions p join uhl_hoty.closed c using(season)
 left join uhl_hoty.annual a using(season,hiker_id)
 cross join lateral (values
   (p.division,p.division_rank,coalesce(p.inaugural_km,a.km,0),'km'),
   ('skyscraper',p.ascent_rank,a.gain,'m')
 ) t(competition,position,winning_value,unit)
 where t.position=1 and t.competition in ('silver','gold','platinum','skyscraper')
   and t.winning_value>0 and (t.unit='km' or t.winning_value>=1500);

-- Reject a reviewed replacement that would silently omit or invent a co-winner.
create function uhl_hoty.check_corrected_titles() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists (
   with scores as (
     select p.*,coalesce(p.inaugural_km,a.km,0) km,coalesce(a.gain,0) gain
     from uhl_hoty.annual_positions p left join uhl_hoty.annual a using(season,hiker_id)
     where p.season=new.season
   ), leaders as (
     select *,max(km) over(partition by division) best,max(gain) over() highest from scores
   )
   select from leaders where
     (division in ('silver','gold','platinum') and km>0 and ((km=best) <> coalesce(division_rank=1,false)))
     or ((gain>=1500 and gain=highest) <> coalesce(ascent_rank=1,false))
 ) then raise exception 'Correction must include all and only eligible winners'; end if;
 return new;
end $$;
create trigger uhl_corrected_titles before insert on uhl_hoty.corrections
 for each row execute function uhl_hoty.check_corrected_titles();
revoke all on function uhl_hoty.check_corrected_titles() from public,anon,authenticated;
revoke all on uhl_hoty.review_divisions,uhl_hoty.year_titles from public,anon,authenticated;
revoke all on function uhl_hoty.review_record(),uhl_hoty.review_year(),uhl_hoty.review_step(text,text[]),
 uhl_hoty.capture_division(),uhl_hoty.close_due() from public,anon,authenticated;
commit;

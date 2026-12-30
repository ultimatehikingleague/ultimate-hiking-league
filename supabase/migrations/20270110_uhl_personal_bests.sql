-- Local candidate. No writes, triggers or changes to existing rankings.
create function public.uhl_personal_bests(person bigint, metric int default null)
returns jsonb language sql stable security definer set search_path='' as $$
with clock as (select extract(year from statement_timestamp() at time zone 'Europe/Berlin')::int y),
participants as materialized (
 select id,display_name,profile_image,country,division,hide_private_records,claimed_by_user_id from public.hikers p
 where profile_status='active' and claimed_profile and exists(select from auth.users u where u.id=p.claimed_by_user_id and u.deleted_at is null)
), eligible as (
   select r.id,r.activity_date as day,extract(year from r.activity_date)::int yr,
     (r.event_master_id is not null or (p.hide_private_records is not true and r.is_public is not false) or p.claimed_by_user_id=auth.uid()) visible,
     coalesce(t.received,r.created_at)<make_timestamptz(extract(year from r.activity_date)::int,12,31,23,0,0,'Europe/Berlin') timely,r.hiker_id h,r.distance_km::numeric km,
     case when r.elevation_gain>=0 and r.elevation_gain::numeric<'Infinity'::numeric then r.elevation_gain::numeric end gain,
     e.id edition, coalesce(t.submission_id,link.submission_id) submission_id,
     coalesce(nullif(lower(trim(r.record_type::text)),''),case when r.event_master_id is not null or r.event_id is not null
       then 'official_event' else 'private' end) kind,
     regexp_match(trim(r.time_text),'^([0-9]{1,6}):([0-5]?[0-9])(?::([0-5]?[0-9]))?$') parts,
     nullif(trim(r.time_text),'') raw_time,r.time_hours::numeric as hrs,
     lower(trim(coalesce(r.record_source,''))) src,
     nullif(to_jsonb(r)->>'external_activity_id','') external_id,
     nullif(sub.garmin_source_key,'') garmin_key,nullif(trim(sub.proof_image_url),'') proof
   from public.records r
   join participants p on p.id=r.hiker_id
   left join public.events_master e on e.id=r.event_master_id
   left join uhl_hoty.receipts t on t.record_id=r.id
   left join uhl_reviews_private.self_submitted_records link on link.record_id=r.id
   left join public.record_submissions sub on sub.id=coalesce(t.submission_id,link.submission_id) and sub.hiker_id=r.hiker_id
   where r.activity_date between date '1900-01-01' and (statement_timestamp() at time zone 'Europe/Berlin')::date
    and r.verified is true and r.record_status in ('verified','verified_elapsed','verified_admin_submission')
    and r.distance_km>0 and r.distance_km::numeric<'Infinity'::numeric
    and (r.distance_km>=10 or (r.elevation_gain>=600 and r.elevation_gain::numeric<'Infinity'::numeric))
 ), timed as (
   select *,case when parts is not null then parts[1]::numeric*3600+parts[2]::numeric*60+coalesce(parts[3]::numeric,0)
     when raw_time is null and hrs>0 and hrs<'Infinity'::numeric then hrs*3600 end as seconds,
     case when src in ('private','privat') or kind in ('private','private_hike','private_activity') then 'trail'
          when kind='official_event' or edition is not null then 'event' end pool
   from eligible
 ), distinct_activity as (
   select *,row_number() over(partition by h,coalesce('garmin:'||garmin_key,'external:'||src||':'||external_id,
     'proof:'||proof,
     'submission:'||submission_id,'record:'||id) order by edition nulls last,id) seq from timed
), activities as materialized (
 select h,id,day,yr,visible,timely,km,gain,edition,pool,case when seconds>0 then seconds end sec
 from distinct_activity where seq=1
), totals as (
 select h,season,sum(km) km,sum(gain) gain,count(*) n,
 count(distinct edition) filter(where pool='event') editions,
 round(sum(km) filter(where sec>0)*3600/sum(sec),2) speed,
 round(sum(km) filter(where sec>0 and pool='event')*3600/sum(sec) filter(where pool='event'),2) ev,
 round(sum(km) filter(where sec>0 and pool='trail')*3600/sum(sec) filter(where pool='trail'),2) trail,
 round(sum(gain)/sum(km) filter(where gain is not null),2) intensity,
 sum(sec) duration,count(sec)<count(*) partial_time,count(gain)<count(*) partial_gain,
 count(*) filter(where pool='event' and edition is null)>0 partial_events
 from activities cross join lateral (select yr season where timely and yr>=2026 union all select 0 where h=person and metric is null) s
 group by h,season
), candidates as (
 select h,k,v,day,yr,id,visible from activities cross join lateral (values
 (1,km),(2,gain),(3,case when km>=25 then round(km*3600/sec,2) end),
 (4,case when km>=10 then round(gain/km,2) end)) x(k,v)
 union all select h,k,v,null,season,null,true from totals cross join lateral
 (values (7,km),(8,gain),(9,n),(10,editions)) x(k,v) where season>=2026
), best as (
 select distinct on (h,k) * from candidates where v>0 and (metric is null or k=metric) and (k not in (9,10) or (metric is null and h=person))
 order by h,k,v desc,day,yr,id
), ranked as (
 select h,k,v,case when k not in (9,10) then rank() over(partition by k order by v desc) end pos,
 case when visible then day end as day,case when visible then yr end yr,case when visible then id end id
 from best
), historic as (
 -- Only persisted final standings. Never infer a national place from today's country.
 select k,v,p.season yr,null::text country from uhl_hoty.annual_positions p
 join uhl_hoty.closed using(season)
 join uhl_hoty.annual a using(season,hiker_id)
 cross join lateral (values
   (case lower(p.division) when 'silver' then 11 when 'gold' then 12 when 'platinum' then 13 end,p.division_rank),
   (14,p.ascent_rank)) x(k,v)
 where p.hiker_id=person and k is not null and v>0 and a.km>0 and p.season<(select y from clock)
 union all
 select 15,1,g.season,upper(trim(g.evidence->>'country'))
 from uhl_awards.history g join uhl_hoty.closed using(season)
 where g.code='uhl-aa-e01' and g.hiker_id=person and g.revoked_at is null
   and nullif(trim(g.evidence->>'country'),'') is not null and g.season<(select y from clock)
 union all
 select 16,(e->>'rank')::bigint,c.season,null::text
 from uhl_hoty.closed c cross join lateral jsonb_array_elements(c.standings) e
 where c.season>=2027 and c.season<(select y from clock)
   and (e->>'id')::bigint=person and (e->>'rank')::bigint>0
), current_ranks as (
 select id,row_number() over(order by total_km desc,id) overall from public.hikers where profile_status='active' and total_km>0
), nation as (
 select id,row_number() over(partition by upper(trim(country)) order by total_km desc,id) national from public.hikers
 where total_km>0 and upper(trim(country))~'^[A-Z]{2}$'
)
select case when metric in (1,2,3,4,7,8) then
 (select coalesce(jsonb_agg(jsonb_build_object('h',h,'name',p.display_name,'country',p.country,'division',p.division,'image',p.profile_image,'v',v,'pos',pos,'yr',yr) order by pos,p.display_name,h),'[]') from ranked join participants p on p.id=h)
when metric is null and exists(select from participants where id=person) then jsonb_build_object(
 'stats',(select jsonb_agg(t order by season desc) from totals t where h=person),
 'best',(select jsonb_agg(to_jsonb(r)||jsonb_build_object('km',a.km,'gain',a.gain,'sec',a.sec))
 from ranked r left join activities a on a.h=r.h and a.id=r.id and a.visible where r.h=person),
 'placements',(select jsonb_agg(a) from historic a),
 'archive',(select jsonb_agg(a) from (select distinct on(k) * from historic order by k,v,yr) a),
 'overall',(select overall from current_ranks where id=person),
 'national',(select national from nation where id=person),
 'hoty',(select public.uhl_hoty(y,person)->0->'rank' from clock where y>=2027))
end
$$;
revoke all on function public.uhl_personal_bests(bigint,int) from public;
grant execute on function public.uhl_personal_bests(bigint,int) to anon,authenticated;

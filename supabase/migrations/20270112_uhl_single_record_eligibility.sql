-- A historical aggregate is valid for totals only. Keep the source row intact.
begin;
set local lock_timeout='4s';
set local statement_timeout='45s';

create function uhl_awards.is_single_activity(record_id bigint)
returns boolean language sql immutable strict parallel safe set search_path=''
as $$ select record_id <> 2656 $$;
revoke all on function uhl_awards.is_single_activity(bigint) from public, anon, authenticated;

-- Only patch the single metrics. Abort on missing or ambiguous source anchors.
do $patch$
declare p record; definition text;
begin
 for p in select * from (values
 ('uhl_awards.distance_steps(bigint,integer)', 'preceding),r.distance_km::numeric',
  'preceding),case when uhl_awards.is_single_activity(r.id) then r.distance_km::numeric end'),
 ('uhl_awards.ascent_steps(bigint,integer)', 'r.elevation_gain::numeric,r.distance_km::numeric',
  'case when uhl_awards.is_single_activity(r.id) then r.elevation_gain::numeric end,r.distance_km::numeric'),
 ('uhl_awards.performance(bigint)', 'where r.hiker_id=hiker and',
  'where r.hiker_id=hiker and uhl_awards.is_single_activity(r.id) and'),
 ('uhl_awards.facts(bigint,integer)', 'max(r.distance_km),0',
  'max(r.distance_km) filter(where uhl_awards.is_single_activity(r.id)),0'),
 ('uhl_awards.facts(bigint,integer)', 'max(r.avg_speed) filter(where r.event_master_id',
  'max(r.avg_speed) filter(where uhl_awards.is_single_activity(r.id) and r.event_master_id'),
 ('public.uhl_personal_bests(bigint,integer)', 'round(gain/km,2) end)) x(k,v)',
  'round(gain/km,2) end)) x(k,v) where uhl_awards.is_single_activity(id)'),
 ('uhl_awards.capture_year()', 'max(km) longest,',
  'max(km) filter(where uhl_awards.is_single_activity(id)) longest,'),
 ('uhl_awards.capture_year()', 'filter(where km>=10 and gain>0) climb',
  'filter(where km>=10 and gain>0 and uhl_awards.is_single_activity(id)) climb')
 ) v(signature,anchor,replacement)
 loop
   definition:=pg_get_functiondef(p.signature::regprocedure);
   if cardinality(string_to_array(definition,p.anchor)) is distinct from 2 then
     raise exception 'Unexpected function body %',p.signature;
   end if;
   execute replace(definition,p.anchor,p.replacement);
 end loop;
end $patch$;

-- Reconcile only the two lifetime families with affected grants.
do $correct$
declare owner_id bigint;
begin
 select hiker_id into owner_id from public.records where id=2656;
 if not found then return; end if;
 if owner_id is distinct from 1988 or not exists(select from public.records where id=2656
   and activity_date=date '2026-04-03' and distance_km=399 and elevation_gain=19228 and time_text='92:59')
 then raise exception 'Unexpected aggregate identity'; end if;
 perform uhl_awards.sync_distances(owner_id,0,'Historical aggregate excluded from single records');
 perform uhl_awards.sync_ascents(owner_id,0,'Historical aggregate excluded from single records');
end $correct$;
commit;

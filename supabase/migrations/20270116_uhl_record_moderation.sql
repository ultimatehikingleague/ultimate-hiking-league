-- Local candidate only. One decision, one existing record, one transaction.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('correction-proofs','correction-proofs',false,15728640,array['image/jpeg','image/png','image/webp','application/pdf']);
create policy correction_upload on storage.objects for insert to authenticated with check
 (bucket_id='correction-proofs' and (storage.foldername(name))[1]=auth.uid()::text);
create policy correction_review on storage.objects for select to authenticated using
 (bucket_id='correction-proofs' and exists(select from public.admin_users where user_id=auth.uid()));

-- Retain all measurement guards. Allow only the scoped admin decision to rebind an edition.
do $migration$
declare src text; updated text;
begin
 src:=pg_get_functiondef('public.protect_garmin_record()'::regprocedure);
 updated:=replace(replace(src,', new.event_master_id, new.event_distance_id, new.event_id)',')'),
 ', old.event_master_id, old.event_distance_id, old.event_id)', $guard$)
      or (row(new.event_master_id,new.event_distance_id,new.event_id,new.record_type)
          is distinct from row(old.event_master_id,old.event_distance_id,old.event_id,old.record_type)
          and (current_user in ('authenticated','anon','service_role')
               or current_setting('uhl.moderated_record',true) is distinct from old.id::text
               or not exists(select from public.admin_users where user_id=auth.uid())))$guard$);
 if position('uhl.moderated_record' in updated)=0 then raise exception 'Unexpected Garmin protection'; end if;
 execute updated;
 src:=pg_get_functiondef('public.check_garmin_record_correction()'::regprocedure);
 updated:=replace(src,$old$if tg_op = 'UPDATE' and new.status = 'approved' then$old$,
 $new$if tg_op = 'UPDATE' and new.status = 'approved' and current_setting('uhl.moderated_record',true) is distinct from new.record_id::text then$new$);
 if updated=src then raise exception 'Unexpected Garmin correction'; end if;
 execute updated;
 -- A corrected explicit calendar binding supersedes the original private submission type.
 src:=pg_get_functiondef('uhl_awards.exploration(bigint)'::regprocedure);
 updated:=replace(src,$old$coalesce(sub.submission_type='private',false)$old$,
 $new$(coalesce(sub.submission_type='private',false) and not coalesce(r.is_corrected and r.event_master_id is not null and r.record_type::text='official_event',false))$new$);
 if updated=src then raise exception 'Unexpected exploration source'; end if;
 execute updated;
end $migration$;

create function public.uhl_correction_profiles() returns table(id bigint, display_name text, profile_image text)
language sql stable security definer set search_path='' as $$
 select h.id::bigint, coalesce(nullif(btrim(h.display_name),''),nullif(btrim(to_jsonb(h)->>'name'),'')),h.profile_image::text
 from public.hikers h where exists(select from public.admin_users a where a.user_id=auth.uid())
 and exists(select from public.record_corrections c where c.hiker_id=h.id)
$$;
revoke all on function public.uhl_correction_profiles() from public,anon;
grant execute on function public.uhl_correction_profiles() to authenticated;

create function public.uhl_correction_context(request_id bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.record_corrections; r public.records; s public.record_submissions; result jsonb;
begin
 if not exists(select from public.admin_users where user_id=auth.uid()) then raise exception 'Admin erforderlich'; end if;
 select * into strict c from public.record_corrections where id=request_id;
 select * into strict r from public.records where id=c.record_id and hiker_id=c.hiker_id;
 select * into s from public.record_submissions where hiker_id=r.hiker_id and id=coalesce(
 r.season_submission_id,(select submission_id from uhl_hoty.receipts where record_id=r.id),
 (select submission_id from uhl_reviews_private.self_submitted_records where record_id=r.id));
 select jsonb_build_object('record',to_jsonb(r),'name',coalesce(nullif(btrim(h.display_name),''),nullif(btrim(to_jsonb(h)->>'name'),'')),'photo',h.profile_image,
 'owner',h.claimed_by_user_id=c.user_id,'device',(select device_model from public.garmin_record_attributions where record_id=r.id),
 'event',(select title from public.events_master where id=r.event_master_id),
 'official',(select distance_km from public.event_distances where id=r.event_distance_id),
 'submission',case when s.id is not null then jsonb_build_object('id',s.id,'user_id',s.user_id,'proof_image_url',s.proof_image_url,
 'distance_km',s.distance_km,'actual_distance_km',s.actual_distance_km,'elapsed_time_text',s.elapsed_time_text,'elevation_gain',s.elevation_gain,'activity_date',s.activity_date,'record_source',s.record_source) end,
 'locked',coalesce(r.garmin_verified,false) or coalesce(r.record_source,'') ~* '(garmin|api|strava|polar|suunto|coros|import|fitbit)' or s.garmin_source_key is not null or coalesce(s.proof_image_url,'') like 'activity-original:%',
 'version',md5(to_jsonb(r)::text||to_jsonb(c)::text)) into result from public.hikers h where h.id=r.hiker_id;
 return result;
end $$;

create function public.uhl_decide_correction(request_id bigint, expected text, patch jsonb, note text, approve boolean)
returns void language plpgsql security definer set search_path='' as $$
declare c public.record_corrections; r public.records; n public.records; ctx jsonb; e public.events_master;
begin
 if not exists(select from public.admin_users where user_id=auth.uid()) then raise exception 'Admin erforderlich'; end if;
 select * into strict c from public.record_corrections where id=request_id and status='pending' for update;
 select * into strict r from public.records where id=c.record_id and hiker_id=c.hiker_id for update;
 ctx:=public.uhl_correction_context(request_id);
 if ctx is null or ctx->>'version' is distinct from expected or approve is null then raise exception 'Stand geändert. Bitte neu laden.'; end if;
 if approve then
  if jsonb_typeof(patch) is distinct from 'object' or patch='{}'
   or patch-array['custom_title','custom_description','custom_location','custom_country','activity_date','distance_km','time_text','elevation_gain','record_source','event_master_id','event_distance_id']::text[] <> '{}' then raise exception 'Ungültige Felder'; end if;
  if (ctx->>'locked')::boolean and patch ?| array['distance_km','time_text','elevation_gain','record_source','activity_date'] then raise exception 'Importwerte geschützt'; end if;
  n:=jsonb_populate_record(r,patch);
  if n.activity_date is null or n.activity_date>(now() at time zone 'Europe/Berlin')::date
   or (patch?'distance_km' and (n.distance_km is null or not(n.distance_km>0 and n.distance_km<'Infinity'::numeric)))
   or (patch?'elevation_gain' and n.elevation_gain is not null and not(n.elevation_gain>=0 and n.elevation_gain<'Infinity'::numeric))
   or (patch?'time_text' and n.time_text is not null and (n.time_text!~'^[0-9]{1,5}:[0-5][0-9](:[0-5][0-9])?$' or n.time_text!~'[1-9]'))
   then raise exception 'Leistungsdaten prüfen'; end if;
  if patch?'event_master_id' or patch?'event_distance_id' then
   if not (patch?&array['event_master_id','event_distance_id']) or (n.event_master_id is null)<>(n.event_distance_id is null) then raise exception 'Zuordnung unvollständig'; end if;
   n.event_id:=null;
   if n.event_master_id is null then n.record_type:=null;
   else
    select m.* into strict e from public.events_master m join public.event_distances d on d.event_id=m.id
    where m.id=n.event_master_id and d.id=n.event_distance_id and d.distance_km>0 for share of m,d;
    n.record_type:='official_event';
    if lower(trim(n.record_source)) in ('private','privat') then n.record_source:='user_submission'; end if;
   end if;
  end if;
  if n.event_master_id is not null and lower(trim(n.record_source)) in ('private','privat') then raise exception 'Widersprüchliche Zuordnung';end if;
  if n.time_text is null and patch?'time_text' then n.time_hours:=null;end if;
  if n is not distinct from r then raise exception 'Keine Änderung ausgewählt';end if;
  perform set_config('uhl.moderated_record',r.id::text,true);
  update public.records set custom_title=n.custom_title,custom_description=n.custom_description,
    custom_location=n.custom_location,custom_country=n.custom_country,activity_date=n.activity_date,
    distance_km=n.distance_km,time_text=n.time_text,time_hours=n.time_hours,elevation_gain=n.elevation_gain,
    record_source=n.record_source,record_type=n.record_type,event_id=n.event_id,event_master_id=n.event_master_id,
    event_distance_id=n.event_distance_id,is_corrected=true where id=r.id returning * into strict n;
  if not (patch ?| array['time_text','distance_km']) and row(n.time_hours,n.avg_speed,n.distance_km,n.time_text) is distinct from row(r.time_hours,r.avg_speed,r.distance_km,r.time_text)
   then raise exception 'Unbeabsichtigte Änderung an Zeit oder Distanz'; end if;
  if not (patch?'elevation_gain') and n.elevation_gain is distinct from r.elevation_gain then raise exception 'Aufstieg verändert';end if;
 end if;
 update public.record_corrections set status=case when approve then 'approved' else 'rejected' end,
 admin_note=nullif(trim(note),''),reviewed_at=statement_timestamp() where id=c.id;
 perform set_config('uhl.moderated_record','',true);
end $$;
revoke all on function public.uhl_correction_context(bigint),public.uhl_decide_correction(bigint,text,jsonb,text,boolean) from public,anon;
grant execute on function public.uhl_correction_context(bigint),public.uhl_decide_correction(bigint,text,jsonb,text,boolean) to authenticated;
commit;

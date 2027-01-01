-- Only pending manually submitted events. Keep evidence, source identity and visibility.
begin;
create function public.uhl_approve_as_private(p_id bigint,p_review jsonb)
returns void language plpgsql security invoker set search_path = pg_catalog, public, pg_temp as $$
declare
 s public.record_submissions;
 d public.record_submissions := jsonb_populate_record(null::public.record_submissions,p_review);
begin
 if not exists(select 1 from public.admin_users where user_id=auth.uid()) then
  raise exception 'Administrator required' using errcode='42501';
 end if;
 select * into strict s from public.record_submissions where id=p_id and status='pending'
 and submission_type='official_event' and garmin_source_key is null for update;
 if d.actual_distance_km is null or d.actual_distance_km<=0 or d.activity_date is null
 or exists(select from public.records where season_submission_id=s.id)
 then raise exception 'Invalid or duplicate submission'; end if;
 update public.record_submissions set submission_type='private',event_master_id=null,event_distance_id=null,
 activity_name='Private Wanderung',description=d.description,activity_date=d.activity_date,
 distance_km=d.actual_distance_km,actual_distance_km=d.actual_distance_km,official_distance_km=null,
 elevation_gain=d.elevation_gain,elapsed_time_text=d.elapsed_time_text,country=d.country,
 location=d.location,notes=d.notes,admin_note=d.admin_note
 where id=s.id and status='pending';
 if not found then raise exception 'Concurrent review'; end if;
 insert into public.records(season_submission_id,hiker_id,is_public,distance_km,activity_date,
 record_status,verified,time_text,record_source,is_corrected,elevation_gain,custom_title,custom_location,custom_country)
 values(s.id,s.hiker_id,s.is_public,d.actual_distance_km,d.activity_date,'verified_admin_submission',
 true,d.elapsed_time_text,coalesce(s.record_source,'user_submission'),false,d.elevation_gain,
 coalesce(d.description,'Private Wanderung'),d.location,d.country);
 update public.record_submissions set status='approved',reviewed_at=now() where id=s.id and status='pending';
 if not found then raise exception 'Approval not recorded'; end if;
end$$;
revoke all on function public.uhl_approve_as_private(bigint,jsonb) from public,anon;
grant execute on function public.uhl_approve_as_private(bigint,jsonb) to authenticated;
commit;

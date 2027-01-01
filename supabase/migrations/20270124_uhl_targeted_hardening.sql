-- Local proposal only. Compare definitions and ACLs with the approved inventory before applying.
begin;
set local lock_timeout='3s';
do $$
declare f record; n int:=0; m int:=0;
begin
 if has_schema_privilege('authenticated','public','create') or has_schema_privilege('anon','public','create')
 then raise exception 'Untrusted public schema'; end if;
 for f in select p.oid::regprocedure as signature from pg_proc p
 where p.pronamespace='public'::regnamespace and not p.prosecdef and p.proconfig is null
 and p.proname in ('parse_time_text_to_hours','get_or_create_hiker','calculate_hiker_division',
 'reject_record_correction','is_event_distance_within_tolerance','refresh_total_km','get_or_create_event',
 'can_correction_be_approved','create_record','approve_record_correction','update_hiker_stats',
 'normalize_hiker_name','import_record','sync_total_km_site_stats','normalize_event_key',
 'set_record_division','update_total_km','calculate_reward_points')
 loop
  execute format('alter function %s set search_path = pg_catalog, public, pg_temp',f.signature);
  n:=n+1;
 end loop;
 if n<>18 then raise exception 'Unexpected function inventory'; end if;
 for f in select oid::regprocedure as signature from pg_proc
 where pronamespace='public'::regnamespace and prosecdef
 and prorettype in ('trigger'::regtype,'event_trigger'::regtype)
 and proname in ('calendar_image_require_unpublished','refresh_total_km_site_stat','rls_auto_enable',
 'uhl_protect_approved_placement','uhl_protect_partner_price_snapshot','uhl_record_placement_history','uhl_check_partner_draft')
 loop
  execute format('revoke execute on function %s from public, anon, authenticated',f.signature);
  m:=m+1;
 end loop;
 if m<>7 then raise exception 'Unexpected trigger inventory'; end if;
end$$;
commit;

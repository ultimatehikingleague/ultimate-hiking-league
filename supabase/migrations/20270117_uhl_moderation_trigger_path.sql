BEGIN;
SET LOCAL lock_timeout='3s';
DO $guard$
BEGIN
 IF EXISTS (SELECT FROM pg_roles WHERE has_schema_privilege(oid,'public','CREATE') AND rolname NOT IN ('pg_database_owner','supabase_admin','postgres')) THEN RAISE EXCEPTION 'Unexpected schema writers'; END IF;
 IF md5(pg_get_functiondef('public.calculate_avg_speed()'::regprocedure)) IS DISTINCT FROM '9995bd2ee1c7fd3c64dcda4dbbaed5a2' THEN RAISE EXCEPTION 'Definition changed: calculate_avg_speed()'; END IF;
 IF md5(pg_get_functiondef('public.trigger_update_hiker_stats()'::regprocedure)) IS DISTINCT FROM 'cc45132ac7a942a646cbe5c637fd123e' THEN RAISE EXCEPTION 'Definition changed: trigger_update_hiker_stats()'; END IF;
 PERFORM 'public.parse_time_text_to_hours(text)'::regprocedure, 'public.update_hiker_stats(bigint)'::regprocedure;
END $guard$;
ALTER FUNCTION public.calculate_avg_speed() SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION public.trigger_update_hiker_stats() SET search_path = pg_catalog, public, pg_temp;
COMMIT;

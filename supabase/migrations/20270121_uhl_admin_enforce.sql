-- Run separately after identity checks and binding of BOTH verified factors.
begin;
set local lock_timeout='3s';
do $guard$
begin
 if (select count(*) from public.admin_users)<>2 or exists (
  select from public.admin_users a where not exists(
   select from uhl_admin_security.approved_factors b join auth.mfa_factors f
    on f.user_id=b.user_id and f.id=b.factor_id
   where b.user_id=a.user_id and b.disabled_at is null and f.status='verified' and f.factor_type='totp'
  )
 ) then raise exception 'Both administrator factors must be approved first'; end if;
end $guard$;
-- Existing policy predicates and JWT-bound admin lookups keep their original role check.
create policy uhl_admin_mfa on public.admin_users as restrictive for all to authenticated
 using ((select uhl_admin_security.valid_session()))
 with check ((select uhl_admin_security.valid_session()));

-- Functions called under an owner context can bypass RLS. Filter only their existing admin membership checks.
create view uhl_admin_security.active_admins as
 select a.* from public.admin_users a where a.user_id=auth.uid() and uhl_admin_security.valid_session();
revoke all on uhl_admin_security.active_admins from public,anon,authenticated;
grant usage on schema uhl_admin_security to service_role;
grant select on uhl_admin_security.active_admins to authenticated, service_role;
grant execute on function uhl_admin_security.valid_session() to service_role;
do $guard$
declare r record; ddl text; changed int:=0;
begin
 for r in select p.oid,p.proname,n.nspname,p.prosecdef from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where p.prosrc ilike '%admin_users%' and n.nspname<>'uhl_admin_security'
   and not (n.nspname='public' and p.proname='uhl_admin_access')
 loop
  if r.nspname not in ('public','uhl_reviews_private','uhl_hoty','uhl_notifications_private') or r.proname not in (
   'delete_inactive_milestone_offer','save_positioned_milestone_reward','protect_hiker_profile_status',
   'protect_hiker_claim_fields','uhl_apply_season_correction','check_garmin_record_correction',
   'uhl_correction_profiles','get_my_reward_redemptions','get_my_milestone_balance','set_milestone_shop_live',
   'get_milestone_shop_catalog','uhl_correction_context','uhl_decide_correction','get_milestone_shop_catalog_with_stock',
   'calendar_images_admin','approve_garmin_event_submission','garmin_admin_monitoring','milestone_shop_emergency_closed',
   'get_ordered_milestone_shop_catalog','capture_self_submission','receipt',
   'require_admin','protect_garmin_submission','uhl_create_calendar_event','protect_garmin_record',
   'approve_garmin_submission','assert_admin'
  ) then raise exception 'Unexpected admin dependency %',r.proname; end if;
  -- Keep Garmin protection trigger bodies byte-identical. Their direct invoker checks use RLS.
  if r.nspname='public' and r.proname in ('protect_garmin_submission','protect_garmin_record') then
   if r.prosecdef then raise exception 'Unexpected Garmin execution context'; end if;
   changed:=changed+1;
   continue;
  end if;
  ddl:=regexp_replace(pg_get_functiondef(r.oid),'\mpublic\.admin_users\M','uhl_admin_security.active_admins','gi');
  if ddl ilike '%admin_users%' or ddl not like '%uhl_admin_security.active_admins%' then raise exception 'Unresolved dependency %',r.proname; end if;
  execute ddl;
  changed:=changed+1;
 end loop;
 if changed<>27 then raise exception 'Review changed dependency count %',changed; end if;
end $guard$;
commit;

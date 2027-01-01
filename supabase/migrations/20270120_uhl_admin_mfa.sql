-- S1 preparation. No role changes until both administrators have enrolled.
begin;
create schema uhl_admin_security;
revoke all on schema uhl_admin_security from public, anon, authenticated;
create table uhl_admin_security.approved_factors (
 user_id uuid not null, factor_id uuid primary key,
 approved_at timestamptz not null default now(), disabled_at timestamptz
);
alter table uhl_admin_security.approved_factors enable row level security;
revoke all on uhl_admin_security.approved_factors from public, anon, authenticated;

create function uhl_admin_security.valid_session() returns boolean
language sql stable security definer set search_path = '' as $$
 select exists (
  select 1 from public.admin_users a
  join auth.users u on u.id=a.user_id
  join auth.sessions s on s.user_id=u.id
  join auth.mfa_factors f on f.user_id=u.id and f.id=s.factor_id
  join uhl_admin_security.approved_factors b on b.user_id=u.id and b.factor_id=f.id and b.disabled_at is null
  where a.user_id=auth.uid() and u.deleted_at is null
  and (u.banned_until is null or u.banned_until <= statement_timestamp())
  and auth.jwt()->>'aal'='aal2' and s.aal='aal2'
  and s.id::text=auth.jwt()->>'session_id'
  and f.status='verified' and f.factor_type='totp'
  and (s.not_after is null or statement_timestamp()<s.not_after)
  and s.created_at <= statement_timestamp()
  and statement_timestamp() < s.created_at + interval '168 hours'
 )
$$;
revoke all on function uhl_admin_security.valid_session() from public,anon,authenticated;
grant usage on schema uhl_admin_security to authenticated;
grant execute on function uhl_admin_security.valid_session() to authenticated;

-- Only the caller's own status, never another account or the factor secret.
create function public.uhl_admin_access() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare expiry timestamptz; factor uuid;
begin
 if auth.uid() is null or not exists(select from public.admin_users where user_id=auth.uid()) then
  return jsonb_build_object('state','denied');
 end if;
 select least(s.created_at+interval '168 hours',s.not_after) into expiry
 from auth.sessions s join auth.users u on u.id=s.user_id
 where s.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id'
 and u.deleted_at is null and (u.banned_until is null or u.banned_until<=statement_timestamp());
 if expiry is null or expiry<=statement_timestamp() then return jsonb_build_object('state','expired'); end if;
 if uhl_admin_security.valid_session() then
  return jsonb_build_object('state','ready','seconds',floor(extract(epoch from expiry-statement_timestamp())));
 end if;
 select f.id into factor from auth.mfa_factors f join uhl_admin_security.approved_factors b
 on b.user_id=f.user_id and b.factor_id=f.id and b.disabled_at is null
 where f.user_id=auth.uid() and f.status='verified' and f.factor_type='totp'
 order by b.approved_at desc limit 1;
 if factor is not null then return jsonb_build_object('state','challenge','factor',factor); end if;
 if exists(select from auth.mfa_factors where user_id=auth.uid() and status='verified')
 or exists(select from uhl_admin_security.approved_factors where user_id=auth.uid())
 then return jsonb_build_object('state','pending'); end if;
 return jsonb_build_object('state','enroll');
end$$;
revoke all on function public.uhl_admin_access() from public,anon;
grant execute on function public.uhl_admin_access() to authenticated;
commit;

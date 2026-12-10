begin;

create schema if not exists uhl_notifications_private;
revoke all on schema uhl_notifications_private from public, anon, authenticated;

create table uhl_notifications_private.deliveries (
  source_key text primary key,
  message_id uuid not null unique
);

create table uhl_notifications_private.messages (
  id uuid primary key default gen_random_uuid(),
  recipient uuid not null references auth.users(id) on delete cascade,
  source_key text not null unique references uhl_notifications_private.deliveries(source_key),
  kind text not null check (kind in ('claim_approved','claim_merged','claim_rejected',
    'submission_approved','submission_rejected','correction_approved','correction_rejected','manual')),
  subject text,
  body text,
  created_at timestamptz not null default now(),
  legacy boolean not null default false,
  lease uuid,
  lease_until timestamptz,
  shown_at timestamptz
);
create index member_notifications_queue on uhl_notifications_private.messages (recipient, created_at, id);
alter table uhl_notifications_private.messages enable row level security;
alter table uhl_notifications_private.deliveries enable row level security;
revoke all on all tables in schema uhl_notifications_private from public, anon, authenticated;

create function uhl_notifications_private.enqueue(
  recipient_id uuid, source text, message_kind text, message_subject text,
  message_body text, occurred_at timestamptz, is_legacy boolean default false
) returns uuid language plpgsql set search_path = '' as $$
declare message_id uuid := gen_random_uuid();
begin
  if recipient_id is null or not exists (select 1 from auth.users where id = recipient_id) then return null; end if;
  insert into uhl_notifications_private.deliveries(source_key, message_id)
    values (source, message_id) on conflict (source_key) do nothing;
  if not found then
    return (select d.message_id from uhl_notifications_private.deliveries d where d.source_key = source);
  end if;
  insert into uhl_notifications_private.messages(id, recipient, source_key, kind, subject, body, created_at, legacy)
    values (message_id, recipient_id, source, message_kind, message_subject, message_body, occurred_at, is_legacy);
  return message_id;
end $$;

create function uhl_notifications_private.decision_source(kind text, entity bigint, decided timestamptz)
returns text language sql immutable set search_path = '' as $$
  select kind || ':' || entity || ':' || extract(epoch from decided)::text
$$;

create function uhl_notifications_private.decision_notice() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  prefix text;
  kind text;
  subject text;
  decided timestamptz;
begin
  if new.status is null or new.status::text not in ('approved','rejected') or new.status is not distinct from old.status then
    return new;
  end if;
  if tg_table_name = 'claim_requests' then
    prefix := 'claim';
    subject := new.profile_name;
  elsif tg_table_name = 'record_submissions' then
    prefix := 'submission';
    subject := new.activity_name;
  else
    prefix := 'correction';
    subject := new.activity_name;
  end if;
  kind := prefix || '_' || new.status::text;
  if prefix = 'claim' and new.status::text = 'approved' then
    if not exists (select 1 from public.hiker_merge_log where claim_request_id = new.id) then
      raise exception 'Profile approval requires the atomic claim operation' using errcode = '42501';
    end if;
    if exists (select 1 from public.hiker_merge_log where claim_request_id = new.id and cardinality(merged_hiker_ids) > 0) then
      kind := 'claim_merged';
    end if;
  end if;
  decided := coalesce(new.reviewed_at, statement_timestamp());
  perform uhl_notifications_private.enqueue(new.user_id,
    uhl_notifications_private.decision_source(prefix || '_' || new.status::text, new.id, decided),
    kind, subject, new.admin_note, decided);
  return new;
end $$;
create trigger uhl_claim_notice after update of status on public.claim_requests
  for each row execute function uhl_notifications_private.decision_notice();
create trigger uhl_submission_notice after update of status on public.record_submissions
  for each row execute function uhl_notifications_private.decision_notice();
create trigger uhl_correction_notice after update of status on public.record_corrections
  for each row execute function uhl_notifications_private.decision_notice();

create policy uhl_claim_pending_insert on public.claim_requests as restrictive for insert to authenticated
  with check (status = 'pending' and reviewed_at is null and admin_note is null);
create policy uhl_claim_owner_read on public.claim_requests for select to authenticated using (user_id = (select auth.uid()));

create function uhl_notifications_private.require_admin() returns uuid
language plpgsql set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or not exists (select 1 from public.admin_users where user_id = actor) then
    raise exception 'Administrator required' using errcode = '42501';
  end if;
  return actor;
end $$;

create function public.uhl_approve_profile_claim(p_id bigint, p_note text) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := uhl_notifications_private.require_admin();
  request public.claim_requests%rowtype;
  duplicates bigint[];
  moved integer := 0;
begin
  -- Serialize approvals, including claims by the same member for different profiles.
  perform pg_advisory_xact_lock(476203, 1);
  select * into request from public.claim_requests where id = p_id for update;
  if not found or request.status::text <> 'pending' or request.user_id is null then
    raise exception 'No pending profile claim' using errcode = '22023';
  end if;
  perform 1 from public.hikers where id = request.hiker_id
    and (claimed_profile is not true or claimed_by_user_id = request.user_id) for update;
  if not found then raise exception 'Target profile missing or already claimed' using errcode = '22023'; end if;

  select coalesce(array_agg(id), '{}'::bigint[]) into duplicates from (
    select id from public.hikers where claimed_by_user_id = request.user_id and id <> request.hiker_id for update
  ) locked_hikers;
  if cardinality(duplicates) > 0 then
    -- These systems have their own ownership and history rules. Keep the claim
    -- pending if deleting a duplicate would change them or hit a restrictive FK.
    if exists (select 1 from public.reward_points_ledger where hiker_id = any(duplicates))
      or exists (select 1 from public.reward_redemptions where hiker_id = any(duplicates))
      or exists (select 1 from public.reward_voucher_codes where assigned_hiker_id = any(duplicates))
      or exists (select 1 from uhl_reviews_private.reviews where hiker_id = any(duplicates)) then
      raise exception 'Linked Milestone or review history must be preserved' using errcode = '23503';
    end if;
    update public.records set hiker_id = request.hiker_id where hiker_id = any(duplicates);
    get diagnostics moved = row_count;
    -- The production FKs on claims, corrections and challenges cascade on
    -- deletion. Repoint instead. Existing integrity triggers stay active.
    update public.claim_requests set hiker_id = request.hiker_id where hiker_id = any(duplicates);
    update public.record_corrections set hiker_id = request.hiker_id where hiker_id = any(duplicates);
    update public.record_submissions set hiker_id = request.hiker_id where hiker_id = any(duplicates);
    update public.challenge_participants set hiker_id = request.hiker_id where hiker_id = any(duplicates);
    delete from public.hikers where id = any(duplicates);
  end if;
  -- The unique owner index allows assigning the target only after all old
  -- associations are removed. A failure still rolls back the entire claim.
  update public.hikers set claimed_profile = true, claimed_by_user_id = request.user_id where id = request.hiker_id;

  insert into public.hiker_merge_log(claim_request_id, admin_user_id, user_id, target_hiker_id,
    merged_hiker_ids, moved_record_count)
    values(p_id, actor, request.user_id, request.hiker_id, duplicates, moved);
  update public.claim_requests set status = 'approved', reviewed_at = statement_timestamp(),
    admin_note = nullif(btrim(p_note), '') where id = p_id;
  return cardinality(duplicates);
end $$;

create function public.uhl_next_notification(p_lease uuid, p_resume boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  entry uhl_notifications_private.messages%rowtype;
begin
  if actor is null or p_lease is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('uhl-notice:' || actor, 0));
  select * into entry from uhl_notifications_private.messages
    where recipient = actor order by created_at, id limit 1 for update;
  if not found then return null; end if;
  if entry.lease_until > clock_timestamp() and entry.lease is distinct from p_lease then return null; end if;
  if entry.shown_at is not null and entry.lease is distinct from p_lease and not p_resume then
    return jsonb_build_object('resume', true);
  end if;
  update uhl_notifications_private.messages set lease = p_lease, lease_until = clock_timestamp() + interval '2 minutes'
    where id = entry.id;
  return jsonb_build_object('id', entry.id, 'kind', entry.kind, 'subject', entry.subject,
    'body', entry.body, 'shown', entry.shown_at is not null);
end $$;

create function public.uhl_notification_shown(p_id uuid, p_lease uuid)
returns boolean language sql security definer set search_path = '' as $$
  with renewed as (
    update uhl_notifications_private.messages set shown_at = coalesce(shown_at, clock_timestamp()),
      lease_until = clock_timestamp() + interval '2 minutes'
    where id = p_id and recipient = auth.uid() and lease = p_lease and lease_until > clock_timestamp()
    returning id
  ) select exists(select 1 from renewed)
$$;

create function public.uhl_close_notification(p_id uuid, p_lease uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or p_lease is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  delete from uhl_notifications_private.messages where id = p_id and recipient = actor and lease = p_lease;
  -- An absent row makes retries after a lost response succeed. A foreign row is
  -- intentionally indistinguishable from an absent row.
  return not exists (select 1 from uhl_notifications_private.messages where id = p_id and recipient = actor);
end $$;

create function public.uhl_admin_notification_recipients(p_query text)
returns table(profile_id bigint, display_name text, country text, recipient_id uuid)
language plpgsql security definer set search_path = '' as $$
begin
  perform uhl_notifications_private.require_admin();
  if char_length(trim(p_query)) < 2 then return; end if;
  return query select h.id::bigint, h.display_name::text, h.country::text, h.claimed_by_user_id
    from public.hikers h join auth.users u on u.id = h.claimed_by_user_id
    where h.profile_status = 'active' and h.claimed_profile
      and strpos(lower(h.display_name), lower(trim(p_query))) > 0
    order by h.display_name, h.id limit 25;
end $$;

create function public.uhl_admin_send_notification(p_profile bigint, p_recipient uuid, p_subject text, p_body text, p_request uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := uhl_notifications_private.require_admin();
  member uuid;
begin
  if p_request is null or nullif(btrim(p_subject), '') is null or char_length(p_subject) > 160
    or nullif(btrim(p_body), '') is null or char_length(p_body) > 4000 then
    raise exception 'Invalid notification' using errcode = '22023';
  end if;
  select h.claimed_by_user_id into member from public.hikers h join auth.users u on u.id = h.claimed_by_user_id
    where h.id = p_profile and h.claimed_by_user_id = p_recipient and h.profile_status = 'active' and h.claimed_profile for share of h;
  if not found then raise exception 'Profile has no active member' using errcode = '22023'; end if;
  return uhl_notifications_private.enqueue(member, 'manual:' || actor || ':' || p_request,
    'manual', p_subject, p_body, statement_timestamp());
end $$;

create function public.uhl_admin_pending_notifications()
returns table(id uuid, display_name text, subject text, created_at timestamptz, retractable boolean)
language plpgsql security definer set search_path = '' as $$
begin
  perform uhl_notifications_private.require_admin();
  return query select m.id, h.display_name::text, m.subject, m.created_at,
      m.shown_at is null and (m.lease_until is null or m.lease_until <= clock_timestamp())
    from uhl_notifications_private.messages m
    left join lateral (select p.display_name from public.hikers p where p.claimed_by_user_id = m.recipient
      order by p.id limit 1) h on true where m.kind = 'manual'
    order by m.created_at desc, m.id;
end $$;

create function public.uhl_admin_retract_notification(p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform uhl_notifications_private.require_admin();
  delete from uhl_notifications_private.messages where id = p_id and kind = 'manual' and shown_at is null
    and (lease_until is null or lease_until <= clock_timestamp());
  return found;
end $$;

create function public.uhl_import_legacy_notification_closures(p_submissions bigint[], p_corrections bigint[])
returns boolean language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if coalesce(cardinality(p_submissions),0) > 1000 or coalesce(cardinality(p_corrections),0) > 1000 then
    raise exception 'Invalid batch' using errcode = '22023';
  end if;
  delete from uhl_notifications_private.messages m where m.recipient = actor and m.legacy
    and (exists (select 1 from public.record_submissions r where r.user_id = actor and r.id = any(p_submissions)
      and m.source_key = uhl_notifications_private.decision_source('submission_rejected', r.id, r.reviewed_at))
    or exists (select 1 from public.record_corrections r where r.user_id = actor and r.id = any(p_corrections)
      and m.source_key = uhl_notifications_private.decision_source('correction_rejected', r.id, r.reviewed_at)));
  return true;
end $$;

revoke all on all functions in schema uhl_notifications_private from public, anon, authenticated;
revoke all on function public.uhl_approve_profile_claim(bigint,text),
  public.uhl_next_notification(uuid,boolean), public.uhl_notification_shown(uuid,uuid),
  public.uhl_close_notification(uuid,uuid), public.uhl_admin_notification_recipients(text),
  public.uhl_admin_send_notification(bigint,uuid,text,text,uuid), public.uhl_admin_pending_notifications(),
  public.uhl_admin_retract_notification(uuid), public.uhl_import_legacy_notification_closures(bigint[],bigint[])
  from public, anon, authenticated;
grant execute on function public.uhl_approve_profile_claim(bigint,text),
  public.uhl_next_notification(uuid,boolean), public.uhl_notification_shown(uuid,uuid),
  public.uhl_close_notification(uuid,uuid), public.uhl_admin_notification_recipients(text),
  public.uhl_admin_send_notification(bigint,uuid,text,text,uuid), public.uhl_admin_pending_notifications(),
  public.uhl_admin_retract_notification(uuid), public.uhl_import_legacy_notification_closures(bigint[],bigint[])
  to authenticated;

-- Preserve the notices eligible under the previous UI. The decision key remains
-- after dismissal and makes a rerun of this backfill safe.
do $$
begin
  perform uhl_notifications_private.enqueue(r.user_id,
    uhl_notifications_private.decision_source('submission_rejected',r.id,r.reviewed_at),
    'submission_rejected',r.activity_name,r.admin_note,r.reviewed_at,true)
    from public.record_submissions r where r.status = 'rejected' and r.reviewed_at >= '2026-04-08';
  perform uhl_notifications_private.enqueue(r.user_id,
    uhl_notifications_private.decision_source('correction_rejected',r.id,r.reviewed_at),
    'correction_rejected',r.activity_name,r.admin_note,r.reviewed_at,true)
    from public.record_corrections r where r.status = 'rejected' and r.reviewed_at >= '2026-04-08';
  -- Claims did not have a durable acknowledgment or reliable owner read access.
  perform uhl_notifications_private.enqueue(r.user_id,
    uhl_notifications_private.decision_source('claim_' || r.status::text,r.id,r.reviewed_at),
    'claim_' || r.status::text,r.profile_name,r.admin_note,r.reviewed_at,false)
    from public.claim_requests r where r.status in ('approved','rejected') and r.reviewed_at is not null;
end $$;
commit;

begin;

-- Keep the event and all of its official distances in a single transaction.
create function public.uhl_create_calendar_event(p_event jsonb, p_distances numeric[], p_labels text[])
returns table(id bigint, slug text)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  created_id bigint;
begin
  if auth.uid() is null or not exists (
    select 1 from public.admin_users a where a.user_id = auth.uid()
  ) then
    raise exception using errcode = '42501', message = 'uhl_calendar_admin_required';
  end if;

  if not exists (
    select from unnest(p_distances) d where d >= 4 and d < 'Infinity'::numeric
  ) or exists (
    select from unnest(p_distances) d where d is null or d <= 0 or d >= 'Infinity'::numeric
  ) then
    raise exception using errcode = '23514',
      message = 'At least one officially offered walking distance must be 4 km or longer.',
      detail = 'uhl_calendar_minimum_distance';
  end if;

  if cardinality(p_distances) is distinct from cardinality(p_labels)
      or exists (select from unnest(p_labels) l where l is null or btrim(l) = '') then
    raise exception using errcode = '22023', message = 'uhl_calendar_invalid_distance_labels';
  end if;

  insert into public.events_master as e (
    slug, title, city, country, country_code, event_date, brand, description,
    official_url, status, is_featured
  ) values (
    p_event->>'slug', p_event->>'title', p_event->>'city', p_event->>'country',
    p_event->>'country_code', (p_event->>'event_date')::date, p_event->>'brand',
    p_event->>'description', p_event->>'official_url',
    coalesce(p_event->>'status', 'upcoming'),
    coalesce((p_event->>'is_featured')::boolean, false)
  ) returning e.id into created_id;

  insert into public.event_distances (event_id, distance_km, label)
  select created_id, d.distance_km, d.label
  from unnest(p_distances, p_labels) as d(distance_km, label);

  return query select created_id, p_event->>'slug';
end;
$$;

revoke all on function public.uhl_create_calendar_event(jsonb, numeric[], text[]) from public, anon;
grant execute on function public.uhl_create_calendar_event(jsonb, numeric[], text[]) to authenticated;

-- Serialize changes to distances of the same event, including moves between events.
create function public.uhl_lock_calendar_distance_events()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  old_event_id bigint;
  new_event_id bigint;
begin
  if tg_op <> 'INSERT' then old_event_id := old.event_id; end if;
  if tg_op <> 'DELETE' then new_event_id := new.event_id; end if;

  perform 1 from public.events_master e
  where e.id in (old_event_id, new_event_id)
    and (e.event_date is null or e.event_date >= (now() at time zone 'Europe/Berlin')::date)
  order by e.id for no key update;
  return null; -- Used only by the AFTER trigger.
end;
$$;

create function public.uhl_check_calendar_minimum_distance()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  old_event_id bigint;
  new_event_id bigint;
  berlin_today date := (now() at time zone 'Europe/Berlin')::date;
  validate_rescheduled_event boolean := false;
begin
  if tg_table_name = 'events_master' then
    new_event_id := new.id;
    if tg_op = 'UPDATE' then
      validate_rescheduled_event := old.event_date >= berlin_today;
    end if;
  else
    if tg_op <> 'INSERT' then old_event_id := old.event_id; end if;
    if tg_op <> 'DELETE' then new_event_id := new.event_id; end if;
  end if;

  if exists (
    select from public.events_master e
    where e.id in (old_event_id, new_event_id)
      and (validate_rescheduled_event or e.event_date is null or e.event_date >= berlin_today)
      and not exists (
        select from public.event_distances d
        where d.event_id = e.id and d.distance_km >= 4 and d.distance_km < 'Infinity'::numeric
      )
  ) then
    raise exception using errcode = '23514',
      message = 'At least one officially offered walking distance must be 4 km or longer.',
      detail = 'uhl_calendar_minimum_distance';
  end if;
  return null;
end;
$$;

revoke all on function public.uhl_lock_calendar_distance_events() from public, anon, authenticated;
revoke all on function public.uhl_check_calendar_minimum_distance() from public, anon, authenticated;

create trigger uhl_calendar_distance_event_lock
after insert or update of event_id, distance_km or delete on public.event_distances
for each row execute function public.uhl_lock_calendar_distance_events();

-- Check final state so replacing or adding multiple distances works atomically.
-- Past events can still be maintained by the existing sports approval flow.
create constraint trigger uhl_calendar_minimum_on_event
after insert or update on public.events_master deferrable initially deferred
for each row execute function public.uhl_check_calendar_minimum_distance();

create constraint trigger uhl_calendar_minimum_on_distance
after insert or update of event_id, distance_km or delete on public.event_distances
deferrable initially deferred
for each row execute function public.uhl_check_calendar_minimum_distance();

commit;

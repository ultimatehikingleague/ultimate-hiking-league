begin;

alter table uhl_reviews_private.organizers add column canonical_id bigint references uhl_reviews_private.organizers(id),
  add check (canonical_id is distinct from id);
create table uhl_reviews_private.organizer_entities (
  id bigint generated always as identity primary key, legal_name text not null unique
);
create table uhl_reviews_private.organizer_entity_links (
  organizer_id bigint not null references uhl_reviews_private.organizers(id),
  entity_id bigint not null references uhl_reviews_private.organizer_entities(id),
  primary key(organizer_id,entity_id)
);
create table uhl_reviews_private.organizer_aliases (
  organizer_id bigint not null references uhl_reviews_private.organizers(id),
  name text not null check (length(btrim(name))>0),
  kind text not null check (kind in ('former','variant','legal')),
  primary key(organizer_id,name,kind)
);
create table uhl_reviews_private.organizer_account_grants (
  organizer_id bigint not null references uhl_reviews_private.organizers(id),
  account_id uuid not null references auth.users(id) on delete cascade,
  verified_at timestamptz not null, revoked_at timestamptz,
  primary key(organizer_id,account_id),
  check (revoked_at is null or revoked_at>=verified_at)
);
alter table uhl_reviews_private.organizer_account_grants enable row level security;
create table uhl_reviews_private.edition_cooperations (
  event_id bigint not null references uhl_reviews_private.editions(event_id),
  organizer_id bigint not null references uhl_reviews_private.organizers(id),
  primary key(event_id,organizer_id)
);
create table uhl_reviews_private.organizer_cleanup_journal (
  kind text not null, row_id bigint not null, before_state jsonb, after_state jsonb not null,
  primary key(kind,row_id)
);
alter table uhl_reviews_private.organizer_entities enable row level security;
alter table uhl_reviews_private.organizer_entity_links enable row level security;
alter table uhl_reviews_private.organizer_aliases enable row level security;
alter table uhl_reviews_private.edition_cooperations enable row level security;
alter table uhl_reviews_private.organizer_cleanup_journal enable row level security;

create function uhl_reviews_private.organizer_name_key(p_name text) returns text
language sql immutable set search_path='' as $$
  select regexp_replace(translate(lower(coalesce(p_name,'')),
    'äöüáàâãåéèêëíìîïóòôõúùûçñšžčřý','aouaaaaaeeeeiiiioooouuucnszcry'),'[^[:alnum:]]','','g')
$$;

create function uhl_reviews_private.organizer_name_matches(p_name text) returns table(id bigint)
language sql stable set search_path='' as $$
  select distinct coalesce(o.canonical_id,o.id)
  from uhl_reviews_private.organizers o left join uhl_reviews_private.organizer_aliases a on a.organizer_id=o.id
  where uhl_reviews_private.organizer_name_key(p_name)<>'' and (
    uhl_reviews_private.organizer_name_key(o.name)=uhl_reviews_private.organizer_name_key(p_name)
    or uhl_reviews_private.organizer_name_key(a.name)=uhl_reviews_private.organizer_name_key(p_name))
$$;

create function public.uhl_resolve_organizer_slug(p_slug text) returns text
language sql stable security definer set search_path='' as $$
  select target.slug from uhl_reviews_private.organizers o join uhl_reviews_private.organizers target
    on target.id=coalesce(o.canonical_id,o.id) where o.slug=p_slug
$$;
revoke all on function public.uhl_resolve_organizer_slug(text) from public;
grant execute on function public.uhl_resolve_organizer_slug(text) to anon,authenticated;

create function uhl_reviews_private.protect_organizer_name() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(20261214,1);
  if tg_op='UPDATE' then
    if old.name is not distinct from new.name then return new; end if;
  elsif exists(select 1 from uhl_reviews_private.organizers where slug=new.slug) then
    return new;
  end if;
  if exists(select 1 from uhl_reviews_private.organizer_name_matches(new.name) x where x.id is distinct from new.id) then
    raise exception 'review_target_exists';
  end if;
  if tg_op='UPDATE' then
    insert into uhl_reviews_private.organizer_aliases values(new.id,old.name,'former') on conflict do nothing;
  end if;
  return new;
end
$$;
create trigger uhl_organizer_name_guard before insert or update of name on uhl_reviews_private.organizers
for each row execute function uhl_reviews_private.protect_organizer_name();

create or replace function public.uhl_review_assignment_overview() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  perform uhl_reviews_private.assert_admin();
  select jsonb_build_object(
    'editions', coalesce((select jsonb_agg(to_jsonb(x) order by x.date desc nulls last,x.title,x.id) from (
      select e.id::text,coalesce(e.title,'Veranstaltung') title,e.event_date date,e.city,
        e.country_code country,e.brand,a.series_id::text,a.organizer_id::text,
        coalesce(r.total,0) review_count
      from public.events_master e
      left join uhl_reviews_private.editions a on a.event_id=e.id
      left join (select event_id,count(*) total from uhl_reviews_private.reviews
        where event_id is not null group by event_id) r on r.event_id=e.id
    ) x),'[]'),
    'series',coalesce((select jsonb_agg(jsonb_build_object('id',id::text,'name',name,'locality',locality)
      order by name,locality,id) from uhl_reviews_private.series),'[]'),
    'organizers',coalesce((select jsonb_agg(jsonb_build_object('id',o.id::text,'name',o.name,'aliases',coalesce((
        select jsonb_agg(distinct a.name order by a.name) from uhl_reviews_private.organizer_aliases a
        join uhl_reviews_private.organizers src on src.id=a.organizer_id
        where coalesce(src.canonical_id,src.id)=o.id
      ),'[]'::jsonb))
      order by o.name,o.id) from uhl_reviews_private.organizers o where o.canonical_id is null),'[]')
  ) into result;
  return result;
end
$$;

create or replace function public.uhl_organizer_review_summary(p_slug text)
returns table(name text, score numeric, review_count bigint)
language sql stable security definer set search_path = '' as $$
  select o.name,s.score,coalesce(s.review_count,0)
  from uhl_reviews_private.organizers o left join uhl_reviews_private.summaries s
    on s.kind='organizer' and s.target_id=o.id where o.slug=public.uhl_resolve_organizer_slug(p_slug)
$$;

create or replace function public.uhl_public_reviews(p_event bigint, p_organizer text, p_before bigint default null)
returns table(id bigint, stars smallint[], comments text[], author_name text)
language sql stable security definer set search_path = '' as $$
  select r.id,
         case when p_organizer is null then r.stars[1:6] else r.stars[7:7] end,
         case when p_organizer is null then r.comments[1:6] else r.comments[7:7] end,
         r.author_name
  from uhl_reviews_private.published r
  where (p_before is null or r.id < p_before) and
    ((p_organizer is null and r.series_id=(select series_id from uhl_reviews_private.editions where event_id=p_event))
    or (p_organizer is not null and r.organizer_id=(select id from uhl_reviews_private.organizers where slug=public.uhl_resolve_organizer_slug(p_organizer))))
  order by r.id desc limit 20
$$;

create or replace function public.uhl_assign_review_edition(
  p_event bigint, p_series_slug text,p_series_name text,p_organizer_slug text,p_organizer_name text
) returns void language plpgsql security definer set search_path = '' as $$
declare locality text; series_key bigint; organizer_key bigint; current_edition record;
begin
  perform uhl_reviews_private.assert_admin();
  select city into locality from public.events_master where id=p_event for update;
  if not found then raise exception 'review_event_missing'; end if;
  select * into current_edition from uhl_reviews_private.editions where event_id=p_event for update;
  insert into uhl_reviews_private.series(slug,name,locality)
    values(p_series_slug,btrim(p_series_name),locality) on conflict(slug) do nothing;
  select id into series_key from uhl_reviews_private.series where slug=p_series_slug;
  insert into uhl_reviews_private.organizers(slug,name)
    values(p_organizer_slug,btrim(p_organizer_name)) on conflict(slug) do nothing;
  select coalesce(canonical_id,id) into organizer_key from uhl_reviews_private.organizers where slug=p_organizer_slug;
  if (current_edition.series_id,current_edition.organizer_id) is distinct from (series_key,organizer_key)
      and exists(select 1 from uhl_reviews_private.reviews where event_id=p_event) then
    raise exception 'review_assignment_in_use';
  end if;
  insert into uhl_reviews_private.editions(event_id,series_id,organizer_id)
  values(p_event,series_key,organizer_key) on conflict(event_id) do update
    set series_id=excluded.series_id,organizer_id=excluded.organizer_id;
end
$$;

create or replace function uhl_reviews_private.reuse_edition_assignment()
returns trigger language plpgsql security definer set search_path='' as $$
declare match record;
begin
  if new.event_date is null or new.city is null or new.country_code is null or new.brand is null
    or uhl_reviews_private.catalog_host(new.official_url)='' then return new; end if;
  select min(a.series_id) series_id,min(a.organizer_id) organizer_id,
      count(distinct (a.series_id,a.organizer_id)) matches into match
  from uhl_reviews_private.editions a join public.events_master prior on prior.id=a.event_id
  where upper(prior.country_code)=upper(new.country_code)
    and uhl_reviews_private.catalog_key(prior.city)=uhl_reviews_private.catalog_key(new.city)
    and uhl_reviews_private.catalog_title(prior.title,prior.event_date)=uhl_reviews_private.catalog_title(new.title,new.event_date)
    and (uhl_reviews_private.catalog_key(prior.brand)=uhl_reviews_private.catalog_key(new.brand)
      or (new.brand is not null and (select array_agg(id order by id) from uhl_reviews_private.organizer_name_matches(new.brand))=array[a.organizer_id]))
    and uhl_reviews_private.catalog_host(prior.official_url)=uhl_reviews_private.catalog_host(new.official_url);
  if match.matches=1 then
    -- Serialize reuse within this series so two concurrent imports cannot create an
    -- unreviewed same-year association. Explicit admin associations stay possible.
    perform 1 from uhl_reviews_private.series where id=match.series_id for update;
    if not exists (
      select 1 from uhl_reviews_private.editions e join public.events_master m on m.id=e.event_id
      where e.series_id=match.series_id and extract(year from m.event_date)=extract(year from new.event_date)
    ) then
      insert into uhl_reviews_private.editions(event_id,series_id,organizer_id)
      values(new.id,match.series_id,match.organizer_id) on conflict do nothing;
    end if;
  end if;
  return new;
end
$$;

create or replace function public.uhl_save_review_assignments(p_editions jsonb,p_series bigint,p_organizer bigint,
  p_new_series text,p_new_organizer text) returns integer
language plpgsql security definer set search_path='' as $$
declare item record; event_city text; first_city text; existing_series bigint;
  existing_organizer bigint; series_target record; organizer_target record; written integer:=0;
begin
  perform uhl_reviews_private.assert_admin();
  if p_organizer is not null then
    select coalesce(canonical_id,id) into p_organizer from uhl_reviews_private.organizers where id=p_organizer;
    if not found then raise exception 'review_target_missing'; end if;
  end if;
  if jsonb_typeof(p_editions) is distinct from 'array' or jsonb_array_length(p_editions) not between 1 and 100 then
    raise exception 'review_invalid_batch';
  end if;
  if (p_series is not null and p_new_series is not null)
    or (p_organizer is not null and p_new_organizer is not null)
    or (p_new_series is not null and char_length(btrim(p_new_series)) not between 1 and 200)
    or (p_new_organizer is not null and char_length(btrim(p_new_organizer)) not between 1 and 200)
    or (p_series is null and p_organizer is null and p_new_series is null and p_new_organizer is null) then
    raise exception 'review_invalid_target';
  end if;
  if exists(select 1 from jsonb_to_recordset(p_editions) x(id bigint) group by id having count(*)>1) then
    raise exception 'review_duplicate_edition';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(20261214,1);
  for item in select * from jsonb_to_recordset(p_editions) x(id bigint,series_id bigint,organizer_id bigint) order by id loop
    select e.city into event_city from public.events_master e where e.id=item.id for update;
    if not found then raise exception 'review_event_missing'; end if;
    select series_id,organizer_id into existing_series,existing_organizer
      from uhl_reviews_private.editions where event_id=item.id for update;
    if (existing_series,existing_organizer) is distinct from (item.series_id,item.organizer_id) then
      raise exception 'review_assignment_changed';
    end if;
    if (p_new_series is not null or p_new_organizer is not null or
        (coalesce(p_series,existing_series),coalesce(p_organizer,existing_organizer))
        is distinct from (existing_series,existing_organizer))
      and exists(select 1 from uhl_reviews_private.reviews where event_id=item.id) then
      raise exception 'review_assignment_in_use';
    end if;
    if first_city is null then first_city:=nullif(btrim(event_city),''); end if;
  end loop;
  if p_new_series is not null then
    if exists(select 1 from uhl_reviews_private.series where uhl_reviews_private.catalog_key(name)=uhl_reviews_private.catalog_key(p_new_series)) then
      raise exception 'review_target_exists';
    end if;
    insert into uhl_reviews_private.series(slug,name,locality)
      values('reihe-'||replace(pg_catalog.gen_random_uuid()::text,'-',''),btrim(p_new_series),coalesce(first_city,'—'))
      returning id into p_series;
  end if;
  if p_new_organizer is not null then
    if exists(select 1 from uhl_reviews_private.organizers where uhl_reviews_private.catalog_key(name)=uhl_reviews_private.catalog_key(p_new_organizer)) then
      raise exception 'review_target_exists';
    end if;
    insert into uhl_reviews_private.organizers(slug,name)
      values('veranstalter-'||replace(pg_catalog.gen_random_uuid()::text,'-',''),btrim(p_new_organizer))
      returning id into p_organizer;
  end if;
  for item in select * from jsonb_to_recordset(p_editions) x(id bigint,series_id bigint,organizer_id bigint) order by id loop
    select slug,name into series_target from uhl_reviews_private.series where id=coalesce(p_series,item.series_id);
    select slug,name into organizer_target from uhl_reviews_private.organizers where id=coalesce(p_organizer,item.organizer_id);
    if series_target.slug is null or organizer_target.slug is null then raise exception 'review_target_missing'; end if;
    if (coalesce(p_series,item.series_id),coalesce(p_organizer,item.organizer_id)) is distinct from (item.series_id,item.organizer_id) then
      -- Targets already exist. The existing write path retains its review guard.
      perform public.uhl_assign_review_edition(item.id,series_target.slug,series_target.name,organizer_target.slug,organizer_target.name);
      written:=written+1;
    end if;
  end loop;
  return written;
end
$$;

create or replace function public.uhl_rename_review_target(p_kind text,p_slug text,p_name text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform uhl_reviews_private.assert_admin();
  if p_kind='organizer' then
    update uhl_reviews_private.organizers set name=btrim(p_name) where slug=public.uhl_resolve_organizer_slug(p_slug);
  elsif p_kind='series' then
    update uhl_reviews_private.series set name=btrim(p_name) where slug=p_slug;
  else raise exception 'review_target_missing';
  end if;
  if not found then raise exception 'review_target_missing'; end if;
end
$$;

commit;

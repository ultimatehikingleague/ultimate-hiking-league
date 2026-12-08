begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('calendar-images', 'calendar-images', false, 245760, array['image/webp']);

create function public.calendar_image_key(value text) returns text
language sql immutable set search_path = '' as $$
  select lower(regexp_replace(btrim(normalize(coalesce(value, ''), NFC)), '[[:space:]]+', ' ', 'g'))
$$;

create function public.calendar_images_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid())
$$;
revoke all on function public.calendar_images_admin() from public;
grant execute on function public.calendar_images_admin() to anon, authenticated;

create table public.calendar_images (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'draft' check (status in ('draft','approved','disabled')),
  title text not null check (length(btrim(title)) between 1 and 300),
  author text not null check (length(btrim(author)) between 1 and 300),
  license text not null check (license in ('PDM 1.0','CC0 1.0','CC BY 4.0','CC BY-SA 4.0','CC BY 3.0','CC BY-SA 3.0')),
  source_url text not null check (source_url ~ '^https://[^[:space:]]+$' and length(source_url) <= 2000),
  rights_evidence text not null check (length(btrim(rights_evidence)) between 1 and 4000),
  edits text not null default '' check (length(edits) <= 2000),
  approved_at timestamptz,
  approved_by uuid,
  check (status <> 'approved' or (approved_at is not null and approved_by is not null)),
  created_at timestamptz not null default now()
);

create table public.calendar_image_tags (
  id bigint generated always as identity primary key,
  image_id uuid not null references public.calendar_images(id) on delete cascade,
  kind text not null check (kind in ('place','region','landscape','standard')),
  country text not null default '' check (country = '' or country ~ '^[A-Z]{2}$'),
  city text not null default '' check (city = public.calendar_image_key(city) and length(city) <= 160),
  region text not null default '' check (region = public.calendar_image_key(region) and length(region) <= 160),
  category text not null default '' check (category = public.calendar_image_key(category) and length(category) <= 100),
  season text not null default '' check (season in ('','spring','summer','autumn','winter')),
  unique (image_id, kind, country, city, region, category, season),
  check (case kind
    when 'place' then country <> '' and city <> '' and category = ''
    when 'region' then country <> '' and city = '' and region <> '' and season = ''
    when 'landscape' then country = '' and city = '' and region = '' and category <> ''
    when 'standard' then country = '' and city = '' and region = '' and category = '' and season = ''
    else false end)
);
create index calendar_image_tags_match on public.calendar_image_tags (country, city, region, category, season);

create table public.calendar_image_places (
  country text not null check (country ~ '^[A-Z]{2}$'),
  city text not null check (city = public.calendar_image_key(city) and length(city) between 1 and 160),
  region text not null check (region = public.calendar_image_key(region) and length(region) <= 160),
  category text not null default '' check (category = public.calendar_image_key(category) and length(category) <= 100),
  primary key (country, city, region)
);

create table public.calendar_event_image_context (
  event_id bigint primary key references public.events_master(id) on delete cascade,
  region text not null default '' check (region = public.calendar_image_key(region) and length(region) <= 160),
  category text not null default '' check (category = public.calendar_image_key(category) and length(category) <= 100),
  image_id uuid references public.calendar_images(id) on delete set null
);

alter table public.calendar_images enable row level security;
alter table public.calendar_image_tags enable row level security;
alter table public.calendar_image_places enable row level security;
alter table public.calendar_event_image_context enable row level security;
create policy manage_calendar_images on public.calendar_images for all to authenticated
  using (public.calendar_images_admin()) with check (public.calendar_images_admin());
create policy manage_calendar_image_tags on public.calendar_image_tags for all to authenticated
  using (public.calendar_images_admin()) with check (public.calendar_images_admin());
create policy manage_calendar_image_places on public.calendar_image_places for all to authenticated
  using (public.calendar_images_admin()) with check (public.calendar_images_admin());
create policy manage_calendar_event_image_context on public.calendar_event_image_context for all to authenticated
  using (public.calendar_images_admin()) with check (public.calendar_images_admin());

revoke all on public.calendar_images, public.calendar_image_tags, public.calendar_image_places, public.calendar_event_image_context from public, anon, authenticated;
grant select on public.calendar_images, public.calendar_image_tags to authenticated;
grant select, insert, update, delete on public.calendar_image_places, public.calendar_event_image_context to authenticated;

create function public.calendar_image_published(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.calendar_images where id = p_id and status = 'approved')
$$;
revoke all on function public.calendar_image_published(uuid) from public;
grant execute on function public.calendar_image_published(uuid) to anon, authenticated;

create policy calendar_images_approved_download on storage.objects for select to anon, authenticated
  using (bucket_id = 'calendar-images' and case
    when name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$'
    then public.calendar_image_published(split_part(name, '.', 1)::uuid) else false end);
create policy calendar_images_admin_preview on storage.objects for select to authenticated
  using (bucket_id = 'calendar-images' and public.calendar_images_admin());
create policy calendar_images_admin_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'calendar-images' and public.calendar_images_admin()
    and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$');
create policy calendar_images_admin_orphan_cleanup on storage.objects for delete to authenticated
  using (bucket_id = 'calendar-images' and public.calendar_images_admin()
    and not exists (select 1 from public.calendar_images where id::text || '.webp' = storage.objects.name));

-- Scope restrictions also apply if unrelated permissive Storage policies exist.
create policy calendar_images_read_scope on storage.objects as restrictive for select to anon, authenticated
  using (bucket_id <> 'calendar-images' or public.calendar_images_admin() or case
    when name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$'
    then public.calendar_image_published(split_part(name, '.', 1)::uuid) else false end);
create policy calendar_images_insert_scope on storage.objects as restrictive for insert to anon, authenticated
  with check (bucket_id <> 'calendar-images' or (public.calendar_images_admin()
    and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$'));
create policy calendar_images_immutable_files on storage.objects as restrictive for update to anon, authenticated
  using (bucket_id <> 'calendar-images') with check (bucket_id <> 'calendar-images');
create function public.calendar_image_may_remove(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.calendar_images_admin() and not exists
    (select 1 from public.calendar_images where id::text || '.webp' = p_name)
$$;
revoke all on function public.calendar_image_may_remove(text) from public;
grant execute on function public.calendar_image_may_remove(text) to anon, authenticated;
create policy calendar_images_delete_scope on storage.objects as restrictive for delete to anon, authenticated
  using (bucket_id <> 'calendar-images' or public.calendar_image_may_remove(name));

create function public.calendar_image_save(p_id uuid, p_asset jsonb, p_tags jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  if not public.calendar_images_admin() then raise exception 'Administrator required' using errcode = '42501'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'calendar-images' and name = p_id::text || '.webp') then
    raise exception 'Missing image file';
  end if;
  if jsonb_typeof(p_tags) is distinct from 'array' or jsonb_array_length(p_tags) > 100 then
    raise exception 'Invalid image assignments';
  end if;
  if p_asset->>'status' = 'approved' and p_asset->'rights_confirmed' is distinct from 'true'::jsonb then
    raise exception 'Commercial use and adaptations must be reviewed before approval';
  end if;
  insert into public.calendar_images (id,status,title,author,license,source_url,rights_evidence,edits,approved_at,approved_by)
  values (p_id,p_asset->>'status',btrim(p_asset->>'title'),btrim(p_asset->>'author'),p_asset->>'license',
    btrim(p_asset->>'source_url'),btrim(p_asset->>'rights_evidence'),coalesce(btrim(p_asset->>'edits'),''),
    case when p_asset->>'status'='approved' then now() end,
    case when p_asset->>'status'='approved' then auth.uid() end)
  on conflict (id) do update set status=excluded.status,title=excluded.title,author=excluded.author,
    license=excluded.license,source_url=excluded.source_url,rights_evidence=excluded.rights_evidence,edits=excluded.edits,
    approved_at=excluded.approved_at,approved_by=excluded.approved_by;
  delete from public.calendar_image_tags where image_id = p_id;
  insert into public.calendar_image_tags (image_id,kind,country,city,region,category,season)
  select distinct p_id,t.kind,upper(btrim(coalesce(t.country,''))),public.calendar_image_key(t.city),
    public.calendar_image_key(t.region),public.calendar_image_key(t.category),coalesce(t.season,'')
  from jsonb_to_recordset(p_tags) as t(kind text,country text,city text,region text,category text,season text);
  return p_id;
end $$;
revoke all on function public.calendar_image_save(uuid,jsonb,jsonb) from public;
grant execute on function public.calendar_image_save(uuid,jsonb,jsonb) to authenticated;

create function public.calendar_image_pick(p_city text, p_country text, p_region text, p_category text,
  p_date date, p_seed text, p_override uuid default null)
returns table (image_id uuid, priority integer)
language sql stable set search_path = '' as $$
  with input as (
    select public.calendar_image_key(p_city) city, upper(btrim(coalesce(p_country,''))) country,
      public.calendar_image_key(p_region) region, public.calendar_image_key(p_category) category,
      case when p_date is null then '' when extract(month from p_date) in (12,1,2) then 'winter'
        when extract(month from p_date) between 3 and 5 then 'spring'
        when extract(month from p_date) between 6 and 8 then 'summer' else 'autumn' end season
  ), known_places as (
    select p.region,p.category from public.calendar_image_places p,input i where p.country=i.country and p.city=i.city
    union
    select t.region,'' from public.calendar_image_tags t,input i
      where t.kind='place' and t.country=i.country and t.city=i.city and t.region<>''
        and not exists (select 1 from public.calendar_image_places p where p.country=i.country and p.city=i.city and p.region=t.region)
  ), place_context as (
    select i.city,i.country,i.season,
      coalesce(nullif(i.region,''),case when count(k.region)=1 then min(k.region) end,'') region,
      coalesce(nullif(i.category,''),case when count(k.region)=1 then min(k.category) end,'') category,
      (i.region<>'' or count(distinct k.region)<=1) unambiguous
    from input i left join known_places k on i.region='' or k.region=i.region
    group by i.city,i.country,i.region,i.category,i.season
  ), ranked as (
    select a.id,case when a.license in ('PDM 1.0','CC0 1.0') then 0 else 1 end license_rank,case
      when a.id=p_override then 1
      when t.kind='place' and c.unambiguous and t.country=c.country and t.city=c.city
        and t.region=c.region and t.season<>'' and t.season=c.season then 2
      when t.kind='place' and c.unambiguous and t.country=c.country and t.city=c.city
        and t.region=c.region and t.season='' then 3
      when t.kind='region' and c.unambiguous and t.country=c.country and t.region=c.region
        and (t.category='' or t.category=c.category) then 4
      when t.kind='landscape' and t.category=c.category and t.season<>'' and t.season=c.season then 5
      when t.kind='landscape' and t.category=c.category and t.season='' then 6
      when t.kind='standard' then 7
    end priority
    from place_context c cross join public.calendar_images a
    left join public.calendar_image_tags t on t.image_id=a.id
    where a.status='approved'
  )
  select id,min(priority) from ranked where priority is not null group by id
  order by min(priority), min(license_rank), md5(coalesce(p_seed,'') || ':' || id::text),id limit 1
$$;
revoke all on function public.calendar_image_pick(text,text,text,text,date,text,uuid) from public;

create function public.calendar_event_photos(p_slugs text[])
returns table (slug text, image_id uuid, title text, author text, license text, source_url text, edits text, priority integer)
language sql stable security definer set search_path = '' as $$
  select e.slug, a.id,a.title,a.author,a.license,a.source_url,a.edits,p.priority
  from public.events_master e
  left join public.calendar_event_image_context c on c.event_id=e.id
  cross join lateral public.calendar_image_pick(e.city,e.country_code,c.region,c.category,e.event_date,e.slug,c.image_id) p
  join public.calendar_images a on a.id=p.image_id
  where e.slug=any(p_slugs[1:100])
$$;
revoke all on function public.calendar_event_photos(text[]) from public;
grant execute on function public.calendar_event_photos(text[]) to anon,authenticated;

create function public.calendar_image_suggestion(p_city text,p_country text,p_region text,p_category text,p_date date,p_seed text)
returns table (image_id uuid,priority integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.calendar_images_admin() then raise exception 'Administrator required' using errcode = '42501'; end if;
  return query select * from public.calendar_image_pick(p_city,p_country,p_region,p_category,p_date,p_seed);
end $$;
revoke all on function public.calendar_image_suggestion(text,text,text,text,date,text) from public;
grant execute on function public.calendar_image_suggestion(text,text,text,text,date,text) to authenticated;

create function public.calendar_image_coverage()
returns table (city text,country text,country_code text,region text,event_count bigint,has_place_photo boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.calendar_images_admin() then raise exception 'Administrator required' using errcode = '42501'; end if;
  return query
    with places as (
      select min(btrim(e.city)) city,min(e.country) country,upper(btrim(coalesce(e.country_code,''))) code,
        public.calendar_image_key(e.city) city_key,coalesce(nullif(c.region,''),p.region,'') region,count(*) n
      from public.events_master e
      left join public.calendar_event_image_context c on c.event_id=e.id
      left join lateral (
        select case when count(*)=1 then min(x.region) end region
        from (
          select x.region from public.calendar_image_places x
          where x.city=public.calendar_image_key(e.city) and x.country=upper(btrim(coalesce(e.country_code,'')))
          union
          select x.region from public.calendar_image_tags x
          where x.kind='place' and x.region<>'' and x.city=public.calendar_image_key(e.city)
            and x.country=upper(btrim(coalesce(e.country_code,'')))
        ) x
      ) p on true
      where public.calendar_image_key(e.city)<>''
      group by public.calendar_image_key(e.city),upper(btrim(coalesce(e.country_code,''))),
        case when btrim(coalesce(e.country_code,''))='' then public.calendar_image_key(e.country) else '' end,
        coalesce(nullif(c.region,''),p.region,'')
    )
    select p.city,p.country,p.code,p.region,p.n,exists (
      select 1 from public.calendar_image_tags t join public.calendar_images a on a.id=t.image_id
      where t.kind='place' and t.country=p.code and t.city=p.city_key and t.region=p.region and a.status='approved'
      and (p.region<>'' or not exists (
        select 1 from public.calendar_image_places x where x.country=p.code and x.city=p.city_key and x.region<>''
        union all
        select 1 from public.calendar_image_tags x where x.kind='place' and x.country=p.code and x.city=p.city_key and x.region<>''
      ))
    ) from places p order by p.country,p.city,p.region;
end $$;
revoke all on function public.calendar_image_coverage() from public;
grant execute on function public.calendar_image_coverage() to authenticated;

notify pgrst, 'reload schema';
commit;

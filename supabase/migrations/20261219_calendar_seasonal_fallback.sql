begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('calendar-images-public', 'calendar-images-public', true, 245760, array['image/webp']);

-- Admin previews use the original in the private bucket. Ordinary visitors use
-- the public object endpoint, which deliberately bypasses SELECT policies.
drop policy calendar_images_approved_download on storage.objects;
drop policy calendar_images_read_scope on storage.objects;
create policy calendar_images_read_scope on storage.objects as restrictive for select to anon, authenticated
  using (bucket_id not in ('calendar-images','calendar-images-public') or public.calendar_images_admin());
create policy calendar_images_public_admin_read on storage.objects for select to authenticated
  using (bucket_id = 'calendar-images-public' and public.calendar_images_admin());

create function public.calendar_image_may_publish(p_name text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not public.calendar_images_admin()
    or p_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$'
    then return false; end if;
  -- Serialize publication against changes to the approval row.
  perform 1 from public.calendar_images
    where id = split_part(p_name, '.', 1)::uuid and status = 'approved'
    for update;
  return found;
end $$;
revoke all on function public.calendar_image_may_publish(text) from public;
grant execute on function public.calendar_image_may_publish(text) to anon, authenticated;

create policy calendar_images_public_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'calendar-images-public' and public.calendar_images_admin());
create policy calendar_images_public_insert_scope on storage.objects as restrictive for insert to anon, authenticated
  with check (case when bucket_id = 'calendar-images-public' then public.calendar_image_may_publish(name) else true end);
create policy calendar_images_public_immutable on storage.objects as restrictive for update to anon, authenticated
  using (bucket_id <> 'calendar-images-public') with check (bucket_id <> 'calendar-images-public');
create policy calendar_images_public_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'calendar-images-public' and public.calendar_images_admin());
create policy calendar_images_public_delete_scope on storage.objects as restrictive for delete to anon, authenticated
  using (bucket_id <> 'calendar-images-public' or public.calendar_images_admin());

create function public.calendar_image_require_unpublished() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (tg_op = 'DELETE' or new.status <> 'approved') and exists (
    select 1 from storage.objects where bucket_id = 'calendar-images-public' and name = old.id::text || '.webp'
  ) then
    raise exception 'Remove the public Storage object before withdrawing approval' using errcode = '23514';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
revoke all on function public.calendar_image_require_unpublished() from public;
create trigger calendar_image_require_unpublished
  before update of status or delete on public.calendar_images
  for each row execute function public.calendar_image_require_unpublished();

create function public.calendar_image_category(p_city text, p_country text, p_seed text)
returns text language sql immutable set search_path = '' as $$
  with input as (
    select public.calendar_image_key(p_city) city, upper(btrim(coalesce(p_country,''))) country,
      regexp_replace(public.calendar_image_key(p_seed), '[-_/]+', ' ', 'g') words
  ), matches as (
    select candidate.category
    from input i cross join lateral (values
      ('urban', i.country || ':' || i.city in
        ('DE:karlsruhe','DE:oldenburg','DE:osnabrück','DE:zwickau')),
      ('alpin', i.country || ':' || i.city in
        ('AT:eisenerz','AT:gloggnitz','AT:niederau') or
        i.words ~ '(^| )(zillertal|allgäuer alpen|berner oberland|alpine challenge)( |$)'),
      ('mittelgebirge', i.words ~ '(^| )(harzmarsch|harzblick|harzer hexen|harz|eifel|rennsteig|erzgebirge|schwarzwald|teutoburger wald|shropshire hills|chiltern hills)( |$)'),
      ('wald', i.words ~ '(^| )(waldwanderung|boswandeling|forest walk|woodland walk)( |$)'),
      ('küste', i.country || ':' || i.city in
        ('DE:rostock','DE:wieck auf darß','DE:rövershagen','DK:bornholm','NL:hollum') or
        i.words ~ '(^| )(ostseeweg|jurassic coast|coastal path|shore walk|kustwandeling)( |$)'),
      ('ländlich', i.words ~ '(^| )(countryside walk|rural walk|weinwanderung|vineyard walk)( |$)')
    ) as candidate(category,matches) where candidate.matches
  )
  select case when count(*)=1 then min(category) else 'neutral' end from matches
$$;
revoke all on function public.calendar_image_category(text,text,text) from public;

create or replace function public.calendar_image_pick(p_city text, p_country text, p_region text, p_category text,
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
      coalesce(nullif(i.category,''),case when count(k.region)=1 then nullif(min(k.category),'') end,
        public.calendar_image_category(i.city,i.country,p_seed)) category,
      (i.region<>'' or count(distinct k.region)<=1) unambiguous
    from input i left join known_places k on i.region='' or k.region=i.region
    group by i.city,i.country,i.region,i.category,i.season
  ), ranked as (
    select a.id,case when a.license in ('PDM 1.0','CC0 1.0') then 0 else 1 end license_rank,
      case when t.kind='standard' then 1 else 0 end standard_rank,case
      when a.id=p_override then 1
      when t.kind='place' and c.unambiguous and t.country=c.country and t.city=c.city
        and t.region=c.region and t.season<>'' and t.season=c.season then 2
      when t.kind='place' and c.unambiguous and t.country=c.country and t.city=c.city
        and t.region=c.region and t.season='' then 3
      when t.kind='region' and c.unambiguous and t.country=c.country and t.region=c.region
        and (t.category='' or t.category=c.category) then 4
      when t.kind='landscape' and t.category=c.category and c.category<>'neutral' and t.season<>'' and t.season=c.season then 5
      when t.kind='landscape' and t.category=c.category and c.category<>'neutral' and t.season='' then 6
      when t.kind='landscape' and t.category='neutral' and t.season<>'' and t.season=c.season then 7
      when t.kind='standard' then 7
    end priority
    from place_context c cross join public.calendar_images a
    left join public.calendar_image_tags t on t.image_id=a.id
    where a.status='approved' and exists (
      select 1 from storage.objects o where o.bucket_id='calendar-images-public' and o.name=a.id::text || '.webp'
    )
  )
  select id,min(priority) from ranked where priority is not null group by id
  order by min(priority), min(standard_rank) filter (where priority=7), min(license_rank), md5(coalesce(p_seed,'') || ':' || id::text),id limit 1
$$;

commit;

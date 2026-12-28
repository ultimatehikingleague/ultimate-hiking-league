begin;
alter table public.calendar_images
  drop constraint calendar_images_license_check,
  add constraint calendar_images_license_check check (license in ('PDM 1.0','CC0 1.0','CC BY 4.0','CC BY-SA 4.0','CC BY 3.0','CC BY-SA 3.0','UHL','UHL Rights')),
  add column prefer_local boolean not null default false,
  add column webp_hash text unique check (webp_hash ~ '^[0-9a-f]{64}$');
create or replace function public.calendar_image_save(p_id uuid, p_asset jsonb, p_tags jsonb) returns uuid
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
  if p_asset->>'license' in ('UHL','UHL Rights') and (jsonb_array_length(p_tags)=0 or
      exists(select 1 from jsonb_array_elements(p_tags) t where t->>'kind' is distinct from 'place')) then
    raise exception 'Ortszuordnung erforderlich';
  end if;
  insert into public.calendar_images (prefer_local,webp_hash,id,status,title,author,license,source_url,rights_evidence,edits,approved_at,approved_by)
  values (p_asset->>'license' in ('UHL','UHL Rights') and coalesce((p_asset->>'prefer_local')::boolean,true),
    p_asset->>'webp_hash',p_id,p_asset->>'status',btrim(p_asset->>'title'),btrim(p_asset->>'author'),p_asset->>'license',
    btrim(p_asset->>'source_url'),btrim(p_asset->>'rights_evidence'),coalesce(btrim(p_asset->>'edits'),''),
    case when p_asset->>'status'='approved' then now() end,
    case when p_asset->>'status'='approved' then auth.uid() end)
  on conflict (id) do update set prefer_local=excluded.prefer_local,status=excluded.status,title=excluded.title,author=excluded.author,
    license=excluded.license,source_url=excluded.source_url,rights_evidence=excluded.rights_evidence,edits=excluded.edits,
    approved_at=excluded.approved_at,approved_by=excluded.approved_by;
  delete from public.calendar_image_tags where image_id = p_id;
  insert into public.calendar_image_tags (image_id,kind,country,city,region,category,season)
  select distinct p_id,t.kind,upper(btrim(coalesce(t.country,''))),public.calendar_image_key(t.city),
    public.calendar_image_key(t.region),public.calendar_image_key(t.category),coalesce(t.season,'')
  from jsonb_to_recordset(p_tags) as t(kind text,country text,city text,region text,category text,season text);
  return p_id;
end $$;
revoke all on function public.calendar_image_save(uuid,jsonb,jsonb) from public,anon;
grant execute on function public.calendar_image_save(uuid,jsonb,jsonb) to authenticated;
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
    select a.id,a.prefer_local,case when a.license in ('PDM 1.0','CC0 1.0') then 0 else 1 end license_rank,
      case when t.kind='standard' then 1 else 0 end standard_rank,case
      when a.id=p_override then 1
      when t.kind='place' and c.unambiguous and t.country=c.country and t.city=c.city
        and (t.region=c.region or (a.license in ('UHL','UHL Rights') and t.region='' and (select count(distinct region) from known_places)<=1)) and t.season<>'' and t.season=c.season then 2
      when t.kind='place' and c.unambiguous and t.country=c.country and t.city=c.city
        and (t.region=c.region or (a.license in ('UHL','UHL Rights') and t.region='' and (select count(distinct region) from known_places)<=1)) and t.season='' then 3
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
  order by min(case when prefer_local and priority in (2,3) then 2
    when priority in (2,3) then 3 else priority end), min(priority), min(standard_rank) filter (where priority=7), min(license_rank), md5(coalesce(p_seed,'') || ':' || id::text),id limit 1
$$;

commit;

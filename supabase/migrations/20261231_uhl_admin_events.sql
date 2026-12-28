begin;
create schema uhl_event_admin;
revoke all on schema uhl_event_admin from public,anon,authenticated;

create table uhl_event_admin.changes(
 id bigint generated always as identity primary key,
 actor uuid not null, changed_at timestamptz not null default clock_timestamp(),
 event_id bigint not null, copied_from bigint, previous jsonb, current_data jsonb not null
);
create index on uhl_event_admin.changes(event_id,changed_at);
-- An exception belongs to an edition, never to every event in a namesake town.
create table uhl_event_admin.locations(
 event_id bigint primary key references public.events_master(id) on delete cascade,
 country_code text not null,city text not null,
 latitude double precision not null check(latitude between -90 and 90),
 longitude double precision not null check(longitude between -180 and 180)
);
revoke all on all tables in schema uhl_event_admin from public,anon,authenticated;

create or replace function public.event_explorer_info(ids bigint[]) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(row_to_json(result)), '[]'::jsonb) from (
 select e.id::bigint as event_id,o.id as organizer_id,o.name as organizer_name,
 coalesce(l.latitude,p.latitude) latitude,coalesce(l.longitude,p.longitude) longitude
 from public.events_master e
 left join uhl_reviews_private.editions d on d.event_id=e.id
 left join uhl_reviews_private.organizers a on a.id=d.organizer_id
 left join uhl_reviews_private.organizers o on o.id=coalesce(a.canonical_id,a.id)
 left join public.event_places p on p.country_code=e.country_code and p.city=e.city
 left join uhl_event_admin.locations l on l.event_id=e.id and l.country_code=e.country_code and l.city=e.city
 where e.id=any(ids) and e.event_date>=current_date-1
 ) result
$$;

create or replace view uhl_geo.unresolved as
 select e.id,e.event_date,e.country_code,e.city,e.title
 from public.events_master e
 left join public.event_places p on p.country_code=e.country_code and p.city=e.city
 left join uhl_event_admin.locations l on l.event_id=e.id and l.country_code=e.country_code and l.city=e.city
 where e.event_date >= (now() at time zone 'Europe/Berlin')::date and p.city is null and l.event_id is null;
revoke all on uhl_geo.unresolved from public,anon,authenticated;

create function public.uhl_admin_auth_count() returns bigint
language plpgsql stable security definer set search_path='' as $$
begin
 perform uhl_reviews_private.assert_admin();
 return (select count(*) from auth.users);
end $$;

create view uhl_event_admin.catalog as
 select e.id,e.slug,e.title,e.city,e.country,e.country_code,e.event_date,e.brand,e.description,e.official_url,e.status,
 d.series_id,d.organizer_id,s.name series,coalesce(o.name,e.brand) organizer,
 c.image_id,coalesce(c.region,'') region,coalesce(c.category,'') category,
 l.latitude lat,l.longitude lon,
 (select jsonb_agg(x.distance_km order by x.distance_km,x.id) from public.event_distances x where x.event_id=e.id) distances
 from public.events_master e left join uhl_reviews_private.editions d on d.event_id=e.id
 left join uhl_reviews_private.series s on s.id=d.series_id
 left join uhl_reviews_private.organizers a on a.id=d.organizer_id
 left join uhl_reviews_private.organizers o on o.id=coalesce(a.canonical_id,a.id)
 left join public.calendar_event_image_context c on c.event_id=e.id
 left join uhl_event_admin.locations l on l.event_id=e.id and l.country_code=e.country_code and l.city=e.city;

create view uhl_event_admin.images as
 select i.id,i.title,i.author,i.license,i.source_url,i.edits,
 (select string_agg(distinct concat_ws(' · ',nullif(t.country,''),nullif(t.region,''),nullif(t.city,''),
 nullif(t.category,''),nullif(t.season,'')), ' / ') from public.calendar_image_tags t where t.image_id=i.id) tags
 from public.calendar_images i where i.status='approved' and exists(
 select from storage.objects f where f.bucket_id='calendar-images-public' and f.name=i.id::text||'.webp');

create function public.uhl_admin_events(mode text, q jsonb default '{}') returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare term text:='%'||btrim(coalesce(q->>'search',''))||'%';
 skip int:=greatest(0,(q->>'page')::int)*12;
begin
 perform uhl_reviews_private.assert_admin();
 if mode='list' then
 return (select coalesce(jsonb_agg(x),'[]') from (
 select e.*,count(*) over() total from uhl_event_admin.catalog e
 where (term='%%' or e.id::text=btrim(q->>'search') or concat_ws(' ',title,city,country,country_code,brand,organizer,series) ilike term)
 and (nullif(q->>'country','') is null or e.country_code=upper(q->>'country') or e.country ilike '%'||(q->>'country')||'%')
 and (nullif(q->>'year','') is null or extract(year from event_date)::text=q->>'year')
 and (nullif(q->>'date','') is null or event_date=nullif(q->>'date','')::date)
 and (nullif(q->>'status','') is null or status=q->>'status')
 and (not coalesce((q->>'unresolved')::boolean,false) or exists(select from uhl_geo.unresolved u where u.id=e.id))
 order by event_date>=current_date desc nulls last,abs(event_date-current_date),id limit 12 offset skip) x);
 elsif mode='near' and jsonb_array_length(q)<=100 then
 return (select coalesce(jsonb_agg(x),'[]') from (
 select id::text key,title,city,country,country_code,brand,official_url,event_date,slug,coalesce(distances,'[]') distances
 from uhl_event_admin.catalog where exists(select from jsonb_array_elements_text(q) d(day)
 where event_date between day::date-2 and day::date+2))x);
 elsif mode='images' then
 return (select coalesce(jsonb_agg(x),'[]') from (
 select i.*,count(*) over() total from uhl_event_admin.images i
 where concat_ws(' ',title,tags,author) ilike term or tags ilike nullif(q->>'iso','')||' ·%'
 order by (tags ilike '%'||nullif(q->>'city','')||'%') desc nulls last,
 (tags ilike (q->>'country_code')||'%') desc nulls last,title,id limit 12 offset skip)x);
 elsif mode='targets' then
 return (select coalesce(jsonb_agg(x),'[]') from (
 select id,name,locality from uhl_reviews_private.series where q->>'kind'='series' and name ilike term
 union all select id,name,null from uhl_reviews_private.organizers where q->>'kind'='organizer' and canonical_id is null and name ilike term
 order by name,id limit 20)x);
 elsif mode='suggest' and jsonb_array_length(q)<=30 then
 return (select coalesce(jsonb_agg(jsonb_build_object(
 'lat',p.lat,'lon',p.lon,'ambiguous',p.n>1,'image',to_jsonb(i),'priority',pick.priority,
 'reuse',to_jsonb(prior),'organizers',o.ids,'series',s.ids) order by idx),'[]')
 from jsonb_array_elements(q) with ordinality r(v,idx)
 left join lateral (
 select count(distinct (latitude,longitude)) n,min(latitude) lat,min(longitude) lon
 from public.event_places where country_code=v->>'country_code' and
 (city=v->>'city' or (length(uhl_geo.place_key(v->>'city'))>=3 and
 uhl_geo.place_key(city)=uhl_geo.place_key(v->>'city') and not exists(
 select from public.event_places z where z.country_code=v->>'country_code' and z.city=v->>'city')))
 ) p on true
 left join lateral (select array_agg(distinct coalesce(canonical_id,id)) ids from uhl_reviews_private.organizers
 where uhl_reviews_private.catalog_key(name)=uhl_reviews_private.catalog_key(v->>'organizer')) o on true
 left join lateral (select array_agg(id) ids from uhl_reviews_private.series
 where uhl_reviews_private.catalog_key(name)=uhl_reviews_private.catalog_key(v->>'series')) s on true
 left join lateral (
 select min(s0.id) id,min(s0.name) name from public.events_master prior_event
 join uhl_reviews_private.editions d0 on d0.event_id=prior_event.id
 join uhl_reviews_private.series s0 on s0.id=d0.series_id
 join uhl_reviews_private.organizers a0 on a0.id=d0.organizer_id
 where prior_event.country_code=v->>'country_code' and public.calendar_image_key(prior_event.city)=public.calendar_image_key(v->>'city')
 and uhl_reviews_private.catalog_title(prior_event.title,prior_event.event_date)=uhl_reviews_private.catalog_title(v->>'title',nullif(v->>'event_date','')::date)
 and coalesce(a0.canonical_id,a0.id)=any(o.ids) and cardinality(o.ids)=1
 and extract(year from prior_event.event_date)<>extract(year from nullif(v->>'event_date','')::date)
 having count(distinct s0.id)=1) prior on true
 left join lateral public.calendar_image_pick(v->>'city',v->>'country_code',v->>'region',v->>'category',
 coalesce(nullif(v->>'event_date','')::date,current_date),v->>'slug',nullif(v->>'image_id','')::uuid) pick on true
 left join uhl_event_admin.images i on i.id=pick.image_id);
 else raise exception 'Unbekannte Abfrage'; end if;
end $$;

create function public.uhl_admin_save_event(v jsonb, expected jsonb default null) returns bigint
language plpgsql security definer set search_path='' as $$
declare
 eid bigint:=(v->>'id')::bigint; src bigint:=(v->>'source')::bigint;
 dt date:=(v->>'event_date')::date; code text:=v->>'country_code'; town text:=btrim(v->>'city');
 km numeric[]; old_data jsonb; target bigint; org bigint;
 orgname text:=nullif(btrim(v->>'organizer'),''); seriesname text:=nullif(btrim(v->>'series'),'');
 img uuid:=nullif(v->>'image_id','')::uuid;
 lat float8:=nullif(v->>'lat','')::float8; lon float8:=nullif(v->>'lon','')::float8;
 assigned jsonb; label text:=btrim(v->>'title'); link text:=nullif(v->>'official_url','');
 base text:=v->>'slug'; suffix int:=1;
begin
 perform uhl_reviews_private.assert_admin();
 perform pg_advisory_xact_lock(20261214,1);
 if dt is null or coalesce(label,'')='' or coalesce(town,'')='' or coalesce(code,'')!~'^[A-Z]{2}$'
 or coalesce(v->>'status','') not in ('upcoming','past','cancelled','postponed')
 or (link is not null and link !~* '^https?://[[:alnum:].-]+(:[0-9]+)?([/?#][^[:space:]]*)?$')
 or (lat is null)<>(lon is null) or abs(lat)>90 or abs(lon)>180 then raise exception 'Ungültige Veranstaltungsdaten'; end if;
 select array_agg(distinct val::numeric order by val::numeric) into km from jsonb_array_elements_text(v->'distances') d(val);
 if km is null or exists(select from unnest(km) k where k is null or k<=0 or k>='Infinity'::numeric)
 or (dt>=(now() at time zone 'Europe/Berlin')::date and not (4<=any(km))) then raise exception 'Distanzen prüfen (mindestens einmal 4 km)'; end if;
 if img is not null and not exists(select from uhl_event_admin.images where id=img) then raise exception 'Bild ist nicht veröffentlicht'; end if;
 if src is not null and (eid is not null or not exists(select from public.events_master where id=src and event_date is distinct from dt)) then
 raise exception 'Für die neue Ausgabe ein anderes Datum angeben'; end if;
 if exists(select from public.events_master e where e.event_date=dt and e.country_code=code and lower(btrim(e.city))=lower(town)
 and lower(btrim(e.title))=lower(label) and e.id is distinct from eid) then raise exception 'Identische Veranstaltung bereits vorhanden'; end if;
 if eid is null then
   if coalesce(base,'')!~'^[a-z0-9-]+$' then raise exception 'Ungültiger Linkname'; end if;
   while exists(select from public.events_master where slug=v->>'slug') loop
     suffix:=suffix+1; v:=v||jsonb_build_object('slug',base||'-'||suffix);
   end loop;
   select x.id into strict eid from public.uhl_create_calendar_event(
     (v-'is_featured')||jsonb_build_object('brand',orgname,'title',label,'city',town,'official_url',link),
     km,array(select k::text||' km' from unnest(km) k)) x;
 else
   perform 1 from public.events_master where id=eid for update;
   perform 1 from public.event_distances where event_id=eid for update;
   perform 1 from public.calendar_event_image_context where event_id=eid for update;
   select to_jsonb(e) into strict old_data from uhl_event_admin.catalog e where e.id=eid;
   if old_data is distinct from (expected-'total') then raise exception 'Zwischenzeitlich geändert. Bitte neu laden.'; end if;
   if exists(select from public.event_distances d where d.event_id=eid and (d.distance_km is null or d.distance_km<>all(km)) and (
    exists(select from public.records where event_distance_id=d.id) or exists(select from public.event_results where event_distance_id=d.id)
    or exists(select from public.record_submissions where event_distance_id=d.id) or exists(select from uhl_reviews_private.reviews where distance_id=d.id)))
   then raise exception 'Verknüpfte Distanz bleibt geschützt. Neue Distanz ergänzen.'; end if;
   update public.events_master set title=label,city=town,country_code=code,country=v->>'country',event_date=dt,
     brand=case when orgname is not distinct from old_data->>'organizer' then brand else orgname end,
     description=v->>'description',official_url=link,status=v->>'status' where id=eid;
   delete from public.event_distances where event_id=eid and distance_km<>all(km);
   insert into public.event_distances(event_id,distance_km,label)
   select eid,k,k::text||' km' from unnest(km) k where not exists(
    select from public.event_distances where event_id=eid and distance_km=k);
 end if;
 select to_jsonb(d) into assigned from uhl_reviews_private.editions d where event_id=eid;
 if seriesname is not null and orgname is not null then
   target:=(v->>'series_id')::bigint; org:=(v->>'organizer_id')::bigint;
   if target is null then
     select (array_agg(id))[1] into target from uhl_reviews_private.series where
       uhl_reviews_private.catalog_key(name)=uhl_reviews_private.catalog_key(seriesname) having count(*)=1;
   end if;
   if org is null then
     select (array_agg(distinct coalesce(canonical_id,id)))[1] into org from uhl_reviews_private.organizers where
       uhl_reviews_private.catalog_key(name)=uhl_reviews_private.catalog_key(orgname) having count(distinct coalesce(canonical_id,id))=1;
   end if;
   if (old_data->>'series_id')::bigint is distinct from target or (old_data->>'organizer_id')::bigint is distinct from org or target is null or org is null then
     perform public.uhl_save_review_assignments(jsonb_build_array(jsonb_build_object('id',eid,
       'series_id',assigned->'series_id','organizer_id',assigned->'organizer_id')),target,org,
       case when target is null then seriesname end,case when org is null then orgname end);
   end if;
 elsif seriesname is not null or old_data->>'series_id' is not null then raise exception 'Serie und Veranstalter gemeinsam auswählen';
 end if;
 insert into public.calendar_event_image_context(event_id,region,category,image_id)
 values(eid,public.calendar_image_key(v->>'region'),public.calendar_image_key(v->>'category'),img)
 on conflict(event_id) do update set region=excluded.region,category=excluded.category,image_id=excluded.image_id;
 delete from uhl_event_admin.locations where event_id=eid;
 if lat is not null then
   if not exists(select from public.event_places where country_code=code and city=town and latitude=lat and longitude=lon) then
     if exists(select from public.events_master where country_code=code and city=town and id<>eid)
        or exists(select from public.event_places where country_code=code and city=town) then
       insert into uhl_event_admin.locations values(eid,code,town,lat,lon);
     else
       insert into public.event_places(country_code,city,latitude,longitude,source) values(code,town,lat,lon,'UHL Admin');
     end if;
   end if;
 end if;
 insert into uhl_event_admin.changes(actor,event_id,copied_from,previous,current_data)
 select auth.uid(),eid,src,old_data,to_jsonb(e)||jsonb_build_object('resolved_lat',p.latitude,'resolved_lon',p.longitude)
 from uhl_event_admin.catalog e left join public.event_places p on p.country_code=e.country_code and p.city=e.city where e.id=eid;
 return eid;
end $$;
revoke all on function public.uhl_admin_auth_count(),public.uhl_admin_events(text,jsonb),public.uhl_admin_save_event(jsonb,jsonb) from public,anon;
grant execute on function public.uhl_admin_auth_count(),public.uhl_admin_events(text,jsonb),public.uhl_admin_save_event(jsonb,jsonb) to authenticated;
commit;

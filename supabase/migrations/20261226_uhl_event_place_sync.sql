begin;
create schema uhl_geo;
revoke all on schema uhl_geo from public, anon, authenticated;

-- Private offline GeoNames index. Import batches are generated separately.
create table uhl_geo.dictionary (
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  prefix text not null,
  entries jsonb not null check (jsonb_typeof(entries) = 'object'),
  primary key (country_code, prefix)
);

create function uhl_geo.place_key(label text) returns text
language sql immutable strict set search_path = '' as $$
  select translate(lower(label), U&' .\2019''\2010\2013-', '')
$$;

create index event_places_normalized on public.event_places
  (country_code, uhl_geo.place_key(city));

create function uhl_geo.remember_place(code text, label text) returns void
language plpgsql set search_path = '' as $$
declare
  k text := uhl_geo.place_key(label);
  hit jsonb;
  nearby record;
begin
  if code is null or code !~ '^[A-Z]{2}$' or label is null or length(k) < 3
     or exists (select from public.event_places p where p.country_code=code and p.city=label)
  then return; end if;

  select d.entries -> k into hit from uhl_geo.dictionary d
    where d.country_code=code and d.prefix=left(k,3);
  -- Reuse one consistent spelling variant. Never choose between conflicting locations.
  select min(p.latitude) lat, min(p.longitude) lon, min(p.city) city,
         count(distinct (p.latitude,p.longitude)) locations
    into nearby from public.event_places p
    where p.country_code=code and uhl_geo.place_key(p.city)=k;
  if nearby.locations > 1 then return; end if;
  if nearby.locations = 1 then
    if hit is not null and (abs(nearby.lat-(hit->>0)::float8) > 0.05
                           or abs(nearby.lon-(hit->>1)::float8) > 0.08) then return; end if;
    insert into public.event_places(country_code,city,latitude,longitude,source)
      values(code,label,nearby.lat,nearby.lon,'event_places: '||nearby.city)
      on conflict do nothing;
  elsif hit is not null then
    insert into public.event_places(country_code,city,latitude,longitude,source)
      values(code,label,(hit->>0)::float8,(hit->>1)::float8,'GeoNames '||(hit->>2)||' CC BY 4.0')
      on conflict do nothing;
  end if;
end $$;

create function uhl_geo.sync_event_place() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.event_date >= (now() at time zone 'Europe/Berlin')::date then
    perform uhl_geo.remember_place(new.country_code, new.city);
  end if;
  return new;
end $$;
revoke all on all functions in schema uhl_geo from public, anon, authenticated;

create trigger sync_event_place after insert or update of country_code,city,event_date
on public.events_master for each row execute function uhl_geo.sync_event_place();

-- Read from the SQL Editor or the future privileged Paket D backend only.
create view uhl_geo.unresolved as
  select e.id,e.event_date,e.country_code,e.city,e.title
  from public.events_master e
  left join public.event_places p on p.country_code=e.country_code and p.city=e.city
  where e.event_date >= (now() at time zone 'Europe/Berlin')::date and p.city is null;
revoke all on all tables in schema uhl_geo from public,anon,authenticated;
commit;

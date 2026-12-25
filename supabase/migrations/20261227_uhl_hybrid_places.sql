begin;
-- Preserve the trigger, its owner, the normalized index and the private review queue.
create or replace function uhl_geo.remember_place(code text, label text) returns void
language plpgsql set search_path = '' as $$
declare
  k text := uhl_geo.place_key(label);
begin
  if code is null or code !~ '^[A-Z]{2}$' or label is null or length(k) < 3
     or exists (select from public.event_places p where p.country_code=code and p.city=label)
  then return; end if;

  -- Only reuse a spelling variant if every match has the same coordinates.
  insert into public.event_places(country_code, city, latitude, longitude, source)
  select code, label, min(p.latitude), min(p.longitude), 'event_places: ' || min(p.city)
    from public.event_places p
   where p.country_code=code and uhl_geo.place_key(p.city)=k
  having count(distinct (p.latitude,p.longitude))=1
  on conflict do nothing;
end $$;
revoke all on function uhl_geo.remember_place(text,text) from public, anon, authenticated;

-- RESTRICT makes any unexpected database dependency abort this transaction.
drop table uhl_geo.dictionary restrict;
commit;

begin;
create table public.event_places (
 country_code text not null check(country_code ~ '^[A-Z]{2}$'),
 city text not null check(trim(city)<>''),
 latitude double precision not null check(latitude between -90 and 90),
 longitude double precision not null check(longitude between -180 and 180),
 source text not null,
 primary key(country_code,city)
);
alter table public.event_places enable row level security;
revoke all on public.event_places from public,anon,authenticated;
grant select on public.event_places to anon,authenticated;
create policy read_places on public.event_places for select using(true);

create function public.event_explorer_info(ids bigint[]) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(row_to_json(result)), '[]'::jsonb) from (
 select e.id::bigint as event_id,o.id as organizer_id,o.name as organizer_name,p.latitude,p.longitude
 from public.events_master e
 left join uhl_reviews_private.editions d on d.event_id=e.id
 left join uhl_reviews_private.organizers a on a.id=d.organizer_id
 left join uhl_reviews_private.organizers o on o.id=coalesce(a.canonical_id,a.id)
 left join public.event_places p on p.country_code=e.country_code and p.city=e.city
 where e.id=any(ids) and e.event_date>=current_date-1
 ) result
$$;
revoke execute on function public.event_explorer_info(bigint[]) from public;
grant execute on function public.event_explorer_info(bigint[]) to anon,authenticated;

create table public.event_favorites (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 event_id bigint references public.events_master(id) on delete cascade,
 organizer_id bigint references uhl_reviews_private.organizers(id) on delete cascade,
 check(num_nonnulls(event_id,organizer_id)=1),
 unique(user_id,event_id), unique(user_id,organizer_id)
);
alter table public.event_favorites enable row level security;
revoke all on public.event_favorites from public,anon,authenticated;
grant select,insert,delete on public.event_favorites to authenticated;
create policy own_favorites on public.event_favorites for all to authenticated
 using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create function public.my_explorer_favorites() returns table(event_id bigint,organizer_id bigint,label text)
language sql stable security definer set search_path='' as $$
 select f.event_id,f.organizer_id,coalesce(o.name,e.title || ' · ' || e.event_date::text)
 from public.event_favorites f
 left join public.events_master e on e.id=f.event_id
 left join uhl_reviews_private.organizers o on o.id=f.organizer_id
 where f.user_id=auth.uid()
$$;
revoke execute on function public.my_explorer_favorites() from public;
grant execute on function public.my_explorer_favorites() to authenticated;
commit;

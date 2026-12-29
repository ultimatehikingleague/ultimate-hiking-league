-- Private rules and grants. No catalogue content or awards are seeded.
begin;
create schema uhl_awards;
revoke all on schema uhl_awards from public,anon,authenticated;

create view uhl_awards.cohort as
 select h.id,h.claimed_by_user_id from public.hikers h join auth.users u on u.id=h.claimed_by_user_id
 where h.profile_status='active' and h.claimed_profile and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<=statement_timestamp())
 and not exists(select from public.user_bans b where b.email_hash=encode(sha256(convert_to(lower(btrim(u.email)),'UTF8')),'hex'));

create table uhl_awards.catalog(
 code text primary key check(code ~ '^[a-z][a-z0-9_-]{1,63}$'),
 category text not null check(category in ('championship','annual','endurance','mountaineering',
   'performance','exploration','dedication','versatility','legends')),
 difficulty smallint not null check(difficulty between 1 and 5),
 series text, tier smallint not null default 1 check(tier>0), unique(series,tier),
 scope text not null check(scope in ('title','annual','lifetime')),
 competition text unique check(competition in ('silver','gold','platinum','skyscraper')),
 thresholds jsonb not null default '{}' check(jsonb_typeof(thresholds)='object'),
 labels jsonb not null default '{}', emblem text, overlay text,
 approval text, published boolean not null default false,
 check((scope='title')=(competition is not null) and (category='championship')=(scope='title')),
 check((scope='title')=(thresholds='{}'::jsonb)),
 check(not published or (approval is not null and length(trim(approval))>0
   and emblem is not null and emblem ~ '^/awards/[a-zA-Z0-9_/-]+[.](png|webp)$'
   and overlay is not null and overlay ~ '^/awards/[a-zA-Z0-9_/-]+[.](png|webp)$'))
);

-- Every active rule has 35 complete labels and a positive AND predicate.
create function uhl_awards.validate() returns trigger language plpgsql set search_path='' as $$
declare lang text; k text; v jsonb;
begin
 if tg_op='UPDATE' and old.published and
   (old.code,old.scope,old.competition,old.thresholds) is distinct from
   (new.code,new.scope,new.competition,new.thresholds)
 then raise exception 'Retire the rule before changing its criteria'; end if;
 if new.published then
   foreach lang in array string_to_array('de en fr nl it es pl cs da nb hu sv is pt el fi sl sk et lt lv sr ro bg hr ca lb ga mt tr rm cnr nn uk ru',' ') loop
     foreach k in array array['title','description','requirements'] loop
       if coalesce(length(trim(new.labels->lang->>k)),0)=0 or jsonb_typeof(new.labels->lang->k)<>'string'
         then raise exception 'Missing translation %.%',lang,k; end if;
     end loop;
   end loop;
   for k,v in select * from jsonb_each(new.thresholds) loop
     if not(k in ('km','gain','records') or (new.scope='lifetime' and k in ('events','longest','speed','days','countries')))
       or jsonb_typeof(v)<>'number' or v::text::numeric<=0
       then raise exception 'Invalid metric %',k; end if;
   end loop;
 end if;
 return new;
end $$;
create trigger validate before insert or update on uhl_awards.catalog for each row execute function uhl_awards.validate();

create table uhl_awards.history(
 id bigint generated always as identity primary key,
 code text not null references uhl_awards.catalog, hiker_id bigint not null, season int not null,
 earned_at timestamptz not null default statement_timestamp(), evidence jsonb not null,
 revoked_at timestamptz, reason text,
 check((revoked_at is null)=(reason is null))
);
create unique index current_grant on uhl_awards.history(hiker_id,season,code) where revoked_at is null;
-- Reserved for a future owner-only selection. Never expose the selection itself.
create table uhl_awards.favorites(
 hiker_id bigint not null, code text not null references uhl_awards.catalog(code),
 season int not null, priority smallint not null check(priority>0),
 primary key(hiker_id,code,season), unique(hiker_id,priority)
);
create table uhl_awards.seen(
 hiker_id bigint not null,code text not null,season int not null,version text not null,
 primary key(hiker_id,code,season)
);

create function uhl_awards.facts(h bigint,y int) returns jsonb language sql stable set search_path='' as $$
 select case when y=0 then (
   select jsonb_build_object('km',coalesce(sum(r.distance_km),0),'gain',coalesce(sum(r.elevation_gain),0),
     'records',count(*),'events',count(distinct r.event_master_id),'longest',coalesce(max(r.distance_km),0),
     'speed',coalesce(max(r.avg_speed) filter(where r.event_master_id is not null),0),
     'days',count(distinct r.activity_date),'countries',count(distinct nullif(e.country_code,'')))
   from public.records r left join public.events_master e on r.event_master_id=e.id
   where r.hiker_id=h and r.verified and r.activity_date<=(statement_timestamp() at time zone 'Europe/Berlin')::date
 ) else (select jsonb_build_object('km',km,'gain',gain,'records',n)
    from uhl_hoty.annual where season=y and hiker_id=h) end
$$;
create function uhl_awards.progress(f jsonb,rule jsonb) returns numeric language sql immutable set search_path='' as $$
 select avg(least(1,greatest(0,coalesce((f->>key)::numeric,0)/value::numeric))) from jsonb_each_text(rule)
$$;

-- Reconcile only the affected hiker/period. Titles remain derived solely from
-- the authorized immutable positions. No writes by a browser or upon viewing.
create function uhl_awards.refresh(h bigint,y int,why text) returns void language plpgsql set search_path='' as $$
declare f jsonb; d record; qualifies boolean;
begin
 if h is null then return; end if;
 perform pg_advisory_xact_lock(72028,hashtext(h::text));
 f:=uhl_awards.facts(h,y);
 for d in select * from uhl_awards.catalog where published and scope=case when y=0 then 'lifetime' else 'annual' end loop
   qualifies:=not exists(select from jsonb_each_text(d.thresholds) r where coalesce((f->>r.key)::numeric,0)<r.value::numeric);
   if qualifies then
     insert into uhl_awards.history(code,hiker_id,season,evidence)
     values(d.code,h,y,jsonb_build_object('criteria',d.thresholds,'values',
       (select jsonb_object_agg(k,f->k) from jsonb_object_keys(d.thresholds) k),'approval',d.approval))
     on conflict do nothing;
   else
     update uhl_awards.history set revoked_at=statement_timestamp(),reason=why
       where code=d.code and hiker_id=h and season=y and revoked_at is null;
   end if;
 end loop;
end $$;

create function uhl_awards.on_record() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from uhl_awards.catalog where published and scope='lifetime') then return null; end if;
 if tg_op<>'INSERT' and (tg_op='DELETE' or old.hiker_id is distinct from new.hiker_id) then
   perform uhl_awards.refresh(old.hiker_id,0,tg_op||' record '||old.id);
 end if;
 if tg_op<>'DELETE' then perform uhl_awards.refresh(new.hiker_id,0,tg_op||' record '||new.id); end if;
 return null;
end $$;
create trigger uhl_award_records after insert or update or delete on public.records
 for each row execute function uhl_awards.on_record();

create function uhl_awards.on_country() returns trigger language plpgsql security definer set search_path='' as $$
declare h bigint;
begin
 if exists(select from uhl_awards.catalog where published and scope='lifetime' and thresholds ? 'countries') then
   for h in select distinct hiker_id from public.records where event_master_id=new.id and verified order by 1
   loop perform uhl_awards.refresh(h,0,'Event country correction '||new.id); end loop;
 end if;
 return null;
end $$;
create trigger uhl_award_country after update of country_code on public.events_master
 for each row when (old.country_code is distinct from new.country_code) execute function uhl_awards.on_country();

create function uhl_awards.reconcile_year(y int,why text) returns void language plpgsql set search_path='' as $$
declare h bigint;
begin
 if not exists(select from uhl_awards.catalog where published and scope='annual') then return; end if;
 for h in select hiker_id from uhl_hoty.annual where season=y
    union select hiker_id from uhl_awards.history where season=y and revoked_at is null order by 1
 loop perform uhl_awards.refresh(h,y,why); end loop;
end $$;

create function uhl_awards.on_archive() returns trigger language plpgsql security definer set search_path='' as $$
declare y int;
begin
 for y in select distinct season from inserted loop
   perform uhl_awards.reconcile_year(y,'Archive '||y);
 end loop;
 return null;
end $$;
create trigger uhl_award_year after insert on uhl_hoty.annual referencing new table as inserted
 for each statement execute function uhl_awards.on_archive();
-- Also handles an authorized replacement that removes the last result.
create function uhl_awards.on_correction() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from uhl_hoty.annual where season=new.season) then
   perform uhl_awards.reconcile_year(new.season,'Correction '||new.authorization_id);
 end if;
 return new;
end $$;
create trigger uhl_award_correction after insert on uhl_hoty.corrections for each row execute function uhl_awards.on_correction();

create function uhl_awards.backfill() returns void language plpgsql set search_path='' as $$
declare v bigint;
begin
 if exists(select from uhl_awards.catalog where published and scope='lifetime') then
   for v in select id from public.hikers order by id loop perform uhl_awards.refresh(v,0,'Reviewed backfill'); end loop;
 end if;
 for v in select season from uhl_hoty.closed loop perform uhl_awards.reconcile_year(v::int,'Reviewed backfill'); end loop;
end $$;
create function uhl_awards.on_publish() returns trigger language plpgsql set search_path='' as $$
begin
 if new.published and new.scope<>'title' and (tg_op='INSERT' or not old.published) then perform uhl_awards.backfill(); end if;
 return null;
end $$;
create trigger uhl_award_publish after insert or update of published on uhl_awards.catalog
 for each row execute function uhl_awards.on_publish();

create view uhl_awards.earned as
 select d.code,t.hiker_id,t.season,t.captured_at earned_at,t.winning_value,t.unit,
   'title-'||t.season||'-'||t.winning_value as version
 from uhl_hoty.year_titles t join uhl_awards.catalog d on d.competition=t.competition and d.published
 union all
 select g.code,g.hiker_id,g.season,g.earned_at,null::numeric,null::text,'grant-'||g.id
 from uhl_awards.history g join uhl_awards.catalog d using(code)
 where g.revoked_at is null and d.published;

-- Expose only active title winners, no non-title history or candidate list.
create function public.uhl_title_stars(ids bigint[]) returns table(hiker_id bigint,season int,competition text)
language sql stable security definer set search_path='' as $$
 select t.hiker_id,t.season,t.competition from uhl_hoty.year_titles t
 join public.hikers h on h.id=t.hiker_id and h.profile_status='active'
 where t.hiker_id=any(ids[1:200]) order by t.season,t.competition
$$;

-- Auth identity is server derived. A public profile never exposes progress.
create function public.uhl_achievements(lang text,profile bigint default null,library boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me bigint; target bigint; f jsonb; current_year int; yearly jsonb;
begin
 select id into me from uhl_awards.cohort where claimed_by_user_id=auth.uid() order by id limit 1;
 if library and (me is null or (profile is not null and profile<>me)) then raise exception 'Owner required' using errcode='42501'; end if;
 if profile is not null and not exists(select from public.hikers where id=profile and profile_status='active') then return '[]'; end if;
 target:=coalesce(profile,me);
 if me is not null and (profile is null or library) then
   f:=uhl_awards.facts(me,0);
   current_year:=extract(year from statement_timestamp() at time zone 'Europe/Berlin');
   select jsonb_build_object('km',season_km,'gain',season_elevation_gain,'records',season_records) into yearly
     from public.hiker_season_stats where hiker_id=me and season_year=current_year;
 end if;
 return (
   with population as materialized (select id from uhl_awards.cohort),

   winners as materialized (select * from uhl_awards.earned),
   counts as (select w.code,count(distinct w.hiker_id) n from winners w join population p on p.id=w.hiker_id group by w.code)
   select coalesce(jsonb_agg(jsonb_build_object(
     'code',d.code,'category',d.category,'difficulty',d.difficulty,'tier',d.tier,
     'emblem',d.emblem,'overlay',d.overlay,'competition',d.competition,
     'text',coalesce(d.labels->lang,d.labels->'en'),
     'rarity',case when profile is null then c.band end,
     'progress',case when me is not null and (profile is null or library) and d.scope<>'title'
       then uhl_awards.progress(case when d.scope='annual' then yearly else f end,d.thresholds) end,
     'awards',coalesce(mine.items,'[]'::jsonb)
   ) order by (d.scope='title') desc,mine.preferred nulls last,d.difficulty,d.code),'[]'::jsonb)
   from uhl_awards.catalog d left join (
     select code,1+floor(4*percent_rank() over(order by n desc))::int band from counts
   ) c on c.code=d.code
   left join lateral (
     select jsonb_agg(jsonb_build_object('season',w.season,'date',w.earned_at,
      'value',w.winning_value,'unit',w.unit,'unread',library and s.version is distinct from w.version)
      order by fav.priority nulls last,w.season desc) items,min(fav.priority) preferred
     from winners w left join uhl_awards.seen s using(hiker_id,code,season) left join uhl_awards.favorites fav using(hiker_id,code,season)
     where w.code=d.code and w.hiker_id=target
   ) mine on true
   where d.published and (profile is null or library or mine.items is not null)
 );
end $$;

create function public.uhl_owned_award(p_code text,p_season int,lang text,mark_seen boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item record;
begin
 select w.*,d.emblem,d.overlay,d.difficulty,coalesce(d.labels->lang,d.labels->'en') labels,
   h.profile_image,h.display_name into strict item
 from uhl_awards.earned w join uhl_awards.cohort c on c.id=w.hiker_id
 join public.hikers h on h.id=c.id join uhl_awards.catalog d on d.code=w.code
 where c.claimed_by_user_id=auth.uid() and w.code=p_code and w.season=p_season;
 if mark_seen then
   insert into uhl_awards.seen values(item.hiker_id,item.code,item.season,item.version)
     on conflict(hiker_id,code,season) do update set version=excluded.version;
 end if;
 return jsonb_build_object('code',item.code,'season',item.season,'date',item.earned_at,
   'value',item.winning_value,'unit',item.unit,'emblem',item.emblem,'overlay',item.overlay,
   'title',item.labels->>'title','name',item.display_name,'photo',item.profile_image,'difficulty',item.difficulty);
end $$;
revoke all on all functions in schema uhl_awards from public,anon,authenticated;
revoke all on all tables in schema uhl_awards from public,anon,authenticated;
revoke all on function public.uhl_owned_award(text,int,text,boolean),public.uhl_achievements(text,bigint,boolean),
 public.uhl_title_stars(bigint[]) from public,anon,authenticated;
grant execute on function public.uhl_achievements(text,bigint,boolean),public.uhl_title_stars(bigint[]) to anon,authenticated;
grant execute on function public.uhl_owned_award(text,int,text,boolean) to authenticated;
commit;

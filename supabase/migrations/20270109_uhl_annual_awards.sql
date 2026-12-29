-- H6.3 v4. Install before the first Berlin year boundary. Publishing is a separate release step.
begin;
set local lock_timeout='4s';
do $$ begin
 if statement_timestamp() >= make_timestamptz(2027,1,1,0,0,0,'Europe/Berlin') then
   raise exception 'Require reviewed historical profile snapshot for 2026';
 end if;
end $$;

-- Snapshot on first change after midnight. Unchanged profiles are read at finalization.
create table uhl_awards.year_profile(
 season int not null, h bigint not null, registered boolean not null, sex text, country text, division text,
 primary key(season,h)
);
create function uhl_awards.freeze_profile() returns trigger language plpgsql security definer set search_path='' as $$
declare last_year int:=extract(year from statement_timestamp() at time zone 'Europe/Berlin')::int-1;
begin
 if last_year>=2026 then
   insert into uhl_awards.year_profile
   select y,case when tg_op='INSERT' then new.id else old.id end,
     tg_op<>'INSERT' and old.claimed_profile is true and exists(select from auth.users u where u.id=old.claimed_by_user_id and u.deleted_at is null),
     old.gender::text,old.country::text,old.division::text
   from generate_series(2026,last_year) y where not exists(select from uhl_hoty.closed where season=y)
   on conflict do nothing;
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
create trigger annual_profile_cut before insert or delete or update of
 claimed_profile,claimed_by_user_id,gender,country,division on public.hikers
 for each row execute function uhl_awards.freeze_profile();

-- A January account unlink or soft deletion may precede the hikers update.
create function uhl_awards.freeze_registration() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into uhl_awards.year_profile
 select y,h.id,h.claimed_profile is true and old.deleted_at is null,h.gender::text,h.country::text,h.division::text
 from public.hikers h cross join generate_series(2026,extract(year from statement_timestamp() at time zone 'Europe/Berlin')::int-1) y
 where h.claimed_by_user_id=old.id and not exists(select from uhl_hoty.closed where season=y)
 on conflict do nothing;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
revoke all on function uhl_awards.freeze_registration() from public,anon,authenticated;
create trigger annual_account_cut before delete or update of deleted_at on auth.users
 for each row execute function uhl_awards.freeze_registration();

-- Store only per-season comparison values. Corrections never replay a mutable January profile.
create table uhl_awards.year_scores(
 season int not null references uhl_hoty.closed, h bigint not null, sex text,country text,division text,
 km numeric not null check(km>0), gain numeric, overall numeric, events_speed numeric, trail numeric,
 longest numeric, climb numeric, activities bigint not null check(activities>0), editions bigint,
 primary key(season,h)
);
create table uhl_awards.year_audit(
 id bigint generated always as identity primary key, season int, h bigint, prior jsonb, replacement jsonb,
 reason text not null check(length(trim(reason))>0), actor text default session_user, stamped timestamptz default statement_timestamp()
);

-- Exact positive half-up rounding using integer quotient, avoiding division near rounding boundaries.
create function uhl_awards.year_speed(km numeric,secs numeric) returns numeric
language sql immutable strict set search_path='' as $$
 select case when km>=100 and secs>0 then div(km*720000+secs,2*secs)/100 end
$$;

create function uhl_awards.capture_year() returns trigger language plpgsql security definer set search_path='' as $$
declare y int:=new.season;
begin
 if y<2026 or statement_timestamp()<make_timestamptz(y+1,1,1,18,0,0,'Europe/Berlin')
    or uhl_hoty.pending_review(y) then raise exception 'Annual review incomplete'; end if;
 insert into uhl_awards.year_profile
 select y,id,claimed_profile is true and exists(select from auth.users u where u.id=claimed_by_user_id and u.deleted_at is null),gender::text,country::text,division::text
 from public.hikers on conflict do nothing;
 insert into uhl_awards.year_scores
 with eligible as (
   select r.id,r.hiker_id h,r.distance_km::numeric km,
     case when r.elevation_gain>=0 and r.elevation_gain::numeric<'Infinity'::numeric then r.elevation_gain::numeric end gain,
     e.id edition, coalesce(t.submission_id,link.submission_id) submission_id,
     coalesce(nullif(lower(trim(r.record_type::text)),''),case when r.event_master_id is not null or r.event_id is not null
       then 'official_event' else 'private' end) kind,
     regexp_match(trim(r.time_text),'^([0-9]{1,6}):([0-5]?[0-9])(?::([0-5]?[0-9]))?$') parts,
     nullif(trim(r.time_text),'') raw_time,r.time_hours::numeric as hrs,
     lower(trim(coalesce(r.record_source,''))) src,
     nullif(to_jsonb(r)->>'external_activity_id','') external_id,
     nullif(sub.garmin_source_key,'') garmin_key,nullif(trim(sub.proof_image_url),'') proof
   from public.records r
   join uhl_awards.year_profile p on p.h=r.hiker_id and p.season=y and p.registered
   left join public.events_master e on e.id=r.event_master_id
   left join uhl_hoty.receipts t on t.record_id=r.id
   left join uhl_reviews_private.self_submitted_records link on link.record_id=r.id
   left join public.record_submissions sub on sub.id=coalesce(t.submission_id,link.submission_id) and sub.hiker_id=r.hiker_id
   where coalesce(t.received,r.created_at)<make_timestamptz(y,12,31,23,0,0,'Europe/Berlin') and r.activity_date>=make_date(y,1,1) and r.activity_date<make_date(y+1,1,1)
    and r.verified is true and r.record_status in ('verified','verified_elapsed','verified_admin_submission')
    and r.distance_km>0 and r.distance_km::numeric<'Infinity'::numeric
    and (r.distance_km>=10 or (r.elevation_gain>=600 and r.elevation_gain::numeric<'Infinity'::numeric))
 ), timed as (
   select *,case when parts is not null then parts[1]::numeric*3600+parts[2]::numeric*60+coalesce(parts[3]::numeric,0)
     when raw_time is null and hrs>0 and hrs<'Infinity'::numeric then hrs*3600 end as seconds,
     case when src in ('private','privat') or kind in ('private','private_hike','private_activity') then 'trail'
          when kind='official_event' or edition is not null then 'event' end pool
   from eligible
 ), distinct_activity as (
   select *,row_number() over(partition by h,coalesce('garmin:'||garmin_key,'external:'||src||':'||external_id,
     'proof:'||proof,
     'submission:'||submission_id,'record:'||id) order by edition nulls last,id) seq from timed
 ), totals as (
   select h,sum(km) km,coalesce(sum(gain),0) gain,
    uhl_awards.year_speed(sum(km) filter(where seconds>0),sum(seconds) filter(where seconds>0)) overall,
    uhl_awards.year_speed(sum(km) filter(where seconds>0 and pool='event'),sum(seconds) filter(where seconds>0 and pool='event')) ev,
    uhl_awards.year_speed(sum(km) filter(where seconds>0 and pool='trail'),sum(seconds) filter(where seconds>0 and pool='trail')) trail,
    max(km) longest,max(gain*1.0000000000000000000000000000000000000000/km) filter(where km>=10 and gain>0) climb,
    count(*) activities,count(distinct edition) filter(where pool='event') editions
   from distinct_activity where seq=1 group by h
 )
 select y,h,upper(trim(p.sex)),nullif(upper(trim(p.country)),''),lower(trim(p.division)),
  km,gain,overall,ev,trail,longest,climb,activities,editions
 from totals join uhl_awards.year_profile p using(h) where p.season=y;
 delete from uhl_awards.year_profile where season=y;
 perform uhl_awards.rank_year(y,'Final season');
 return new;
end $$;

create function uhl_awards.rank_year(y int,why text) returns void language plpgsql set search_path='' as $$
begin
 perform 1 from uhl_hoty.closed where season=y for update;
 if not found then raise exception 'Open season'; end if;
 with candidates as (
   select h,'uhl-aa-'||prefix||lpad((base+case sex when 'W' then 1 else 0 end)::text,2,'0') code,
     performance,unit,null::text nation
   from uhl_awards.year_scores s cross join lateral (values
     ('b',case division when 'silver' then 1 when 'gold' then 3 when 'platinum' then 5 end,km,'km'),
     ('c',1,case when gain>=1500 then gain end,'m'),
     ('d',1,overall,'km/h'),('d',3,events_speed,'km/h'),('d',5,trail,'km/h'),
     ('f',1,longest,'km'),('f',3,climb,'hm/km'),('f',5,activities,'activities'),('f',7,editions,'events')
   ) v(prefix,base,performance,unit)
   where season=y and sex in ('M','W') and base is not null and performance>0
   union all
   select h,'uhl-aa-e01',km,'km',country from (
    select h,country,km,count(*) over(partition by country) n from uhl_awards.year_scores
    where season=y and km>=100 and country is not null
   ) countries where n>=3
   union all
   select h,'uhl-aa-a01',(item->>'points')::numeric,'points',null
   from uhl_hoty.closed c cross join lateral jsonb_array_elements(c.standings) item
   join uhl_awards.year_scores s on s.h=(item->>'id')::bigint and s.season=y
   where c.season=y and y>=2027 and (item->>'rank')::int=1
 ), ranked as (
   select *,rank() over(partition by code,nation order by performance desc) place from candidates
 ), desired as materialized (
   select h,code,jsonb_build_object('value',performance,'unit',unit,'country',nation,'rules','H6.3-v4') proof
   from ranked join uhl_awards.catalog using(code) where place=1 and category='annual' and published
 ), retired as (
   update uhl_awards.history g set revoked_at=statement_timestamp(),reason=why
   where season=y and code like 'uhl-aa-%' and revoked_at is null and not exists(
    select from desired d where d.code=g.code and d.h=g.hiker_id and d.proof=g.evidence)
   returning id
 )
 insert into uhl_awards.history(code,hiker_id,season,evidence)
 select code,h,y,proof from desired cross join (select count(*) from retired) r
 on conflict do nothing;
end $$;

create trigger annual_after_closure after insert on uhl_hoty.closed
 for each row execute function uhl_awards.capture_year();

-- Historical HOTY updates use the existing audited replacement. No mutable records are read.
create function uhl_awards.recheck_hoty() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform uhl_awards.rank_year(new.season,'Archive correction '||new.authorization_id);
 return new;
end $$;
create trigger annual_after_correction after insert on uhl_hoty.corrections
 for each row execute function uhl_awards.recheck_hoty();

-- Owner-only, audited compare-and-swap of explicitly reviewed season totals or profile fields.
create function uhl_awards.correct_scores(y int,person bigint,expected jsonb,replacement jsonb,why text)
returns void language plpgsql set search_path='' as $$
declare previous jsonb;
begin
 perform 1 from uhl_hoty.closed where season=y for update;
 if not found or why is null or btrim(why)='' then raise exception 'Closed season and reason required'; end if;
 select to_jsonb(s) into previous from uhl_awards.year_scores s where season=y and h=person;
 if previous is distinct from expected or previous is not distinct from replacement then raise exception 'Stale or unchanged'; end if;
 delete from uhl_awards.year_scores where season=y and h=person;
 if replacement is not null then
   if (replacement->>'season')::int is distinct from y or (replacement->>'h')::bigint is distinct from person
     then raise exception 'Wrong season or profile'; end if;
   insert into uhl_awards.year_scores select * from jsonb_populate_record(null::uhl_awards.year_scores,replacement);
 end if;
 insert into uhl_awards.year_audit(season,h,prior,replacement,reason) values(y,person,previous,replacement,why);
 perform uhl_awards.rank_year(y,why);
end $$;
revoke all on uhl_awards.year_profile,uhl_awards.year_scores,uhl_awards.year_audit from public,anon,authenticated;
revoke all on function uhl_awards.correct_scores(int,bigint,jsonb,jsonb,text),uhl_awards.rank_year(int,text),
 uhl_awards.recheck_hoty(),uhl_awards.freeze_profile(),uhl_awards.capture_year(),uhl_awards.year_speed(numeric,numeric)
 from public,anon,authenticated;
-- Protect competitive awards from threshold-based grants.
create or replace function uhl_awards.refresh(h bigint,y int,why text) returns void language plpgsql set search_path='' as $$
declare f jsonb; d record; qualifies boolean;
begin
 if h is null then return; end if;
 perform pg_advisory_xact_lock(72028,hashtext(h::text));
 f:=uhl_awards.facts(h,y);
 for d in select * from uhl_awards.catalog where published and not instant_distance and ascent_metric is null and category<>'annual' and scope=case when y=0 then 'lifetime' else 'annual' end loop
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

create or replace function uhl_awards.on_record() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from uhl_awards.catalog where published and not instant_distance and ascent_metric is null and category<>'annual' and scope='lifetime') then return null; end if;
 if tg_op<>'INSERT' and (tg_op='DELETE' or old.hiker_id is distinct from new.hiker_id) then
   perform uhl_awards.refresh(old.hiker_id,0,tg_op||' record '||old.id);
 end if;
 if tg_op<>'DELETE' then perform uhl_awards.refresh(new.hiker_id,0,tg_op||' record '||new.id); end if;
 return null;
end $$;

create or replace function uhl_awards.reconcile_year(y int,why text) returns void language plpgsql set search_path='' as $$
declare h bigint;
begin
 if not exists(select from uhl_awards.catalog where published and not instant_distance and ascent_metric is null and category<>'annual' and scope='annual') then return; end if;
 for h in select hiker_id from uhl_hoty.annual where season=y
    union select hiker_id from uhl_awards.history where season=y and revoked_at is null order by 1
 loop perform uhl_awards.refresh(h,y,why); end loop;
end $$;

create or replace function uhl_awards.on_publish() returns trigger language plpgsql set search_path='' as $$
begin
 if new.published and not new.instant_distance and new.ascent_metric is null and new.category<>'annual' and new.scope<>'title' and (tg_op='INSERT' or not old.published) then perform uhl_awards.backfill(); end if;
 return null;
end $$;

create or replace view uhl_awards.earned as
 select d.code,t.hiker_id,t.season,t.captured_at earned_at,t.winning_value,t.unit,
   'title-'||t.season||'-'||t.winning_value as version
 from uhl_hoty.year_titles t join uhl_awards.catalog d on d.competition=t.competition and d.published
 union all
 select g.code,g.hiker_id,g.season,g.earned_at,(case when d.category='annual' then g.evidence->>'value' when d.ascent_metric is not null then g.evidence->>'ascent' else g.evidence->>'distance' end)::numeric,
 case when d.category='annual' then g.evidence->>'unit' when d.instant_distance then 'km' when d.ascent_metric='intensity' then 'hm/km' when d.ascent_metric is not null then 'm' end,'grant-'||g.id
 from uhl_awards.history g join uhl_awards.catalog d using(code)
 where g.revoked_at is null and d.published;

create or replace function public.uhl_achievements(lang text,profile bigint default null,library boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me bigint; target bigint; f jsonb; current_year int; yearly jsonb; distance_all jsonb; distance_year jsonb; gain_all jsonb; gain_year jsonb;
begin
 select id into me from uhl_awards.cohort where claimed_by_user_id=auth.uid() order by id limit 1;
 if library and (me is null or (profile is not null and profile<>me)) then raise exception 'Owner required' using errcode='42501'; end if;
 if profile is not null and not exists(select from public.hikers where id=profile and profile_status='active') then return '[]'; end if;
 target:=coalesce(profile,me);
 if me is not null and (profile is null or library) then
   f:=uhl_awards.facts(me,0);
   current_year:=extract(year from statement_timestamp() at time zone 'Europe/Berlin');
   gain_all:=uhl_awards.ascent_progress(me,0);
   gain_year:=uhl_awards.ascent_progress(me,current_year);
   distance_all:=uhl_awards.distance_progress(me,0);
   distance_year:=uhl_awards.distance_progress(me,current_year);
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
     'progress',case when me is not null and (profile is null or library) and d.scope<>'title' and d.category<>'annual'
       then uhl_awards.progress(case when d.ascent_metric is not null then
        jsonb_build_object('gain',(case when d.scope='annual' then gain_year else gain_all end)->d.ascent_metric)
        when d.instant_distance then case when d.scope='annual' then distance_year else distance_all end when d.scope='annual' then yearly else f end,d.thresholds) end,
     'awards',coalesce(mine.items,'[]'::jsonb)
   ) order by (d.scope='title') desc,mine.preferred nulls last,d.series,d.tier,d.difficulty,d.code),'[]'::jsonb)
   from uhl_awards.catalog d left join (
     select code,1+floor(4*percent_rank() over(order by n desc))::int band from counts
   ) c on c.code=d.code
   left join lateral (
     select jsonb_agg(jsonb_build_object('season',w.season,'date',w.earned_at,
      'country',case when w.code='uhl-aa-e01' then (select evidence->>'country' from uhl_awards.history a where a.code=w.code and a.hiker_id=w.hiker_id and a.season=w.season and revoked_at is null) end,'value',w.winning_value,'unit',w.unit,'unread',library and s.version is distinct from w.version)
      order by fav.priority nulls last,w.season desc) items,min(fav.priority) preferred
     from winners w left join uhl_awards.seen s using(hiker_id,code,season) left join uhl_awards.favorites fav using(hiker_id,code,season)
     where w.code=d.code and w.hiker_id=target
   ) mine on true
   where d.published and (profile is null or library or mine.items is not null)
 );
end $$;


create or replace function public.uhl_owned_award(p_code text,p_season int,lang text,mark_seen boolean default false)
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
   'country',case when item.code='uhl-aa-e01' then (select evidence->>'country' from uhl_awards.history where code=item.code and season=item.season and hiker_id=item.hiker_id and revoked_at is null) end,'value',item.winning_value,'unit',item.unit,'emblem',item.emblem,'overlay',item.overlay,
   'title',item.labels->>'title','name',item.display_name,'photo',item.profile_image,'difficulty',item.difficulty);
end $$;

with items(code,title,f,tier) as (values
('uhl-aa-a01','Hiker of the Year',1,1),
('uhl-aa-b01','Silver King',2,1),
('uhl-aa-b02','Silver Queen',2,2),
('uhl-aa-b03','Gold King',2,3),
('uhl-aa-b04','Gold Queen',2,4),
('uhl-aa-b05','Platinum King',2,5),
('uhl-aa-b06','Platinum Queen',2,6),
('uhl-aa-c01','Mountain King',3,1),
('uhl-aa-c02','Mountain Queen',3,2),
('uhl-aa-d01','Speed King',4,1),
('uhl-aa-d02','Speed Queen',4,2),
('uhl-aa-d03','Event Speed King',4,3),
('uhl-aa-d04','Event Speed Queen',4,4),
('uhl-aa-d05','Trail Speed King',4,5),
('uhl-aa-d06','Trail Speed Queen',4,6),
('uhl-aa-e01','National Champion',5,1),
('uhl-aa-f01','Endurance King',6,1),
('uhl-aa-f02','Endurance Queen',6,2),
('uhl-aa-f03','Climbing King',6,3),
('uhl-aa-f04','Climbing Queen',6,4),
('uhl-aa-f05','Activity King',6,5),
('uhl-aa-f06','Activity Queen',6,6),
('uhl-aa-f07','Event King',6,7),
('uhl-aa-f08','Event Queen',6,8)), words(lang,w) as (values
('de',string_to_array('Meisterschaft|Divisionen|Bergsport|Geschwindigkeit|Länder|Sonderleistungen|Verifizierte Saisonleistungen|Gesamt|Events|Privat|Land|Längste Wanderung|Steilster Aufstieg|Aktivitäten|Event-Ausgaben|Punkte','|')),
('en',string_to_array('Championship|Divisions|Mountains|Speed|Nations|Special performances|Verified season results|Overall|Events|Private|Country|Longest hike|Steepest ascent|Activities|Event editions|Points','|')),
('fr',string_to_array('Championnat|Divisions|Montagne|Vitesse|Nations|Performances spéciales|Résultats vérifiés de la saison|Général|Épreuves|Privé|Pays|Plus longue randonnée|Montée la plus raide|Activités|Éditions distinctes|Points','|')),
('nl',string_to_array('Kampioenschap|Divisies|Bergsport|Snelheid|Landen|Bijzondere prestaties|Geverifieerde seizoensprestaties|Totaal|Evenementen|Privé|Land|Langste wandeling|Steilste klim|Activiteiten|Unieke edities|Punten','|')),
('it',string_to_array('Campionato|Divisioni|Montagna|Velocità|Nazioni|Prestazioni speciali|Risultati stagionali verificati|Generale|Eventi|Private|Paese|Escursione più lunga|Salita più ripida|Attività|Edizioni distinte|Punti','|')),
('es',string_to_array('Campeonato|Divisiones|Montaña|Velocidad|Países|Logros especiales|Resultados verificados de la temporada|General|Eventos|Privadas|País|Ruta más larga|Ascenso más pronunciado|Actividades|Ediciones distintas|Puntos','|')),
('pl',string_to_array('Mistrzostwa|Dywizje|Góry|Prędkość|Kraje|Osiągnięcia specjalne|Zweryfikowane wyniki sezonu|Ogółem|Wydarzenia|Prywatne|Kraj|Najdłuższa wędrówka|Najbardziej strome podejście|Aktywności|Różne edycje|Punkty','|')),
('cs',string_to_array('Mistrovství|Divize|Hory|Rychlost|Země|Zvláštní výkony|Ověřené výsledky sezóny|Celkem|Akce|Soukromé|Země|Nejdelší túra|Nejstrmější výstup|Aktivity|Různé ročníky akcí|Body','|')),
('da',string_to_array('Mesterskab|Divisioner|Bjerge|Hastighed|Lande|Særlige præstationer|Bekræftede sæsonresultater|Samlet|Arrangementer|Private|Land|Længste vandring|Stejleste stigning|Aktiviteter|Forskellige udgaver|Point','|')),
('nb',string_to_array('Mesterskap|Divisjoner|Fjell|Fart|Land|Spesielle prestasjoner|Bekreftede sesongresultater|Totalt|Arrangementer|Private|Land|Lengste tur|Bratteste stigning|Aktiviteter|Ulike utgaver|Poeng','|')),
('hu',string_to_array('Bajnokság|Divíziók|Hegyek|Sebesség|Országok|Különleges teljesítmények|A szezon igazolt eredményei|Összes|Események|Egyéni|Ország|Leghosszabb túra|Legmeredekebb emelkedő|Tevékenységek|Különböző eseménykiadások|Pont','|')),
('sv',string_to_array('Mästerskap|Divisioner|Berg|Hastighet|Länder|Särskilda prestationer|Verifierade säsongsresultat|Totalt|Evenemang|Privata|Land|Längsta vandring|Brantaste stigning|Aktiviteter|Olika upplagor|Poäng','|')),
('is',string_to_array('Meistaramót|Deildir|Fjöll|Hraði|Lönd|Sérstök afrek|Staðfestur árangur tímabilsins|Samtals|Viðburðir|Einkagöngur|Land|Lengsta ganga|Brattasta hækkun|Göngur|Mismunandi útgáfur viðburða|Stig','|')),
('pt',string_to_array('Campeonato|Divisões|Montanha|Velocidade|Países|Desempenhos especiais|Resultados verificados da época|Geral|Eventos|Privadas|País|Caminhada mais longa|Subida mais íngreme|Atividades|Edições distintas|Pontos','|')),
('el',string_to_array('Πρωτάθλημα|Κατηγορίες|Βουνό|Ταχύτητα|Χώρες|Ειδικές επιδόσεις|Επαληθευμένα αποτελέσματα περιόδου|Σύνολο|Διοργανώσεις|Ιδιωτικές|Χώρα|Μεγαλύτερη πεζοπορία|Πιο απότομη ανάβαση|Δραστηριότητες|Διαφορετικές διοργανώσεις|Βαθμοί','|')),
('fi',string_to_array('Mestaruus|Divisioonat|Vuoristo|Nopeus|Maat|Erityissuoritukset|Kauden vahvistetut tulokset|Yhteensä|Tapahtumat|Yksityiset|Maa|Pisin vaellus|Jyrkin nousu|Suoritukset|Eri tapahtumakerrat|Pisteet','|')),
('sl',string_to_array('Prvenstvo|Divizije|Gore|Hitrost|Države|Posebni dosežki|Potrjeni rezultati sezone|Skupaj|Dogodki|Zasebni|Država|Najdaljši pohod|Najstrmejši vzpon|Dejavnosti|Različne izvedbe|Točke','|')),
('sk',string_to_array('Majstrovstvá|Divízie|Hory|Rýchlosť|Krajiny|Špeciálne výkony|Overené výsledky sezóny|Celkovo|Podujatia|Súkromné|Krajina|Najdlhšia túra|Najstrmšie stúpanie|Aktivity|Rôzne ročníky podujatí|Body','|')),
('et',string_to_array('Meistrivõistlused|Divisjonid|Mäed|Kiirus|Riigid|Erisaavutused|Hooaja kinnitatud tulemused|Kokku|Üritused|Isiklikud|Riik|Pikim matk|Järsim tõus|Tegevused|Erinevad ürituskorrad|Punktid','|')),
('lt',string_to_array('Čempionatas|Divizionai|Kalnai|Greitis|Šalys|Ypatingi pasiekimai|Patvirtinti sezono rezultatai|Iš viso|Renginiai|Asmeniniai|Šalis|Ilgiausias žygis|Stačiausias pakilimas|Veiklos|Skirtingos renginių laidos|Taškai','|')),
('lv',string_to_array('Čempionāts|Divīzijas|Kalni|Ātrums|Valstis|Īpaši sasniegumi|Apstiprinātie sezonas rezultāti|Kopā|Pasākumi|Privāti|Valsts|Garākais pārgājiens|Stāvākais kāpums|Aktivitātes|Atsevišķas pasākumu norises|Punkti','|')),
('sr',string_to_array('Првенство|Дивизије|Планине|Брзина|Земље|Посебна достигнућа|Потврђени резултати сезоне|Укупно|Догађаји|Приватно|Земља|Најдужа пешачка тура|Најстрмији успон|Активности|Различита издања|Бодови','|')),
('ro',string_to_array('Campionat|Divizii|Munte|Viteză|Țări|Performanțe speciale|Rezultate verificate ale sezonului|General|Evenimente|Private|Țară|Cea mai lungă drumeție|Cea mai abruptă urcare|Activități|Ediții distincte|Puncte','|')),
('bg',string_to_array('Шампионат|Дивизии|Планини|Скорост|Държави|Специални постижения|Потвърдени резултати за сезона|Общо|Събития|Частни|Държава|Най-дълъг преход|Най-стръмно изкачване|Дейности|Различни издания|Точки','|')),
('hr',string_to_array('Prvenstvo|Divizije|Planine|Brzina|Države|Posebna postignuća|Potvrđeni rezultati sezone|Ukupno|Događaji|Privatno|Država|Najdulje pješačenje|Najstrmiji uspon|Aktivnosti|Različita izdanja|Bodovi','|')),
('ca',string_to_array('Campionat|Divisions|Muntanya|Velocitat|Països|Fites especials|Resultats verificats de la temporada|General|Esdeveniments|Privades|País|Caminada més llarga|Pujada més pronunciada|Activitats|Edicions diferents|Punts','|')),
('lb',string_to_array('Championnat|Divisiounen|Bierger|Vitess|Länner|Besonnesch Leeschtungen|Bestätegt Saisonresultater|Insgesamt|Evenementer|Privat|Land|Längst Wanderung|Stäilsten Opstig|Aktivitéiten|Verschidden Editiounen|Punkten','|')),
('ga',string_to_array('Craobh|Ranna|Sléibhte|Luas|Tíortha|Éachtaí speisialta|Torthaí fíoraithe an tséasúir|Iomlán|Imeachtaí|Príobháideach|Tír|An tsiúlóid is faide|An dreapadh is géire|Gníomhaíochtaí|Eagráin ar leith|Pointí','|')),
('mt',string_to_array('Kampjonat|Diviżjonijiet|Muntanji|Veloċità|Pajjiżi|Kisbiet speċjali|Riżultati vverifikati tal-istaġun|Kollox|Avvenimenti|Privati|Pajjiż|L-itwal mixja|L-iktar telgħa wieqfa|Attivitajiet|Edizzjonijiet distinti|Punti','|')),
('tr',string_to_array('Şampiyona|Klasmanlar|Dağcılık|Hız|Ülkeler|Özel başarılar|Doğrulanmış sezon sonuçları|Genel|Etkinlikler|Özel|Ülke|En uzun yürüyüş|En dik tırmanış|Etkinlik sayısı|Farklı organizasyonlar|Puan','|')),
('rm',string_to_array('Campiunadi|Divisiuns|Muntognas|Sveltezza|Pajais|Prestaziuns spezialas|Resultats stagiunals verifitgads|Total|Occurrenzas|Privat|Pajais|La pli lunga viandada|La pli stippa ascensiun|Activitads|Ediziuns differentas|Puncts','|')),
('cnr',string_to_array('Prvenstvo|Divizije|Planine|Brzina|Države|Posebna dostignuća|Potvrđeni rezultati sezone|Ukupno|Događaji|Privatno|Država|Najduže pješačenje|Najstrmiji uspon|Aktivnosti|Različita izdanja|Poeni','|')),
('nn',string_to_array('Meisterskap|Divisjonar|Fjell|Fart|Land|Særlege prestasjonar|Stadfesta sesongresultat|Samla|Arrangement|Private|Land|Lengste tur|Brattaste stigning|Aktivitetar|Ulike utgåver|Poeng','|')),
('uk',string_to_array('Чемпіонат|Дивізіони|Гори|Швидкість|Країни|Особливі досягнення|Підтверджені результати сезону|Загалом|Події|Приватні|Країна|Найдовший похід|Найкрутіший підйом|Активності|Різні випуски подій|Бали','|')),
('ru',string_to_array('Чемпионат|Дивизионы|Горы|Скорость|Страны|Особые достижения|Подтверждённые результаты сезона|Всего|События|Частные|Страна|Самый длинный поход|Самый крутой подъём|Активности|Разные выпуски событий|Баллы','|')))
insert into uhl_awards.catalog(code,category,difficulty,series,tier,scope,thresholds,labels,emblem,overlay)
select code,'annual',case f when 1 then 5 else 4 end,'annual-'||f,tier,'annual','{"records":1}',
 jsonb_object_agg(lang,jsonb_build_object('title',title,'family',w[f],'description',w[7],
 'requirements',concat('#1 · ',case when f in (1,5) then '' when tier%2=1 then '♂ · ' else '♀ · ' end,
 case f when 1 then 'HOTY · 2027+ · '||w[16]
 when 2 then split_part(title,' ',1)||' · Σ km'
 when 3 then 'Skyscraper · Σ hm ≥ 1500 hm'
 when 4 then w[8+(tier-1)/2]||' · Σ km / Σ h · ≥ 100 km'
 when 5 then w[11]||' · Σ km · ≥ 3 × ≥ 100 km'
 when 6 then w[12+(tier-1)/2]||(array[' · km',' · hm/km · ≥ 10 km',' · Σ',' · ≥ 1'])[(tier+1)/2] end))),
 '/awards/'||code||'/badge.webp','/awards/'||code||'/1920.webp'
 from items cross join words group by code,title,f,tier;
-- Dormant until explicit release approval.
commit;

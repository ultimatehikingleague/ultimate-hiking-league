-- H6.2: install unpublished. Reuse catalog, evidence, notifications and grant uniqueness.
begin;
alter table uhl_awards.catalog add column ascent_metric text,
 add constraint ascent_criteria check (ascent_metric is null or (
   category='mountaineering' and not instant_distance and
   (ascent_metric='total' and scope in ('lifetime','annual') or
    ascent_metric in ('single','intensity') and scope='lifetime')
   and thresholds ? 'gain' and thresholds-'gain'='{}'::jsonb));

-- Thresholds are positive gain, or gain per km for intensity.
create function uhl_awards.ascent_steps(h bigint,y int)
returns table(day date,record_id bigint,total numeric,single_gain numeric,km numeric)
language sql stable set search_path='' as $$
 select r.activity_date,r.id::bigint,
   sum(r.elevation_gain::numeric) over(order by r.activity_date,r.id rows unbounded preceding),
   r.elevation_gain::numeric,r.distance_km::numeric
 from public.records r left join uhl_hoty.receipts t on t.record_id=r.id
 where r.hiker_id=h and r.verified is true
 and r.record_status in ('verified','verified_admin_submission','verified_elapsed')
 and r.distance_km>0 and r.distance_km::numeric<'Infinity'::numeric
 and r.elevation_gain::numeric>0 and r.elevation_gain::numeric<'Infinity'::numeric
 and (r.distance_km>=10 or r.elevation_gain>=600)
 and r.activity_date<=(statement_timestamp() at time zone 'Europe/Berlin')::date
 and (y=0 or (r.activity_date>=make_date(y,1,1) and r.activity_date<make_date(y+1,1,1)
  and (y<2026 or coalesce(t.received,r.created_at)<make_timestamptz(y,12,31,23,0,0,'Europe/Berlin'))))
$$;

create function uhl_awards.ascent_progress(h bigint,y int) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('total',coalesce(max(total),0),'single',coalesce(max(single_gain),0),
   'intensity',coalesce(max(single_gain/km) filter(where km>=10),0))
 from uhl_awards.ascent_steps(h,y)
$$;

create function uhl_awards.sync_ascents(h bigint,y int,why text) returns void language plpgsql set search_path='' as $$
begin
 if h is null or y is null or y<0 then return; end if;
 perform pg_advisory_xact_lock(72028,hashtext(h::text));
 with rules as materialized (
   select code,thresholds,approval,ascent_metric metric,(thresholds->>'gain')::numeric target
   from uhl_awards.catalog where published and ascent_metric is not null
     and scope=case when y=0 then 'lifetime' else 'annual' end
 ), steps as materialized (select * from uhl_awards.ascent_steps(h,y)),
 hits as materialized (
   select distinct on (d.code) d.code,s.day,
     jsonb_build_object('criteria',d.thresholds,'approval',d.approval,'record',s.record_id,
       'metric',d.metric,'ascent',case d.metric when 'total' then s.total when 'single' then s.single_gain
         else s.single_gain/s.km end) proof
   from rules d join steps s on case d.metric
     when 'total' then s.total>=d.target
     when 'single' then s.single_gain>=d.target
     when 'intensity' then s.km>=10 and s.single_gain>=d.target*s.km end
   order by d.code,s.day,s.record_id
 ), retired as (
   update uhl_awards.history a set revoked_at=statement_timestamp(),reason=why
   where a.hiker_id=h and a.season=y and a.revoked_at is null and a.code in (select code from rules)
     and not exists(select from hits where code=a.code)
 )
 insert into uhl_awards.history as a(code,hiker_id,season,earned_at,evidence)
 select code,h,y,day::timestamp at time zone 'Europe/Berlin',proof from hits
 on conflict (hiker_id,season,code) where revoked_at is null do update
 set earned_at=excluded.earned_at,evidence=excluded.evidence
 where (a.earned_at,a.evidence) is distinct from (excluded.earned_at,excluded.evidence);
end $$;

create function uhl_awards.ascent_changes() returns trigger language plpgsql security definer set search_path='' as $$
declare period record;
begin
 if not exists(select from uhl_awards.catalog where published and ascent_metric is not null) then return null; end if;
 for period in select distinct pair.h,periods.y from
   (values(old.hiker_id,old.activity_date),(new.hiker_id,new.activity_date)) pair(h,day)
   cross join lateral (values(0),(extract(year from pair.day)::int)) periods(y)
   where pair.h is not null and periods.y is not null order by 1,2
 loop
   perform uhl_awards.sync_ascents(period.h,period.y,tg_op||' record '||coalesce(new.id,old.id));
 end loop;
 return null;
end $$;
create trigger uhl_ascent_changes after insert or delete or update of hiker_id,activity_date,verified,record_status,distance_km,elevation_gain on public.records
 for each row execute function uhl_awards.ascent_changes();

create function uhl_awards.ascent_backfill() returns void language plpgsql set search_path='' as $$
declare item record;
begin
 for item in
  select distinct hiker_id,extract(year from activity_date)::int y from public.records where verified and activity_date is not null
  union select distinct hiker_id,0 from public.records where verified
  union select hiker_id,season from uhl_awards.history a join uhl_awards.catalog d using(code)
   where d.ascent_metric is not null and a.revoked_at is null order by 1,2
 loop perform uhl_awards.sync_ascents(item.hiker_id,item.y,'Ascent backfill'); end loop;
end $$;
revoke all on function uhl_awards.ascent_steps(bigint,int),uhl_awards.ascent_progress(bigint,int),
 uhl_awards.sync_ascents(bigint,int,text),uhl_awards.ascent_changes(),uhl_awards.ascent_backfill() from public,anon,authenticated;

create or replace function uhl_awards.refresh(h bigint,y int,why text) returns void language plpgsql set search_path='' as $$
declare f jsonb; d record; qualifies boolean;
begin
 if h is null then return; end if;
 perform pg_advisory_xact_lock(72028,hashtext(h::text));
 f:=uhl_awards.facts(h,y);
 for d in select * from uhl_awards.catalog where published and not instant_distance and ascent_metric is null and scope=case when y=0 then 'lifetime' else 'annual' end loop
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
 if not exists(select from uhl_awards.catalog where published and not instant_distance and ascent_metric is null and scope='lifetime') then return null; end if;
 if tg_op<>'INSERT' and (tg_op='DELETE' or old.hiker_id is distinct from new.hiker_id) then
   perform uhl_awards.refresh(old.hiker_id,0,tg_op||' record '||old.id);
 end if;
 if tg_op<>'DELETE' then perform uhl_awards.refresh(new.hiker_id,0,tg_op||' record '||new.id); end if;
 return null;
end $$;

create or replace function uhl_awards.reconcile_year(y int,why text) returns void language plpgsql set search_path='' as $$
declare h bigint;
begin
 if not exists(select from uhl_awards.catalog where published and not instant_distance and ascent_metric is null and scope='annual') then return; end if;
 for h in select hiker_id from uhl_hoty.annual where season=y
    union select hiker_id from uhl_awards.history where season=y and revoked_at is null order by 1
 loop perform uhl_awards.refresh(h,y,why); end loop;
end $$;

create or replace function uhl_awards.on_publish() returns trigger language plpgsql set search_path='' as $$
begin
 if new.published and not new.instant_distance and new.ascent_metric is null and new.scope<>'title' and (tg_op='INSERT' or not old.published) then perform uhl_awards.backfill(); end if;
 return null;
end $$;

-- One reconciliation per publishing batch, independent of the number of tiers.
create function uhl_awards.publish_ascents() returns trigger language plpgsql set search_path='' as $$
begin
 if exists(select from released where ascent_metric is not null and published) then
   perform uhl_awards.ascent_backfill();
 end if;
 return null;
end $$;
revoke all on function uhl_awards.publish_ascents() from public,anon,authenticated;
create trigger ascent_release after update on uhl_awards.catalog
 referencing new table as released for each statement execute function uhl_awards.publish_ascents();
create trigger ascent_seed after insert on uhl_awards.catalog
 referencing new table as released for each statement execute function uhl_awards.publish_ascents();
create or replace view uhl_awards.earned as
 select d.code,t.hiker_id,t.season,t.captured_at earned_at,t.winning_value,t.unit,
   'title-'||t.season||'-'||t.winning_value as version
 from uhl_hoty.year_titles t join uhl_awards.catalog d on d.competition=t.competition and d.published
 union all
 select g.code,g.hiker_id,g.season,g.earned_at,(case when d.ascent_metric is not null then g.evidence->>'ascent' else g.evidence->>'distance' end)::numeric,
 case when d.instant_distance then 'km' when d.ascent_metric='intensity' then 'hm/km' when d.ascent_metric is not null then 'm' end,'grant-'||g.id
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
     'progress',case when me is not null and (profile is null or library) and d.scope<>'title'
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
      'value',w.winning_value,'unit',w.unit,'unread',library and s.version is distinct from w.version)
      order by fav.priority nulls last,w.season desc) items,min(fav.priority) preferred
     from winners w left join uhl_awards.seen s using(hiker_id,code,season) left join uhl_awards.favorites fav using(hiker_id,code,season)
     where w.code=d.code and w.hiker_id=target
   ) mine on true
   where d.published and (profile is null or library or mine.items is not null)
 );
end $$;


-- Dormant until a separately approved release.
with items(code,title,family,tier,difficulty,target) as (values
('uhl-mo-a01','Everest','A',1,1,8849),
('uhl-mo-a02','Mountain Veteran','A',2,2,25000),
('uhl-mo-a03','Mountain Master','A',3,2,50000),
('uhl-mo-a04','Mountain Legend','A',4,3,100000),
('uhl-mo-a05','Sky Conqueror','A',5,4,250000),
('uhl-mo-a06','Above the Clouds','A',6,4,500000),
('uhl-mo-a07','Vertical Millionaire','A',7,5,1000000),
('uhl-mo-a08','Celestial Ascension','A',8,5,2500000),
('uhl-mo-a09','Lord of the Mountains','A',9,5,5000000),
('uhl-mo-b01','Ascender','B',1,1,1000),
('uhl-mo-b02','High Climber','B',2,2,1500),
('uhl-mo-b03','Summit Hunter','B',3,2,2000),
('uhl-mo-b04','Vertical Beast','B',4,3,3000),
('uhl-mo-b05','Mountain Titan','B',5,4,4000),
('uhl-mo-b06','Skybreaker','B',6,5,5000),
('uhl-mo-b07','Death Zone','B',7,5,7000),
('uhl-mo-b08','Everesting','B',8,5,8849),
('uhl-mo-c01','Alpine Season','C',1,1,10000),
('uhl-mo-c02','Mountain Season','C',2,2,25000),
('uhl-mo-c03','Vertical Season','C',3,3,50000),
('uhl-mo-c04','Alpine Dominion','C',4,4,100000),
('uhl-mo-c05','Mountain Sovereign','C',5,4,150000),
('uhl-mo-c06','Vertical Supremacy','C',6,5,250000),
('uhl-mo-c07','Year Above the Clouds','C',7,5,365000),
('uhl-mo-d01','Steep Terrain','D',1,2,50),
('uhl-mo-d02','Gravity Fighter','D',2,3,75),
('uhl-mo-d03','Defying Gravity','D',3,4,100),
('uhl-mo-d04','Vertical Limit','D',4,4,125),
('uhl-mo-d05','Gravity Breaker','D',5,5,150),
('uhl-mo-d06','Vertical Madness','D',6,5,200)),
translations(lang,verified,a,b,c,disclaimer,either) as (values
('de','Vollständig verifizierte Wanderleistungen','Insgesamt mindestens','Auf einer einzelnen Wanderung mindestens','Im Kalenderjahr mindestens','Keine externe Everesting-Zertifizierung.','oder'),
('en','Fully verified hikes','Lifetime total of at least','In a single hike, at least','In one calendar year, at least','No external Everesting certification.','or'),
('fr','Randonnées entièrement vérifiées','Distance cumulée minimale','Sur une seule randonnée, au moins','Sur une année civile, au moins','Aucune certification externe Everesting.','ou'),
('nl','Volledig geverifieerde wandelingen','In totaal minimaal','Tijdens één wandeling minimaal','Per kalenderjaar minimaal','Geen externe Everesting-certificering.','of'),
('it','Escursioni interamente verificate','Distanza totale minima','In una sola escursione, almeno','In un anno solare, almeno','Nessuna certificazione Everesting esterna.','o'),
('es','Caminatas totalmente verificadas','Distancia acumulada mínima','En una sola caminata, al menos','En un año natural, al menos','Sin certificación externa de Everesting.','o'),
('pl','W pełni zweryfikowane wędrówki','Łącznie co najmniej','Podczas jednej wędrówki co najmniej','W roku kalendarzowym co najmniej','Nie jest to zewnętrzny certyfikat Everesting.','lub'),
('cs','Plně ověřené pěší túry','Celkem alespoň','Na jedné túře alespoň','Za kalendářní rok alespoň','Nejde o externí certifikaci Everesting.','nebo'),
('da','Fuldt verificerede vandreture','Samlet mindst','På én vandretur mindst','I ét kalenderår mindst','Ingen ekstern Everesting-certificering.','eller'),
('nb','Fullt verifiserte fotturer','Totalt minst','På én fottur minst','I ett kalenderår minst','Ingen ekstern Everesting-sertifisering.','eller'),
('hu','Teljesen ellenőrzött túrák','Összesen legalább','Egyetlen túrán legalább','Egy naptári évben legalább','Ez nem külső Everesting-tanúsítvány.','vagy'),
('sv','Fullständigt verifierade vandringar','Totalt minst','Under en enda vandring minst','Under ett kalenderår minst','Ingen extern Everesting-certifiering.','eller'),
('is','Fullstaðfestar gönguferðir','Samtals að minnsta kosti','Í einni gönguferð að minnsta kosti','Á einu almanaksári að minnsta kosti','Engin utanaðkomandi Everesting-vottun.','eða'),
('pt','Caminhadas totalmente verificadas','Distância total mínima','Numa única caminhada, pelo menos','Num ano civil, pelo menos','Sem certificação externa de Everesting.','ou'),
('el','Πλήρως επαληθευμένες πεζοπορίες','Συνολικά τουλάχιστον','Σε μία πεζοπορία τουλάχιστον','Σε ένα ημερολογιακό έτος τουλάχιστον','Δεν αποτελεί εξωτερική πιστοποίηση Everesting.','ή'),
('fi','Täysin varmennetut vaellukset','Yhteensä vähintään','Yhdellä vaelluksella vähintään','Kalenterivuoden aikana vähintään','Ei ulkopuolista Everesting-sertifiointia.','tai'),
('sl','V celoti preverjeni pohodi','Skupaj najmanj','Na enem pohodu najmanj','V koledarskem letu najmanj','To ni zunanji certifikat Everesting.','ali'),
('sk','Úplne overené túry','Celkovo aspoň','Na jednej túre aspoň','Za kalendárny rok aspoň','Nejde o externú certifikáciu Everesting.','alebo'),
('et','Täielikult kontrollitud matkad','Kokku vähemalt','Ühel matkal vähemalt','Kalendriaasta jooksul vähemalt','See ei ole väline Everesting-sertifikaat.','või'),
('lt','Visiškai patvirtinti žygiai','Iš viso bent','Per vieną žygį bent','Per kalendorinius metus bent','Tai nėra išorinis Everesting sertifikatas.','arba'),
('lv','Pilnībā pārbaudīti pārgājieni','Kopā vismaz','Vienā pārgājienā vismaz','Kalendārajā gadā vismaz','Tas nav ārējs Everesting sertifikāts.','vai'),
('sr','Потпуно проверене пешачке туре','Укупно најмање','У једној пешачкој тури најмање','У календарској години најмање','Ovo nije spoljni Everesting sertifikat.','ili'),
('ro','Drumeții verificate integral','În total cel puțin','Într-o singură drumeție, cel puțin','Într-un an calendaristic, cel puțin','Fără certificare externă Everesting.','sau'),
('bg','Напълно проверени преходи','Общо поне','В един преход поне','В рамките на календарна година поне','Това не е външен сертификат Everesting.','или'),
('hr','Potpuno provjereni pohodi','Ukupno najmanje','U jednom pohodu najmanje','U kalendarskoj godini najmanje','Ovo nije vanjski certifikat Everesting.','ili'),
('ca','Caminades completament verificades','Distància acumulada mínima','En una sola caminada, almenys','En un any natural, almenys','Sense certificació externa d’Everesting.','o'),
('lb','Vollstänneg iwwerpréift Wanderungen','Am Ganzen op d’mannst','Op enger eenzeger Wanderung op d’mannst','An engem Kalennerjoer op d’mannst','Keng extern Everesting-Zertifizéierung.','oder'),
('ga','Siúlóidí fíoraithe go hiomlán','Íosachar san iomlán','Íosachar ar aon siúlóid amháin','Íosachar in aon bhliain féilire amháin','Ní deimhniú seachtrach Everesting é seo.','nó'),
('mt','Mixjiet ivverifikati bis-sħiħ','B’kollox mill-inqas','F’mixja waħda mill-inqas','F’sena kalendarja waħda mill-inqas','Dan mhuwiex ċertifikat estern ta’ Everesting.','jew'),
('tr','Tam olarak doğrulanmış yürüyüşler','Toplamda en az','Tek yürüyüşte en az','Bir takvim yılında en az','Harici Everesting sertifikası değildir.','veya'),
('rm','Viandar cun prestaziuns verifitgadas cumplettamain','En tut almain','Durant ina suletta viandada almain','En in onn chalendar almain','Questa n’è betg ina certificaziun externa dad Everesting.','u'),
('cnr','Potpuno provjereni pohodi','Ukupno najmanje','U jednom pohodu najmanje','U kalendarskoj godini najmanje','Ovo nije eksterni Everesting sertifikat.','ili'),
('nn','Fullt verifiserte fotturar','Til saman minst','På éin fottur minst','I eitt kalenderår minst','Inga ekstern Everesting-sertifisering.','eller'),
('uk','Повністю перевірені походи','Загалом щонайменше','За один похід щонайменше','За календарний рік щонайменше','Це не зовнішній сертифікат Everesting.','або'),
('ru','Полностью проверенные походы','Всего не менее','За один поход не менее','За календарный год не менее','Это не внешний сертификат Everesting.','или'))

insert into uhl_awards.catalog(code,category,difficulty,series,tier,scope,thresholds,labels,emblem,overlay,ascent_metric)
select code,'mountaineering',difficulty,'ascent-'||lower(family),tier,
 case when family='C' then 'annual' else 'lifetime' end,
 jsonb_build_object('gain',target),
 jsonb_object_agg(lang,jsonb_build_object('title',title,
 'description',verified||case when family='D' then ' · ≥ 10 km' else ' · ≥ 10 km '||either||' ≥ 600 hm' end,
 'requirements',(case family when 'A' then a when 'C' then c else b end)||' '||target||
 case when family='D' then ' hm/km' else ' hm' end||
 case when code='uhl-mo-b08' then '. '||disclaimer else '' end)),
 '/awards/'||code||'/badge.webp','/awards/'||code||'/1920.webp',
 case family when 'B' then 'single' when 'D' then 'intensity' else 'total' end
from items cross join translations group by code,title,family,tier,difficulty,target;
commit;
